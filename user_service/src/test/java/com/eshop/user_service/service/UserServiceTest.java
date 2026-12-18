package com.eshop.user_service.service;

import com.eshop.user_service.dto.UserRequest;
import com.eshop.user_service.dto.UserResponse;
import com.eshop.user_service.entity.Role;
import com.eshop.user_service.entity.User;
import com.eshop.user_service.exception.BadRequestException;
import com.eshop.user_service.exception.ConflictException;
import com.eshop.user_service.repository.UserRepository;
import com.eshop.user_service.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtUtil jwtUtil;

    @InjectMocks UserService userService;

    // 1. Password matches -> returns token
    @Test
    void login_WhenPasswordMatches() {
        User user = new User();
        user.setEmail("test@test.com");
        user.setPassword("hashedPass");
        user.setRole(Role.CUSTOMER);

        when(userRepository.findByEmail("test@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("123456", "hashedPass")).thenReturn(true);
        when(jwtUtil.generateToken(any(), any(), any())).thenReturn("dummy-token");

        UserResponse.Auth result = userService.login(new UserRequest.Login("test@test.com", "123456"));

        assertEquals("dummy-token", result.token());
    }

    // 2. Password doesn't match -> throws error
    @Test
    void login_WhenPasswordDoesNotMatch() {
        User user = new User();
        user.setEmail("test@test.com");
        user.setPassword("hashedPass");

        when(userRepository.findByEmail("test@test.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongPass", "hashedPass")).thenReturn(false);

        assertThrows(BadRequestException.class, 
            () -> userService.login(new UserRequest.Login("test@tes t.com", "wrongPass")));
    }

    // 3. Duplicate email on register -> throws error
    @Test
    void register_DuplicateEmail() {
        when(userRepository.existsByEmail("test@test.com")).thenReturn(true);

        UserRequest.Register req = new UserRequest.Register("User", "test@test.com", "123456", Role.CUSTOMER);

        assertThrows(ConflictException.class, () -> userService.register(req));
    }
}
