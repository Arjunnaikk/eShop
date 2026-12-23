package com.eshop.order_service.client;

import com.eshop.order_service.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;

@Component
public class PaymentClient {

    private final RestClient restClient;

    public PaymentClient(@Value("${services.payment-service.url:http://localhost:8085}") String paymentServiceUrl) {
        this.restClient = RestClient.builder()
                .baseUrl(paymentServiceUrl)
                .build();
    }

    public void refundOrderPayment(Long orderId, String reason) {
        refundOrderPayment(orderId, null, reason);
    }

    public void refundOrderPayment(Long orderId, BigDecimal amount, String reason) {
        try {
            restClient.post()
                    .uri("/api/payments/refund/{orderId}", orderId)
                    .body(new RefundPayload(amount, reason))
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (request, response) -> {
                        throw new BadRequestException("Payment refund failed for order #" + orderId);
                    })
                    .toBodilessEntity();
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Could not connect to Payment Service at port 8085: " + e.getMessage());
        }
    }

    public record RefundPayload(BigDecimal amount, String reason) {}
}
