package com.eshop.user_service.dto;

import com.eshop.user_service.entity.Role;
import com.eshop.user_service.entity.User;
import java.time.LocalDateTime;

public class UserResponse {

    // 1. Returned on successful Login or Registration (contains JWT token)
    public record Auth(
            String token,
            String type,
            Long userId,
            String name,
            String email,
            Role role,
            String phoneNumber,
            String address
    ) {
        public static Auth of(String token, Long userId, String name, String email, Role role, String phoneNumber, String address) {
            return new Auth(token, "Bearer", userId, name, email, role, phoneNumber, address);
        }

        public static Auth of(String token, Long userId, String name, String email, Role role) {
            return new Auth(token, "Bearer", userId, name, email, role, null, null);
        }
    }

    // 2. Returned for GET /api/users/{id} (Profile info, NEVER exposes password)
    public record Profile(
            Long userId,
            String name,
            String email,
            Role role,
            String phoneNumber,
            String address,
            int loyaltyPoints,
            int lifetimePoints,
            String tier,
            LocalDateTime createdAt
    ) {
        public static Profile from(User user) {
            int lp = user.getLoyaltyPoints() != null ? user.getLoyaltyPoints() : 0;
            int lt = user.getLifetimePoints() != null ? user.getLifetimePoints() : 0;
            return new Profile(
                    user.getUserId(),
                    user.getName(),
                    user.getEmail(),
                    user.getRole(),
                    user.getPhoneNumber(),
                    user.getAddress(),
                    lp,
                    lt,
                    computeTier(lt),
                    user.getCreatedAt()
            );
        }

        public static String computeTier(int lifetimePoints) {
            if (lifetimePoints >= 2000) return "GOLD";
            if (lifetimePoints >= 500) return "SILVER";
            return "MEMBER";
        }
    }
}
