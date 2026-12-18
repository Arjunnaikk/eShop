import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { CartResponse, CartItem } from '../models/cart.model';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly baseUrl = '/api/cart';
  private readonly storageKey = 'eshop_cart_cache';

  // Initialize cart signal immediately from localStorage (0ms startup latency)
  cart = signal<CartResponse | null>(this.loadFromStorage());

  constructor(private http: HttpClient) {}

  private loadFromStorage(): CartResponse | null {
    try {
      const saved = localStorage.getItem(this.storageKey);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }

  private saveToStorage(cart: CartResponse | null): void {
    try {
      if (cart && cart.items && cart.items.length > 0) {
        localStorage.setItem(this.storageKey, JSON.stringify(cart));
      } else {
        localStorage.removeItem(this.storageKey);
      }
    } catch {}
  }

  private calculateTotals(items: CartItem[]): { totalItemsCount: number; totalAmount: number } {
    let totalItemsCount = 0;
    let totalAmount = 0;
    for (const item of items) {
      totalItemsCount += item.quantity;
      totalAmount += item.subTotal;
    }
    return {
      totalItemsCount,
      totalAmount: Math.round(totalAmount * 100) / 100
    };
  }

  getCart(): Observable<CartResponse> {
    return this.http.get<CartResponse>(this.baseUrl).pipe(
      tap((serverCart) => {
        this.cart.set(serverCart);
        this.saveToStorage(serverCart);
      }),
      catchError((err) => {
        // If offline or network error, keep using cached cart
        return throwError(() => err);
      })
    );
  }

  addToCart(productId: number, quantity: number = 1): Observable<CartResponse> {
    const prevCart = this.cart();

    // Optimistic Local Update (0ms)
    if (prevCart && prevCart.items) {
      const existing = prevCart.items.find((item) => item.productId === productId);
      if (existing) {
        const newQty = existing.quantity + quantity;
        const newSubtotal = Math.round(existing.unitPrice * newQty * 100) / 100;
        const updatedItems = prevCart.items.map((item) =>
          item.productId === productId ? { ...item, quantity: newQty, subTotal: newSubtotal } : item
        );
        const { totalItemsCount, totalAmount } = this.calculateTotals(updatedItems);
        const optimisticCart: CartResponse = {
          ...prevCart,
          items: updatedItems,
          totalItemsCount,
          totalAmount
        };
        this.cart.set(optimisticCart);
        this.saveToStorage(optimisticCart);
      }
    }

    // Silent background sync to backend
    return this.http.post<CartResponse>(this.baseUrl, { productId, quantity }).pipe(
      tap((serverCart) => {
        this.cart.set(serverCart);
        this.saveToStorage(serverCart);
      }),
      catchError((err) => {
        // Rollback on error
        if (prevCart) {
          this.cart.set(prevCart);
          this.saveToStorage(prevCart);
        }
        return throwError(() => err);
      })
    );
  }

  updateQuantity(productId: number, quantity: number): Observable<CartResponse> {
    const prevCart = this.cart();

    // 1. Optimistic Local Update (0ms - Instant UI response)
    if (prevCart && prevCart.items) {
      const updatedItems = prevCart.items.map((item) => {
        if (item.productId === productId) {
          const newSubtotal = Math.round(item.unitPrice * quantity * 100) / 100;
          return { ...item, quantity, subTotal: newSubtotal };
        }
        return item;
      });

      const { totalItemsCount, totalAmount } = this.calculateTotals(updatedItems);
      const optimisticCart: CartResponse = {
        ...prevCart,
        items: updatedItems,
        totalItemsCount,
        totalAmount
      };

      this.cart.set(optimisticCart);
      this.saveToStorage(optimisticCart);
    }

    // 2. Silent background sync to backend
    return this.http.put<CartResponse>(`${this.baseUrl}/${productId}`, { quantity }).pipe(
      tap((serverCart) => {
        this.cart.set(serverCart);
        this.saveToStorage(serverCart);
      }),
      catchError((err) => {
        // Rollback on error
        if (prevCart) {
          this.cart.set(prevCart);
          this.saveToStorage(prevCart);
        }
        return throwError(() => err);
      })
    );
  }

  removeItem(productId: number): Observable<void> {
    const prevCart = this.cart();

    // 1. Optimistic Local Removal (0ms - Instant UI response)
    if (prevCart && prevCart.items) {
      const updatedItems = prevCart.items.filter((item) => item.productId !== productId);
      if (updatedItems.length === 0) {
        this.cart.set(null);
        this.saveToStorage(null);
      } else {
        const { totalItemsCount, totalAmount } = this.calculateTotals(updatedItems);
        const optimisticCart: CartResponse = {
          ...prevCart,
          items: updatedItems,
          totalItemsCount,
          totalAmount
        };
        this.cart.set(optimisticCart);
        this.saveToStorage(optimisticCart);
      }
    }

    // 2. Silent background sync to backend
    return this.http.delete<void>(`${this.baseUrl}/${productId}`).pipe(
      catchError((err) => {
        // Rollback on error
        if (prevCart) {
          this.cart.set(prevCart);
          this.saveToStorage(prevCart);
        }
        return throwError(() => err);
      })
    );
  }

  clearCart(): Observable<void> {
    const prevCart = this.cart();

    // 1. Optimistic Local Clear (0ms)
    this.cart.set(null);
    this.saveToStorage(null);

    // 2. Silent background sync to backend
    return this.http.delete<void>(`${this.baseUrl}/clear`).pipe(
      catchError((err) => {
        // Rollback on error
        if (prevCart) {
          this.cart.set(prevCart);
          this.saveToStorage(prevCart);
        }
        return throwError(() => err);
      })
    );
  }

  getItemQuantity(productId: number): number {
    const currentCart = this.cart();
    if (!currentCart || !currentCart.items) return 0;
    const found = currentCart.items.find((item) => item.productId === productId);
    return found ? found.quantity : 0;
  }
}