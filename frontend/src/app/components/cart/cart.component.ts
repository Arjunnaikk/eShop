import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { ProductService } from '../../services/product.service';
import { OrderService } from '../../services/order.service';
import { PaymentService } from '../../services/payment.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { CartResponse } from '../../models/cart.model';
import { RecommendationItem } from '../../models/order.model';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="cart-container">
      <div class="cart-header">
        <h2 class="page-title">Your Cart</h2>
        <span class="cart-subtitle">
          {{ cart?.totalItemsCount || 0 }} {{ (cart?.totalItemsCount === 1) ? 'item' : 'items' }} selected for checkout
        </span>
      </div>

      @if (!auth.isLoggedIn()) {
        <div class="state-card">
          <p class="state-title">Sign in required</p>
          <p class="state-desc">Please sign in to view your cart and proceed to checkout.</p>
          <a routerLink="/login" class="btn-primary" style="margin-top: 16px; display: inline-block;">Sign In</a>
        </div>
      } @else if (loading) {
        <div class="state-card">
          <div class="spinner"></div>
          <p class="state-desc">Loading your shopping cart...</p>
        </div>
      } @else if (!cart || cart.items.length === 0) {
        <div class="state-card">
          <p class="state-title">Your cart is empty</p>
          <p class="state-desc">You have no items in your cart. Discover products from our catalog.</p>
          <a routerLink="/products" class="btn-primary" style="margin-top: 16px; display: inline-block;">Browse Products</a>
        </div>
      } @else {
        <div class="cart-layout">
          <!-- Left Column: Item Cards -->
          <div class="items-column">
            <div class="items-list">
              @for (item of cart.items; track item.cartItemId) {
                <div class="cart-item-card">
                  <div class="item-main">
                    <div class="item-details">
                      <h3 class="item-name">{{ item.productName }}</h3>
                      <span class="item-unit-price">₹{{ item.unitPrice }} per unit</span>
                    </div>

                    <div class="item-subtotal-wrap">
                      <span class="subtotal-label">Subtotal</span>
                      <span class="subtotal-value">₹{{ item.subTotal }}</span>
                    </div>
                  </div>

                  <div class="item-actions-row">
                    <div class="qty-stepper">
                      <button
                        type="button"
                        class="btn-step"
                        (click)="changeQty(item.productId, item.quantity - 1)"
                        [disabled]="item.quantity <= 1"
                        aria-label="Decrease quantity"
                      >
                        -
                      </button>
                      <span class="qty-display">{{ item.quantity }}</span>
                      <button
                        type="button"
                        class="btn-step"
                        [class.btn-step-limit]="isAtStockLimit(item.productId, item.quantity)"
                        (click)="changeQty(item.productId, item.quantity + 1)"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      class="btn-remove"
                      (click)="removeItem(item.productId)"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              }
            </div>

            <div class="cart-footer-bar">
              <button type="button" class="btn-clear-cart" (click)="clearCart()">
                Clear All Items
              </button>
            </div>

            @if (cartRecommendations.length > 0) {
              <div class="cart-fbt-panel">
                <h4 class="cart-fbt-title">Frequently Bought Together</h4>
                <div class="cart-fbt-grid">
                  @for (rec of cartRecommendations; track rec.productId) {
                    <div class="cart-fbt-card">
                      <div class="cart-fbt-info">
                        <span class="cart-fbt-name">{{ rec.productName }}</span>
                        <span class="cart-fbt-meta">₹{{ rec.price }} • {{ rec.reason }}</span>
                      </div>
                      <button type="button" class="btn-fbt-add" (click)="addRecommendedToCart(rec)">
                        + Add
                      </button>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Right Column: Sticky Summary Card -->
          <div class="summary-column">
            <div class="summary-card">
              <h3 class="summary-heading">Order Summary</h3>

              <div class="summary-details">
                <div class="summary-row">
                  <span class="label-muted">Subtotal ({{ cart.totalItemsCount }} items)</span>
                  <span class="val-bold">₹{{ cart.totalAmount }}</span>
                </div>
                <div class="summary-row">
                  <span class="label-muted">Shipping</span>
                  <span class="free-badge">FREE</span>
                </div>

                @if (availableLoyaltyPoints > 0) {
                  <label class="loyalty-redeem-box">
                    <input type="checkbox" [(ngModel)]="useLoyaltyPoints" name="useLoyaltyPoints" />
                    <div class="loyalty-redeem-text">
                      <span class="loyalty-redeem-title">Use Loyalty Points ({{ availableLoyaltyPoints }} pts)</span>
                      <span class="loyalty-redeem-sub">Save ₹{{ getEstimatedDiscount() }} on this order (max 50%)</span>
                    </div>
                  </label>
                }

                @if (useLoyaltyPoints && getEstimatedDiscount() > 0) {
                  <div class="summary-row">
                    <span class="label-muted">Loyalty Discount</span>
                    <span class="discount-val">-₹{{ getEstimatedDiscount() }}</span>
                  </div>
                }

                <div class="summary-divider"></div>
                <div class="summary-row total-row">
                  <span class="total-label">Total Amount</span>
                  <span class="total-amount">₹{{ getFinalPayableAmount() }}</span>
                </div>
              </div>

              <!-- Payment Method Selection -->
              <div class="payment-section">
                <span class="payment-title">Select Payment</span>

                <div
                  class="payment-card"
                  [class.selected]="paymentMethod === 'RAZORPAY'"
                  (click)="paymentMethod = 'RAZORPAY'"
                >
                  <div class="payment-header">
                    <span class="radio-dot">{{ paymentMethod === 'RAZORPAY' ? '●' : '○' }}</span>
                    <span class="method-title">Razorpay Online</span>
                    <span class="instant-pill">Instant</span>
                  </div>
                  <p class="method-desc">UPI (GPay, PhonePe), Cards & NetBanking</p>
                </div>

                <div
                  class="payment-card"
                  [class.selected]="paymentMethod === 'COD'"
                  (click)="paymentMethod = 'COD'"
                >
                  <div class="payment-header">
                    <span class="radio-dot">{{ paymentMethod === 'COD' ? '●' : '○' }}</span>
                    <span class="method-title">Cash on Delivery</span>
                  </div>
                  <p class="method-desc">Pay cash when your order arrives</p>
                </div>
              </div>

              @if (errorMessage) {
                <div class="alert-error">{{ errorMessage }}</div>
              }

              <!-- Checkout Button -->
              <button
                type="button"
                class="btn-checkout"
                [disabled]="processing"
                (click)="onCheckout()"
              >
                @if (processing) {
                  <span class="spinner-btn"></span> {{ processingText }}
                } @else {
                  {{ paymentMethod === 'RAZORPAY' ? ('Pay with Razorpay • ₹' + cart.totalAmount) : 'Place Order (COD)' }}
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .cart-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 36px 20px 80px;
    }

    .cart-header {
      margin-bottom: 28px;
    }

    .page-title {
      font-size: 28px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.5px;
    }

    .cart-subtitle {
      font-size: 14px;
      color: #71717a;
      margin-top: 4px;
      display: block;
    }

    .cart-layout {
      display: grid;
      grid-template-columns: 1.6fr 1fr;
      gap: 32px;
      align-items: start;
    }

    @media (max-width: 860px) {
      .cart-layout {
        grid-template-columns: 1fr;
      }
    }

    /* Left: Item Cards (Light Mode) */
    .items-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .cart-item-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 12px;
      padding: 22px 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .cart-item-card:hover {
      border-color: #a1a1aa;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.06);
    }

    .item-main {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 18px;
      gap: 16px;
    }

    .item-name {
      font-size: 18px;
      font-weight: 700;
      color: #09090b;
      letter-spacing: -0.3px;
      margin-bottom: 4px;
    }

    .item-unit-price {
      font-size: 13px;
      color: #71717a;
    }

    .item-subtotal-wrap {
      text-align: right;
    }

    .subtotal-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #a1a1aa;
      display: block;
      margin-bottom: 2px;
    }

    .subtotal-value {
      font-size: 20px;
      font-weight: 800;
      color: #09090b;
    }

    .item-actions-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 14px;
      border-top: 1px solid #f4f4f5;
    }

    .qty-stepper {
      display: flex;
      align-items: center;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
    }

    .btn-step {
      background: transparent;
      color: #09090b;
      border: none;
      width: 34px;
      height: 34px;
      font-size: 16px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .btn-step:hover:not(:disabled) {
      background: #e4e4e7;
    }

    .btn-step:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    .qty-display {
      padding: 0 12px;
      font-size: 14px;
      font-weight: 700;
      color: #09090b;
    }

    .btn-remove {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      color: #71717a;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-remove:hover {
      background: #fee2e2;
      border-color: #fca5a5;
      color: #dc2626;
    }

    .cart-footer-bar {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }

    .btn-clear-cart {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      color: #71717a;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-clear-cart:hover {
      color: #dc2626;
      border-color: #fca5a5;
      background: #fee2e2;
    }

    /* Right: Sticky Summary Card (Light Mode) */
    .summary-column {
      position: sticky;
      top: 90px;
    }

    .summary-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 14px;
      padding: 26px 24px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
    }

    .summary-heading {
      font-size: 18px;
      font-weight: 700;
      color: #09090b;
      margin-bottom: 20px;
      letter-spacing: -0.3px;
    }

    .summary-details {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 22px;
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 14px;
    }

    .label-muted {
      color: #71717a;
    }

    .val-bold {
      font-weight: 600;
      color: #09090b;
    }

    .free-badge {
      font-size: 11px;
      font-weight: 700;
      color: #16a34a;
      background: #dcfce7;
      padding: 2px 8px;
      border-radius: 4px;
    }

    .summary-divider {
      height: 1px;
      background: #e4e4e7;
      margin: 4px 0;
    }

    .total-row {
      font-size: 16px;
      padding-top: 4px;
    }

    .total-label {
      font-weight: 700;
      color: #09090b;
    }

    .total-amount {
      font-size: 22px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.5px;
    }

    /* Payment Radio Cards */
    .payment-section {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 22px;
    }

    .payment-title {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #71717a;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .payment-card {
      border: 1px solid #e4e4e7;
      border-radius: 10px;
      padding: 14px;
      cursor: pointer;
      background: #ffffff;
      transition: all 0.15s ease;
    }

    .payment-card:hover {
      border-color: #a1a1aa;
      background: #fafafa;
    }

    .payment-card.selected {
      border-color: #18181b;
      background: #f4f4f5;
      box-shadow: 0 0 0 1px #18181b;
    }

    .payment-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }

    .radio-dot {
      font-size: 13px;
      color: #18181b;
    }

    .method-title {
      font-size: 14px;
      font-weight: 600;
      color: #09090b;
    }

    .instant-pill {
      margin-left: auto;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      background: #dcfce7;
      color: #16a34a;
      border: 1px solid #bbf7d0;
      padding: 2px 6px;
      border-radius: 4px;
    }

    .method-desc {
      font-size: 12px;
      color: #71717a;
      padding-left: 22px;
      line-height: 1.3;
    }

    .alert-error {
      background: #fee2e2;
      border: 1px solid #fca5a5;
      color: #dc2626;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 13px;
      margin-top: 14px;
    }

    .btn-checkout {
      width: 100%;
      background: #18181b;
      color: #ffffff;
      border: none;
      padding: 14px;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 700;
      margin-top: 18px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      transition: background 0.15s ease;
    }

    .btn-checkout:hover:not(:disabled) {
      background: #27272a;
    }

    .btn-primary {
      background: #18181b;
      color: #ffffff;
      padding: 10px 20px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      transition: background 0.15s ease;
    }

    .btn-primary:hover {
      background: #27272a;
    }

    .state-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 14px;
      padding: 70px 20px;
      text-align: center;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }

    .state-title {
      font-size: 18px;
      font-weight: 700;
      color: #09090b;
      margin-bottom: 6px;
    }

    .state-desc {
      font-size: 14px;
      color: #71717a;
    }

    .spinner {
      width: 26px;
      height: 26px;
      border: 2px solid #e4e4e7;
      border-top-color: #18181b;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 14px;
    }

    .spinner-btn {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid #ffffff;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .loyalty-redeem-box {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 12px;
      border: 1px solid #e4e4e7;
      background: #fafafa;
      cursor: pointer;
      margin: 4px 0;
    }

    .loyalty-redeem-box input[type="checkbox"] {
      margin-top: 3px;
      accent-color: #09090b;
      cursor: pointer;
    }

    .loyalty-redeem-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .loyalty-redeem-title {
      font-size: 13px;
      font-weight: 700;
      color: #09090b;
    }

    .loyalty-redeem-sub {
      font-size: 11.5px;
      color: #71717a;
    }

    .discount-val {
      font-weight: 700;
      color: #16a34a;
    }

    .cart-fbt-panel {
      margin-top: 20px;
      padding: 16px 18px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
    }

    .cart-fbt-title {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #09090b;
      margin: 0 0 12px 0;
    }

    .cart-fbt-grid {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .cart-fbt-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      background: #fafafa;
      border: 1px solid #e4e4e7;
    }

    .cart-fbt-info {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .cart-fbt-name {
      font-size: 13px;
      font-weight: 700;
      color: #09090b;
    }

    .cart-fbt-meta {
      font-size: 11.5px;
      color: #71717a;
    }

    .btn-fbt-add {
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
    }

    .btn-fbt-add:hover {
      background: #27272a;
    }

    .btn-step-limit {
      color: #a1a1aa;
      opacity: 0.45;
      cursor: not-allowed;
    }
  `]
})
export class CartComponent implements OnInit {
  cart: CartResponse | null = null;
  loading = false;
  processing = false;
  processingText = 'Placing Order...';
  errorMessage = '';
  paymentMethod: 'COD' | 'RAZORPAY' = 'RAZORPAY';
  availableLoyaltyPoints = 0;
  useLoyaltyPoints = false;
  cartRecommendations: RecommendationItem[] = [];
  stockMap = new Map<number, number>();

  constructor(
    private cartService: CartService,
    private productService: ProductService,
    private orderService: OrderService,
    private paymentService: PaymentService,
    public auth: AuthService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    // 0ms instant display from localStorage cache
    this.cart = this.cartService.cart();
  }

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.loadCart();
      this.loadLoyaltyPoints();
      this.loadProductStocks();
    }
  }

  loadProductStocks(): void {
    this.productService.getProducts().subscribe({
      next: (products) => {
        this.stockMap = new Map((products || []).map((p) => [p.id, p.stockQuantity]));
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  isAtStockLimit(productId: number, currentQty: number): boolean {
    const maxStock = this.stockMap.get(productId);
    return maxStock !== undefined && currentQty >= maxStock;
  }

  loadLoyaltyPoints(): void {
    const userId = this.auth.currentUser()?.userId;
    if (!userId) return;
    this.auth.getLoyaltySummary(userId).subscribe({
      next: (summary) => {
        this.availableLoyaltyPoints = summary.loyaltyPoints || 0;
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  getEstimatedDiscount(): number {
    if (!this.cart || this.availableLoyaltyPoints <= 0) return 0;
    const maxCap = Math.floor((Number(this.cart.totalAmount) || 0) * 0.5);
    return Math.min(this.availableLoyaltyPoints, Math.max(0, maxCap));
  }

  getFinalPayableAmount(): number {
    if (!this.cart) return 0;
    const total = Number(this.cart.totalAmount) || 0;
    const discount = this.useLoyaltyPoints ? this.getEstimatedDiscount() : 0;
    return Math.max(0, Math.round((total - discount) * 100) / 100);
  }

  loadCart(): void {
    // Only show spinner if we don't already have a cached cart
    if (!this.cart) {
      this.loading = true;
      this.cdr.markForCheck();
    }
    this.cartService.getCart().subscribe({
      next: (cart) => {
        this.cart = cart;
        this.loading = false;
        this.loadCartRecommendations();
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  loadCartRecommendations(): void {
    const ids = (this.cart?.items || []).map((i) => i.productId);
    if (ids.length === 0) {
      this.cartRecommendations = [];
      return;
    }
    this.orderService.getFrequentlyBoughtTogether(ids, 3).subscribe({
      next: (recs) => {
        this.cartRecommendations = recs || [];
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  addRecommendedToCart(rec: RecommendationItem): void {
    this.cartService.addToCart(rec.productId, 1).subscribe({
      next: (updatedCart) => {
        this.cart = updatedCart;
        this.toast.success('Added to cart', `${rec.productName} added`);
        this.loadCartRecommendations();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.toast.error('Could not add item', err.error?.message || 'Add to cart failed');
      }
    });
  }

  changeQty(productId: number, newQty: number): void {
    if (newQty < 1) return;
    const maxStock = this.stockMap.get(productId);
    if (maxStock !== undefined && newQty > maxStock) {
      this.toast.error('Stock limit reached', `More items cannot be added — only ${maxStock} in stock.`);
      return;
    }
    this.cartService.updateQuantity(productId, newQty).subscribe({
      next: () => {
        this.toast.info('Quantity updated', 'Item count adjusted in cart');
      },
      error: (err) => {
        this.cart = this.cartService.cart();
        this.toast.error('Cannot add more items', err.error?.message || 'More items cannot be added — stock limit reached.');
        this.cdr.markForCheck();
      }
    });
    // Instant 0ms update from local signal
    this.cart = this.cartService.cart();
    this.cdr.markForCheck();
  }

  removeItem(productId: number): void {
    const item = this.cart?.items.find((i) => i.productId === productId);
    const itemName = item?.productName || 'this item';
    if (!confirm(`Are you sure you want to remove ${itemName} from your cart?`)) {
      return;
    }
    this.cartService.removeItem(productId).subscribe({
      next: () => {
        this.toast.info('Item removed', `${itemName} was removed from your cart`);
      },
      error: (err) => {
        this.cart = this.cartService.cart();
        this.toast.error('Failed to remove item', err.error?.message);
        this.cdr.markForCheck();
      }
    });
    // Instant 0ms update from local signal
    this.cart = this.cartService.cart();
    this.cdr.markForCheck();
  }

  clearCart(): void {
    if (!confirm('Are you sure you want to clear all items from your shopping cart?')) {
      return;
    }
    this.cartService.clearCart().subscribe({
      next: () => {
        this.toast.info('Cart cleared', 'All items have been removed');
      },
      error: (err) => {
        this.cart = this.cartService.cart();
        this.toast.error('Failed to clear cart', err.error?.message);
        this.cdr.markForCheck();
      }
    });
    // Instant 0ms update from local signal
    this.cart = null;
    this.cdr.markForCheck();
  }

  onCheckout(): void {
    if (this.processing) return;
    this.errorMessage = '';
    this.processing = true;
    this.processingText = 'Creating order...';
    this.cdr.markForCheck();

    const orderIdempotencyKey = crypto.randomUUID();
    const paymentIdempotencyKey = crypto.randomUUID();

    this.orderService.placeOrder(this.paymentMethod, orderIdempotencyKey, this.useLoyaltyPoints).subscribe({
      next: (order) => {
        const orderId = order.orderId || order.id!;

        if (this.paymentMethod === 'RAZORPAY') {
          this.processingText = 'Connecting to Razorpay...';
          this.cdr.markForCheck();

          this.paymentService.createOrder(orderId, paymentIdempotencyKey).subscribe({
            next: (razorpayOrder) => {
              this.cart = null;
              this.paymentService.openRazorpayModal(razorpayOrder)
                .then(() => {
                  this.processing = false;
                  this.toast.success('Payment verified!', `Order #${orderId} confirmed successfully`);
                  this.router.navigate(['/orders']);
                })
                .catch(() => {
                  this.processing = false;
                  this.toast.info('Order placed', 'Complete payment in Order History');
                  this.router.navigate(['/orders']);
                });
            },
            error: () => {
              this.processing = false;
              this.toast.error('Payment gateway unavailable', 'Order saved as pending');
              this.router.navigate(['/orders']);
            }
          });
        } else {
          this.processing = false;
          this.cart = null;
          this.toast.success('Order placed!', 'Cash on delivery order has been created');
          this.router.navigate(['/orders']);
        }
      },
      error: (err) => {
        this.processing = false;
        this.errorMessage = err.error?.message || 'Checkout failed. Please try again.';
        this.toast.error('Checkout failed', this.errorMessage);
        this.cdr.markForCheck();
      }
    });
  }
}