package com.eshop.api_gateway.filter;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * In-memory per-IP Token Bucket rate limiter for the API Gateway.
 * Protects downstream microservices from request floods and brute-force spikes.
 */
@Component
public class RateLimitFilter implements GlobalFilter, Ordered {

    private static final long STALE_BUCKET_TTL_MS = 10 * 60 * 1000L; // 10 minutes
    private static final int CLEANUP_THRESHOLD = 1000;

    @Value("${rate-limit.enabled:true}")
    private boolean enabled = true;

    @Value("${rate-limit.general.capacity:60}")
    private int generalCapacity = 60;

    @Value("${rate-limit.general.refill-seconds:60}")
    private int generalRefillSeconds = 60;

    @Value("${rate-limit.strict.capacity:10}")
    private int strictCapacity = 10;

    @Value("${rate-limit.strict.refill-seconds:60}")
    private int strictRefillSeconds = 60;

    private final ConcurrentHashMap<String, TokenBucket> buckets = new ConcurrentHashMap<>();
    private final AtomicInteger requestCounter = new AtomicInteger(0);

    @Override
    public int getOrder() {
        // Run before AuthenticationFilter so flooded requests are rejected early.
        return Ordered.HIGHEST_PRECEDENCE;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (!enabled) {
            return chain.filter(exchange);
        }

        String path = exchange.getRequest().getURI().getPath();
        if (!path.startsWith("/api/")) {
            return chain.filter(exchange);
        }

        boolean strict = isStrictPath(path);
        int capacity = strict ? strictCapacity : generalCapacity;
        int refillSeconds = strict ? strictRefillSeconds : generalRefillSeconds;
        String tier = strict ? "strict" : "general";

        String clientIp = extractClientIp(exchange.getRequest());
        String bucketKey = tier + ":" + clientIp;

        evictStaleBucketsPeriodically();

        TokenBucket bucket = buckets.computeIfAbsent(
                bucketKey,
                k -> new TokenBucket(capacity, refillSeconds)
        );

        TokenBucket.ConsumeResult result = bucket.tryConsume();
        ServerHttpResponse response = exchange.getResponse();
        response.getHeaders().set("X-RateLimit-Limit", String.valueOf(capacity));
        response.getHeaders().set("X-RateLimit-Remaining", String.valueOf(result.remainingTokens()));

        if (!result.allowed()) {
            response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
            response.getHeaders().set("Retry-After", String.valueOf(result.retryAfterSeconds()));
            response.getHeaders().setContentType(MediaType.APPLICATION_JSON);

            String body = String.format(
                    "{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded. Retry after %d seconds.\"}",
                    result.retryAfterSeconds()
            );
            DataBuffer buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
            return response.writeWith(Mono.just(buffer));
        }

        return chain.filter(exchange);
    }

    private boolean isStrictPath(String path) {
        return path.startsWith("/api/users/login")
                || path.startsWith("/api/users/register")
                || path.startsWith("/api/orders")
                || path.startsWith("/api/payments");
    }

    private String extractClientIp(ServerHttpRequest request) {
        String forwardedFor = request.getHeaders().getFirst("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }
        InetSocketAddress remoteAddress = request.getRemoteAddress();
        if (remoteAddress != null && remoteAddress.getAddress() != null) {
            return remoteAddress.getAddress().getHostAddress();
        }
        return "unknown";
    }

    private void evictStaleBucketsPeriodically() {
        if (requestCounter.incrementAndGet() % CLEANUP_THRESHOLD != 0 && buckets.size() <= 10_000) {
            return;
        }
        long now = System.currentTimeMillis();
        buckets.entrySet().removeIf(entry -> (now - entry.getValue().getLastAccessMs()) > STALE_BUCKET_TTL_MS);
    }

    /**
     * Thread-safe token bucket with continuous refill.
     */
    static final class TokenBucket {
        private final int capacity;
        private final double refillTokensPerMs;
        private double availableTokens;
        private long lastRefillMs;
        private volatile long lastAccessMs;

        TokenBucket(int capacity, int refillSeconds) {
            this.capacity = Math.max(1, capacity);
            long windowMs = Math.max(1, refillSeconds) * 1000L;
            this.refillTokensPerMs = (double) this.capacity / windowMs;
            this.availableTokens = this.capacity;
            long now = System.currentTimeMillis();
            this.lastRefillMs = now;
            this.lastAccessMs = now;
        }

        synchronized ConsumeResult tryConsume() {
            long now = System.currentTimeMillis();
            this.lastAccessMs = now;

            long elapsed = Math.max(0L, now - lastRefillMs);
            if (elapsed > 0) {
                availableTokens = Math.min(capacity, availableTokens + elapsed * refillTokensPerMs);
                lastRefillMs = now;
            }

            if (availableTokens >= 1.0) {
                availableTokens -= 1.0;
                return new ConsumeResult(true, (int) Math.floor(availableTokens), 0L);
            }

            double missing = 1.0 - availableTokens;
            long retryAfterSec = Math.max(1L, (long) Math.ceil((missing / refillTokensPerMs) / 1000.0));
            return new ConsumeResult(false, 0, retryAfterSec);
        }

        long getLastAccessMs() {
            return lastAccessMs;
        }

        record ConsumeResult(boolean allowed, int remainingTokens, long retryAfterSeconds) {}
    }
}
