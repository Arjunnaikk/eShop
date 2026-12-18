package com.eshop.user_service.exception;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public class ConflictException extends Throwable {
    public ConflictException(@NotBlank(message = "Email is required") @Email(message = "Invalid email format") String s) {
    }
}
