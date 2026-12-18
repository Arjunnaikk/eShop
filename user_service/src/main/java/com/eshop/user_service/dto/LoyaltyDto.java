package com.eshop.user_service.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class LoyaltyDto {

    public record TransactionItem(
            Long id,
            Long orderId,
            int points,
            String reason,
            LocalDateTime createdAt
    ) {}

    public record Summary(
            Long userId,
            int loyaltyPoints,
            int lifetimePoints,
            String tier,
            double multiplier,
            boolean profileBonusAwarded,
            boolean firstOrderBonusAwarded,
            List<TransactionItem> transactions
    ) {}

    public record RedeemRequest(
            Long orderId,
            BigDecimal orderAmount
    ) {}

    public record RedeemResponse(
            int pointsRedeemed,
            BigDecimal discountAmount,
            int remainingPoints
    ) {}

    public record AwardOrderRequest(
            Long orderId,
            BigDecimal orderAmount
    ) {}

    public record AwardOrderResponse(
            int pointsEarned,
            int totalPoints,
            String tier
    ) {}

    public record ReverseRequest(
            Long orderId,
            int pointsToRefund,
            int pointsToDeduct,
            String reason
    ) {}
}
