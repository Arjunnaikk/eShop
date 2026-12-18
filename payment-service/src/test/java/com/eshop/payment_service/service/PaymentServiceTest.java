package com.eshop.payment_service.service;

import com.eshop.payment_service.client.OrderClient;
import com.eshop.payment_service.dto.CreatePaymentOrderRequest;
import com.eshop.payment_service.dto.OrderDetailsDto;
import com.eshop.payment_service.repository.PaymentRepository;
import com.eshop.payment_service.service.impl.PaymentServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock PaymentRepository paymentRepository;
    @Mock OrderClient orderClient;

    @InjectMocks PaymentServiceImpl paymentService;

    // 1. Payment not found: throws RuntimeException
    @Test
    void getPaymentByOrderId_NotFound() {
        when(paymentRepository.findByOrderId(99L)).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> paymentService.getPaymentByOrderId(99L));
    }

    // 2. Paying for CANCELLED order: throws RuntimeException
    @Test
    void createPaymentOrder_CancelledOrder_ThrowsException() {
        OrderDetailsDto order = new OrderDetailsDto(1L, 10L, "ONLINE", "CANCELLED", BigDecimal.TEN);
        when(orderClient.getOrderById(1L)).thenReturn(order);

        CreatePaymentOrderRequest req = new CreatePaymentOrderRequest(1L, "INR");

        assertThrows(RuntimeException.class, () -> paymentService.createPaymentOrder(req));
    }

    // 3. Paying for already CONFIRMED order: throws RuntimeException
    @Test
    void createPaymentOrder_AlreadyConfirmed_ThrowsException() {
        OrderDetailsDto order = new OrderDetailsDto(1L, 10L, "ONLINE", "CONFIRMED", BigDecimal.TEN);
        when(orderClient.getOrderById(1L)).thenReturn(order);

        CreatePaymentOrderRequest req = new CreatePaymentOrderRequest(1L, "INR");

        assertThrows(RuntimeException.class, () -> paymentService.createPaymentOrder(req));
    }
}
