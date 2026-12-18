package com.eshop.cart.service;

import com.eshop.cart.dto.CartRequest;
import com.eshop.cart.dto.CartResponse;
import com.eshop.cart.exception.BadRequestException;
import com.eshop.cart.exception.ResourceNotFoundException;
import com.eshop.cart.repository.CartRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    @Mock CartRepository cartRepository;

    @InjectMocks CartService cartService;

    // Input check: Adding 0 quantity throws BadRequestException
    @Test
    void addToCart_ZeroQuantity_ThrowsBadRequest() {
        assertThrows(BadRequestException.class,
            () -> cartService.addToCart(1L, new CartRequest.Add(1L, 0)));
    }

    // Mockito Error: Removing item when cart does not exist throws ResourceNotFoundException
    @Test
    void removeItem_CartNotFound_ThrowsNotFound() {
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
            () -> cartService.removeItem(1L, 10L));
    }

    // Mockito Success: Fetching empty cart returns 0 items
    @Test
    void getCart_EmptyCart_ReturnsZeroItems() {
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.empty());

        CartResponse result = cartService.getCart(1L);

        assertTrue(result.items().isEmpty());
    }
}
