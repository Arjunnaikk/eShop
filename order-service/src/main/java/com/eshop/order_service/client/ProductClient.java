package com.eshop.order_service.client;

import com.eshop.order_service.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class ProductClient {

    private final RestClient restClient;

    public ProductClient(@Value("${services.product-service.url:http://localhost:8082}") String productServiceUrl) {
        this.restClient = RestClient
                .builder()
                .baseUrl(productServiceUrl)
                .build();
    }

    public void deductStock(Long productId, Long quantity) {
        try {
            restClient.post()
                    .uri("/api/products/{id}/deduct-stock?quantity={qty}", productId, quantity)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (request, response) -> {
                        throw new BadRequestException("Product #" + productId + " is out of stock or does not exist!");
                    })
                    .toBodilessEntity();
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Could not connect to Product Service at port 8082: " + e.getMessage());
        }
    }

    public void restoreStock(Long productId, Long quantity) {
        try {
            restClient.post()
                    .uri("/api/products/{id}/restore-stock?quantity={qty}", productId, quantity)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (request, response) -> {
                        throw new BadRequestException("Could not restore stock for product #" + productId);
                    })
                    .toBodilessEntity();
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Could not connect to Product Service at port 8082: " + e.getMessage());
        }
    }

    public ProductDetails getProductById(Long productId) {
        try {
            return restClient.get()
                    .uri("/api/products/{id}", productId)
                    .retrieve()
                    .body(ProductDetails.class);
        } catch (Exception e) {
            return null;
        }
    }

    public record ProductDetails(Long id, String name, Long merchantId) {}

}
