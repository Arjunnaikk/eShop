package com.eshop.cart.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ProductDto(
        Long id,
        String name,
        String description,
        String category,
        BigDecimal price,
        Integer stockQuantity,
        Long merchantId,
        String imageUrl
) {}
