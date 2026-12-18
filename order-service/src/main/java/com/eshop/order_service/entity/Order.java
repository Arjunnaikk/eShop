package com.eshop.order_service.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "orders")
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long orderId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false)
    private String paymentMethod;

    @Column(nullable = false)
    private String status;

    @Column(name = "idempotency_key", unique = true, length = 100)
    private String idempotencyKey;

    @Column(name = "points_used")
    private Integer pointsUsed = 0;

    @Column(name = "discount_amount", precision = 10, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(name = "points_earned")
    private Integer pointsEarned = 0;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public Order(Long orderId, Long userId, BigDecimal totalAmount, String paymentMethod, String status, LocalDateTime createdAt) {
        this(orderId, userId, totalAmount, paymentMethod, status, null, 0, BigDecimal.ZERO, 0, createdAt);
    }

    public Order(Long orderId, Long userId, BigDecimal totalAmount, String paymentMethod, String status, String idempotencyKey, LocalDateTime createdAt) {
        this(orderId, userId, totalAmount, paymentMethod, status, idempotencyKey, 0, BigDecimal.ZERO, 0, createdAt);
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }

}