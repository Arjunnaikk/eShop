package com.eshop.order_service.dto;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
            Long orderId,
            Long userId,
            String paymentMethod,
            String status,
            BigDecimal totalAmount,
            Integer pointsUsed,
            BigDecimal discountAmount,
            Integer pointsEarned,
            LocalDateTime createdAt,
            List<Item> items
) {
        public OrderResponse(Long orderId, Long userId, String paymentMethod, String status,
                             BigDecimal totalAmount, LocalDateTime createdAt, List<Item> items) {
            this(orderId, userId, paymentMethod, status, totalAmount, 0, BigDecimal.ZERO, 0, createdAt, items);
        }

        // Each line item in the returned receipt
        public record Item(
                Long productId,
                String productName,
                BigDecimal price,
                Long quantity,
                BigDecimal subTotal
        ) {}

}
