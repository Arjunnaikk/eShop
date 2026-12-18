package com.eshop.order_service.dto;

import java.math.BigDecimal;

public record RecommendationDto(
        Long productId,
        String productName,
        BigDecimal price,
        double confidence,
        double lift,
        int coOccurrenceCount,
        String reason
) {}
