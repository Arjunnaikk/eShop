package com.eshop.api_gateway.filter;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.test.util.ReflectionTestUtils;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;

import static org.junit.jupiter.api.Assertions.*;

class RateLimitFilterTest {

    private RateLimitFilter filter;
    private final GatewayFilterChain passThroughChain = exchange -> Mono.empty();

    @BeforeEach
    void setUp() {
        filter = new RateLimitFilter();
        ReflectionTestUtils.setField(filter, "enabled", true);
        ReflectionTestUtils.setField(filter, "generalCapacity", 5);
        ReflectionTestUtils.setField(filter, "generalRefillSeconds", 60);
        ReflectionTestUtils.setField(filter, "strictCapacity", 2);
        ReflectionTestUtils.setField(filter, "strictRefillSeconds", 60);
    }

    @Test
    void allowsRequestsWithinGeneralLimit() {
        for (int i = 0; i < 5; i++) {
            MockServerWebExchange exchange = MockServerWebExchange.from(
                    MockServerHttpRequest.get("/api/products")
                            .remoteAddress(new InetSocketAddress("10.0.0.1", 12345))
                            .build()
            );
            filter.filter(exchange, passThroughChain).block();
            assertNull(exchange.getResponse().getStatusCode());
            assertEquals("5", exchange.getResponse().getHeaders().getFirst("X-RateLimit-Limit"));
            assertEquals(String.valueOf(4 - i), exchange.getResponse().getHeaders().getFirst("X-RateLimit-Remaining"));
        }
    }

    @Test
    void blocksRequestsExceedingStrictLimitWith429() {
        for (int i = 0; i < 2; i++) {
            MockServerWebExchange allowed = MockServerWebExchange.from(
                    MockServerHttpRequest.post("/api/users/login")
                            .remoteAddress(new InetSocketAddress("10.0.0.2", 12345))
                            .build()
            );
            filter.filter(allowed, passThroughChain).block();
            assertNull(allowed.getResponse().getStatusCode());
        }

        MockServerWebExchange blocked = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/users/login")
                        .remoteAddress(new InetSocketAddress("10.0.0.2", 12345))
                        .build()
        );
        filter.filter(blocked, passThroughChain).block();

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, blocked.getResponse().getStatusCode());
        assertEquals("0", blocked.getResponse().getHeaders().getFirst("X-RateLimit-Remaining"));
        assertNotNull(blocked.getResponse().getHeaders().getFirst("Retry-After"));
    }

    @Test
    void isolatesBucketsByClientIp() {
        for (int i = 0; i < 2; i++) {
            MockServerWebExchange ip1 = MockServerWebExchange.from(
                    MockServerHttpRequest.post("/api/orders")
                            .remoteAddress(new InetSocketAddress("192.168.1.10", 5000))
                            .build()
            );
            filter.filter(ip1, passThroughChain).block();
        }

        MockServerWebExchange ip2 = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/orders")
                        .remoteAddress(new InetSocketAddress("192.168.1.11", 5000))
                        .build()
        );
        filter.filter(ip2, passThroughChain).block();
        assertNull(ip2.getResponse().getStatusCode());
        assertEquals("1", ip2.getResponse().getHeaders().getFirst("X-RateLimit-Remaining"));
    }
}
