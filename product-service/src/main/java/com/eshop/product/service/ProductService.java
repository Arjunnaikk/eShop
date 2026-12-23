package com.eshop.product.service;

import com.eshop.product.dto.ProductRequest;
import com.eshop.product.dto.ProductResponse;
import com.eshop.product.entity.Product;
import com.eshop.product.exception.BadRequestException;
import com.eshop.product.exception.ResourceNotFoundException;
import com.eshop.product.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public List<ProductResponse> getAllProducts(String category) {
        List<Product> products;
        if (category != null && !category.trim().isEmpty()) {
            products = productRepository.findByCategoryIgnoreCase(category.trim());
        } else {
            products = productRepository.findAll();
        }
        return products.stream().map(ProductResponse::fromEntity).toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse getProductById(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return ProductResponse.fromEntity(product);
    }

    // 1. CREATE PRODUCT: Automatically attaches verified merchantId from token
    @Transactional
    public ProductResponse createProduct(Long merchantId, ProductRequest request) {
        Product product = new Product();
        product.setName(request.name().trim());
        product.setDescription(request.description() != null ? request.description().trim() : null);
        product.setCategory(request.category().trim());
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(request.imageUrl() != null && !request.imageUrl().trim().isEmpty() ? request.imageUrl().trim() : null);
        product.setMerchantId(merchantId); // <-- Set automatically from token!

        Product savedProduct = productRepository.save(product);
        return ProductResponse.fromEntity(savedProduct);
    }

    // 2. UPDATE PRODUCT: Verifies that this merchant owns the product
    @Transactional
    public ProductResponse updateProduct(Long id, Long merchantId, ProductRequest request) {
        Product existingProduct = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        // Ownership Check: Only the merchant who created it can update it!
        if (!existingProduct.getMerchantId().equals(merchantId)) {
            throw new BadRequestException("Forbidden: You can only update your own products!");
        }

        existingProduct.setName(request.name().trim());
        existingProduct.setDescription(request.description() != null ? request.description().trim() : null);
        existingProduct.setCategory(request.category().trim());
        existingProduct.setPrice(request.price());
        existingProduct.setStockQuantity(request.stockQuantity());
        existingProduct.setImageUrl(request.imageUrl() != null && !request.imageUrl().trim().isEmpty() ? request.imageUrl().trim() : null);

        Product updatedProduct = productRepository.save(existingProduct);
        return ProductResponse.fromEntity(updatedProduct);
    }

    // 3. DELETE PRODUCT: Verifies that this merchant owns the product
    @Transactional
    public void deleteProduct(Long id, Long merchantId) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        // Ownership Check: Only the merchant who created it can delete it!
        if (!product.getMerchantId().equals(merchantId)) {
            throw new BadRequestException("Forbidden: You can only delete your own products!");
        }

        productRepository.deleteById(id);
    }

    @Transactional
    public ProductResponse deductStock(Long id, int quantity) {
        log.info("Deducting stock for product ID: {}, quantity: {}", id, quantity);

        if (quantity <= 0) {
            throw new BadRequestException("Quantity to deduct must be greater than zero");
        }
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        if (product.getStockQuantity() < quantity) {
            throw new BadRequestException("Insufficient stock for product id " + id + ". Available: " + product.getStockQuantity());
        }

        product.setStockQuantity(product.getStockQuantity() - quantity);
        Product updatedProduct = productRepository.save(product);
        return ProductResponse.fromEntity(updatedProduct);
    }

    @Transactional
    public ProductResponse restoreStock(Long id, int quantity) {
        log.info("Restoring stock for product ID: {}, quantity: {}", id, quantity);

        if (quantity <= 0) {
            throw new BadRequestException("Quantity to restore must be greater than zero");
        }
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));

        product.setStockQuantity(product.getStockQuantity() + quantity);
        Product updatedProduct = productRepository.save(product);
        return ProductResponse.fromEntity(updatedProduct);
    }
}
