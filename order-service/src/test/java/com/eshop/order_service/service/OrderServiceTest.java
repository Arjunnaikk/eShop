package com.eshop.order_service.service;

import com.eshop.order_service.entity.Order;
import com.eshop.order_service.exception.BadRequestException;
import com.eshop.order_service.exception.ResourceNotFoundException;
import com.eshop.order_service.repository.OrderItemRepository;
import com.eshop.order_service.repository.OrderRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock OrderRepository orderRepository;
    @Mock OrderItemRepository orderItemRepository;

    @InjectMocks OrderService orderService;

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
}