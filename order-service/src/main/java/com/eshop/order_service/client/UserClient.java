package com.eshop.order_service.client;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;

@Component
@Slf4j
public class UserClient {

    private final RestClient restClient;

    public UserClient(@Value("${services.user-service.url:http://localhost:8081}") String userServiceUrl) {
        this.restClient = RestClient.builder()
                .baseUrl(userServiceUrl)
                .build();
    }

    public record RedeemRequest(Long orderId, BigDecimal orderAmount) {}
    public record RedeemResponse(int pointsRedeemed, BigDecimal discountAmount, int remainingPoints) {}
    public record AwardOrderRequest(Long orderId, BigDecimal orderAmount) {}
    public record AwardOrderResponse(int pointsEarned, int totalPoints, String tier) {}
    public record ReverseRequest(Long orderId, int pointsToRefund, int pointsToDeduct, String reason) {}

    public RedeemResponse redeemPoints(Long userId, Long orderId, BigDecimal orderAmount) {
        try {
            return restClient.post()
                    .uri("/api/users/{id}/loyalty/redeem", userId)
                    .body(new RedeemRequest(orderId, orderAmount))
                    .retrieve()
                    .body(RedeemResponse.class);
        } catch (Exception e) {
            log.warn("Failed to redeem loyalty points for user #{}: {}", userId, e.getMessage());
            return new RedeemResponse(0, BigDecimal.ZERO, 0);
        }
    }

    public AwardOrderResponse awardOrderPoints(Long userId, Long orderId, BigDecimal orderAmount) {
        try {
            return restClient.post()
                    .uri("/api/users/{id}/loyalty/award-order", userId)
                    .body(new AwardOrderRequest(orderId, orderAmount))
                    .retrieve()
                    .body(AwardOrderResponse.class);
        } catch (Exception e) {
            log.warn("Failed to award loyalty points for order #{}: {}", orderId, e.getMessage());
            return new AwardOrderResponse(0, 0, "MEMBER");
        }
    }

    public void reverseOrderPoints(Long userId, Long orderId, int pointsToRefund, int pointsToDeduct, String reason) {
        if (pointsToRefund <= 0 && pointsToDeduct <= 0) {
            return;
        }
        try {
            restClient.post()
                    .uri("/api/users/{id}/loyalty/reverse", userId)
                    .body(new ReverseRequest(orderId, pointsToRefund, pointsToDeduct, reason))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            log.warn("Failed to reverse loyalty points for order #{}: {}", orderId, e.getMessage());
        }
    }
}
