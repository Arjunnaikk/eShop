package com.eshop.product.service;

import com.eshop.product.dto.ProductResponse;
import com.eshop.product.entity.Product;
import com.eshop.product.exception.BadRequestException;
import com.eshop.product.exception.ResourceNotFoundException;
import com.eshop.product.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock ProductRepository productRepository;

    @InjectMocks ProductService productService;

    //Get product by ID: returns product
    @Test
    void getProductById_Success() {
        Product product = new Product();
        product.setId(1L);
        product.setName("Laptop");

        when(productRepository.findById(1L)).thenReturn(Optional.of(product));

        ProductResponse result = productService.getProductById(1L);

        assertEquals("Laptop", result.name());
    }

    //Deduct stock: throws BadRequestException if stock is insufficient
    @Test
    void deductStock_InsufficientStock() {
        Product product = new Product();
        product.setId(1L);
        product.setStockQuantity(2);

        when(productRepository.findById(1L)).thenReturn(Optional.of(product));

        assertThrows(BadRequestException.class, () -> productService.deductStock(1L, 5));
    }
}