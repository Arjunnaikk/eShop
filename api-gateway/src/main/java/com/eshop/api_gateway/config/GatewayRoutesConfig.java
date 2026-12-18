package com.eshop.api_gateway.config;

import com.eshop.api_gateway.filter.AuthenticationFilter;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class GatewayRoutesConfig {

    private final AuthenticationFilter authenticationFilter;

    public GatewayRoutesConfig(AuthenticationFilter authenticationFilter) {
        this.authenticationFilter = authenticationFilter;
    }

    @Bean
    public RouteLocator customRoutes(RouteLocatorBuilder builder) {
        return builder.routes()

                // 1. User Service (Port 8081) - Public
                .route("user-service", r -> r
                        .path("/api/users/**")
                        .uri("http://localhost:8081"))

                // 2. Product Service (Port 8082) - Authenticated
                .route("product-service", r -> r
                        .path("/api/products/**")
                        .filters(f -> f.filter(authenticationFilter.apply(new AuthenticationFilter.Config())))
                        .uri("http://localhost:8082"))

                // 3. Cart Service (Port 8083) - Authenticated
                .route("cart-service", r -> r
                        .path("/api/cart/**")
                        .filters(f -> f.filter(authenticationFilter.apply(new AuthenticationFilter.Config())))
                        .uri("http://localhost:8083"))

                // 4. Order Service (Port 8084) - Authenticated
                .route("order-service", r -> r
                        .path("/api/orders/**")
                        .filters(f -> f.filter(authenticationFilter.apply(new AuthenticationFilter.Config())))
                        .uri("http://localhost:8084"))

                // 5. Payment Service (Port 8085) - Authenticated
                .route("payment-service", r -> r
                        .path("/api/payments/**")
                        .filters(f -> f.filter(authenticationFilter.apply(new AuthenticationFilter.Config())))
                        .uri("http://localhost:8085"))

                // 6. User Service Docs
                .route("user-service-docs", r -> r
                        .path("/user-service/v3/api-docs", "/user-service/v3/api-docs/**")
                        .filters(f -> f.setPath("/v3/api-docs"))
                        .uri("http://localhost:8081"))

                // 7. Product Service Docs
                .route("product-service-docs", r -> r
                        .path("/product-service/v3/api-docs", "/product-service/v3/api-docs/**")
                        .filters(f -> f.setPath("/v3/api-docs"))
                        .uri("http://localhost:8082"))

                // 8. Cart Service Docs
                .route("cart-service-docs", r -> r
                        .path("/cart-service/v3/api-docs", "/cart-service/v3/api-docs/**")
                        .filters(f -> f.setPath("/v3/api-docs"))
                        .uri("http://localhost:8083"))

                // 9. Order Service Docs
                .route("order-service-docs", r -> r
                        .path("/order-service/v3/api-docs", "/order-service/v3/api-docs/**")
                        .filters(f -> f.setPath("/v3/api-docs"))
                        .uri("http://localhost:8084"))

                // 10. Payment Service Docs
                .route("payment-service-docs", r -> r
                        .path("/payment-service/v3/api-docs", "/payment-service/v3/api-docs/**")
                        .filters(f -> f.setPath("/v3/api-docs"))
                        .uri("http://localhost:8085"))

                .build();
    }
}
