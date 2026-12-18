package com.eshop.user_service.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "user")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long userId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    @Email
    private String email;

    @Column
    private String password;

    @Enumerated(EnumType.STRING)
    @Column
    private Role role = Role.CUSTOMER;

    @Column(length = 20)
    private String phoneNumber;

    @Column(columnDefinition = "TEXT")
    private String address;

    @Column(name = "loyalty_points")
    private Integer loyaltyPoints = 0;

    @Column(name = "lifetime_points")
    private Integer lifetimePoints = 0;

    @Column(name = "profile_bonus_awarded")
    private Boolean profileBonusAwarded = false;

    @Column(name = "first_order_bonus_awarded")
    private Boolean firstOrderBonusAwarded = false;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.loyaltyPoints == null) this.loyaltyPoints = 0;
        if (this.lifetimePoints == null) this.lifetimePoints = 0;
        if (this.profileBonusAwarded == null) this.profileBonusAwarded = false;
        if (this.firstOrderBonusAwarded == null) this.firstOrderBonusAwarded = false;
    }
}
