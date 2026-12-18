package com.eshop.cart.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartResponse(
        Long cartId,
        Long userId,
        List<Item> items,
        int totalItemsCount,
        BigDecimal totalAmount
) {
    public static CartResponse of(Long cartId, Long userId, List<Item> items) {
        int totalItemsCount = items.stream().mapToInt(Item::quantity).sum();
        BigDecimal totalAmount = items.stream()
                .map(Item::subTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new CartResponse(cartId, userId, items, totalItemsCount, totalAmount);
    }

    // Line item nested inside the response
    public record Item(
            Long cartItemId,
            Long productId,
            String productName,
            BigDecimal unitPrice,
            Integer quantity,
            BigDecimal subTotal
    ) {
        public static Item of(Long cartItemId, Long productId, String productName, BigDecimal unitPrice, Integer quantity) {
            BigDecimal price = unitPrice != null ? unitPrice : BigDecimal.ZERO;
            BigDecimal subTotal = price.multiply(BigDecimal.valueOf(quantity));
            return new Item(cartItemId, productId, productName, price, quantity, subTotal);
        }
    }
}
