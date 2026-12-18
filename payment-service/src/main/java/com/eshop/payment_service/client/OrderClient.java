package com.eshop.payment_service.client;

import com.eshop.payment_service.dto.OrderDetailsDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class OrderClient {

    private final RestClient restClient;

    public OrderClient(@Value("${services.order-service.url:http://localhost:8084}") String orderServiceUrl) {
        this.restClient = RestClient.builder()
                .baseUrl(orderServiceUrl)
                .build();
    }

    public OrderDetailsDto getOrderById(Long orderId) {
        try {
            return restClient.get()
                    .uri("/api/orders/{id}", orderId)
                    .retrieve()
                    .body(OrderDetailsDto.class);
        } catch (Exception e) {
            throw new RuntimeException("Could not retrieve Order #" + orderId + " from Order Service: " + e.getMessage());
        }
    }

    public void confirmOrder(Long orderId) {
        try {
            restClient.put()
                    .uri("/api/orders/{id}/confirm", orderId)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            throw new RuntimeException("Could not confirm order #" + orderId + " in Order Service: " + e.getMessage());
        }
    }

    public void failOrder(Long orderId) {
        try {
            restClient.put()
                    .uri("/api/orders/{id}/fail", orderId)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            // log error if order service is temporarily unreachable
        }
    }
}