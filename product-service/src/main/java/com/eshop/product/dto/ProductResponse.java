package com.eshop.product.dto;

import com.eshop.product.entity.Product;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ProductResponse(
        Long id,
        String name,
        String description,
        String category,
        BigDecimal price,
        Integer stockQuantity,
        Long merchantId,
        String imageUrl,
        LocalDateTime createdAt
) {
    public ProductResponse(Long id, String name, String description, String category, BigDecimal price, Integer stockQuantity, Long merchantId, LocalDateTime createdAt) {
        this(id, name, description, category, price, stockQuantity, merchantId, null, createdAt);
    }

    public static ProductResponse fromEntity(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getDescription(),
                product.getCategory(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getMerchantId(),
                product.getImageUrl(),
                product.getCreatedAt()
        );
    }
}
