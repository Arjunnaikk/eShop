package com.eshop.order_service.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class OrderRequest {

    public record PlaceOrder(

            @NotNull(message = "Payment method is required")
            String paymentMethod,

            Boolean useLoyaltyPoints

    ) {
        public PlaceOrder(String paymentMethod) {
            this(paymentMethod, false);
        }
    }

    public record UpdateStatus(
            @NotBlank(message = "Status is required")
            String status
    ) {}

    public record RefundRequest(
            @NotBlank(message = "Refund reason is required")
            String reason
    ) {}

}
