package com.eshop.payment_service.dto;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreatePaymentOrderRequest {

    @NotNull(message = "Order ID is required")
    private Long orderId;

    // Optional: Defaults to "INR"
    private String currency;
}