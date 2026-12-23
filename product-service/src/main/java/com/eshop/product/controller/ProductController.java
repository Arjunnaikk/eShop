package com.eshop.product.controller;

import com.eshop.product.dto.ProductRequest;
import com.eshop.product.dto.ProductResponse;
import com.eshop.product.dto.ProductReviewDto;
import com.eshop.product.exception.BadRequestException;
import com.eshop.product.service.ProductReviewService;
import com.eshop.product.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/products")
@Tag(name = "Product API")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;
    private final ProductReviewService productReviewService;

    private Long verifyMerchantAndGetId(HttpServletRequest request) {
        String role = request.getHeader("X-User-Role");
        String userId = request.getHeader("X-User-Id");

        if (!"MERCHANT".equalsIgnoreCase(role)) {
            throw new BadRequestException("Forbidden: Only registered MERCHANTS can perform this action!");
        }
        if (userId == null || userId.isBlank()) {
            throw new BadRequestException("Unauthorized: Missing user authentication");
        }

        return Long.valueOf(userId);
    }

    // 1. MERCHANT ONLY: Create product (No merchantId needed in body!)
    @PostMapping
    @Operation(summary = "Create product (Merchant only)", security = @SecurityRequirement(name = "BearerAuth"))
    public ResponseEntity<ProductResponse> createProduct(
            HttpServletRequest request,
            @Valid @RequestBody ProductRequest productRequest) {
        Long merchantId = verifyMerchantAndGetId(request);
        ProductResponse created = productService.createProduct(merchantId, productRequest);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    // 2. PUBLIC: Browse products (Anyone can browse)
    @GetMapping
    @Operation(summary = "Browse products", security = {})
    public ResponseEntity<List<ProductResponse>> getAllProducts(
            @RequestParam(required = false) String category) {
        return ResponseEntity.ok(productService.getAllProducts(category));
    }

    // 3. PUBLIC: Get product by ID (Anyone can view)
    @GetMapping("/{id}")
    @Operation(summary = "Get product by ID", security = {})
    public ResponseEntity<ProductResponse> getProductById(@PathVariable Long id) {
        return ResponseEntity.ok(productService.getProductById(id));
    }

    // 4. MERCHANT ONLY: Update product
    @PutMapping("/{id}")
    @Operation(summary = "Update product (Merchant only)", security = @SecurityRequirement(name = "BearerAuth"))
    public ResponseEntity<ProductResponse> updateProduct(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody ProductRequest productRequest) {
        Long merchantId = verifyMerchantAndGetId(request);
        return ResponseEntity.ok(productService.updateProduct(id, merchantId, productRequest));
    }

    // 5. MERCHANT ONLY: Delete product
    @DeleteMapping("/{id}")
    @Operation(summary = "Delete product (Merchant only)", security = @SecurityRequirement(name = "BearerAuth"))
    public ResponseEntity<Void> deleteProduct(
            HttpServletRequest request,
            @PathVariable Long id) {
        Long merchantId = verifyMerchantAndGetId(request);
        productService.deleteProduct(id, merchantId);
        return ResponseEntity.noContent().build();
    }

    // 6. INTERNAL: Deduct stock when an order is placed
    @PostMapping("/{id}/deduct-stock")
    @Operation(summary = "Deduct product stock (Internal / Order Service)")
    public ResponseEntity<ProductResponse> deductStock(
            @PathVariable Long id,
            @RequestParam int quantity) {
        return ResponseEntity.ok(productService.deductStock(id, quantity));
    }

    // 7. INTERNAL: Restore stock when an order is cancelled or refunded
    @PostMapping("/{id}/restore-stock")
    @Operation(summary = "Restore product stock (Internal / Order Service)")
    public ResponseEntity<ProductResponse> restoreStock(
            @PathVariable Long id,
            @RequestParam int quantity) {
        return ResponseEntity.ok(productService.restoreStock(id, quantity));
    }

    // 8. PUBLIC: Get product reviews & average rating
    @GetMapping("/{id}/reviews")
    @Operation(summary = "Get product reviews", security = {})
    public ResponseEntity<ProductReviewDto.SummaryResponse> getReviews(@PathVariable Long id) {
        return ResponseEntity.ok(productReviewService.getProductReviews(id));
    }

    // 9. AUTHENTICATED USER: Submit or update product review
    @PostMapping("/{id}/reviews")
    @Operation(summary = "Submit or update product review", security = @SecurityRequirement(name = "BearerAuth"))
    public ResponseEntity<ProductReviewDto.ReviewItem> addReview(
            HttpServletRequest request,
            @PathVariable Long id,
            @Valid @RequestBody ProductReviewDto.CreateRequest reviewRequest) {
        String userId = request.getHeader("X-User-Id");
        if (userId == null || userId.isBlank()) {
            throw new BadRequestException("Unauthorized: Missing user authentication");
        }
        return new ResponseEntity<>(
                productReviewService.addOrUpdateReview(id, Long.valueOf(userId), reviewRequest),
                HttpStatus.CREATED
        );
    }
}

