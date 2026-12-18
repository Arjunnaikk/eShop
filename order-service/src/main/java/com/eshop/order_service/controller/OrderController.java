package com.eshop.order_service.controller;

import com.eshop.order_service.dto.OrderRequest;
import com.eshop.order_service.dto.OrderResponse;
import com.eshop.order_service.exception.BadRequestException;
import com.eshop.order_service.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@Tag(name = "Order API")
@SecurityRequirement(name = "BearerAuth")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    private Long getUserId(Long xUserId, String authHeader) {
        if (xUserId != null) {
            return xUserId;
        }
        // Fallback: decode Bearer token if called on port 8084 directly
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

    @PostMapping
    @Operation(summary = "Place order")
    public ResponseEntity<OrderResponse> placeOrder(
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody OrderRequest.PlaceOrder req) {
        OrderResponse response = orderService.placeOrder(getUserId(xUserId, authHeader), req, idempotencyKey);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @GetMapping
    @Operation(summary = "View order history")
    public ResponseEntity<List<OrderResponse>> getOrderHistory(
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        List<OrderResponse> orders = orderService.getOrderHistory(getUserId(xUserId, authHeader));
        return ResponseEntity.ok(orders);
    }

    @PutMapping("/{id}/cancel")
    @Operation(summary = "Cancel order")
    public ResponseEntity<OrderResponse> cancelOrder(@PathVariable Long id) {
        OrderResponse response = orderService.cancelOrder(id);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get order by ID")
    public ResponseEntity<OrderResponse> getOrderById(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.getOrderById(id));
    }

    @PutMapping("/{id}/confirm")
    @Operation(summary = "Confirm order payment")
    public ResponseEntity<OrderResponse> confirmOrder(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.confirmOrder(id));
    }

    @PutMapping("/{id}/fail")
    @Operation(summary = "Mark order as failed")
    public ResponseEntity<OrderResponse> failOrder(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.failOrder(id));
    }
}
