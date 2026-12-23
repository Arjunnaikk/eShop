package com.eshop.api_gateway.filter;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.factory.AbstractGatewayFilterFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;

@Component
public class AuthenticationFilter extends AbstractGatewayFilterFactory<AuthenticationFilter.Config> {

    @Autowired
    private JwtUtil jwtUtil;

    // Public endpoints that don't need a token
    private static final List<String> OPEN_ENDPOINTS = List.of(
            "/api/users/register",
            "/api/users/login",
            "/api/payments/webhook",
            "/eureka",
            "/v3/api-docs",
            "/swagger-ui"
    );

    public AuthenticationFilter() {
        super(Config.class);
    }

    @Override
    public String name() {
        return "AuthenticationFilter";
    }

    public static class Config {}

    @Override
    public GatewayFilter apply(Config config) {
        return (exchange, chain) -> {
            ServerHttpRequest request = exchange.getRequest();
            String path = request.getURI().getPath();
            HttpMethod method = request.getMethod();


            // Allow public endpoints (login, register, eureka)
            if (OPEN_ENDPOINTS.stream().anyMatch(path::contains)) {
                return chain.filter(exchange);
            }

            // Allow public product browsing (GET /api/products)
            if (path.startsWith("/api/products") && HttpMethod.GET.equals(method)) {
                return chain.filter(exchange);
            }

            // Allow public recommendations (GET /api/orders/recommendations/**), forwarding userId if logged in
            if (path.startsWith("/api/orders/recommendations") && HttpMethod.GET.equals(method)) {
                String optAuth = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
                if (optAuth != null && optAuth.startsWith("Bearer ")) {
                    String optToken = optAuth.substring(7);
                    if (jwtUtil.validateToken(optToken)) {
                        ServerHttpRequest authedReq = request.mutate()
                                .header("X-User-Id", String.valueOf(jwtUtil.extractUserId(optToken)))
                                .header("X-User-Role", jwtUtil.extractRole(optToken))
                                .build();
                        return chain.filter(exchange.mutate().request(authedReq).build());
                    }
                }
                return chain.filter(exchange);
            }

            // For protected endpoints, check the Bearer token directly
            String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                return onError(exchange, HttpStatus.UNAUTHORIZED);
            }

            String token = authHeader.substring(7);

            // Validate token
            if (!jwtUtil.validateToken(token)) {
                return onError(exchange, HttpStatus.UNAUTHORIZED);
            }

            String role = jwtUtil.extractRole(token);
            Long userId = jwtUtil.extractUserId(token);

            // MERCHANT-ONLY CHECK: Adding/updating products requires MERCHANT role (customers may still POST reviews)
            if (path.startsWith("/api/products") && !path.endsWith("/reviews") &&
                    (HttpMethod.POST.equals(method) || HttpMethod.PUT.equals(method) || HttpMethod.DELETE.equals(method))) {

                if (!"MERCHANT".equalsIgnoreCase(role)) {
                    // Customers receive 403 FORBIDDEN if they try to add/edit products
                    return onError(exchange, HttpStatus.FORBIDDEN);
                }
            }

            // MERCHANT-ONLY CHECK: Updating order/item delivery status, approving refunds, or viewing merchant orders
            if ((path.startsWith("/api/orders/merchant") && HttpMethod.GET.equals(method))
                    || (path.matches("^/api/orders/\\d+(/items/\\d+)?/(status|refund/approve)$") && HttpMethod.PUT.equals(method))) {
                if (!"MERCHANT".equalsIgnoreCase(role)) {
                    return onError(exchange, HttpStatus.FORBIDDEN);
                }
            }

            // Forward verified userId and role as headers to downstream microservices
            ServerHttpRequest modifiedRequest = request.mutate()
                    .header("X-User-Id", String.valueOf(userId))
                    .header("X-User-Role", role)
                    .build();

            return chain.filter(exchange.mutate().request(modifiedRequest).build());
        };
    }

    private Mono<Void> onError(ServerWebExchange exchange, HttpStatus httpStatus) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(httpStatus);
        return response.setComplete();
    }
}