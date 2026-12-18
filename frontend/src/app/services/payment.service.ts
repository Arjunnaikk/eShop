import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

declare var Razorpay: any;

export interface RazorpayOrderResponse {
  keyId: string;
  amount: number;
  currency: string;
  orderId: number;
  razorpayOrderId: string;
}

export interface PaymentVerificationRequest {
  orderId: number;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private readonly baseUrl = '/api/payments';

  constructor(private http: HttpClient) {}

  createOrder(orderId: number, idempotencyKey?: string): Observable<RazorpayOrderResponse> {
    let headers = new HttpHeaders();
    if (idempotencyKey) {
      headers = headers.set('Idempotency-Key', idempotencyKey);
    }
    return this.http.post<RazorpayOrderResponse>(`${this.baseUrl}/create-order`, { orderId }, { headers });
  }

  verifyPayment(payload: PaymentVerificationRequest): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/verify`, payload);
  }

  openRazorpayModal(orderData: RazorpayOrderResponse): Promise<any> {
    return new Promise((resolve, reject) => {
      if (typeof Razorpay === 'undefined') {
        reject(new Error('Razorpay SDK failed to load. Please check your internet connection.'));
        return;
      }

      const options = {
        key: orderData.keyId,
        amount: Math.round(orderData.amount * 100),
        currency: orderData.currency || 'INR',
        name: 'EShop',
        description: `Payment for Order #${orderData.orderId}`,
        order_id: orderData.razorpayOrderId,
        handler: (response: any) => {
          // Verify with backend
          this.verifyPayment({
            orderId: orderData.orderId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature
          }).subscribe({
            next: (res) => resolve(res),
            error: (err) => reject(err)
          });
        },
        modal: {
          ondismiss: () => {
            reject(new Error('Payment window closed by user'));
          }
        },
        theme: {
          color: '#09090b'
        }
      };

      const rzp = new Razorpay(options);
      rzp.open();
    });
  }
}
