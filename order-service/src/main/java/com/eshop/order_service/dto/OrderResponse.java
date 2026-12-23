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
            String refundReason,
            LocalDateTime deliveredAt,
            LocalDateTime createdAt,
            List<Item> items
) {
        public OrderResponse(Long orderId, Long userId, String paymentMethod, String status,
                             BigDecimal totalAmount, LocalDateTime createdAt, List<Item> items) {
            this(orderId, userId, paymentMethod, status, totalAmount, 0, BigDecimal.ZERO, 0, null, null, createdAt, items);
        }

        public OrderResponse(Long orderId, Long userId, String paymentMethod, String status,
                             BigDecimal totalAmount, Integer pointsUsed, BigDecimal discountAmount,
                             Integer pointsEarned, LocalDateTime createdAt, List<Item> items) {
            this(orderId, userId, paymentMethod, status, totalAmount, pointsUsed, discountAmount, pointsEarned, null, null, createdAt, items);
        }

        public OrderResponse(Long orderId, Long userId, String paymentMethod, String status,
                             BigDecimal totalAmount, Integer pointsUsed, BigDecimal discountAmount,
                             Integer pointsEarned, String refundReason, LocalDateTime createdAt, List<Item> items) {
            this(orderId, userId, paymentMethod, status, totalAmount, pointsUsed, discountAmount, pointsEarned, refundReason, null, createdAt, items);
        }

        // Each line item in the returned receipt
        public record Item(
                Long orderItemId,
                Long productId,
                String productName,
                BigDecimal price,
                Long quantity,
                BigDecimal subTotal,
                Long merchantId,
                String itemStatus,
                String refundReason,
                LocalDateTime deliveredAt
        ) {
            public Item(Long productId, String productName, BigDecimal price, Long quantity, BigDecimal subTotal) {
                this(null, productId, productName, price, quantity, subTotal, null, null, null, null);
            }

            public Item(Long orderItemId, Long productId, String productName, BigDecimal price, Long quantity,
                        BigDecimal subTotal, Long merchantId, String itemStatus, String refundReason) {
                this(orderItemId, productId, productName, price, quantity, subTotal, merchantId, itemStatus, refundReason, null);
            }
        }

}
