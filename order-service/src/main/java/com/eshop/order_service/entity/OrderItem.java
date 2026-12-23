package com.eshop.order_service.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "order_items")
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long orderItemId;

    @Column(nullable = false)
    private Long orderId;

    @Column(nullable = false)
    private Long productId;

    @Column(nullable = false, length = 150)
    private String productName;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Column(nullable = false)
    @Min(0)
    private Long quantity;

    @Column(name = "merchant_id")
    private Long merchantId;

    @Column(name = "item_status", length = 30)
    private String itemStatus;

    @Column(name = "refund_reason", length = 500)
    private String refundReason;

    @Column(name = "delivered_at")
    private LocalDateTime deliveredAt;

    public OrderItem(Long orderItemId, Long orderId, Long productId, String productName, BigDecimal price, Long quantity) {
        this(orderItemId, orderId, productId, productName, price, quantity, null, null, null, null);
    }

    public OrderItem(Long orderItemId, Long orderId, Long productId, String productName, BigDecimal price, Long quantity, Long merchantId) {
        this(orderItemId, orderId, productId, productName, price, quantity, merchantId, null, null, null);
    }

    public OrderItem(Long orderItemId, Long orderId, Long productId, String productName, BigDecimal price, Long quantity,
                     Long merchantId, String itemStatus, String refundReason) {
        this(orderItemId, orderId, productId, productName, price, quantity, merchantId, itemStatus, refundReason, null);
    }

}
