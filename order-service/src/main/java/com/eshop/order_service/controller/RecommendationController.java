package com.eshop.order_service.controller;

import com.eshop.order_service.dto.RecommendationDto;
import com.eshop.order_service.service.RecommendationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/orders/recommendations")
@Tag(name = "Recommendation API", description = "Association-rule (Market Basket) & personalized product recommendations")
public class RecommendationController {

    private final RecommendationService recommendationService;

    public RecommendationController(RecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @GetMapping("/for-user")
    @Operation(summary = "Get personalized recommendations for the current user (or trending picks for guests)")
    public ResponseEntity<List<RecommendationDto>> getForUser(
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestParam(defaultValue = "6") int limit) {
        int safeLimit = Math.min(Math.max(1, limit), 20);
        return ResponseEntity.ok(recommendationService.getRecommendationsForUser(xUserId, safeLimit));
    }

    @GetMapping("/frequently-bought-together")
    @Operation(summary = "Get associated products using Market Basket Confidence & Lift")
    public ResponseEntity<List<RecommendationDto>> getFrequentlyBoughtTogether(
            @RequestParam String productIds,
            @RequestParam(defaultValue = "4") int limit) {
        List<Long> ids = Arrays.stream(productIds.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(Long::valueOf)
                .toList();
        int safeLimit = Math.min(Math.max(1, limit), 12);
        return ResponseEntity.ok(recommendationService.getFrequentlyBoughtTogether(ids, safeLimit));
    }
}
