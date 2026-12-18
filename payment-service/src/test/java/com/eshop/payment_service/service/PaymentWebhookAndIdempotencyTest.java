package com.eshop.payment_service.service;

import com.eshop.payment_service.client.OrderClient;
import com.eshop.payment_service.dto.CreatePaymentOrderRequest;
import com.eshop.payment_service.dto.CreatePaymentOrderResponse;
import com.eshop.payment_service.entity.Payment;
import com.eshop.payment_service.entity.PaymentStatus;
import com.eshop.payment_service.repository.PaymentRepository;
import com.eshop.payment_service.service.impl.PaymentServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.*;

class PaymentWebhookAndIdempotencyTest {

    private static final String WEBHOOK_SECRET = "test_webhook_secret_123";

    private PaymentServiceImpl createService(PaymentRepository repo, OrderClient orderClient) {
        PaymentServiceImpl service = new PaymentServiceImpl(null, repo, orderClient);
        ReflectionTestUtils.setField(service, "keyId", "rzp_test_key");
        ReflectionTestUtils.setField(service, "keySecret", "rzp_test_secret");
        ReflectionTestUtils.setField(service, "webhookSecret", WEBHOOK_SECRET);
        ReflectionTestUtils.setField(service, "defaultCurrency", "INR");
        return service;
    }

    @Test
    void createPaymentOrderReturnsExistingOnIdempotencyReplay() {
        Payment existing = Payment.builder()
                .id(10L)
                .orderId(55L)
                .userId(7L)
                .amount(BigDecimal.valueOf(999.00))
                .currency("INR")
                .razorpayOrderId("order_RZP_123")
                .status(PaymentStatus.CREATED)
                .idempotencyKey("idem-pay-1")
                .build();

        PaymentRepository repo = (PaymentRepository) Proxy.newProxyInstance(
                PaymentRepository.class.getClassLoader(),
                new Class<?>[]{PaymentRepository.class},
                (proxy, method, args) -> {
                    if ("findByIdempotencyKey".equals(method.getName()) && "idem-pay-1".equals(args[0])) {
                        return Optional.of(existing);
                    }
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        PaymentServiceImpl service = createService(repo, null);

        CreatePaymentOrderRequest req = new CreatePaymentOrderRequest();
        req.setOrderId(55L);

        CreatePaymentOrderResponse res = service.createPaymentOrder(req, "idem-pay-1");

        assertEquals(10L, res.getPaymentId());
        assertEquals("order_RZP_123", res.getRazorpayOrderId());
        assertEquals("CREATED", res.getStatus());
    }

    @Test
    void handleWebhookConfirmsOrderOnValidSignature() throws Exception {
        String payload = """
                {
                  "event": "payment.captured",
                  "payload": {
                    "payment": {
                      "entity": {
                        "id": "pay_RZP_999",
                        "order_id": "order_RZP_123",
                        "method": "upi"
                      }
                    }
                  }
                }
                """;
        String signature = hmacSha256Hex(payload, WEBHOOK_SECRET);

        Payment payment = Payment.builder()
                .id(10L)
                .orderId(55L)
                .userId(7L)
                .amount(BigDecimal.valueOf(999.00))
                .currency("INR")
                .razorpayOrderId("order_RZP_123")
                .status(PaymentStatus.CREATED)
                .build();

        PaymentRepository repo = (PaymentRepository) Proxy.newProxyInstance(
                PaymentRepository.class.getClassLoader(),
                new Class<?>[]{PaymentRepository.class},
                (proxy, method, args) -> {
                    if ("findByRazorpayOrderId".equals(method.getName()) && "order_RZP_123".equals(args[0])) {
                        return Optional.of(payment);
                    }
                    if ("save".equals(method.getName())) {
                        return args[0];
                    }
                    throw new UnsupportedOperationException("Unexpected call: " + method.getName());
                }
        );

        AtomicBoolean confirmedCalled = new AtomicBoolean(false);
        OrderClient stubOrderClient = new OrderClient(null) {
            @Override
            public void confirmOrder(Long orderId) {
                assertEquals(55L, orderId);
                confirmedCalled.set(true);
            }
        };

        PaymentServiceImpl service = createService(repo, stubOrderClient);

        String result = service.handleWebhook(payload, signature);

        assertEquals("Confirmed", result);
        assertTrue(confirmedCalled.get());
        assertEquals(PaymentStatus.SUCCESS, payment.getStatus());
        assertEquals("pay_RZP_999", payment.getRazorpayPaymentId());
        assertEquals("upi", payment.getPaymentMethod());
    }

    @Test
    void handleWebhookRejectsInvalidSignature() {
        PaymentServiceImpl service = createService(null, null);
        String payload = "{\"event\":\"payment.captured\"}";
        assertThrows(SecurityException.class, () -> service.handleWebhook(payload, "bad_sig"));
    }

    private String hmacSha256Hex(String payload, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] hash = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : hash) {
            String hex = Integer.toHexString(0xff & b);
            if (hex.length() == 1) sb.append('0');
            sb.append(hex);
        }
        return sb.toString();
    }
}
