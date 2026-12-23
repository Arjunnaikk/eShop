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

    private Long verifyMerchantAndGetId(String xUserRole, Long xUserId, String authHeader) {
        String role = xUserRole;
        if ((role == null || role.isBlank()) && authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                String token = authHeader.substring(7);
                String[] parts = token.split("\\.");
                if (parts.length >= 2) {
                    String payload = new String(java.util.Base64.getUrlDecoder().decode(parts[1]), java.nio.charset.StandardCharsets.UTF_8);
                    int rIdx = payload.indexOf("\"role\":");
                    if (rIdx != -1) {
                        int firstQuote = payload.indexOf("\"", rIdx + 7);
                        int secondQuote = payload.indexOf("\"", firstQuote + 1);
                        if (firstQuote != -1 && secondQuote != -1) {
                            role = payload.substring(firstQuote + 1, secondQuote);
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
        if (!"MERCHANT".equalsIgnoreCase(role)) {
            throw new BadRequestException("Forbidden: Only registered MERCHANTS can perform this action!");
        }
        return getUserId(xUserId, authHeader);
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
    public ResponseEntity<OrderResponse> cancelOrder(
            @PathVariable Long id,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = (xUserId != null || (authHeader != null && authHeader.startsWith("Bearer ")))
                ? getUserId(xUserId, authHeader)
                : null;
        OrderResponse response = orderService.cancelOrder(id, userId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get order by ID")
    public ResponseEntity<OrderResponse> getOrderById(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.getOrderById(id));
    }

    @GetMapping("/merchant")
    @Operation(summary = "List orders for the authenticated merchant")
    public ResponseEntity<List<OrderResponse>> getMerchantOrders(
            @RequestHeader(value = "X-User-Role", required = false) String xUserRole,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long merchantId = verifyMerchantAndGetId(xUserRole, xUserId, authHeader);
        return ResponseEntity.ok(orderService.getMerchantOrders(merchantId));
    }

    @PutMapping("/{id}/status")
    @Operation(summary = "Update order delivery status (Order's merchant only)")
    public ResponseEntity<OrderResponse> updateOrderStatus(
            @PathVariable Long id,
            @RequestHeader(value = "X-User-Role", required = false) String xUserRole,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody OrderRequest.UpdateStatus req) {
        Long merchantId = verifyMerchantAndGetId(xUserRole, xUserId, authHeader);
        return ResponseEntity.ok(orderService.updateOrderStatus(id, merchantId, req.status()));
    }

    @PutMapping("/{id}/items/{itemId}/status")
    @Operation(summary = "Update single order item delivery status (Item's merchant only)")
    public ResponseEntity<OrderResponse> updateOrderItemStatus(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestHeader(value = "X-User-Role", required = false) String xUserRole,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody OrderRequest.UpdateStatus req) {
        Long merchantId = verifyMerchantAndGetId(xUserRole, xUserId, authHeader);
        return ResponseEntity.ok(orderService.updateOrderItemStatus(id, itemId, merchantId, req.status()));
    }

    @PostMapping("/{id}/refund-request")
    @Operation(summary = "Request refund for a delivered order (Customer)")
    public ResponseEntity<OrderResponse> requestRefund(
            @PathVariable Long id,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody OrderRequest.RefundRequest req) {
        Long userId = getUserId(xUserId, authHeader);
        return ResponseEntity.ok(orderService.requestRefund(id, userId, req.reason()));
    }

    @PostMapping("/{id}/items/{itemId}/refund-request")
    @Operation(summary = "Request refund for a single delivered item (Customer)")
    public ResponseEntity<OrderResponse> requestItemRefund(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody OrderRequest.RefundRequest req) {
        Long userId = getUserId(xUserId, authHeader);
        return ResponseEntity.ok(orderService.requestItemRefund(id, itemId, userId, req.reason()));
    }

    @PutMapping("/{id}/refund/approve")
    @Operation(summary = "Approve refund for an order (Order's merchant only)")
    public ResponseEntity<OrderResponse> approveRefund(
            @PathVariable Long id,
            @RequestHeader(value = "X-User-Role", required = false) String xUserRole,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long merchantId = verifyMerchantAndGetId(xUserRole, xUserId, authHeader);
        return ResponseEntity.ok(orderService.approveRefund(id, merchantId));
    }

    @PutMapping("/{id}/items/{itemId}/refund/approve")
    @Operation(summary = "Approve refund for a single order item (Item's merchant only)")
    public ResponseEntity<OrderResponse> approveItemRefund(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestHeader(value = "X-User-Role", required = false) String xUserRole,
            @RequestHeader(value = "X-User-Id", required = false) Long xUserId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long merchantId = verifyMerchantAndGetId(xUserRole, xUserId, authHeader);
        return ResponseEntity.ok(orderService.approveItemRefund(id, itemId, merchantId));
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
