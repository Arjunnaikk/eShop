package com.eshop.payment_service.service;

import com.eshop.payment_service.dto.CreatePaymentOrderRequest;
import com.eshop.payment_service.dto.CreatePaymentOrderResponse;
import com.eshop.payment_service.dto.PaymentResponse;
import com.eshop.payment_service.dto.VerifyPaymentRequest;

import java.util.List;

public interface PaymentService {

    CreatePaymentOrderResponse createPaymentOrder(CreatePaymentOrderRequest request);

    CreatePaymentOrderResponse createPaymentOrder(CreatePaymentOrderRequest request, String idempotencyKey);

    PaymentResponse verifyPayment(VerifyPaymentRequest request);

    String handleWebhook(String rawPayload, String signature);

    PaymentResponse getPaymentByOrderId(Long orderId);

    PaymentResponse getPaymentById(Long paymentId);

    List<PaymentResponse> getPaymentsByUserId(Long userId);

    PaymentResponse refundPayment(Long orderId, String reason);

    PaymentResponse refundPayment(Long orderId, java.math.BigDecimal amount, String reason);
}
