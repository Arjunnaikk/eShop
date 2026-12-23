import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { OrderResponse, RecommendationItem } from '../models/order.model';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private readonly baseUrl = '/api/orders';

  constructor(private http: HttpClient) {}

  placeOrder(paymentMethod: string = 'COD', idempotencyKey?: string, useLoyaltyPoints: boolean = false): Observable<OrderResponse> {
    let headers = new HttpHeaders();
    if (idempotencyKey) {
      headers = headers.set('Idempotency-Key', idempotencyKey);
    }
    return this.http.post<OrderResponse>(this.baseUrl, { paymentMethod, useLoyaltyPoints }, { headers });
  }

  getOrderHistory(): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>(this.baseUrl);
  }

  cancelOrder(id: number): Observable<OrderResponse> {
    return this.http.put<OrderResponse>(`${this.baseUrl}/${id}/cancel`, {});
  }

  getMerchantOrders(): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>(`${this.baseUrl}/merchant`);
  }

  updateOrderStatus(id: number, status: string): Observable<OrderResponse> {
    return this.http.put<OrderResponse>(`${this.baseUrl}/${id}/status`, { status });
  }

  requestRefund(id: number, reason: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.baseUrl}/${id}/refund-request`, { reason });
  }

  approveRefund(id: number): Observable<OrderResponse> {
    return this.http.put<OrderResponse>(`${this.baseUrl}/${id}/refund/approve`, {});
  }

  updateOrderItemStatus(orderId: number, itemId: number, status: string): Observable<OrderResponse> {
    return this.http.put<OrderResponse>(`${this.baseUrl}/${orderId}/items/${itemId}/status`, { status });
  }

  requestItemRefund(orderId: number, itemId: number, reason: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.baseUrl}/${orderId}/items/${itemId}/refund-request`, { reason });
  }

  approveItemRefund(orderId: number, itemId: number): Observable<OrderResponse> {
    return this.http.put<OrderResponse>(`${this.baseUrl}/${orderId}/items/${itemId}/refund/approve`, {});
  }

  getRecommendationsForUser(limit: number = 4): Observable<RecommendationItem[]> {
    const params = new HttpParams().set('limit', limit);
    return this.http.get<RecommendationItem[]>(`${this.baseUrl}/recommendations/for-user`, { params });
  }

  getFrequentlyBoughtTogether(productIds: number[], limit: number = 3): Observable<RecommendationItem[]> {
    const params = new HttpParams()
      .set('productIds', productIds.join(','))
      .set('limit', limit);
    return this.http.get<RecommendationItem[]>(`${this.baseUrl}/recommendations/frequently-bought-together`, { params });
  }
}
