package com.eshop.cart.service;

import com.eshop.cart.client.ProductClient;
import com.eshop.cart.client.ProductDto;
import com.eshop.cart.dto.CartRequest;
import com.eshop.cart.dto.CartResponse;
import com.eshop.cart.entity.Cart;
import com.eshop.cart.entity.CartItem;
import com.eshop.cart.exception.BadRequestException;
import com.eshop.cart.exception.ResourceNotFoundException;
import com.eshop.cart.repository.CartItemRepository;
import com.eshop.cart.repository.CartRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@Slf4j
@RequiredArgsConstructor
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductClient productClient;

    @Transactional
    public Cart getOrCreateCart(Long userId) {
        if (userId == null) {
            throw new BadRequestException("User ID is required");
        }
        return cartRepository.findByUserId(userId)
                .orElseGet(() -> cartRepository.save(new Cart(null, userId)));
    }

    @Transactional(readOnly = true)
    public CartResponse getCart(Long userId) {
        if (userId == null) {
            throw new BadRequestException("User ID is required");
        }

        Optional<Cart> cartOpt = cartRepository.findByUserId(userId);
        if (cartOpt.isEmpty()) {
            return CartResponse.of(null, userId, List.of());
        }

        Cart cart = cartOpt.get();
        List<CartItem> items = cartItemRepository.findByCartId(cart.getCartId());

        List<CartResponse.Item> itemResponses = new ArrayList<>();
        for (CartItem item : items) {
            try {
                ProductDto product = productClient.getProductById(item.getProductId());
                itemResponses.add(CartResponse.Item.of(
                        item.getCartItemId(),
                        item.getProductId(),
                        product.name(),
                        product.price(),
                        item.getQuantity()
                ));
            } catch (Exception e) {
                itemResponses.add(CartResponse.Item.of(
                        item.getCartItemId(),
                        item.getProductId(),
                        "Product #" + item.getProductId(),
                        null,
                        item.getQuantity()
                ));
            }
        }

        return CartResponse.of(cart.getCartId(), userId, itemResponses);
    }

    // UPDATED: Now takes the verified userId from the token!
    @Transactional
    public CartResponse addToCart(Long userId, CartRequest.Add request) {
        log.info("User #{} added product #{} to cart", userId, request.productId());
        if (request.quantity() <= 0) {
            throw new BadRequestException("Quantity must be greater than zero");
        }

        // Verify product and available stock with Product Service
        ProductDto product = productClient.getProductById(request.productId());

        // Fetch or create user's Cart using the verified userId from token
        Cart cart = getOrCreateCart(userId);

        // Check if item already exists in this cart
        Optional<CartItem> existingItemOpt = cartItemRepository.findByCartIdAndProductId(
                cart.getCartId(), request.productId()
        );

        if (existingItemOpt.isPresent()) {
            CartItem existingItem = existingItemOpt.get();
            int newQuantity = existingItem.getQuantity() + request.quantity();

            if (newQuantity > product.stockQuantity()) {
                throw new BadRequestException(
                        "Cannot add " + request.quantity() + " item(s). In cart: " + existingItem.getQuantity() +
                                ", Available stock: " + product.stockQuantity()
                );
            }

            existingItem.setQuantity(newQuantity);
            cartItemRepository.save(existingItem);
        } else {
            if (request.quantity() > product.stockQuantity()) {
                throw new BadRequestException(
                        "Cannot add " + request.quantity() + " item(s). Available stock: " + product.stockQuantity()
                );
            }

            CartItem newItem = new CartItem(null, cart.getCartId(), product.id(), request.quantity());
            cartItemRepository.save(newItem);
        }

        return getCart(userId);
    }

    @Transactional
    public CartResponse updateQuantity(Long userId, Long productId, int quantity) {
        if (quantity <= 0) {
            throw new BadRequestException("Quantity must be greater than zero. Use remove endpoint to delete item.");
        }

        Cart cart = cartRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user: " + userId));

        CartItem item = cartItemRepository.findByCartIdAndProductId(cart.getCartId(), productId)
                .orElseThrow(() -> new ResourceNotFoundException("Item not found in cart for product ID: " + productId));

        ProductDto product = productClient.getProductById(productId);
        if (quantity > product.stockQuantity()) {
            throw new BadRequestException(
                    "Requested quantity (" + quantity + ") exceeds available stock (" + product.stockQuantity() + ")"
            );
        }

        item.setQuantity(quantity);
        cartItemRepository.save(item);

        return getCart(userId);
    }

    @Transactional
    public void removeItem(Long userId, Long productId) {
        Cart cart = cartRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user: " + userId));

        CartItem item = cartItemRepository.findByCartIdAndProductId(cart.getCartId(), productId)
                .orElseThrow(() -> new ResourceNotFoundException("Item not found in cart for product ID: " + productId));

        cartItemRepository.delete(item);
    }

    @Transactional
    public void clearCart(Long userId) {
        Cart cart = cartRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found for user: " + userId));

        cartItemRepository.deleteByCartId(cart.getCartId());
    }
}