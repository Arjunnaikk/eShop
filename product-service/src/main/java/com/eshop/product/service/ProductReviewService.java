package com.eshop.product.service;

import com.eshop.product.dto.ProductReviewDto;
import com.eshop.product.entity.ProductReview;
import com.eshop.product.exception.ResourceNotFoundException;
import com.eshop.product.repository.ProductRepository;
import com.eshop.product.repository.ProductReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductReviewService {

    private final ProductReviewRepository reviewRepository;
    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public ProductReviewDto.SummaryResponse getProductReviews(Long productId) {
        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found with id: " + productId);
        }

        List<ProductReview> reviews = reviewRepository.findByProductIdOrderByCreatedAtDesc(productId);
        double avg = reviews.stream()
                .mapToInt(ProductReview::getRating)
                .average()
                .orElse(0.0);
        double roundedAvg = Math.round(avg * 10.0) / 10.0;

        List<ProductReviewDto.ReviewItem> items = reviews.stream()
                .map(r -> new ProductReviewDto.ReviewItem(
                        r.getId(),
                        r.getProductId(),
                        r.getUserId(),
                        r.getUserName(),
                        r.getRating(),
                        r.getComment(),
                        r.getCreatedAt()
                ))
                .toList();

        return new ProductReviewDto.SummaryResponse(productId, roundedAvg, items.size(), items);
    }

    @Transactional
    public ProductReviewDto.ReviewItem addOrUpdateReview(Long productId, Long userId, ProductReviewDto.CreateRequest req) {
        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found with id: " + productId);
        }

        ProductReview review = reviewRepository.findByProductIdAndUserId(productId, userId)
                .orElseGet(ProductReview::new);
        review.setProductId(productId);
        review.setUserId(userId);
        review.setUserName(req.userName() != null && !req.userName().isBlank() ? req.userName().trim() : "Customer #" + userId);
        review.setRating(req.rating());
        review.setComment(req.comment().trim());

        ProductReview saved = reviewRepository.save(review);
        return new ProductReviewDto.ReviewItem(
                saved.getId(),
                saved.getProductId(),
                saved.getUserId(),
                saved.getUserName(),
                saved.getRating(),
                saved.getComment(),
                saved.getCreatedAt()
        );
    }
}
