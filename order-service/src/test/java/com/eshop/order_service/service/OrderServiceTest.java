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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock OrderRepository orderRepository;
    @Mock OrderItemRepository orderItemRepository;
    @Mock CartClient cartClient;
    @Mock ProductClient productClient;
    @Mock UserClient userClient;
    @Mock PaymentClient paymentClient;

    OrderService orderService;

    @BeforeEach
    void setUp() {
        orderService = new OrderService(
                orderRepository, orderItemRepository, cartClient, productClient, userClient, paymentClient);
    }

    // Order not found: throws ResourceNotFoundException
    @Test
    void getOrderById_NotFound() {
        when(orderRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> orderService.getOrderById(99L));
    }

    // Already cancelled: cancelling again throws BadRequestException
    @Test
    void cancelOrder_AlreadyCancelled() {
        Order order = new Order();
        order.setStatus("CANCELLED");

        when(orderRepository.findById(1L)).thenReturn(Optional.of(order));

        assertThrows(BadRequestException.class, () -> orderService.cancelOrder(1L));
    }

    // Confirming payment on cancelled order: throws BadRequestException
    @Test
    void confirmOrder_WhenCancelled() {
        Order order = new Order();
        order.setStatus("CANCELLED");

        when(orderRepository.findById(1L)).thenReturn(Optional.of(order));

        assertThrows(BadRequestException.class, () -> orderService.confirmOrder(1L));
    }

    @Test
    void placeOrder_CodDoesNotAwardPointsImmediately() {
        CartResponse cart = new CartResponse(
                1L, 7L,
                List.of(new CartResponse.Item(1L, 100L, "Headphones", BigDecimal.valueOf(500.00), 2L, BigDecimal.valueOf(1000.00))),
                2,
                BigDecimal.valueOf(1000.00)
        );
        when(cartClient.getCart(7L)).thenReturn(cart);
        when(productClient.getProductById(100L)).thenReturn(new ProductClient.ProductDetails(100L, "Headphones", 55L));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setOrderId(10L);
            return o;
        });

        OrderResponse response = orderService.placeOrder(7L, new OrderRequest.PlaceOrder("COD"), null);

        assertEquals("CONFIRMED", response.status());
        assertEquals(0, response.pointsEarned());
        verify(userClient, never()).awardOrderPoints(anyLong(), anyLong(), any());
    }

    @Test
    void updateOrderStatus_OnlyOwningMerchantCanUpdate_AndCodAwardsPointsOnDelivery() {
        Order order = new Order(10L, 7L, BigDecimal.valueOf(1000.00), "COD", "CONFIRMED", LocalDateTime.now());
        OrderItem item = new OrderItem(1L, 10L, 100L, "Headphones", BigDecimal.valueOf(500.00), 2L, 55L);

        when(orderRepository.findById(10L)).thenReturn(Optional.of(order));
        when(orderItemRepository.findByOrderId(10L)).thenReturn(List.of(item));

        // Different merchant (99L) is forbidden
        assertThrows(BadRequestException.class, () -> orderService.updateOrderStatus(10L, 99L, "SHIPPED"));

        // Owning merchant (55L) can ship and then deliver
        OrderResponse shipped = orderService.updateOrderStatus(10L, 55L, "SHIPPED");
        assertEquals("SHIPPED", shipped.status());

        when(userClient.awardOrderPoints(7L, 10L, BigDecimal.valueOf(1000.00)))
                .thenReturn(new UserClient.AwardOrderResponse(10, 10, "MEMBER"));

        OrderResponse delivered = orderService.updateOrderStatus(10L, 55L, "DELIVERED");
        assertEquals("DELIVERED", delivered.status());
        assertEquals(10, delivered.pointsEarned());
    }

    @Test
    void refundFlow_CustomerRequests_OnlyOwningMerchantApproves() {
        Order order = new Order(10L, 7L, BigDecimal.valueOf(1000.00), "RAZORPAY", "DELIVERED", LocalDateTime.now());
        order.setPointsEarned(10);
        OrderItem item = new OrderItem(1L, 10L, 100L, "Headphones", BigDecimal.valueOf(500.00), 2L, 55L);

        when(orderRepository.findById(10L)).thenReturn(Optional.of(order));
        when(orderItemRepository.findByOrderId(10L)).thenReturn(List.of(item));

        // Wrong customer cannot request refund
        assertThrows(BadRequestException.class, () -> orderService.requestRefund(10L, 88L, "Defective"));

        OrderResponse requested = orderService.requestRefund(10L, 7L, "Defective item");
        assertEquals("REFUND_REQUESTED", requested.status());
        assertEquals("Defective item", requested.refundReason());

        // Different merchant cannot approve refund
        assertThrows(BadRequestException.class, () -> orderService.approveRefund(10L, 99L));

        // Owning merchant approves refund -> reverses loyalty, restores stock, refunds payment
        OrderResponse refunded = orderService.approveRefund(10L, 55L);
        assertEquals("REFUNDED", refunded.status());
        verify(userClient).reverseOrderPoints(eq(7L), eq(10L), eq(0), eq(10), anyString());
        verify(productClient).restoreStock(100L, 2L);
        verify(paymentClient).refundOrderPayment(10L, "Defective item");
    }

    @Test
    void requestItemRefund_BlocksAfter7DaysOfDelivery() {
        Order order = new Order(10L, 7L, BigDecimal.valueOf(1000.00), "COD", "DELIVERED", LocalDateTime.now().minusDays(10));
        order.setDeliveredAt(LocalDateTime.now().minusDays(8));
        OrderItem expiredItem = new OrderItem(1L, 10L, 100L, "Headphones", BigDecimal.valueOf(500.00), 2L, 55L, "DELIVERED", null, LocalDateTime.now().minusDays(8));

        when(orderRepository.findById(10L)).thenReturn(Optional.of(order));
        when(orderItemRepository.findById(1L)).thenReturn(Optional.of(expiredItem));

        assertThrows(BadRequestException.class, () -> orderService.requestItemRefund(10L, 1L, 7L, "Late return"));
    }
}