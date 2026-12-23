package com.eshop.payment_service.controller;

import com.eshop.payment_service.dto.CreatePaymentOrderRequest;
import com.eshop.payment_service.dto.CreatePaymentOrderResponse;
import com.eshop.payment_service.dto.PaymentResponse;
import com.eshop.payment_service.dto.VerifyPaymentRequest;
import com.eshop.payment_service.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@Tag(name = "Payment Management", description = "Endpoints for initiating and verifying Razorpay payments")
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/create-order")
    @Operation(summary = "Create Razorpay Order")
    public ResponseEntity<CreatePaymentOrderResponse> createOrder(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreatePaymentOrderRequest request) {
        CreatePaymentOrderResponse response = paymentService.createPaymentOrder(request, idempotencyKey);

        // If transaction failed, return HTTP 400 with status: "FAILED"
        if ("FAILED".equalsIgnoreCase(response.getStatus())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
        }

        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @PostMapping("/verify")
    @Operation(summary = "Verify Razorpay Payment", description = "Verifies the cryptographic signature received from Razorpay upon checkout completion")
    public ResponseEntity<PaymentResponse> verifyPayment(@Valid @RequestBody VerifyPaymentRequest request) {
        PaymentResponse response = paymentService.verifyPayment(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/webhook")
    @Operation(summary = "Razorpay S2S Webhook", description = "Receives asynchronous server-to-server payment events from Razorpay")
    public ResponseEntity<String> handleWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        try {
            String result = paymentService.handleWebhook(rawPayload, signature);
            return ResponseEntity.ok(result);
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(e.getMessage());
        }
    }

    @GetMapping("/order/{orderId}")
    @Operation(summary = "Get Payment by Order ID", description = "Fetches payment details associated with a specific e-shop Order ID")
    public ResponseEntity<PaymentResponse> getPaymentByOrderId(@PathVariable Long orderId) {
        PaymentResponse response = paymentService.getPaymentByOrderId(orderId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{paymentId}")
    @Operation(summary = "Get Payment by Payment ID", description = "Fetches payment transaction record by its internal payment ID")
    public ResponseEntity<PaymentResponse> getPaymentById(@PathVariable Long paymentId) {
        PaymentResponse response = paymentService.getPaymentById(paymentId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/user/{userId}")
    @Operation(summary = "Get Payments by User ID", description = "Fetches all payment history for a given user")
    public ResponseEntity<List<PaymentResponse>> getPaymentsByUserId(@PathVariable Long userId) {
        List<PaymentResponse> response = paymentService.getPaymentsByUserId(userId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/refund/{orderId}")
    @Operation(summary = "Refund Payment by Order ID", description = "Marks a successful payment as REFUNDED (or processes partial item refund) and triggers Razorpay refund when applicable")
    public ResponseEntity<PaymentResponse> refundPayment(
            @PathVariable Long orderId,
            @RequestBody(required = false) java.util.Map<String, Object> body) {
        String reason = body != null && body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        java.math.BigDecimal amount = null;
        if (body != null && body.get("amount") != null) {
            amount = new java.math.BigDecimal(String.valueOf(body.get("amount")));
        }
        return ResponseEntity.ok(paymentService.refundPayment(orderId, amount, reason));
    }
}
