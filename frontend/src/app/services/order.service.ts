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
