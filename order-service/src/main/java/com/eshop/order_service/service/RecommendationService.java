package com.eshop.order_service.service;

import com.eshop.order_service.dto.RecommendationDto;
import com.eshop.order_service.entity.Order;
import com.eshop.order_service.entity.OrderItem;
import com.eshop.order_service.repository.OrderItemRepository;
import com.eshop.order_service.repository.OrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class RecommendationService {

    private static final int MIN_CO_OCCURRENCE = 2;

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;

    public RecommendationService(OrderRepository orderRepository, OrderItemRepository orderItemRepository) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
    }

    @Transactional(readOnly = true)
    public List<RecommendationDto> getRecommendationsForUser(Long userId, int limit) {
        BasketData data = loadBasketData();
        if (data.baskets.isEmpty()) {
            return List.of();
        }

        Set<Long> userPurchasedIds = new HashSet<>();
        if (userId != null) {
            for (Order order : data.validOrders) {
                if (userId.equals(order.getUserId())) {
                    Set<Long> items = data.baskets.getOrDefault(order.getOrderId(), Set.of());
                    userPurchasedIds.addAll(items);
                }
            }
        }

        List<RecommendationDto> results = new ArrayList<>();
        Set<Long> alreadyIncluded = new HashSet<>(userPurchasedIds);

        // 1. Association rule matches from user's past purchases
        if (!userPurchasedIds.isEmpty()) {
            List<RecommendationDto> associated = mineAssociations(data, userPurchasedIds, alreadyIncluded, limit);
            for (RecommendationDto rec : associated) {
                results.add(rec);
                alreadyIncluded.add(rec.productId());
            }
        }

        // 2. Supplement with popular / trending products if needed
        if (results.size() < limit) {
            List<Map.Entry<Long, Integer>> popular = data.productCounts.entrySet().stream()
                    .filter(e -> !alreadyIncluded.contains(e.getKey()))
                    .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                    .toList();

            for (Map.Entry<Long, Integer> entry : popular) {
                if (results.size() >= limit) break;
                Long pid = entry.getKey();
                ProductMeta meta = data.productMeta.get(pid);
                if (meta != null) {
                    double support = (double) entry.getValue() / data.baskets.size();
                    results.add(new RecommendationDto(
                            pid,
                            meta.name,
                            meta.price,
                            round2(support),
                            1.0,
                            entry.getValue(),
                            userPurchasedIds.isEmpty() ? "Trending pick" : "Popular with shoppers"
                    ));
                    alreadyIncluded.add(pid);
                }
            }
        }

        return results;
    }

    @Transactional(readOnly = true)
    public List<RecommendationDto> getFrequentlyBoughtTogether(List<Long> seedProductIds, int limit) {
        if (seedProductIds == null || seedProductIds.isEmpty()) {
            return List.of();
        }
        BasketData data = loadBasketData();
        if (data.baskets.isEmpty()) {
            return List.of();
        }

        Set<Long> seeds = new HashSet<>(seedProductIds);
        return mineAssociations(data, seeds, seeds, limit);
    }

    private List<RecommendationDto> mineAssociations(
            BasketData data,
            Set<Long> seedIds,
            Set<Long> excludeIds,
            int limit) {

        int totalBaskets = data.baskets.size();
        if (totalBaskets == 0) {
            return List.of();
        }

        // Count co-occurrences (A -> B) across all valid order baskets
        Map<Long, Integer> coCounts = new HashMap<>();
        int seedBasketCount = 0;

        for (Set<Long> basket : data.baskets.values()) {
            boolean containsSeed = false;
            for (Long s : seedIds) {
                if (basket.contains(s)) {
                    containsSeed = true;
                    break;
                }
            }
            if (!containsSeed) continue;

            seedBasketCount++;
            for (Long candidate : basket) {
                if (!excludeIds.contains(candidate)) {
                    coCounts.merge(candidate, 1, Integer::sum);
                }
            }
        }

        if (seedBasketCount == 0 || coCounts.isEmpty()) {
            return List.of();
        }

        final int denominator = seedBasketCount;
        List<ScoredCandidate> scored = new ArrayList<>();

        for (Map.Entry<Long, Integer> entry : coCounts.entrySet()) {
            Long candidateId = entry.getKey();
            int coCount = entry.getValue();
            if (coCount < MIN_CO_OCCURRENCE) {
                continue;
            }
            int candidateTotalCount = data.productCounts.getOrDefault(candidateId, coCount);

            // Association Rule Metrics:
            // Confidence(Seed -> Candidate) = P(Candidate | Seed)
            double confidence = (double) coCount / denominator;
            // Support(Candidate) = P(Candidate)
            double candidateSupport = (double) candidateTotalCount / totalBaskets;
            // Lift(Seed -> Candidate) = Confidence / Support(Candidate)
            double lift = candidateSupport > 0 ? (confidence / candidateSupport) : 1.0;

            double score = confidence * Math.max(1.0, lift);
            scored.add(new ScoredCandidate(candidateId, coCount, confidence, lift, score));
        }

        scored.sort((a, b) -> {
            int cmp = Double.compare(b.score, a.score);
            if (cmp != 0) return cmp;
            return Integer.compare(b.coCount, a.coCount);
        });

        List<RecommendationDto> out = new ArrayList<>();
        for (ScoredCandidate sc : scored) {
            if (out.size() >= limit) break;
            ProductMeta meta = data.productMeta.get(sc.productId);
            if (meta == null) continue;
            int pct = Math.min(99, Math.max(1, (int) Math.round(sc.confidence * 100)));
            String reason = "Frequently bought together (" + pct + "% match)";
            out.add(new RecommendationDto(
                    sc.productId,
                    meta.name,
                    meta.price,
                    round2(sc.confidence),
                    round2(sc.lift),
                    sc.coCount,
                    reason
            ));
        }
        return out;
    }

    private BasketData loadBasketData() {
        List<Order> allOrders = orderRepository.findAll();
        List<Order> validOrders = allOrders.stream()
                .filter(o -> !"CANCELLED".equalsIgnoreCase(o.getStatus()) && !"FAILED".equalsIgnoreCase(o.getStatus()))
                .toList();

        Set<Long> validOrderIds = validOrders.stream()
                .map(Order::getOrderId)
                .collect(Collectors.toSet());

        List<OrderItem> allItems = orderItemRepository.findAll();

        Map<Long, Set<Long>> baskets = new HashMap<>();
        Map<Long, Integer> productCounts = new HashMap<>();
        Map<Long, ProductMeta> productMeta = new HashMap<>();

        for (OrderItem item : allItems) {
            if (!validOrderIds.contains(item.getOrderId())) continue;
            baskets.computeIfAbsent(item.getOrderId(), k -> new HashSet<>()).add(item.getProductId());
            productMeta.putIfAbsent(item.getProductId(), new ProductMeta(item.getProductName(), item.getPrice()));
        }

        for (Set<Long> basket : baskets.values()) {
            for (Long pid : basket) {
                productCounts.merge(pid, 1, Integer::sum);
            }
        }

        return new BasketData(validOrders, baskets, productCounts, productMeta);
    }

    private double round2(double val) {
        return Math.round(val * 100.0) / 100.0;
    }

    private record ProductMeta(String name, BigDecimal price) {}
    private record ScoredCandidate(Long productId, int coCount, double confidence, double lift, double score) {}
    private record BasketData(
            List<Order> validOrders,
            Map<Long, Set<Long>> baskets,
            Map<Long, Integer> productCounts,
            Map<Long, ProductMeta> productMeta
    ) {}
}
