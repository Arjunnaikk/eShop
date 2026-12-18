package com.eshop.payment_service.dto;

import java.math.BigDecimal;

public record OrderDetailsDto(
        Long orderId,
        Long userId,
        String paymentMethod,
        String status,
        BigDecimal totalAmount
) {}