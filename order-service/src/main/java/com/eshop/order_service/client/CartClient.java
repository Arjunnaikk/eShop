package com.eshop.order_service.client;

import com.eshop.order_service.dto.CartResponse;
import com.eshop.order_service.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class CartClient {

    private final RestClient restClient;

    public CartClient(@Value("${services.cart-service.url:http://localhost:8083}") String cartServiceUrl) {
        this.restClient = RestClient.builder()
                .baseUrl(cartServiceUrl)
                .build();
    }

    public CartResponse getCart(Long userId) {
        try {
            return restClient.get()
                    .uri("/api/cart?userId={userId}", userId)
                    .header("X-User-Id", String.valueOf(userId))
                    .retrieve()
                    .body(CartResponse.class);
        } catch (Exception e) {
            throw new BadRequestException("Could not connect to Cart Service at port 8083: " + e.getMessage());
        }
    }

    public void clearCart(Long userId) {
        try {
            restClient.delete()
                    .uri("/api/cart/clear?userId={userId}", userId)
                    .header("X-User-Id", String.valueOf(userId))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            System.err.println("Warning: Failed to clear cart for user " + userId + ": " + e.getMessage());
        }
    }

}
