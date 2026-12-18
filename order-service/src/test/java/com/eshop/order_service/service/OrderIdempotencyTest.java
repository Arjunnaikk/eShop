package com.eshop.order_service.service;

import com.eshop.order_service.dto.OrderRequest;
import com.eshop.order_service.dto.OrderResponse;
import com.eshop.order_service.entity.Order;
import com.eshop.order_service.entity.OrderItem;
import com.eshop.order_service.exception.BadRequestException;
import com.eshop.order_service.repository.OrderItemRepository;
import com.eshop.order_service.repository.OrderRepository;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class OrderIdempotencyTest {

    @Test
    void placeOrderReturnsExistingOrderOnIdempotencyReplay() {
        Order existing = new Order(42L, 7L, BigDecimal.valueOf(1499.00), "RAZORPAY", "PENDING", "idem-ord-1", LocalDateTime.now());
        OrderItem item = new OrderItem(1L, 42L, 100L, "Keyboard", BigDecimal.valueOf(1499.00), 1L);

        OrderRepository orderRepo = (OrderRepository) Proxy.newProxyInstance(
                OrderRepository.class.getClassLoader(),
                new Class<?>[]{OrderRepository.class},
                (proxy, method, args) -> {
                    if ("findByIdempotencyKey".equals(method.getName()) && "idem-ord-1".equals(args[0])) {
                        return Optional.of(existing);
                    }
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        OrderItemRepository itemRepo = (OrderItemRepository) Proxy.newProxyInstance(
                OrderItemRepository.class.getClassLoader(),
                new Class<?>[]{OrderItemRepository.class},
                (proxy, method, args) -> {
                    if ("findByOrderId".equals(method.getName()) && Long.valueOf(42L).equals(args[0])) {
                        return List.of(item);
                    }
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        OrderService orderService = new OrderService(orderRepo, itemRepo, null, null);

        OrderResponse response = orderService.placeOrder(7L, new OrderRequest.PlaceOrder("RAZORPAY"), "idem-ord-1");

        assertEquals(42L, response.orderId());
        assertEquals("PENDING", response.status());
        assertEquals(1, response.items().size());
        assertEquals("Keyboard", response.items().get(0).productName());
    }

    @Test
    void placeOrderRejectsIdempotencyKeyOwnedByAnotherUser() {
        Order existing = new Order(42L, 99L, BigDecimal.valueOf(500.00), "COD", "CONFIRMED", "idem-ord-2", LocalDateTime.now());

        OrderRepository orderRepo = (OrderRepository) Proxy.newProxyInstance(
                OrderRepository.class.getClassLoader(),
                new Class<?>[]{OrderRepository.class},
                (proxy, method, args) -> {
                    if ("findByIdempotencyKey".equals(method.getName()) && "idem-ord-2".equals(args[0])) {
                        return Optional.of(existing);
                    }
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        OrderService orderService = new OrderService(orderRepo, null, null, null);

        assertThrows(BadRequestException.class,
                () -> orderService.placeOrder(7L, new OrderRequest.PlaceOrder("COD"), "idem-ord-2"));
    }
}
