package com.eshop.order_service.service;

import com.eshop.order_service.dto.RecommendationDto;
import com.eshop.order_service.entity.Order;
import com.eshop.order_service.entity.OrderItem;
import com.eshop.order_service.repository.OrderItemRepository;
import com.eshop.order_service.repository.OrderRepository;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class RecommendationServiceTest {

    private RecommendationService createService(List<Order> orders, List<OrderItem> items) {
        OrderRepository orderRepo = (OrderRepository) Proxy.newProxyInstance(
                OrderRepository.class.getClassLoader(),
                new Class<?>[]{OrderRepository.class},
                (proxy, method, args) -> {
                    if ("findAll".equals(method.getName())) return orders;
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        OrderItemRepository itemRepo = (OrderItemRepository) Proxy.newProxyInstance(
                OrderItemRepository.class.getClassLoader(),
                new Class<?>[]{OrderItemRepository.class},
                (proxy, method, args) -> {
                    if ("findAll".equals(method.getName())) return items;
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        return new RecommendationService(orderRepo, itemRepo);
    }

    @Test
    void frequentlyBoughtTogetherRanksByConfidenceAndLift() {
        List<Order> orders = List.of(
                new Order(1L, 10L, BigDecimal.valueOf(1000), "COD", "CONFIRMED", LocalDateTime.now()),
                new Order(2L, 11L, BigDecimal.valueOf(1000), "COD", "CONFIRMED", LocalDateTime.now()),
                new Order(3L, 12L, BigDecimal.valueOf(500), "COD", "CONFIRMED", LocalDateTime.now()),
                new Order(4L, 13L, BigDecimal.valueOf(500), "COD", "CANCELLED", LocalDateTime.now())
        );

        List<OrderItem> items = List.of(
                // Basket 1: Headphones (100) + Keyboard (200)
                new OrderItem(1L, 1L, 100L, "Headphones", BigDecimal.valueOf(500), 1L),
                new OrderItem(2L, 1L, 200L, "Keyboard", BigDecimal.valueOf(500), 1L),
                // Basket 2: Headphones (100) + Keyboard (200) + Mouse (300)
                new OrderItem(3L, 2L, 100L, "Headphones", BigDecimal.valueOf(500), 1L),
                new OrderItem(4L, 2L, 200L, "Keyboard", BigDecimal.valueOf(300), 1L),
                new OrderItem(5L, 2L, 300L, "Mouse", BigDecimal.valueOf(200), 1L),
                // Basket 3: Book (400)
                new OrderItem(6L, 3L, 400L, "Book", BigDecimal.valueOf(500), 1L),
                // Cancelled Basket 4: Headphones (100) + Book (400) -> ignored
                new OrderItem(7L, 4L, 100L, "Headphones", BigDecimal.valueOf(500), 1L),
                new OrderItem(8L, 4L, 400L, "Book", BigDecimal.valueOf(500), 1L)
        );

        RecommendationService service = createService(orders, items);

        List<RecommendationDto> recs = service.getFrequentlyBoughtTogether(List.of(100L), 3);

        assertEquals(1, recs.size());
        assertEquals(200L, recs.get(0).productId()); // 2/2 = 100% confidence (coCount=2 >= MIN_CO_OCCURRENCE)
        assertEquals(1.0, recs.get(0).confidence());
        assertEquals(1.5, recs.get(0).lift());
        // Mouse (300) had coCount=1 (< 2), so it is filtered out as noise
    }

    @Test
    void getRecommendationsForUserCombinesAssociationsAndPopularFallback() {
        List<Order> orders = List.of(
                new Order(1L, 10L, BigDecimal.valueOf(500), "COD", "CONFIRMED", LocalDateTime.now()),
                new Order(2L, 11L, BigDecimal.valueOf(1000), "COD", "CONFIRMED", LocalDateTime.now()),
                new Order(3L, 12L, BigDecimal.valueOf(1000), "COD", "CONFIRMED", LocalDateTime.now()),
                new Order(4L, 13L, BigDecimal.valueOf(500), "COD", "CONFIRMED", LocalDateTime.now())
        );

        List<OrderItem> items = List.of(
                // User 10 bought 100
                new OrderItem(1L, 1L, 100L, "Headphones", BigDecimal.valueOf(500), 1L),
                // User 11 & 12 bought 100 + 200 (Strong Association 100 -> 200, coCount = 2)
                new OrderItem(2L, 2L, 100L, "Headphones", BigDecimal.valueOf(500), 1L),
                new OrderItem(3L, 2L, 200L, "Keyboard", BigDecimal.valueOf(500), 1L),
                new OrderItem(4L, 3L, 100L, "Headphones", BigDecimal.valueOf(500), 1L),
                new OrderItem(5L, 3L, 200L, "Keyboard", BigDecimal.valueOf(500), 1L),
                // User 13 bought 400 (Popular fallback)
                new OrderItem(6L, 4L, 400L, "Book", BigDecimal.valueOf(500), 1L)
        );

        RecommendationService service = createService(orders, items);
        List<RecommendationDto> recs = service.getRecommendationsForUser(10L, 4);

        assertEquals(2, recs.size());
        assertEquals(200L, recs.get(0).productId()); // Associated item first
        assertEquals(400L, recs.get(1).productId()); // Popular fallback second
    }
}
