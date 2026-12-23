package com.eshop.order_service.service;

import com.eshop.order_service.client.CartClient;
import com.eshop.order_service.client.PaymentClient;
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
    private final PaymentClient paymentClient;

    public OrderService(OrderRepository orderRepo, OrderItemRepository itemRepo,
                        CartClient cartClient, ProductClient productClient) {
        this(orderRepo, itemRepo, cartClient, productClient, null, null);
    }

    public OrderService(OrderRepository orderRepo, OrderItemRepository itemRepo,
                        CartClient cartClient, ProductClient productClient, UserClient userClient) {
        this(orderRepo, itemRepo, cartClient, productClient, userClient, null);
    }

    @Autowired
    public OrderService(OrderRepository orderRepo, OrderItemRepository itemRepo,
                        CartClient cartClient, ProductClient productClient,
                        UserClient userClient, PaymentClient paymentClient) {
        this.orderRepository = orderRepo;
        this.orderItemRepository = itemRepo;
        this.cartClient = cartClient;
        this.productClient = productClient;
        this.userClient = userClient;
        this.paymentClient = paymentClient;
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
        boolean isCod = "COD".equalsIgnoreCase(request.paymentMethod());
        String initialStatus = isCod ? "CONFIRMED" : "PENDING";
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
                null,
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

        // For COD, loyalty points are awarded only when the merchant marks the order DELIVERED.
        if ("CONFIRMED".equalsIgnoreCase(initialStatus) && !isCod && userClient != null) {
            UserClient.AwardOrderResponse awarded = userClient.awardOrderPoints(userId, order.getOrderId(), order.getTotalAmount());
            if (awarded != null && awarded.pointsEarned() > 0) {
                order.setPointsEarned(awarded.pointsEarned());
                order = orderRepository.save(order);
            }
        }

        // Save Order Items (including merchantId for order-level merchant ownership checks)
        final Long savedOrderId = order.getOrderId();
        List<OrderResponse.Item> responseItems = cart.items().stream()
                .map(item -> {
                    Long itemMerchantId = resolveProductMerchantId(item.productId());
                    orderItemRepository.save(new OrderItem(
                            null,
                            savedOrderId,
                            item.productId(),
                            item.productName(),
                            item.unitPrice(),
                            item.quantity(),
                            itemMerchantId,
                            initialStatus,
                            null
                    ));
                    return new OrderResponse.Item(
                            null,
                            item.productId(),
                            item.productName(),
                            item.unitPrice(),
                            item.quantity(),
                            item.unitPrice().multiply(BigDecimal.valueOf(item.quantity())),
                            itemMerchantId,
                            initialStatus,
                            null
                    );
                }).toList();

        // Empty Cart for this user
        cartClient.clearCart(userId);

        return toOrderResponse(order, responseItems);
    }

    // 2. GET ORDER HISTORY
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrderHistory(Long userId) {
        return orderRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(order -> {
                    List<OrderItem> rawItems = orderItemRepository.findByOrderId(order.getOrderId());
                    return toOrderResponse(order, toResponseItems(rawItems, order.getStatus()));
                })
                .toList();
    }

    // 3. CANCEL ORDER
    @Transactional
    public OrderResponse cancelOrder(Long orderId) {
        return cancelOrder(orderId, null);
    }

    @Transactional
    public OrderResponse cancelOrder(Long orderId, Long userId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if (userId != null && !order.getUserId().equals(userId)) {
            throw new BadRequestException("Forbidden: You can only cancel your own orders!");
        }

        String previousStatus = order.getStatus();
        if ("CANCELLED".equalsIgnoreCase(previousStatus)) {
            throw new BadRequestException("Order #" + orderId + " is already cancelled!");
        }

        if ("DELIVERED".equalsIgnoreCase(previousStatus)
                || "REFUND_REQUESTED".equalsIgnoreCase(previousStatus)
                || "REFUNDED".equalsIgnoreCase(previousStatus)) {
            throw new BadRequestException("Cannot cancel an order with status " + previousStatus + ". Request a refund instead.");
        }

        order.setStatus("CANCELLED");
        reverseLoyaltyIfNeeded(order, "Points refunded for cancelled Order #" + orderId);
        orderRepository.save(order);

        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        for (OrderItem item : items) {
            item.setItemStatus("CANCELLED");
            orderItemRepository.save(item);
        }
        restoreOrderStock(items);

        // Refund online payment if it was already paid/confirmed
        if (!"COD".equalsIgnoreCase(order.getPaymentMethod())
                && !"PENDING".equalsIgnoreCase(previousStatus)
                && !"FAILED".equalsIgnoreCase(previousStatus)
                && paymentClient != null) {
            paymentClient.refundOrderPayment(orderId, "Order cancelled before delivery");
        }

        return toOrderResponse(order, toResponseItems(items));
    }

    // 4. MERCHANT: Update delivery status (only the specific merchant who owns the order)
    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, Long merchantId, String targetStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        verifyOrderOwnedByMerchant(orderId, merchantId);

        String normalizedTarget = targetStatus != null ? targetStatus.trim().toUpperCase() : "";
        String currentStatus = order.getStatus() != null ? order.getStatus().trim().toUpperCase() : "";

        if (!isValidMerchantTransition(currentStatus, normalizedTarget)) {
            throw new BadRequestException("Invalid status transition from " + currentStatus + " to " + normalizedTarget);
        }

        order.setStatus(normalizedTarget);

        // Award loyalty points on DELIVERED if not already awarded (e.g., COD orders)
        if ("DELIVERED".equals(normalizedTarget)) {
            if (order.getDeliveredAt() == null) {
                order.setDeliveredAt(LocalDateTime.now());
            }
            if (userClient != null && safeInt(order.getPointsEarned()) == 0) {
                UserClient.AwardOrderResponse awarded = userClient.awardOrderPoints(
                        order.getUserId(), order.getOrderId(), order.getTotalAmount());
                if (awarded != null && awarded.pointsEarned() > 0) {
                    order.setPointsEarned(awarded.pointsEarned());
                }
            }
        }

        orderRepository.save(order);
        return toOrderResponse(order, mapOrderItems(orderId));
    }

    // 5. MERCHANT: List orders containing this specific merchant's items (each order shows only their items)
    @Transactional(readOnly = true)
    public List<OrderResponse> getMerchantOrders(Long merchantId) {
        List<OrderItem> merchantItems = orderItemRepository.findByMerchantId(merchantId);
        List<Long> orderIds = merchantItems.stream()
                .map(OrderItem::getOrderId)
                .distinct()
                .toList();

        return orderRepository.findAllById(orderIds).stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .map(o -> {
                    List<OrderItem> ownItems = orderItemRepository.findByOrderId(o.getOrderId()).stream()
                            .filter(i -> merchantId.equals(resolveItemMerchantId(i)))
                            .toList();
                    return toOrderResponse(o, toResponseItems(ownItems, o.getStatus()));
                })
                .filter(resp -> !resp.items().isEmpty())
                .toList();
    }

    // 5b. MERCHANT: Update delivery status for a SINGLE item owned by this merchant
    @Transactional
    public OrderResponse updateOrderItemStatus(Long orderId, Long orderItemId, Long merchantId, String targetStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        OrderItem item = orderItemRepository.findById(orderItemId)
                .orElseThrow(() -> new ResourceNotFoundException("Order item not found with id: " + orderItemId));

        if (!orderId.equals(item.getOrderId())) {
            throw new BadRequestException("Order item #" + orderItemId + " does not belong to order #" + orderId);
        }

        verifyItemOwnedByMerchant(item, merchantId);

        String normalizedTarget = targetStatus != null ? targetStatus.trim().toUpperCase() : "";
        String currentStatus = effectiveItemStatus(item, order);

        if (!isValidMerchantTransition(currentStatus, normalizedTarget)) {
            throw new BadRequestException("Invalid item status transition from " + currentStatus + " to " + normalizedTarget);
        }

        item.setItemStatus(normalizedTarget);
        if ("DELIVERED".equals(normalizedTarget) && item.getDeliveredAt() == null) {
            item.setDeliveredAt(LocalDateTime.now());
        }
        orderItemRepository.save(item);

        List<OrderItem> allItems = orderItemRepository.findByOrderId(orderId);
        recalculateOrderStatusFromItems(order, allItems);
        orderRepository.save(order);

        return toOrderResponse(order, toResponseItems(allItems, order.getStatus()));
    }

    // 6. CUSTOMER: Request refund on a DELIVERED order
    @Transactional
    public OrderResponse requestRefund(Long orderId, Long userId, String reason) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if (!order.getUserId().equals(userId)) {
            throw new BadRequestException("Forbidden: You can only request a refund for your own orders!");
        }

        if (!"DELIVERED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Refund can only be requested for DELIVERED orders. Current status: " + order.getStatus());
        }

        validateReturnWindow(order.getDeliveredAt(), order.getCreatedAt());

        order.setStatus("REFUND_REQUESTED");
        order.setRefundReason(reason != null ? reason.trim() : null);
        orderRepository.save(order);

        List<OrderItem> allItems = orderItemRepository.findByOrderId(orderId);
        for (OrderItem item : allItems) {
            if ("DELIVERED".equalsIgnoreCase(effectiveItemStatus(item, order))) {
                item.setItemStatus("REFUND_REQUESTED");
                item.setRefundReason(order.getRefundReason());
                orderItemRepository.save(item);
            }
        }

        return toOrderResponse(order, toResponseItems(allItems, order.getStatus()));
    }

    // 6b. CUSTOMER: Request refund for a SINGLE DELIVERED item in an order
    @Transactional
    public OrderResponse requestItemRefund(Long orderId, Long orderItemId, Long userId, String reason) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        if (!order.getUserId().equals(userId)) {
            throw new BadRequestException("Forbidden: You can only request a refund for your own orders!");
        }

        OrderItem item = orderItemRepository.findById(orderItemId)
                .orElseThrow(() -> new ResourceNotFoundException("Order item not found with id: " + orderItemId));
        if (!orderId.equals(item.getOrderId())) {
            throw new BadRequestException("Order item #" + orderItemId + " does not belong to order #" + orderId);
        }

        String currentItemStatus = effectiveItemStatus(item, order);
        if (!"DELIVERED".equalsIgnoreCase(currentItemStatus)) {
            throw new BadRequestException("Refund can only be requested for DELIVERED items. Current status: " + currentItemStatus);
        }

        validateReturnWindow(item.getDeliveredAt() != null ? item.getDeliveredAt() : order.getDeliveredAt(), order.getCreatedAt());

        item.setItemStatus("REFUND_REQUESTED");
        item.setRefundReason(reason != null ? reason.trim() : null);
        orderItemRepository.save(item);

        List<OrderItem> allItems = orderItemRepository.findByOrderId(orderId);
        recalculateOrderStatusFromItems(order, allItems);
        orderRepository.save(order);

        return toOrderResponse(order, toResponseItems(allItems, order.getStatus()));
    }

    // 7. MERCHANT: Approve refund (only the specific merchant who owns the order)
    @Transactional
    public OrderResponse approveRefund(Long orderId, Long merchantId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        verifyOrderOwnedByMerchant(orderId, merchantId);

        if (!"REFUND_REQUESTED".equalsIgnoreCase(order.getStatus())
                && !"DELIVERED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Order #" + orderId + " cannot be refunded from status: " + order.getStatus());
        }

        String reason = (order.getRefundReason() != null && !order.getRefundReason().isBlank())
                ? order.getRefundReason()
                : "Refund approved by merchant";

        order.setStatus("REFUNDED");
        order.setRefundReason(reason);
        reverseLoyaltyIfNeeded(order, "Points reversed for refunded Order #" + orderId);
        orderRepository.save(order);

        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        for (OrderItem item : items) {
            item.setItemStatus("REFUNDED");
            orderItemRepository.save(item);
        }
        restoreOrderStock(items);

        if (!"COD".equalsIgnoreCase(order.getPaymentMethod()) && paymentClient != null) {
            paymentClient.refundOrderPayment(orderId, reason);
        }

        return toOrderResponse(order, toResponseItems(items, order.getStatus()));
    }

    // 7b. MERCHANT: Approve refund for a SINGLE item owned by this merchant
    @Transactional
    public OrderResponse approveItemRefund(Long orderId, Long orderItemId, Long merchantId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        OrderItem item = orderItemRepository.findById(orderItemId)
                .orElseThrow(() -> new ResourceNotFoundException("Order item not found with id: " + orderItemId));

        if (!orderId.equals(item.getOrderId())) {
            throw new BadRequestException("Order item #" + orderItemId + " does not belong to order #" + orderId);
        }

        verifyItemOwnedByMerchant(item, merchantId);

        String currentItemStatus = effectiveItemStatus(item, order);
        if (!"REFUND_REQUESTED".equalsIgnoreCase(currentItemStatus)
                && !"DELIVERED".equalsIgnoreCase(currentItemStatus)) {
            throw new BadRequestException("Item #" + orderItemId + " cannot be refunded from status: " + currentItemStatus);
        }

        String reason = (item.getRefundReason() != null && !item.getRefundReason().isBlank())
                ? item.getRefundReason()
                : "Item refund approved by merchant";

        item.setItemStatus("REFUNDED");
        item.setRefundReason(reason);
        orderItemRepository.save(item);

        if (productClient != null) {
            productClient.restoreStock(item.getProductId(), item.getQuantity());
        }

        List<OrderItem> allItems = orderItemRepository.findByOrderId(orderId);
        recalculateOrderStatusFromItems(order, allItems);
        if ("REFUNDED".equalsIgnoreCase(order.getStatus())) {
            reverseLoyaltyIfNeeded(order, "Points reversed for refunded Order #" + orderId);
        }
        orderRepository.save(order);

        if (!"COD".equalsIgnoreCase(order.getPaymentMethod()) && paymentClient != null) {
            BigDecimal itemSubtotal = item.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            paymentClient.refundOrderPayment(orderId, itemSubtotal, reason);
        }

        return toOrderResponse(order, toResponseItems(allItems, order.getStatus()));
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

        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        for (OrderItem item : items) {
            if (item.getItemStatus() == null || "PENDING".equalsIgnoreCase(item.getItemStatus())) {
                item.setItemStatus("CONFIRMED");
                orderItemRepository.save(item);
            }
        }

        return toOrderResponse(order, toResponseItems(items, order.getStatus()));
    }

    @Transactional
    public OrderResponse failOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        order.setStatus("FAILED");
        reverseLoyaltyIfNeeded(order, "Points refunded for failed Order #" + orderId);
        orderRepository.save(order);

        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        for (OrderItem item : items) {
            item.setItemStatus("FAILED");
            orderItemRepository.save(item);
        }

        return toOrderResponse(order, toResponseItems(items, order.getStatus()));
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

    private void verifyOrderOwnedByMerchant(Long orderId, Long merchantId) {
        if (merchantId == null) {
            throw new BadRequestException("Unauthorized: Missing merchant authentication");
        }
        if (!isOrderOwnedByMerchant(orderId, merchantId)) {
            throw new BadRequestException("Forbidden: Only the merchant who owns this order can update it!");
        }
    }

    private void verifyItemOwnedByMerchant(OrderItem item, Long merchantId) {
        if (merchantId == null) {
            throw new BadRequestException("Unauthorized: Missing merchant authentication");
        }
        Long itemMerchantId = resolveItemMerchantId(item);
        if (!merchantId.equals(itemMerchantId)) {
            throw new BadRequestException("Forbidden: Only the merchant who owns this product can update it!");
        }
    }

    private boolean isOrderOwnedByMerchant(Long orderId, Long merchantId) {
        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        if (items.isEmpty()) {
            return false;
        }
        for (OrderItem item : items) {
            if (!merchantId.equals(resolveItemMerchantId(item))) {
                return false;
            }
        }
        return true;
    }

    private Long resolveItemMerchantId(OrderItem item) {
        return item.getMerchantId() != null
                ? item.getMerchantId()
                : resolveProductMerchantId(item.getProductId());
    }

    private String effectiveItemStatus(OrderItem item, Order order) {
        String orderStatus = order.getStatus() != null ? order.getStatus().trim().toUpperCase() : "";
        String s = (item.getItemStatus() != null && !item.getItemStatus().isBlank())
                ? item.getItemStatus().trim().toUpperCase()
                : orderStatus;
        if ("PENDING".equals(s) && ("CONFIRMED".equals(orderStatus) || "CANCELLED".equals(orderStatus) || "FAILED".equals(orderStatus))) {
            return orderStatus;
        }
        return s;
    }

    private void recalculateOrderStatusFromItems(Order order, List<OrderItem> allItems) {
        if (allItems == null || allItems.isEmpty()) return;
        List<String> statuses = allItems.stream().map(i -> effectiveItemStatus(i, order)).toList();

        if (statuses.stream().allMatch("REFUNDED"::equals)) {
            order.setStatus("REFUNDED");
        } else if (statuses.stream().anyMatch("REFUNDED"::equals)) {
            order.setStatus("PARTIALLY_REFUNDED");
        } else if (statuses.stream().allMatch("REFUND_REQUESTED"::equals)) {
            order.setStatus("REFUND_REQUESTED");
        } else if (statuses.stream().allMatch("DELIVERED"::equals)) {
            order.setStatus("DELIVERED");
            if (order.getDeliveredAt() == null) {
                order.setDeliveredAt(LocalDateTime.now());
            }
            if (userClient != null && safeInt(order.getPointsEarned()) == 0) {
                UserClient.AwardOrderResponse awarded = userClient.awardOrderPoints(
                        order.getUserId(), order.getOrderId(), order.getTotalAmount());
                if (awarded != null && awarded.pointsEarned() > 0) {
                    order.setPointsEarned(awarded.pointsEarned());
                }
            }
        } else if (statuses.stream().anyMatch("DELIVERED"::equals)) {
            order.setStatus("PARTIALLY_DELIVERED");
        } else if (statuses.stream().anyMatch("OUT_FOR_DELIVERY"::equals)) {
            order.setStatus("OUT_FOR_DELIVERY");
        } else if (statuses.stream().anyMatch("SHIPPED"::equals)) {
            order.setStatus("SHIPPED");
        }
    }

    private Long resolveProductMerchantId(Long productId) {
        if (productClient == null || productId == null) {
            return null;
        }
        ProductClient.ProductDetails details = productClient.getProductById(productId);
        return details != null ? details.merchantId() : null;
    }

    private boolean isValidMerchantTransition(String currentStatus, String targetStatus) {
        return switch (currentStatus) {
            case "CONFIRMED" -> "SHIPPED".equals(targetStatus)
                    || "OUT_FOR_DELIVERY".equals(targetStatus)
                    || "DELIVERED".equals(targetStatus);
            case "SHIPPED" -> "OUT_FOR_DELIVERY".equals(targetStatus)
                    || "DELIVERED".equals(targetStatus);
            case "OUT_FOR_DELIVERY" -> "DELIVERED".equals(targetStatus);
            default -> false;
        };
    }

    private void restoreOrderStock(List<OrderItem> items) {
        if (productClient == null || items == null) {
            return;
        }
        for (OrderItem item : items) {
            productClient.restoreStock(item.getProductId(), item.getQuantity());
        }
    }

    private static final int RETURN_WINDOW_DAYS = 7;

    private void validateReturnWindow(LocalDateTime deliveredAt, LocalDateTime fallbackCreatedAt) {
        LocalDateTime reference = deliveredAt != null ? deliveredAt : fallbackCreatedAt;
        if (reference != null && LocalDateTime.now().isAfter(reference.plusDays(RETURN_WINDOW_DAYS))) {
            throw new BadRequestException(
                    "Return window expired: refunds can only be requested within " + RETURN_WINDOW_DAYS + " days of delivery.");
        }
    }

    private List<OrderResponse.Item> mapOrderItems(Long orderId) {
        return toResponseItems(orderItemRepository.findByOrderId(orderId), null);
    }

    private List<OrderResponse.Item> toResponseItems(List<OrderItem> items) {
        return toResponseItems(items, null);
    }

    private List<OrderResponse.Item> toResponseItems(List<OrderItem> items, String fallbackStatus) {
        String upperFallback = fallbackStatus != null ? fallbackStatus.trim().toUpperCase() : null;
        return items.stream()
                .map(i -> {
                    String resolvedStatus = i.getItemStatus() != null ? i.getItemStatus() : fallbackStatus;
                    if ("PENDING".equalsIgnoreCase(resolvedStatus)
                            && ("CONFIRMED".equals(upperFallback) || "CANCELLED".equals(upperFallback) || "FAILED".equals(upperFallback))) {
                        resolvedStatus = upperFallback;
                    }
                    return new OrderResponse.Item(
                            i.getOrderItemId(),
                            i.getProductId(),
                            i.getProductName(),
                            i.getPrice(),
                            i.getQuantity(),
                            i.getPrice().multiply(BigDecimal.valueOf(i.getQuantity())),
                            i.getMerchantId(),
                            resolvedStatus,
                            i.getRefundReason(),
                            i.getDeliveredAt()
                    );
                })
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
                order.getRefundReason(),
                order.getDeliveredAt(),
                order.getCreatedAt(),
                items
        );
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }
}