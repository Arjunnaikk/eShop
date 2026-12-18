package com.eshop.user_service.controller;

import com.eshop.user_service.dto.LoyaltyDto;
import com.eshop.user_service.dto.UserRequest;
import com.eshop.user_service.dto.UserResponse;
import com.eshop.user_service.exception.ConflictException;
import com.eshop.user_service.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @PostMapping("/register")
    public ResponseEntity<UserResponse.Auth> register(@Valid @RequestBody UserRequest.Register request) throws ConflictException {
        UserResponse.Auth response = userService.register(request);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<UserResponse.Auth> login(@Valid @RequestBody UserRequest.Login request) {
        UserResponse.Auth response = userService.login(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserResponse.Profile> getUserProfile(@PathVariable Long id) {
        return ResponseEntity.ok(userService.getUserProfile(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserResponse.Profile> updateProfile(
            @PathVariable Long id,
            @RequestBody UserRequest.UpdateProfile request) {
        return ResponseEntity.ok(userService.updateUserProfile(id, request));
    }

    @GetMapping("/{id}/loyalty")
    public ResponseEntity<LoyaltyDto.Summary> getLoyaltySummary(@PathVariable Long id) {
        return ResponseEntity.ok(userService.getLoyaltySummary(id));
    }

    @PostMapping("/{id}/loyalty/redeem")
    public ResponseEntity<LoyaltyDto.RedeemResponse> redeemPoints(
            @PathVariable Long id,
            @RequestBody LoyaltyDto.RedeemRequest request) {
        return ResponseEntity.ok(userService.redeemPoints(id, request));
    }

    @PostMapping("/{id}/loyalty/award-order")
    public ResponseEntity<LoyaltyDto.AwardOrderResponse> awardOrderPoints(
            @PathVariable Long id,
            @RequestBody LoyaltyDto.AwardOrderRequest request) {
        return ResponseEntity.ok(userService.awardOrderPoints(id, request));
    }

    @PostMapping("/{id}/loyalty/reverse")
    public ResponseEntity<Void> reverseOrderPoints(
            @PathVariable Long id,
            @RequestBody LoyaltyDto.ReverseRequest request) {
        userService.reverseOrderPoints(id, request);
        return ResponseEntity.ok().build();
    }
}
