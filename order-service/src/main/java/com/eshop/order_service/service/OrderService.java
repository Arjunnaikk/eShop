package com.eshop.order_service.service;

import com.eshop.order_service.client.CartClient;
import com.eshop.order_service.client.ProductClient;
import com.eshop.order_service.client.UserClient;
import com.eshop.order_service.dto.CartResponse;
import com.eshop.order_service.dto.OrderRequest;
import com.eshop.order_service.dto.OrderResponse;
import com.eshop.order_service.entity.Order;
import com.eshop.order_service.entity.OrderItem;
import com.eshop.order_service.exception.BadRequestException;
import com.eshop.order_service.exception.ResourceNotFoundException;
import com.eshop.order_service.repository.OrderItemRepository;
import com.eshop.order_service.repository.OrderRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Slf4j
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartClient cartClient;
    private final ProductClient productClient;
    private final UserClient userClient;

    public OrderService(OrderRepository orderRepo, OrderItemRepository itemRepo,
                        CartClient cartClient, ProductClient productClient) {
        this(orderRepo, itemRepo, cartClient, productClient, null);
    }

    @Autowired
    public OrderService(OrderRepository orderRepo, OrderItemRepository itemRepo,
                        CartClient cartClient, ProductClient productClient, UserClient userClient) {
        this.orderRepository = orderRepo;
        this.orderItemRepository = itemRepo;
        this.cartClient = cartClient;
        this.productClient = productClient;
        this.userClient = userClient;
    }

    // 1. PLACE ORDER (Now uses verified userId from token + optional Idempotency-Key!)
    @Transactional
    public OrderResponse placeOrder(Long userId, OrderRequest.PlaceOrder request) {
        return placeOrder(userId, request, null);
    }

    @Transactional
    public OrderResponse placeOrder(Long userId, OrderRequest.PlaceOrder request, String idempotencyKey) {
        String normalizedKey = (idempotencyKey != null && !idempotencyKey.isBlank()) ? idempotencyKey.trim() : null;
        if (normalizedKey != null) {
            var existingOpt = orderRepository.findByIdempotencyKey(normalizedKey);
            if (existingOpt.isPresent()) {
                Order existing = existingOpt.get();
                if (!existing.getUserId().equals(userId)) {
                    throw new BadRequestException("Idempotency-Key does not belong to this user");
                }
                log.info("Idempotent replay for orderId={} (key={})", existing.getOrderId(), normalizedKey);
                List<OrderResponse.Item> existingItems = orderItemRepository.findByOrderId(existing.getOrderId()).stream()
                        .map(i -> new OrderResponse.Item(
                                i.getProductId(),
                                i.getProductName(),
                                i.getPrice(),
                                i.getQuantity(),
                                i.getPrice().multiply(BigDecimal.valueOf(i.getQuantity()))
                        ))
                        .toList();
                return toOrderResponse(existing, existingItems);
            }
        }

        log.info("User #{} placed an order with payment method: {}", userId, request.paymentMethod());
        // Read cart using verified userId
        CartResponse cart = cartClient.getCart(userId);
        if (cart == null || cart.items().isEmpty()) {
            throw new BadRequestException("Empty Cart");
        }

        // Deduct stock for each item
        for (CartResponse.Item item : cart.items()) {
            productClient.deductStock(item.productId(), item.quantity());
        }

        // Save Order using verified userId
        String initialStatus = "COD".equalsIgnoreCase(request.paymentMethod()) ? "CONFIRMED" : "PENDING";
        Order order = orderRepository.save(new Order(
                null,
                userId,
                cart.totalAmount(),
                request.paymentMethod(),
                initialStatus,
                normalizedKey,
                0,
                BigDecimal.ZERO,
                0,
                LocalDateTime.now()
        ));

        // Optional loyalty points redemption (1 pt = ₹1, capped at 50% of order total)
        if (Boolean.TRUE.equals(request.useLoyaltyPoints()) && userClient != null) {
            UserClient.RedeemResponse redeemed = userClient.redeemPoints(userId, order.getOrderId(), cart.totalAmount());
            if (redeemed != null && redeemed.pointsRedeemed() > 0 && redeemed.discountAmount() != null) {
                BigDecimal finalAmount = cart.totalAmount().subtract(redeemed.discountAmount()).max(BigDecimal.ZERO);
                order.setPointsUsed(redeemed.pointsRedeemed());
                order.setDiscountAmount(redeemed.discountAmount());
                order.setTotalAmount(finalAmount);
                order = orderRepository.save(order);
            }
        }

        // Award points immediately for confirmed COD orders
        if ("CONFIRMED".equalsIgnoreCase(initialStatus) && userClient != null) {
            UserClient.AwardOrderResponse awarded = userClient.awardOrderPoints(userId, order.getOrderId(), order.getTotalAmount());
            if (awarded != null && awarded.pointsEarned() > 0) {
                order.setPointsEarned(awarded.pointsEarned());
                order = orderRepository.save(order);
            }
        }

        // Save Order Items
        final Long savedOrderId = order.getOrderId();
        List<OrderResponse.Item> responseItems = cart.items().stream()
                .map(item -> {
                    orderItemRepository.save(new OrderItem(
                            null,
                            savedOrderId,
                            item.productId(),
                            item.productName(),
                            item.unitPrice(),
                            item.quantity()
                    ));
                    return new OrderResponse.Item(
                            item.productId(),
                            item.productName(),
                            item.unitPrice(),
                            item.quantity(),
                            item.unitPrice().multiply(BigDecimal.valueOf(item.quantity()))
                    );
                }).toList();

        // Empty Cart for this user
        cartClient.clearCart(userId);

        return toOrderResponse(order, responseItems);
    }

    // 2. GET ORDER HISTORY
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrderHistory(Long userId) {
        return orderRepository.findByUserIdOrderByCreatedAtDesc(userId).stream().map(order -> {
            List<OrderResponse.Item> items = orderItemRepository.findByOrderId(order.getOrderId()).stream()
                    .map(i -> new OrderResponse.Item(i.getProductId(), i.getProductName(),
                            i.getPrice(), i.getQuantity(), i.getPrice().multiply(BigDecimal.valueOf(i.getQuantity()))))
                    .toList();
            return new OrderResponse(order.getOrderId(), order.getUserId(), order.getPaymentMethod(),
                    order.getStatus(), order.getTotalAmount(), order.getCreatedAt(), items);
        }).toList();
    }

    // 3. CANCEL ORDER
    @Transactional
    public OrderResponse cancelOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Order #" + orderId + " is already cancelled!");
        }

        if ("DELIVERED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Cannot cancel an order that has already been delivered!");
        }

        order.setStatus("CANCELLED");
        reverseLoyaltyIfNeeded(order, "Points refunded for cancelled Order #" + orderId);
        orderRepository.save(order);

        List<OrderResponse.Item> items = mapOrderItems(orderId);
        return toOrderResponse(order, items);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        return toOrderResponse(order, mapOrderItems(orderId));
    }

    @Transactional
    public OrderResponse confirmOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Cannot confirm an order that is already CANCELLED!");
        }

        boolean wasAlreadyConfirmed = "CONFIRMED".equalsIgnoreCase(order.getStatus());
        order.setStatus("CONFIRMED");

        if (!wasAlreadyConfirmed && userClient != null && safeInt(order.getPointsEarned()) == 0) {
            UserClient.AwardOrderResponse awarded = userClient.awardOrderPoints(
                    order.getUserId(), order.getOrderId(), order.getTotalAmount());
            if (awarded != null && awarded.pointsEarned() > 0) {
                order.setPointsEarned(awarded.pointsEarned());
            }
        }
        orderRepository.save(order);

        return toOrderResponse(order, mapOrderItems(orderId));
    }

    @Transactional
    public OrderResponse failOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        order.setStatus("FAILED");
        reverseLoyaltyIfNeeded(order, "Points refunded for failed Order #" + orderId);
        orderRepository.save(order);

        return toOrderResponse(order, mapOrderItems(orderId));
    }

    private void reverseLoyaltyIfNeeded(Order order, String reason) {
        int used = safeInt(order.getPointsUsed());
        int earned = safeInt(order.getPointsEarned());
        if (userClient != null && (used > 0 || earned > 0)) {
            userClient.reverseOrderPoints(order.getUserId(), order.getOrderId(), used, earned, reason);
            order.setPointsUsed(0);
            order.setPointsEarned(0);
        }
    }

    private List<OrderResponse.Item> mapOrderItems(Long orderId) {
        return orderItemRepository.findByOrderId(orderId).stream()
                .map(i -> new OrderResponse.Item(
                        i.getProductId(),
                        i.getProductName(),
                        i.getPrice(),
                        i.getQuantity(),
                        i.getPrice().multiply(BigDecimal.valueOf(i.getQuantity()))
                ))
                .toList();
    }

    private OrderResponse toOrderResponse(Order order, List<OrderResponse.Item> items) {
        return new OrderResponse(
                order.getOrderId(),
                order.getUserId(),
                order.getPaymentMethod(),
                order.getStatus(),
                order.getTotalAmount(),
                safeInt(order.getPointsUsed()),
                order.getDiscountAmount() != null ? order.getDiscountAmount() : BigDecimal.ZERO,
                safeInt(order.getPointsEarned()),
                order.getCreatedAt(),
                items
        );
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }
}