package com.eshop.cart.client;

import com.eshop.cart.exception.BadRequestException;
import com.eshop.cart.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class ProductClient {

    private final RestClient restClient;

    public ProductClient(@Value("${services.product-service.url:http://localhost:8082}") String productServiceUrl) {
        this.restClient = RestClient.builder()
                .baseUrl(productServiceUrl)
                .build();
    }

    public ProductDto getProductById(Long productId) {
        try {
            return restClient.get()
                    .uri("/api/products/{id}", productId)
                    .retrieve()
                    .onStatus(status -> status.value() == 404, (request, response) -> {
                        throw new ResourceNotFoundException("Product not found with id: " + productId);
                    })
                    .onStatus(HttpStatusCode::isError, (request, response) -> {
                        throw new BadRequestException("Product Service returned error: " + response.getStatusCode());
                    })
                    .body(ProductDto.class);
        } catch (ResourceNotFoundException | BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Could not connect to Product Service at port 8082: " + e.getMessage());
        }
    }
}
