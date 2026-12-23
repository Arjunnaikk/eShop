package com.eshop.payment_service.service.impl;

import com.eshop.payment_service.dto.*;
import com.eshop.payment_service.entity.Payment;
import com.eshop.payment_service.entity.PaymentStatus;
import com.eshop.payment_service.repository.PaymentRepository;
import com.eshop.payment_service.service.PaymentService;
import com.razorpay.Order;
import com.eshop.payment_service.client.OrderClient;
import com.razorpay.RazorpayClient;
//import lombok.RequiredEncoder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentServiceImpl implements PaymentService {

    private final RazorpayClient razorpayClient;
    private final PaymentRepository paymentRepository;
    private final OrderClient orderClient;

    @Value("${razorpay.key.id}")
    private String keyId;

    @Value("${razorpay.key.secret}")
    private String keySecret;

    @Value("${razorpay.webhook.secret:}")
    private String webhookSecret;

    @Value("${razorpay.currency:INR}")
    private String defaultCurrency;

    @Override
    @Transactional
    public CreatePaymentOrderResponse createPaymentOrder(CreatePaymentOrderRequest request) {
        return createPaymentOrder(request, null);
    }

    @Override
    @Transactional
    public CreatePaymentOrderResponse createPaymentOrder(CreatePaymentOrderRequest request, String idempotencyKey) {
        String normalizedKey = (idempotencyKey != null && !idempotencyKey.isBlank()) ? idempotencyKey.trim() : null;
        if (normalizedKey != null) {
            var existingOpt = paymentRepository.findByIdempotencyKey(normalizedKey);
            if (existingOpt.isPresent()) {
                Payment existing = existingOpt.get();
                if (!existing.getOrderId().equals(request.getOrderId())) {
                    throw new IllegalArgumentException("Idempotency-Key does not match orderId");
                }
                log.info("Idempotent replay for paymentId={}, orderId={} (key={})", existing.getId(), existing.getOrderId(), normalizedKey);
                return CreatePaymentOrderResponse.builder()
                        .paymentId(existing.getId())
                        .orderId(existing.getOrderId())
                        .razorpayOrderId(existing.getRazorpayOrderId())
                        .amount(existing.getAmount())
                        .currency(existing.getCurrency())
                        .keyId(keyId)
                        .status(existing.getStatus().name())
                        .build();
            }
        }

        log.info("Creating Razorpay order for orderId={}", request.getOrderId());

        // 1. Fetch real, verified order details directly from Order Service (prevents price tampering)
        OrderDetailsDto orderDetails = orderClient.getOrderById(request.getOrderId());
        if (orderDetails == null) {
            throw new RuntimeException("Order #" + request.getOrderId() + " does not exist in Order Service.");
        }

        // 2. Validate order status
        if ("PAID".equalsIgnoreCase(orderDetails.status())) {
            throw new RuntimeException("Order #" + request.getOrderId() + " is already PAID!");
        }
        // Prevent paying for already confirmed/cancelled orders
        if ("CONFIRMED".equalsIgnoreCase(orderDetails.status())) {
            throw new RuntimeException("Order #" + request.getOrderId() + " is already CONFIRMED and paid!");
        }
        if ("CANCELLED".equalsIgnoreCase(orderDetails.status())) {
            throw new RuntimeException("Order #" + request.getOrderId() + " has been CANCELLED and cannot be paid for!");
        }

        // 3. Use authoritative total amount and user ID from Order Service
        BigDecimal finalAmount = orderDetails.totalAmount();
        Long finalUserId = orderDetails.userId();

        String currency = (request.getCurrency() != null && !request.getCurrency().isBlank())
                ? request.getCurrency()
                : defaultCurrency;

        // Razorpay accepts amount in paise (1 INR = 100 paise)
        long amountInPaise = finalAmount.multiply(BigDecimal.valueOf(100)).longValue();

        try {
            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", amountInPaise);
            orderRequest.put("currency", currency);
            orderRequest.put("receipt", "receipt_order_" + request.getOrderId());

            Order razorpayOrder = razorpayClient.orders.create(orderRequest);
            String razorpayOrderId = razorpayOrder.get("id");

            // Check if payment already exists for this orderId, update or create new
            Payment payment = paymentRepository.findByOrderId(request.getOrderId())
                    .orElse(Payment.builder()
                            .orderId(request.getOrderId())
                            .userId(finalUserId)
                            .build());

            payment.setAmount(finalAmount);
            payment.setCurrency(currency);
            payment.setRazorpayOrderId(razorpayOrderId);
            payment.setStatus(PaymentStatus.CREATED);
            payment.setFailureReason(null);
            if (normalizedKey != null) {
                payment.setIdempotencyKey(normalizedKey);
            }

            Payment saved = paymentRepository.save(payment);
            log.info("Razorpay order created successfully: razorpayOrderId={}, paymentId={}", razorpayOrderId, saved.getId());

            return CreatePaymentOrderResponse.builder()
                    .paymentId(saved.getId())
                    .orderId(saved.getOrderId())
                    .razorpayOrderId(razorpayOrderId)
                    .amount(saved.getAmount())
                    .currency(saved.getCurrency())
                    .keyId(keyId)
                    .status(saved.getStatus().name())
                    .build();

        } catch (Exception e) {
            String errorMsg = e.getMessage() != null ? e.getMessage() : "Payment gateway initiation failed";
            if (errorMsg.contains("Amount exceeds maximum amount allowed")) {
                errorMsg = "Amount exceeds maximum allowed limit";
            }

            // 1. Mark order status as FAILED in order-service
            orderClient.failOrder(request.getOrderId());

            // 2. Mark payment record as FAILED in payments table
            Payment failedPayment = paymentRepository.findByOrderId(request.getOrderId())
                    .orElse(Payment.builder()
                            .orderId(request.getOrderId())
                            .userId(finalUserId)
                            .build());

            failedPayment.setAmount(finalAmount);
            failedPayment.setCurrency(currency);
            failedPayment.setRazorpayOrderId("FAILED_" + request.getOrderId() + "_" + System.currentTimeMillis());
            failedPayment.setStatus(PaymentStatus.FAILED);
            failedPayment.setFailureReason(errorMsg);

            Payment saved = paymentRepository.save(failedPayment);

            // 3. Return response with status = "FAILED"
            return CreatePaymentOrderResponse.builder()
                    .paymentId(saved.getId())
                    .orderId(saved.getOrderId())
                    .amount(saved.getAmount())
                    .currency(saved.getCurrency())
                    .status("FAILED")
                    .build();
        }
    }

    @Override
    @Transactional
    public PaymentResponse verifyPayment(VerifyPaymentRequest request) {
        log.info("Verifying payment for orderId={}, razorpayOrderId={}", request.getOrderId(), request.getRazorpayOrderId());

        Payment payment = paymentRepository.findByRazorpayOrderId(request.getRazorpayOrderId())
                .or(() -> paymentRepository.findByOrderId(request.getOrderId()))
                .orElseThrow(() -> new RuntimeException("Payment record not found for orderId: " + request.getOrderId()));

        payment.setRazorpayPaymentId(request.getRazorpayPaymentId());
        payment.setRazorpaySignature(request.getRazorpaySignature());

        boolean isSignatureValid = verifySignature(
                request.getRazorpayOrderId(),
                request.getRazorpayPaymentId(),
                request.getRazorpaySignature(),
                keySecret
        );

        if (isSignatureValid) {
            payment.setStatus(PaymentStatus.SUCCESS);
            payment.setFailureReason(null);
            log.info("Payment verification succeeded for orderId={}", request.getOrderId());

            // Update order status in order-service from PENDING to CONFIRMED
            orderClient.confirmOrder(request.getOrderId());
        } else {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason("Payment signature verification failed. Possible tampering detected.");
            log.warn("Payment verification failed for orderId={}", request.getOrderId());
        }

        Payment updated = paymentRepository.save(payment);
        return mapToPaymentResponse(updated);
    }

    @Override
    @Transactional
    public String handleWebhook(String rawPayload, String signature) {
        if (webhookSecret == null || webhookSecret.isBlank()) {
            throw new IllegalStateException("Razorpay webhook secret is not configured");
        }
        if (signature == null || signature.isBlank() || !verifyWebhookSignature(rawPayload, signature, webhookSecret)) {
            log.warn("Rejected Razorpay webhook due to invalid signature");
            throw new SecurityException("Invalid Razorpay webhook signature");
        }

        JSONObject root = new JSONObject(rawPayload);
        String event = root.optString("event", "");
        JSONObject payloadObj = root.optJSONObject("payload");
        JSONObject paymentWrapper = payloadObj != null ? payloadObj.optJSONObject("payment") : null;
        JSONObject paymentEntity = paymentWrapper != null ? paymentWrapper.optJSONObject("entity") : null;

        if (paymentEntity == null) {
            log.info("Ignoring Razorpay webhook event '{}' with no payment entity", event);
            return "Ignored";
        }

        String razorpayOrderId = paymentEntity.optString("order_id", "");
        String razorpayPaymentId = paymentEntity.optString("id", "");
        String method = paymentEntity.optString("method", null);
        String errorDescription = paymentEntity.optString("error_description", "Payment failed via webhook");

        if (razorpayOrderId.isBlank()) {
            log.info("Ignoring Razorpay webhook event '{}' with blank order_id", event);
            return "Ignored";
        }

        Payment payment = paymentRepository.findByRazorpayOrderId(razorpayOrderId).orElse(null);
        if (payment == null) {
            log.warn("No local payment record found for razorpayOrderId={}", razorpayOrderId);
            return "Payment record not found";
        }

        if ("payment.captured".equals(event) || "order.paid".equals(event)) {
            if (payment.getStatus() == PaymentStatus.SUCCESS) {
                log.info("Webhook replay ignored: paymentId={} already SUCCESS", payment.getId());
                return "Already processed";
            }
            payment.setStatus(PaymentStatus.SUCCESS);
            if (!razorpayPaymentId.isBlank()) {
                payment.setRazorpayPaymentId(razorpayPaymentId);
            }
            if (method != null && !method.isBlank()) {
                payment.setPaymentMethod(method);
            }
            payment.setFailureReason(null);
            paymentRepository.save(payment);
            orderClient.confirmOrder(payment.getOrderId());
            log.info("Webhook confirmed orderId={} via event={}", payment.getOrderId(), event);
            return "Confirmed";
        }

        if ("payment.failed".equals(event)) {
            if (payment.getStatus() == PaymentStatus.SUCCESS) {
                log.info("Ignoring late payment.failed webhook for already-SUCCESS orderId={}", payment.getOrderId());
                return "Already succeeded";
            }
            payment.setStatus(PaymentStatus.FAILED);
            if (!razorpayPaymentId.isBlank()) {
                payment.setRazorpayPaymentId(razorpayPaymentId);
            }
            payment.setFailureReason(errorDescription);
            paymentRepository.save(payment);
            orderClient.failOrder(payment.getOrderId());
            log.info("Webhook marked orderId={} as FAILED", payment.getOrderId());
            return "Failed recorded";
        }

        log.info("Unhandled Razorpay webhook event={}", event);
        return "Ignored";
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentResponse getPaymentByOrderId(Long orderId) {
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> new RuntimeException("Payment not found for orderId: " + orderId));
        return mapToPaymentResponse(payment);
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentResponse getPaymentById(Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new RuntimeException("Payment not found for id: " + paymentId));
        return mapToPaymentResponse(payment);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentResponse> getPaymentsByUserId(Long userId) {
        return paymentRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::mapToPaymentResponse)
                .toList();
    }

    @Override
    @Transactional
    public PaymentResponse refundPayment(Long orderId, String reason) {
        return refundPayment(orderId, null, reason);
    }

    @Override
    @Transactional
    public PaymentResponse refundPayment(Long orderId, BigDecimal amount, String reason) {
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> new RuntimeException("Payment not found for orderId: " + orderId));

        if (payment.getStatus() == PaymentStatus.REFUNDED) {
            log.info("Idempotent refund: paymentId={} for orderId={} is already REFUNDED", payment.getId(), orderId);
            return mapToPaymentResponse(payment);
        }

        if (payment.getStatus() != PaymentStatus.SUCCESS) {
            throw new IllegalStateException("Only SUCCESS payments can be refunded. Current status: " + payment.getStatus());
        }

        BigDecimal refundAmount = (amount != null && amount.compareTo(BigDecimal.ZERO) > 0 && amount.compareTo(payment.getAmount()) < 0)
                ? amount
                : payment.getAmount();
        boolean isPartial = refundAmount.compareTo(payment.getAmount()) < 0;

        if (payment.getRazorpayPaymentId() != null && !payment.getRazorpayPaymentId().isBlank()) {
            try {
                JSONObject refundRequest = new JSONObject();
                long amountInPaise = refundAmount.multiply(BigDecimal.valueOf(100)).longValue();
                refundRequest.put("amount", amountInPaise);
                if (reason != null && !reason.isBlank()) {
                    JSONObject notes = new JSONObject();
                    notes.put("reason", reason);
                    refundRequest.put("notes", notes);
                }
                razorpayClient.payments.refund(payment.getRazorpayPaymentId(), refundRequest);
                log.info("Razorpay {} refund initiated for paymentId={}, amount={}", isPartial ? "partial" : "full", payment.getId(), refundAmount);
            } catch (Exception e) {
                log.warn("Razorpay refund API call failed for orderId={} (recording local status): {}", orderId, e.getMessage());
            }
        }

        if (!isPartial) {
            payment.setStatus(PaymentStatus.REFUNDED);
        }
        payment.setFailureReason(reason != null && !reason.isBlank() ? reason : "Refunded ₹" + refundAmount);
        payment = paymentRepository.save(payment);
        return mapToPaymentResponse(payment);
    }

    private boolean verifySignature(String orderId, String paymentId, String actualSignature, String secret) {
        return verifyHmacHex(orderId + "|" + paymentId, actualSignature, secret);
    }

    private boolean verifyWebhookSignature(String rawPayload, String actualSignature, String secret) {
        return verifyHmacHex(rawPayload, actualSignature, secret);
    }

    private boolean verifyHmacHex(String payload, String actualSignature, String secret) {
        try {
            if (payload == null || actualSignature == null || secret == null) {
                return false;
            }
            Mac sha256Hmac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKey = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            sha256Hmac.init(secretKey);
            byte[] hash = sha256Hmac.doFinal(payload.getBytes(StandardCharsets.UTF_8));

            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            byte[] expectedBytes = hexString.toString().toLowerCase().getBytes(StandardCharsets.UTF_8);
            byte[] actualBytes = actualSignature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8);
            return MessageDigest.isEqual(expectedBytes, actualBytes);
        } catch (Exception e) {
            log.error("Error computing signature verification hash: {}", e.getMessage(), e);
            return false;
        }
    }

    private PaymentResponse mapToPaymentResponse(Payment payment) {
        return PaymentResponse.builder()
                .paymentId(payment.getId())
                .orderId(payment.getOrderId())
                .userId(payment.getUserId())
                .amount(payment.getAmount())
                .currency(payment.getCurrency())
                .razorpayOrderId(payment.getRazorpayOrderId())
                .razorpayPaymentId(payment.getRazorpayPaymentId())
                .status(payment.getStatus())
                .paymentMethod(payment.getPaymentMethod())
                .failureReason(payment.getFailureReason())
                .createdAt(payment.getCreatedAt())
                .updatedAt(payment.getUpdatedAt())
                .build();
    }
}
