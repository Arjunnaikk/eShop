import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../services/order.service';
import { PaymentService } from '../../services/payment.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { OrderResponse, OrderItem } from '../../models/order.model';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="orders-container">
      <!-- HEADER -->
      <header class="page-header">
        <div class="header-titles">
          <h1 class="page-title">Orders</h1>
          <span class="page-badge">{{ orders.length }}</span>
        </div>

        @if (orders.length > 0) {
          <!-- SEARCH & TABS -->
          <div class="header-controls">
            <div class="search-wrap">
              <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                [(ngModel)]="searchQuery"
                placeholder="Search orders, items..."
                class="search-input"
              />
              @if (searchQuery) {
                <button class="btn-clear-search" (click)="searchQuery = ''" title="Clear">✕</button>
              }
            </div>

            <div class="tab-group">
              <button
                class="tab-btn"
                [class.active]="activeTab === 'all'"
                (click)="activeTab = 'all'"
              >
                All ({{ orders.length }})
              </button>
              <button
                class="tab-btn"
                [class.active]="activeTab === 'confirmed'"
                (click)="activeTab = 'confirmed'"
              >
                Active ({{ getActiveCount() }})
              </button>
              <button
                class="tab-btn"
                [class.active]="activeTab === 'pending'"
                (click)="activeTab = 'pending'"
              >
                Pending ({{ getPendingCount() }})
              </button>
              <button
                class="tab-btn"
                [class.active]="activeTab === 'cancelled'"
                (click)="activeTab = 'cancelled'"
              >
                Cancelled ({{ getCancelledCount() }})
              </button>
            </div>
          </div>
        }
      </header>

      @if (!auth.isLoggedIn()) {
        <div class="state-panel">
          <div class="state-icon-box">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8">
              <rect x="3" y="11" width="18" height="11" rx="0" ry="0"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <h2 class="state-title">Sign In Required</h2>
          <p class="state-desc">Sign in to view your orders, delivery status, and invoices.</p>
          <a routerLink="/login" class="btn-action-primary">Sign In</a>
        </div>
      } @else if (loading) {
        <div class="skeleton-list">
          <div class="skeleton-card shimmer"></div>
          <div class="skeleton-card shimmer"></div>
        </div>
      } @else if (orders.length === 0) {
        <div class="state-panel">
          <div class="state-icon-box">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8">
              <rect x="2" y="3" width="20" height="14"></rect>
              <line x1="8" y1="21" x2="16" y2="21"></line>
              <line x1="12" y1="17" x2="12" y2="21"></line>
            </svg>
          </div>
          <h2 class="state-title">No Orders Yet</h2>
          <p class="state-desc">Your order history is currently empty.</p>
          <a routerLink="/products" class="btn-action-primary">Browse Catalog</a>
        </div>
      } @else if (filteredOrders.length === 0) {
        <div class="state-panel">
          <p class="state-title">No matching orders</p>
          <p class="state-desc">No orders found for the selected filter.</p>
          <button class="btn-action-outline" (click)="activeTab = 'all'; searchQuery = ''">Reset Filters</button>
        </div>
      } @else {
        <!-- ORDERS LIST -->
        <div class="orders-stack">
          @for (order of filteredOrders; track (order.orderId || order.id)) {
            <article class="order-card">
              <!-- TOP STRIP: ID, DATE, ACTIONS -->
              <div class="card-top-bar">
                <div class="order-meta-left">
                  <div class="order-id-group">
                    <span class="order-tag">#ORD-{{ order.orderId || order.id }}</span>
                    <button
                      type="button"
                      class="btn-copy"
                      (click)="copyOrderId(order.orderId || order.id!, $event)"
                      title="Copy Order ID"
                    >
                      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="9" y="9" width="13" height="13"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                      </svg>
                    </button>
                  </div>

                  <span class="meta-sep">/</span>
                  <span class="order-timestamp">{{ order.createdAt | date:'d MMM y, h:mm a' }}</span>

                  <span class="meta-sep">/</span>
                  <span class="payment-method-tag">{{ order.paymentMethod }}</span>
                </div>

                <div class="order-meta-right">
                  <!-- STATUS PILL -->
                  <span
                    class="status-chip"
                    [class.chip-pending]="getOrderStatus(order) === 'PENDING'"
                    [class.chip-confirmed]="getOrderStatus(order) === 'CONFIRMED' || getOrderStatus(order) === 'DELIVERED'"
                    [class.chip-cancelled]="getOrderStatus(order) === 'CANCELLED'"
                  >
                    <span class="status-pip"></span>
                    {{ getOrderStatus(order) }}
                  </span>

                  <!-- ACTION BUTTONS -->
                  @if (getOrderStatus(order) === 'PENDING' && (order.paymentMethod === 'RAZORPAY' || order.paymentMethod === 'ONLINE')) {
                    <button
                      type="button"
                      class="btn-chip btn-chip-dark"
                      [disabled]="payingOrderId === (order.orderId || order.id)"
                      (click)="onPayNow(order.orderId || order.id!)"
                    >
                      @if (payingOrderId === (order.orderId || order.id)) {
                        <span class="spinner-sm"></span> Processing
                      } @else {
                        Pay Now
                      }
                    </button>
                  }

                  @if (getOrderStatus(order) === 'PENDING' || getOrderStatus(order) === 'CONFIRMED' || getOrderStatus(order) === 'SHIPPED') {
                    <button
                      type="button"
                      class="btn-chip btn-chip-danger"
                      (click)="cancelOrder(order.orderId || order.id!)"
                    >
                      Cancel
                    </button>
                  }

                  @if (getOrderStatus(order) === 'DELIVERED' && isWithinReturnWindow(order)) {
                    <button
                      type="button"
                      class="btn-chip btn-chip-outline"
                      (click)="requestRefund(order.orderId || order.id!)"
                    >
                      Request Refund
                    </button>
                  }

                  <button
                    type="button"
                    class="btn-chip btn-chip-outline"
                    (click)="openInvoice(order)"
                    title="View Invoice"
                  >
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 4px;">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                      <line x1="16" y1="13" x2="8" y2="13"></line>
                      <line x1="16" y1="17" x2="8" y2="17"></line>
                    </svg>
                    Invoice
                  </button>
                </div>
              </div>

              <!-- ITEMS GALLERY / ROWS -->
              <div class="order-items-grid">
                @for (item of order.items; track (item.orderItemId || item.productId)) {
                  <div class="order-item-card clickable-item" (click)="openProduct(item.productId)" title="View product details">
                    <img
                      [src]="getItemImage(item.productName)"
                      [alt]="item.productName"
                      class="item-thumb"
                      loading="lazy"
                    />
                    <div class="item-details">
                      <span class="item-title">{{ item.productName }}</span>
                      <div class="item-sub-meta">
                        <span class="item-qty-tag">×{{ item.quantity }}</span>
                        <span class="item-unit-price">₹{{ (item.price ?? item.unitPrice ?? 0) | number:'1.2-2' }}</span>
                        @if (item.itemStatus && item.itemStatus !== getOrderStatus(order)) {
                          <span class="item-status-tag">{{ item.itemStatus }}</span>
                        }
                      </div>
                    </div>
                    <div class="item-amount">
                      <span class="item-subtotal-val">₹{{ item.subTotal | number:'1.2-2' }}</span>
                      @if ((item.itemStatus || getOrderStatus(order)) === 'DELIVERED' && item.orderItemId && isWithinReturnWindow(order, item)) {
                        <button
                          type="button"
                          class="btn-chip btn-chip-outline btn-item-return"
                          (click)="requestItemRefund(order.orderId || order.id!, item, $event)"
                        >
                          Return Item
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>

              <!-- CARD FOOTER STRIP: SUMMARY & TOTAL -->
              <div class="card-footer-strip">
                <div class="footer-left-info">
                  <span class="item-count-text">
                    {{ order.items?.length || 0 }} {{ (order.items?.length === 1) ? 'product' : 'products' }}
                  </span>
                </div>
                <div class="footer-right-total">
                  <span class="total-caption">Total</span>
                  <span class="total-figure">₹{{ order.totalAmount | number:'1.2-2' }}</span>
                </div>
              </div>
            </article>
          }
        </div>
      }

      <!-- INVOICE MODAL -->
      @if (selectedInvoiceOrder) {
        <div class="modal-backdrop" (click)="closeInvoice()">
          <div class="modal-sheet" (click)="$event.stopPropagation()">
            <div class="invoice-header">
              <div class="invoice-brand">
                <div class="logo-box">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2">
                    <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                    <polyline points="2 17 12 22 22 17"></polyline>
                    <polyline points="2 12 12 17 22 12"></polyline>
                  </svg>
                </div>
                <span class="invoice-brand-title">ESHOP</span>
              </div>
              <button class="btn-close-modal" (click)="closeInvoice()" title="Close">✕</button>
            </div>

            <div class="invoice-body">
              <div class="invoice-top-details">
                <div>
                  <span class="inv-label">Invoice Ref</span>
                  <span class="inv-val">#INV-ORD-{{ selectedInvoiceOrder.orderId || selectedInvoiceOrder.id }}</span>
                </div>
                <div>
                  <span class="inv-label">Date</span>
                  <span class="inv-val">{{ selectedInvoiceOrder.createdAt | date:'d MMMM y, h:mm a' }}</span>
                </div>
                <div>
                  <span class="inv-label">Payment Method</span>
                  <span class="inv-val">{{ selectedInvoiceOrder.paymentMethod }}</span>
                </div>
              </div>

              <div class="invoice-table">
                <div class="inv-table-header">
                  <span>Item</span>
                  <span style="text-align: center;">Qty</span>
                  <span style="text-align: right;">Unit Price</span>
                  <span style="text-align: right;">Subtotal</span>
                </div>
                @for (item of selectedInvoiceOrder.items; track item.productId) {
                  <div class="inv-table-row">
                    <span class="inv-item-name">{{ item.productName }}</span>
                    <span style="text-align: center;">{{ item.quantity }}</span>
                    <span style="text-align: right;">₹{{ (item.price ?? item.unitPrice ?? 0) | number:'1.2-2' }}</span>
                    <span style="text-align: right; font-weight: 700;">₹{{ item.subTotal | number:'1.2-2' }}</span>
                  </div>
                }
              </div>

              <div class="invoice-totals">
                <div class="tot-row">
                  <span>Subtotal</span>
                  <span>₹{{ selectedInvoiceOrder.totalAmount | number:'1.2-2' }}</span>
                </div>
                <div class="tot-row">
                  <span>Shipping & Delivery</span>
                  <span>Free</span>
                </div>
                <div class="tot-row grand">
                  <span>Grand Total</span>
                  <span>₹{{ selectedInvoiceOrder.totalAmount | number:'1.2-2' }}</span>
                </div>
              </div>
            </div>

            <div class="invoice-footer">
              <button class="btn-action-outline" (click)="closeInvoice()">Close</button>
              <button class="btn-action-primary" (click)="printInvoice()">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px;">
                  <polyline points="6 9 6 2 18 2 18 9"></polyline>
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                  <rect x="6" y="14" width="12" height="8"></rect>
                </svg>
                Print Invoice
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
      background: #fafafa;
      min-height: 100vh;
    }

    .orders-container {
      max-width: 1080px;
      margin: 0 auto;
      padding: 32px 20px 80px;
    }

    /* HEADER */
    .page-header {
      margin-bottom: 24px;
    }

    .header-titles {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 16px;
    }

    .page-title {
      font-size: 26px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.5px;
      margin: 0;
    }

    .page-badge {
      font-size: 13px;
      font-weight: 700;
      background: #09090b;
      color: #ffffff;
      padding: 2px 8px;
      border-radius: 0;
    }

    .header-controls {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
    }

    .search-wrap {
      position: relative;
      flex: 1;
      min-width: 240px;
      max-width: 380px;
    }

    .search-icon {
      position: absolute;
      left: 10px;
      top: 50%;
      transform: translateY(-50%);
      width: 14px;
      height: 14px;
      color: #71717a;
    }

    .search-input {
      width: 100%;
      height: 36px;
      padding: 0 32px 0 32px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      font-size: 13px;
      color: #09090b;
      outline: none;
      transition: border-color 0.15s ease;
      box-sizing: border-box;
    }

    .search-input:focus {
      border-color: #09090b;
    }

    .btn-clear-search {
      position: absolute;
      right: 8px;
      top: 50%;
      transform: translateY(-50%);
      background: transparent;
      border: none;
      color: #71717a;
      cursor: pointer;
      font-size: 12px;
    }

    .tab-group {
      display: flex;
      gap: 4px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      padding: 3px;
    }

    .tab-btn {
      background: transparent;
      border: none;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      color: #71717a;
      cursor: pointer;
      border-radius: 0;
      transition: all 0.15s ease;
    }

    .tab-btn:hover {
      color: #09090b;
    }

    .tab-btn.active {
      background: #09090b;
      color: #ffffff;
    }

    /* ORDERS STACK */
    .orders-stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .order-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      box-shadow: none;
      transition: border-color 0.2s ease;
    }

    .order-card:hover {
      border-color: #09090b;
    }

    /* CARD TOP BAR */
    .card-top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 18px;
      background: #fafafa;
      border-bottom: 1px solid #f4f4f5;
      gap: 12px;
      flex-wrap: wrap;
    }

    .order-meta-left {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: #71717a;
      flex-wrap: wrap;
    }

    .order-id-group {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .order-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;
      font-weight: 800;
      color: #09090b;
      font-size: 14px;
    }

    .btn-copy {
      background: transparent;
      border: none;
      color: #a1a1aa;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      padding: 2px;
      transition: color 0.15s ease;
    }

    .btn-copy:hover {
      color: #09090b;
    }

    .meta-sep {
      color: #d4d4d8;
    }

    .payment-method-tag {
      font-size: 11px;
      font-weight: 700;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      padding: 1px 6px;
      color: #09090b;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .order-meta-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* BUTTON CHIPS */
    .btn-chip {
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 700;
      border-radius: 0;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      transition: all 0.15s ease;
      border: 1px solid transparent;
    }

    .btn-chip-dark {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }
    .btn-chip-dark:hover {
      background: #27272a;
    }

    .btn-chip-outline {
      background: #ffffff;
      color: #09090b;
      border-color: #e4e4e7;
    }
    .btn-chip-outline:hover {
      border-color: #09090b;
    }

    .btn-chip-danger {
      background: #ffffff;
      color: #dc2626;
      border-color: #fecaca;
    }
    .btn-chip-danger:hover {
      background: #fef2f2;
    }

    /* STATUS CHIPS */
    .status-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.5px;
      padding: 3px 10px;
      border-radius: 0;
      text-transform: uppercase;
      border: 1px solid #e4e4e7;
      background: #ffffff;
      color: #52525b;
    }

    .status-pip {
      width: 6px;
      height: 6px;
      background: #71717a;
    }

    .chip-pending {
      border-color: #fde68a;
      background: #fffbeb;
      color: #b45309;
    }
    .chip-pending .status-pip {
      background: #d97706;
    }

    .chip-confirmed {
      border-color: #bbf7d0;
      background: #f0fdf4;
      color: #15803d;
    }
    .chip-confirmed .status-pip {
      background: #16a34a;
    }

    .chip-cancelled {
      border-color: #fecaca;
      background: #fef2f2;
      color: #b91c1c;
    }
    .chip-cancelled .status-pip {
      background: #dc2626;
    }

    /* ITEMS GALLERY */
    .order-items-grid {
      padding: 12px 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .order-item-card {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 8px 0;
      border-bottom: 1px solid #fafafa;
    }

    .order-item-card:last-child {
      border-bottom: none;
    }

    .item-thumb {
      width: 48px;
      height: 48px;
      object-fit: cover;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      flex-shrink: 0;
    }

    .item-details {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .item-title {
      font-size: 13px;
      font-weight: 700;
      color: #09090b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-sub-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: #71717a;
    }

    .item-qty-tag {
      font-weight: 700;
      color: #09090b;
      background: #f4f4f5;
      padding: 0 4px;
      border: 1px solid #e4e4e7;
      font-size: 11px;
    }

    .item-amount {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 14px;
      text-align: right;
      flex-shrink: 0;
    }

    .item-subtotal-val {
      font-size: 14px;
      font-weight: 800;
      color: #09090b;
      min-width: 72px;
    }

    /* CARD FOOTER */
    .card-footer-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 18px;
      background: #fafafa;
      border-top: 1px solid #f4f4f5;
    }

    .item-count-text {
      font-size: 12px;
      font-weight: 600;
      color: #71717a;
    }

    .footer-right-total {
      display: flex;
      align-items: baseline;
      gap: 8px;
    }

    .total-caption {
      font-size: 11px;
      text-transform: uppercase;
      font-weight: 700;
      letter-spacing: 0.5px;
      color: #71717a;
    }

    .total-figure {
      font-size: 18px;
      font-weight: 900;
      color: #09090b;
      letter-spacing: -0.3px;
    }

    /* STATE PANEL */
    .state-panel {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      padding: 60px 20px;
      text-align: center;
      max-width: 480px;
      margin: 40px auto;
    }

    .state-icon-box {
      margin-bottom: 12px;
      color: #71717a;
    }

    .state-title {
      font-size: 17px;
      font-weight: 800;
      color: #09090b;
      margin: 0 0 4px;
    }

    .state-desc {
      font-size: 13px;
      color: #71717a;
      margin: 0 0 16px;
    }

    .btn-action-primary {
      background: #09090b;
      color: #ffffff;
      padding: 8px 18px;
      font-size: 13px;
      font-weight: 700;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      border: 1px solid #09090b;
      cursor: pointer;
    }

    .btn-action-primary:hover {
      background: #27272a;
    }

    .btn-action-outline {
      background: #ffffff;
      color: #09090b;
      padding: 8px 18px;
      font-size: 13px;
      font-weight: 700;
      border: 1px solid #e4e4e7;
      cursor: pointer;
    }

    .btn-action-outline:hover {
      border-color: #09090b;
    }

    /* SKELETON */
    .skeleton-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .skeleton-card {
      height: 140px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
    }

    .shimmer {
      background: linear-gradient(90deg, #f4f4f5 25%, #e4e4e7 50%, #f4f4f5 75%);
      background-size: 200% 100%;
      animation: shimmerAnim 1.4s infinite;
    }

    @keyframes shimmerAnim {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .spinner-sm {
      display: inline-block;
      width: 10px;
      height: 10px;
      border: 2px solid #ffffff;
      border-top-color: transparent;
      animation: spin 0.8s linear infinite;
      margin-right: 4px;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* MODAL */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .modal-sheet {
      background: #ffffff;
      border: 1px solid #09090b;
      width: 100%;
      max-width: 600px;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.2);
    }

    .invoice-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      border-bottom: 1px solid #e4e4e7;
    }

    .invoice-brand {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .logo-box {
      width: 28px;
      height: 28px;
      background: #09090b;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .invoice-brand-title {
      font-size: 16px;
      font-weight: 900;
      letter-spacing: 1px;
    }

    .btn-close-modal {
      background: transparent;
      border: none;
      font-size: 16px;
      cursor: pointer;
      color: #71717a;
    }

    .invoice-body {
      padding: 20px;
    }

    .invoice-top-details {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px solid #f4f4f5;
      margin-bottom: 16px;
    }

    .inv-label {
      display: block;
      font-size: 11px;
      color: #71717a;
      text-transform: uppercase;
      font-weight: 700;
      letter-spacing: 0.5px;
    }

    .inv-val {
      font-size: 13px;
      font-weight: 700;
      color: #09090b;
    }

    .invoice-table {
      margin-bottom: 16px;
      border: 1px solid #e4e4e7;
    }

    .inv-table-header {
      display: grid;
      grid-template-columns: 2fr 1fr 1.5fr 1.5fr;
      padding: 8px 12px;
      background: #fafafa;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #71717a;
      border-bottom: 1px solid #e4e4e7;
    }

    .inv-table-row {
      display: grid;
      grid-template-columns: 2fr 1fr 1.5fr 1.5fr;
      padding: 10px 12px;
      font-size: 13px;
      border-bottom: 1px solid #f4f4f5;
      align-items: center;
    }

    .inv-table-row:last-child {
      border-bottom: none;
    }

    .inv-item-name {
      font-weight: 700;
      color: #09090b;
    }

    .invoice-totals {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-top: 12px;
      border-top: 1px solid #e4e4e7;
    }

    .tot-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: #71717a;
    }

    .tot-row.grand {
      font-size: 16px;
      font-weight: 900;
      color: #09090b;
      padding-top: 6px;
      border-top: 1px dashed #e4e4e7;
    }

    .invoice-footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 14px 20px;
      background: #fafafa;
      border-top: 1px solid #e4e4e7;
    }

    .clickable-item {
      cursor: pointer;
      transition: background 0.15s ease;
    }

    .clickable-item:hover {
      background: #fafafa;
    }

    .clickable-item:hover .item-title {
      text-decoration: underline;
    }

    .item-status-tag {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      color: #18181b;
      letter-spacing: 0.3px;
    }

    .btn-item-return {
      margin-top: 0;
      font-size: 11px;
      font-weight: 700;
      padding: 5px 12px;
      letter-spacing: 0.2px;
      white-space: nowrap;
      transition: all 0.15s ease;
    }

    .btn-item-return:hover {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }
  `]
})
export class OrdersComponent implements OnInit {
  orders: OrderResponse[] = [];
  loading = false;
  payingOrderId: number | null = null;
  activeTab: 'all' | 'confirmed' | 'pending' | 'cancelled' = 'all';
  searchQuery = '';
  selectedInvoiceOrder: OrderResponse | null = null;

  constructor(
    private orderService: OrderService,
    private paymentService: PaymentService,
    public auth: AuthService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  openProduct(productId: number): void {
    this.router.navigate(['/products'], { queryParams: { productId } });
  }

  isWithinReturnWindow(order: OrderResponse, item?: OrderItem): boolean {
    const ref = item?.deliveredAt || order.deliveredAt || order.createdAt;
    if (!ref) return true;
    const deliveredMs = new Date(ref).getTime();
    if (Number.isNaN(deliveredMs)) return true;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    return Date.now() - deliveredMs <= sevenDaysMs;
  }

  requestItemRefund(orderId: number, item: OrderItem, event: MouseEvent): void {
    event.stopPropagation();
    if (!item.orderItemId) return;
    const reason = prompt(`Enter reason for returning "${item.productName}":`);
    if (!reason || !reason.trim()) return;
    this.orderService.requestItemRefund(orderId, item.orderItemId, reason.trim()).subscribe({
      next: () => {
        this.toast.info('Return requested', `Return requested for ${item.productName}`);
        this.loadOrders();
      },
      error: (err) => {
        this.toast.error('Return request failed', err.error?.message || 'Could not request item return');
      }
    });
  }

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.loadOrders();
    }
  }

  loadOrders(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.orderService.getOrderHistory().subscribe({
      next: (orders) => {
        const currentUserId = this.auth.currentUser()?.userId;
        if (currentUserId) {
          this.orders = (orders || []).filter((o) => o.userId === currentUserId);
        } else {
          this.orders = orders || [];
        }
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  get filteredOrders(): OrderResponse[] {
    let list = this.orders;

    if (this.activeTab === 'pending') {
      list = list.filter((o) => this.getOrderStatus(o) === 'PENDING');
    } else if (this.activeTab === 'confirmed') {
      list = list.filter((o) => {
        const s = this.getOrderStatus(o);
        return s === 'CONFIRMED' || s === 'DELIVERED';
      });
    } else if (this.activeTab === 'cancelled') {
      list = list.filter((o) => this.getOrderStatus(o) === 'CANCELLED');
    }

    const q = this.searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((o) => {
        const idStr = String(o.orderId || o.id || '');
        const itemsMatch = (o.items || []).some((it) => it.productName.toLowerCase().includes(q));
        const payMatch = (o.paymentMethod || '').toLowerCase().includes(q);
        return idStr.includes(q) || itemsMatch || payMatch;
      });
    }

    return list;
  }

  getOrderStatus(order: OrderResponse): string {
    return order.status || order.orderStatus || 'CONFIRMED';
  }

  getActiveCount(): number {
    return this.orders.filter((o) => {
      const s = this.getOrderStatus(o);
      return s === 'CONFIRMED' || s === 'DELIVERED';
    }).length;
  }

  getPendingCount(): number {
    return this.orders.filter((o) => this.getOrderStatus(o) === 'PENDING').length;
  }

  getCancelledCount(): number {
    return this.orders.filter((o) => this.getOrderStatus(o) === 'CANCELLED').length;
  }

  copyOrderId(id: number, event: MouseEvent): void {
    event.stopPropagation();
    navigator.clipboard.writeText(`ORD-${id}`);
    this.toast.info('Copied', `Order #ORD-${id} copied to clipboard`);
  }

  openInvoice(order: OrderResponse): void {
    this.selectedInvoiceOrder = order;
    this.cdr.markForCheck();
  }

  closeInvoice(): void {
    this.selectedInvoiceOrder = null;
    this.cdr.markForCheck();
  }

  printInvoice(): void {
    window.print();
  }

  getItemImage(name: string): string {
    const text = (name || '').toLowerCase();
    if (text.includes('phone') || text.includes('iphone') || text.includes('mobile')) {
      return 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=160&q=80';
    }
    if (text.includes('tv') || text.includes('screen') || text.includes('display')) {
      return 'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=160&q=80';
    }
    if (text.includes('headphone') || text.includes('audio') || text.includes('earbud')) {
      return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=160&q=80';
    }
    if (text.includes('keyboard') || text.includes('mouse') || text.includes('game') || text.includes('gaming')) {
      return 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=160&q=80';
    }
    if (text.includes('shirt') || text.includes('hoodie') || text.includes('jacket') || text.includes('apparel') || text.includes('cotton')) {
      return 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=160&q=80';
    }
    if (text.includes('book') || text.includes('clean code') || text.includes('data')) {
      return 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=160&q=80';
    }
    if (text.includes('watch') || text.includes('wallet') || text.includes('bag') || text.includes('backpack')) {
      return 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=160&q=80';
    }
    if (text.includes('chair') || text.includes('desk') || text.includes('lamp') || text.includes('home')) {
      return 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=160&q=80';
    }
    if (text.includes('vegie') || text.includes('food')) {
      return 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=160&q=80';
    }
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=160&q=80';
  }

  cancelOrder(id: number): void {
    if (!confirm(`Are you sure you want to cancel order #${id}?`)) return;
    this.orderService.cancelOrder(id).subscribe({
      next: () => {
        this.toast.info('Order cancelled', `Order #${id} has been cancelled`);
        this.loadOrders();
      },
      error: (err) => {
        this.toast.error('Cancellation failed', err.error?.message || 'Could not cancel order');
      }
    });
  }

  requestRefund(id: number): void {
    const reason = prompt(`Enter reason for refunding Order #${id}:`);
    if (!reason || !reason.trim()) return;
    this.orderService.requestRefund(id, reason.trim()).subscribe({
      next: () => {
        this.toast.info('Refund requested', `Refund request submitted for Order #${id}`);
        this.loadOrders();
      },
      error: (err) => {
        this.toast.error('Refund request failed', err.error?.message || 'Could not request refund');
      }
    });
  }

  onPayNow(orderId: number): void {
    if (this.payingOrderId === orderId) return;
    this.payingOrderId = orderId;
    this.cdr.markForCheck();

    const paymentIdempotencyKey = crypto.randomUUID();
    this.paymentService.createOrder(orderId, paymentIdempotencyKey).subscribe({
      next: (razorpayOrder) => {
        this.paymentService.openRazorpayModal(razorpayOrder)
          .then(() => {
            this.payingOrderId = null;
            this.toast.success('Payment verified!', `Order #${orderId} confirmed successfully`);
            this.loadOrders();
          })
          .catch(() => {
            this.payingOrderId = null;
            this.toast.info('Payment window closed', 'You can retry payment anytime');
            this.loadOrders();
          });
      },
      error: () => {
        this.payingOrderId = null;
        this.toast.error('Payment failed', 'Payment initiation failed. Please try again.');
        this.cdr.markForCheck();
      }
    });
  }
}
