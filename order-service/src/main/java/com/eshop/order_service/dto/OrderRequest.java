package com.eshop.order_service.dto;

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

}
