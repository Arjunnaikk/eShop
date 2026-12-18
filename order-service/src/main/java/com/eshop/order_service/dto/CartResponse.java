package com.eshop.order_service.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartResponse(
        Long cartId,
        Long userId,
        List<Item> items,
        int totalItemsCount,
        BigDecimal totalAmount
) {
    public record Item(
            Long cartItemId,
            Long productId,
            String productName,
            BigDecimal unitPrice,
            Long quantity,
            BigDecimal subTotal
    ) {}
}