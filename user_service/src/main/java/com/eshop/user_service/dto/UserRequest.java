package com.eshop.user_service.dto;

import com.eshop.user_service.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class UserRequest {

    public record Register(
            @NotBlank(message = "Name is required")
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Invalid email format")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 6, message = "Password must be at least 6 characters")
            String password,

            Role role,

            String phoneNumber,

            String address
    ) {
        public Register(String name, String email, String password, Role role) {
            this(name, email, password, role, null, null);
        }
    }

    public record Login(
            @NotBlank(message = "Email is required")
            @Email(message = "Invalid email format")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 6, message = "Password must be at least 6 characters")
            String password
    ) {}

    public record UpdateProfile(
            String name,
            String phoneNumber,
            String address
    ) {}
}
