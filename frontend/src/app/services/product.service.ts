import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Product, CreateProductRequest, ProductReview, ProductReviewSummary, CreateReviewRequest } from '../models/product.model';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private readonly baseUrl = '/api/products';
  searchQuery = signal<string>('');

  constructor(private http: HttpClient) {}

  getProducts(category?: string): Observable<Product[]> {
    let params = new HttpParams();
    if (category && category.trim()) {
      params = params.set('category', category.trim());
    }
    return this.http.get<Product[]>(this.baseUrl, { params });
  }

  getProductById(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.baseUrl}/${id}`);
  }

  createProduct(product: CreateProductRequest): Observable<Product> {
    return this.http.post<Product>(this.baseUrl, product);
  }

  updateProduct(id: number, product: CreateProductRequest): Observable<Product> {
    return this.http.put<Product>(`${this.baseUrl}/${id}`, product);
  }

  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  getProductReviews(productId: number): Observable<ProductReviewSummary> {
    return this.http.get<ProductReviewSummary>(`${this.baseUrl}/${productId}/reviews`);
  }

  addProductReview(productId: number, review: CreateReviewRequest): Observable<ProductReview> {
    return this.http.post<ProductReview>(`${this.baseUrl}/${productId}/reviews`, review);
  }
}
