package com.eshop.product.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;
import java.util.List;

public class ProductReviewDto {

    public record CreateRequest(
            @NotNull(message = "Rating is required")
            @Min(value = 1, message = "Rating must be between 1 and 5")
            @Max(value = 5, message = "Rating must be between 1 and 5")
            Integer rating,

            @NotBlank(message = "Review comment is required")
            String comment,

            String userName
    ) {}

    public record ReviewItem(
            Long id,
            Long productId,
            Long userId,
            String userName,
            Integer rating,
            String comment,
            LocalDateTime createdAt
    ) {}

    public record SummaryResponse(
            Long productId,
            double averageRating,
            int reviewCount,
            List<ReviewItem> reviews
    ) {}
}
