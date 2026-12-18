package com.eshop.cart.controller;

import com.eshop.cart.dto.CartRequest;
import com.eshop.cart.dto.CartResponse;
import com.eshop.cart.exception.BadRequestException;
import com.eshop.cart.service.CartService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
@SecurityRequirement(name = "BearerAuth")
public class CartController {

    private final CartService cartService;

    private Long getUserId(Long xUserId, String authHeader) {
        if (xUserId != null) {
            return xUserId;
        }
        // Fallback: decode Bearer token if called on port 8083 directly
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                String token = authHeader.substring(7);
                String[] parts = token.split("\\.");
                if (parts.length >= 2) {
                    String payload = new String(java.util.Base64.getUrlDecoder().decode(parts[1]), java.nio.charset.StandardCharsets.UTF_8);
                    int uIdx = payload.indexOf("\"userId\":");
                    if (uIdx != -1) {
                        int start = uIdx + 9;
                        int end = payload.indexOf(",", start);
                        if (end == -1) end = payload.indexOf("}", start);
                        return Long.valueOf(payload.substring(start, end).replaceAll("[^0-9]", "").trim());
                    }
                }
            } catch (Exception ignored) {}
        }
        throw new BadRequestException("Unauthorized: Missing user authentication token");
    }

    @GetMapping
    @Operation(summary = "Get user cart")
    public ResponseEntity<CartResponse> getCart(
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        return ResponseEntity.ok(cartService.getCart(getUserId(xUserId, authHeader)));
    }

    @PostMapping
    @Operation(summary = "Add to cart")
    public ResponseEntity<CartResponse> addToCart(
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody CartRequest.Add req) {
        CartResponse cart = cartService.addToCart(getUserId(xUserId, authHeader), req);
        return new ResponseEntity<>(cart, HttpStatus.CREATED);
    }

    @PutMapping("/{productId}")
    @Operation(summary = "Update item quantity")
    public ResponseEntity<CartResponse> updateQuantity(
            @PathVariable Long productId,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody CartRequest.Update req) {
        CartResponse cart = cartService.updateQuantity(getUserId(xUserId, authHeader), productId, req.quantity());
        return ResponseEntity.ok(cart);
    }

    @DeleteMapping("/{productId}")
    @Operation(summary = "Remove from cart")
    public ResponseEntity<Void> removeFromCart(
            @PathVariable Long productId,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        cartService.removeItem(getUserId(xUserId, authHeader), productId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/clear")
    @Operation(summary = "Clear cart")
    public ResponseEntity<Void> clearCart(
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestParam(required = false) Long userId) {
        Long finalUserId = xUserId != null ? xUserId : (userId != null ? userId : getUserId(null, authHeader));
        cartService.clearCart(finalUserId);
        return ResponseEntity.noContent().build();
    }
}