import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { OrderService } from '../../services/order.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { Product, CreateProductRequest } from '../../models/product.model';
import { OrderResponse } from '../../models/order.model';

@Component({
  selector: 'app-merchant',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="merchant-container">
      <div class="merchant-header">
        <h1 class="page-title">Merchant Portal</h1>
        <span class="merchant-subtitle">List and manage your storefront inventory</span>
      </div>

      @if (!auth.isLoggedIn()) {
        <div class="state-card">
          <p class="state-title">Authentication Required</p>
          <p class="state-desc">Please sign in as a registered Merchant to access this portal.</p>
          <a routerLink="/login" class="btn-primary" style="margin-top: 14px; display: inline-block;">Sign In</a>
        </div>
      } @else if (!auth.isMerchant()) {
        <div class="state-card">
          <p class="state-title">Access Restricted</p>
          <p class="state-desc">Your current account role is {{ auth.currentUser()?.role }}. Only Merchants can manage inventory.</p>
        </div>
      } @else {
        <!-- Add Product Section with Minimize / Maximize -->
        <div class="card create-card">
          <div class="card-header collapsible-header" (click)="toggleCard()">
            <div class="title-wrap">
              <span class="card-title">Add New Product</span>
              <span class="toggle-hint">{{ isCardMinimized ? '(Click to expand)' : '(Click to collapse)' }}</span>
            </div>
            <button type="button" class="btn-toggle" (click)="$event.stopPropagation(); toggleCard()">
              {{ isCardMinimized ? 'Expand' : 'Collapse' }}
            </button>
          </div>

          @if (!isCardMinimized) {
            <form (ngSubmit)="onCreateProduct()" class="form-body">
              <div class="form-grid">
                <div class="form-group">
                  <label>Product Name</label>
                  <input type="text" [(ngModel)]="newProduct.name" name="name" required placeholder="e.g. Mechanical Gaming Keyboard" />
                </div>

                <!-- Static Category Options Dropdown -->
                <div class="form-group">
                  <label>Category</label>
                  <select [(ngModel)]="newProduct.category" name="category" required class="form-select">
                    <option value="" disabled selected>Select Category</option>
                    <option value="electronics">Electronics</option>
                    <option value="fashion">Fashion</option>
                    <option value="home">Home & Kitchen</option>
                    <option value="beauty">Beauty & Personal Care</option>
                    <option value="sports">Sports & Fitness</option>
                    <option value="books">Books & Stationery</option>
                    <option value="toys">Toys & Games</option>
                    <option value="automotive">Automotive & Tools</option>
                  </select>
                </div>

                <div class="form-group">
                  <label>Price (₹)</label>
                  <input type="number" step="0.01" [(ngModel)]="newProduct.price" name="price" required placeholder="1499.00" />
                </div>

                <div class="form-group">
                  <label>Stock Quantity</label>
                  <input type="number" [(ngModel)]="newProduct.stockQuantity" name="stock" required placeholder="25" />
                </div>

                <div class="form-group full-width">
                  <label>Product Image URL (Optional photo)</label>
                  <div class="image-input-wrap">
                    <input
                      type="url"
                      [(ngModel)]="newProduct.imageUrl"
                      name="imageUrl"
                      placeholder="e.g. https://images.unsplash.com/... or any image link"
                    />
                    @if (newProduct.imageUrl) {
                      <div class="image-preview-badge">
                        <img [src]="newProduct.imageUrl" alt="Preview" (error)="onPreviewError($event)" />
                        <span>Preview</span>
                      </div>
                    }
                  </div>
                </div>

                <div class="form-group full-width">
                  <label>Description</label>
                  <textarea [(ngModel)]="newProduct.description" name="description" rows="2" placeholder="Detailed product specifications..."></textarea>
                </div>
              </div>

              <button type="submit" class="btn-submit" [disabled]="submitting">
                {{ submitting ? 'Adding...' : 'Save Product' }}
              </button>
            </form>
          }
        </div>

        <!-- Product Inventory Table (Without Image column as requested) -->
        <div class="card">
          <div class="card-header inventory-header">
            <div class="inventory-title-group">
              <span class="card-title">Product Inventory</span>
              <span class="product-total">
                {{ searchQuery.trim() ? filteredProducts.length + ' of ' + products.length : products.length }} items
              </span>
            </div>
            @if (products.length > 0) {
              <div class="inventory-search-wrap">
                <input
                  type="text"
                  [(ngModel)]="searchQuery"
                  (ngModelChange)="onSearchChange()"
                  name="inventorySearch"
                  class="inventory-search-input"
                  placeholder="Search by name, category..."
                />
                @if (searchQuery) {
                  <button type="button" class="btn-clear-search" (click)="clearSearch()" title="Clear search">
                    Clear
                  </button>
                }
              </div>
            }
          </div>

          @if (loading) {
            <div class="state-card" style="padding: 40px;">
              <div class="spinner"></div>
              <p class="state-desc">Loading inventory...</p>
            </div>
          } @else if (products.length === 0) {
            <div class="state-card" style="padding: 40px;">
              <p class="state-title">No products listed</p>
              <p class="state-desc">Use the form above to list your first product.</p>
            </div>
          } @else if (filteredProducts.length === 0) {
            <div class="state-card" style="padding: 40px;">
              <p class="state-title">No matching products</p>
              <p class="state-desc">No inventory items match "{{ searchQuery }}".</p>
            </div>
          } @else {
            <div class="table-container">
              <table class="inventory-table">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of paginatedProducts; track p.id) {
                    <tr>
                      <td>
                        <div class="product-cell-name">{{ p.name }}</div>
                      </td>
                      <td>
                        <span class="cat-pill">{{ p.category }}</span>
                      </td>
                      <td class="product-price">₹{{ p.price }}</td>
                      <td>
                        <span class="stock-num" [class.low-stock]="p.stockQuantity <= 5">
                          {{ p.stockQuantity }}
                        </span>
                      </td>
                      <td class="text-right">
                        <div class="action-btn-group">
                          <button type="button" class="btn-edit" (click)="onOpenEditModal(p)">Edit</button>
                          <button type="button" class="btn-delete" (click)="onDeleteProduct(p)">Delete</button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Pagination Bar -->
            <div class="pagination-bar">
              <span class="pagination-info">
                Showing {{ startItemIndex }}–{{ endItemIndex }} of {{ filteredProducts.length }}
              </span>
              <div class="pagination-controls">
                <button
                  type="button"
                  class="page-btn"
                  [disabled]="currentPage === 1"
                  (click)="goToPage(currentPage - 1)"
                >
                  Prev
                </button>
                @for (page of pageNumbers; track page) {
                  <button
                    type="button"
                    class="page-btn"
                    [class.active]="page === currentPage"
                    (click)="goToPage(page)"
                  >
                    {{ page }}
                  </button>
                }
                <button
                  type="button"
                  class="page-btn"
                  [disabled]="currentPage === totalPages"
                  (click)="goToPage(currentPage + 1)"
                >
                  Next
                </button>
              </div>
            </div>
          }
        </div>

        <!-- Customer Orders & Delivery Management -->
        <div class="card">
          <div class="card-header inventory-header">
            <div class="inventory-title-group">
              <span class="card-title">Customer Orders & Delivery</span>
              <span class="product-total">{{ merchantOrders.length }} orders</span>
            </div>
            <button type="button" class="btn-toggle" (click)="loadMerchantOrders()">Refresh</button>
          </div>

          @if (ordersLoading) {
            <div class="state-card" style="padding: 40px;">
              <div class="spinner"></div>
              <p class="state-desc">Loading orders...</p>
            </div>
          } @else if (merchantOrders.length === 0) {
            <div class="state-card" style="padding: 40px;">
              <p class="state-title">No orders yet</p>
              <p class="state-desc">Orders placed for your products will appear here.</p>
            </div>
          } @else {
            <div class="table-container">
              <table class="inventory-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Items</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th class="text-right">Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (o of merchantOrders; track (o.orderId || o.id)) {
                    @for (item of o.items; track (item.orderItemId || item.productId)) {
                      <tr>
                        <td>
                          <div class="product-cell-name">#ORD-{{ o.orderId || o.id }}</div>
                          <div class="order-sub-date">{{ o.createdAt | date:'d MMM, h:mm a' }}</div>
                        </td>
                        <td>
                          <div class="order-item-line">{{ item.productName }} × {{ item.quantity }}</div>
                          @if (item.refundReason || o.refundReason) {
                            <div class="refund-reason-line">Refund reason: {{ item.refundReason || o.refundReason }}</div>
                          }
                        </td>
                        <td>
                          <span class="cat-pill">{{ o.paymentMethod }}</span>
                        </td>
                        <td class="product-price">₹{{ item.subTotal }}</td>
                        <td>
                          <span
                            class="order-status-pill"
                            [class.status-delivered]="(item.itemStatus || o.status) === 'DELIVERED'"
                            [class.status-cancelled]="(item.itemStatus || o.status) === 'CANCELLED' || (item.itemStatus || o.status) === 'FAILED'"
                            [class.status-refund]="(item.itemStatus || o.status) === 'REFUND_REQUESTED' || (item.itemStatus || o.status) === 'REFUNDED'"
                          >
                            {{ item.itemStatus || o.status }}
                          </span>
                        </td>
                        <td class="text-right">
                          <div class="action-btn-group">
                            @if ((item.itemStatus || o.status) === 'CONFIRMED') {
                              <button
                                type="button"
                                class="btn-edit"
                                [disabled]="updatingOrderId === (o.orderId || o.id)"
                                (click)="onUpdateItemStatus((o.orderId || o.id)!, item.orderItemId, 'SHIPPED')"
                              >
                                Mark Shipped
                              </button>
                              <button
                                type="button"
                                class="btn-deliver"
                                [disabled]="updatingOrderId === (o.orderId || o.id)"
                                (click)="onUpdateItemStatus((o.orderId || o.id)!, item.orderItemId, 'DELIVERED')"
                              >
                                Mark Delivered
                              </button>
                            } @else if ((item.itemStatus || o.status) === 'SHIPPED') {
                              <button
                                type="button"
                                class="btn-edit"
                                [disabled]="updatingOrderId === (o.orderId || o.id)"
                                (click)="onUpdateItemStatus((o.orderId || o.id)!, item.orderItemId, 'OUT_FOR_DELIVERY')"
                              >
                                Out for Delivery
                              </button>
                              <button
                                type="button"
                                class="btn-deliver"
                                [disabled]="updatingOrderId === (o.orderId || o.id)"
                                (click)="onUpdateItemStatus((o.orderId || o.id)!, item.orderItemId, 'DELIVERED')"
                              >
                                Mark Delivered
                              </button>
                            } @else if ((item.itemStatus || o.status) === 'OUT_FOR_DELIVERY') {
                              <button
                                type="button"
                                class="btn-deliver"
                                [disabled]="updatingOrderId === (o.orderId || o.id)"
                                (click)="onUpdateItemStatus((o.orderId || o.id)!, item.orderItemId, 'DELIVERED')"
                              >
                                Mark Delivered
                              </button>
                            } @else if ((item.itemStatus || o.status) === 'REFUND_REQUESTED') {
                              <button
                                type="button"
                                class="btn-delete"
                                [disabled]="updatingOrderId === (o.orderId || o.id)"
                                (click)="onApproveItemRefund((o.orderId || o.id)!, item.orderItemId)"
                              >
                                Approve Refund
                              </button>
                            } @else {
                              <span class="order-sub-date">—</span>
                            }
                          </div>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>
          }
        </div>

        <!-- Edit Product Modal -->
        @if (editingProduct) {
          <div class="modal-backdrop" (click)="onCloseEditModal()">
            <div class="modal-sheet" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <div>
                  <h3 class="modal-title">Edit Product</h3>
                  <span class="modal-subtitle">Update details for {{ editingProduct.name }}</span>
                </div>
                <button type="button" class="btn-close-modal" (click)="onCloseEditModal()" title="Close">✕</button>
              </div>

              <form (ngSubmit)="onSaveEdit()" class="modal-form-body">
                <div class="form-grid">
                  <div class="form-group full-width">
                    <label>Product Name</label>
                    <input type="text" [(ngModel)]="editForm.name" name="editName" required placeholder="e.g. Mechanical Gaming Keyboard" />
                  </div>

                  <div class="form-group">
                    <label>Category</label>
                    <select [(ngModel)]="editForm.category" name="editCategory" required class="form-select">
                      <option value="electronics">Electronics</option>
                      <option value="fashion">Fashion</option>
                      <option value="home">Home & Kitchen</option>
                      <option value="beauty">Beauty & Personal Care</option>
                      <option value="sports">Sports & Fitness</option>
                      <option value="books">Books & Stationery</option>
                      <option value="toys">Toys & Games</option>
                      <option value="automotive">Automotive & Tools</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label>Price (₹)</label>
                    <input type="number" step="0.01" [(ngModel)]="editForm.price" name="editPrice" required placeholder="1499.00" />
                  </div>

                  <div class="form-group full-width">
                    <label>Stock Quantity</label>
                    <input type="number" [(ngModel)]="editForm.stockQuantity" name="editStock" required placeholder="25" />
                  </div>

                  <div class="form-group full-width">
                    <label>Product Image URL (Optional photo)</label>
                    <div class="image-input-wrap">
                      <input
                        type="url"
                        [(ngModel)]="editForm.imageUrl"
                        name="editImageUrl"
                        placeholder="e.g. https://images.unsplash.com/... or any image link"
                      />
                      @if (editForm.imageUrl) {
                        <div class="image-preview-badge">
                          <img [src]="editForm.imageUrl" alt="Preview" (error)="onPreviewError($event)" />
                          <span>Preview</span>
                        </div>
                      }
                    </div>
                  </div>

                  <div class="form-group full-width">
                    <label>Description</label>
                    <textarea [(ngModel)]="editForm.description" name="editDescription" rows="3" placeholder="Detailed product specifications..."></textarea>
                  </div>
                </div>

                <div class="modal-footer-actions">
                  <button type="button" class="btn-cancel" (click)="onCloseEditModal()">Cancel</button>
                  <button type="submit" class="btn-submit" [disabled]="updating">
                    {{ updating ? 'Saving Changes...' : 'Save Changes' }}
                  </button>
                </div>
              </form>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .merchant-container {
      max-width: 1100px;
      margin: 0 auto;
      padding: 32px 20px 80px;
    }

    .merchant-header {
      margin-bottom: 24px;
    }

    .page-title {
      font-size: 26px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.5px;
      margin: 0;
    }

    .merchant-subtitle {
      font-size: 13.5px;
      color: #71717a;
      margin-top: 4px;
      display: block;
    }

    /* Cards */
    .card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 16px;
      border-bottom: 1px solid #f4f4f5;
    }

    .collapsible-header {
      cursor: pointer;
      user-select: none;
    }

    .title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .card-title {
      font-size: 16px;
      font-weight: 700;
      color: #09090b;
    }

    .toggle-hint {
      font-size: 12px;
      color: #71717a;
    }

    .product-total {
      font-size: 13px;
      color: #71717a;
      font-weight: 600;
    }

    .inventory-header {
      flex-wrap: wrap;
      gap: 12px;
    }

    .inventory-title-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .inventory-search-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1;
      max-width: 320px;
      min-width: 200px;
    }

    .inventory-search-input {
      width: 100%;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 7px 12px;
      font-size: 13px;
      color: #09090b;
      font-family: inherit;
      outline: none;
      transition: border-color 0.15s ease;
    }

    .inventory-search-input:focus {
      border-color: #09090b;
    }

    .btn-clear-search {
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      color: #09090b;
      border-radius: 0;
      padding: 7px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }

    .btn-clear-search:hover {
      background: #e4e4e7;
    }

    .btn-toggle {
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      color: #09090b;
      border-radius: 0;
      padding: 5px 14px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-toggle:hover {
      background: #e4e4e7;
    }

    .form-body {
      margin-top: 18px;
    }

    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }

    @media (max-width: 600px) {
      .form-grid {
        grid-template-columns: 1fr;
      }
    }

    .full-width {
      grid-column: 1 / -1;
    }

    .form-group label {
      display: block;
      font-size: 12px;
      font-weight: 700;
      color: #09090b;
      margin-bottom: 6px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .form-group input,
    .form-group textarea,
    .form-select {
      width: 100%;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 10px 12px;
      font-size: 13.5px;
      color: #09090b;
      box-sizing: border-box;
      font-family: inherit;
      outline: none;
      transition: all 0.15s ease;
    }

    .form-select {
      height: 42px;
      cursor: pointer;
      appearance: auto;
    }

    .form-group input:focus,
    .form-group textarea:focus,
    .form-select:focus {
      border-color: #09090b;
      box-shadow: 0 0 0 1px #09090b;
    }

    .image-input-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .image-input-wrap input {
      flex: 1;
    }

    .image-preview-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 3px 10px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      flex-shrink: 0;
    }

    .image-preview-badge img {
      width: 32px;
      height: 32px;
      object-fit: cover;
    }

    .image-preview-badge span {
      font-size: 11px;
      font-weight: 700;
      color: #52525b;
      text-transform: uppercase;
    }

    .btn-submit {
      margin-top: 16px;
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      padding: 10px 24px;
      border-radius: 0;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-submit:hover:not(:disabled) {
      background: #27272a;
    }

    .table-container {
      margin-top: 12px;
      overflow-x: auto;
    }

    .inventory-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
    }

    .inventory-table th {
      text-align: left;
      padding: 12px 14px;
      background: #fafafa;
      color: #71717a;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      border-bottom: 1px solid #e4e4e7;
    }

    .inventory-table td {
      padding: 14px;
      border-bottom: 1px solid #f4f4f5;
      color: #09090b;
      vertical-align: middle;
    }

    .product-cell-name {
      font-weight: 600;
      color: #09090b;
    }

    .cat-pill {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      color: #09090b;
      padding: 3px 8px;
      border-radius: 0;
      font-weight: 700;
    }

    .product-price {
      font-weight: 700;
      color: #09090b;
    }

    .stock-num {
      font-weight: 600;
    }

    .low-stock {
      color: #dc2626;
      font-weight: 700;
    }

    .text-muted {
      color: #71717a;
    }

    .text-right {
      text-align: right;
    }

    .action-btn-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .btn-edit {
      background: #ffffff;
      color: #09090b;
      border: 1px solid #e4e4e7;
      padding: 5px 12px;
      border-radius: 0;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-edit:hover {
      border-color: #09090b;
      background: #f4f4f5;
    }

    .btn-delete {
      background: #ffffff;
      color: #dc2626;
      border: 1px solid #fca5a5;
      padding: 5px 12px;
      border-radius: 0;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-delete:hover {
      background: #fee2e2;
    }

    /* EDIT MODAL */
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
      max-width: 640px;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.2);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: 18px 24px;
      border-bottom: 1px solid #e4e4e7;
    }

    .modal-title {
      font-size: 18px;
      font-weight: 800;
      color: #09090b;
      margin: 0;
      letter-spacing: -0.3px;
    }

    .modal-subtitle {
      font-size: 13px;
      color: #71717a;
      display: block;
      margin-top: 2px;
    }

    .btn-close-modal {
      background: transparent;
      border: none;
      font-size: 18px;
      cursor: pointer;
      color: #71717a;
    }

    .modal-form-body {
      padding: 24px;
    }

    .modal-footer-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid #f4f4f5;
    }

    .btn-cancel {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      color: #09090b;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      border-radius: 0;
      transition: all 0.15s ease;
    }

    .btn-cancel:hover {
      border-color: #09090b;
    }

    .state-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 60px 20px;
      text-align: center;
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

    .btn-primary {
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      padding: 10px 20px;
      border-radius: 0;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      text-decoration: none;
      transition: all 0.15s ease;
    }

    .btn-primary:hover {
      background: #27272a;
    }

    .spinner {
      width: 24px;
      height: 24px;
      border: 2px solid #e4e4e7;
      border-top-color: #18181b;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 12px;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .pagination-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 20px;
      border-top: 1px solid #f4f4f5;
      background: #fafafa;
      gap: 12px;
      flex-wrap: wrap;
    }

    .pagination-info {
      font-size: 12.5px;
      font-weight: 600;
      color: #71717a;
    }

    .pagination-controls {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .page-btn {
      min-width: 32px;
      height: 30px;
      padding: 0 10px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      font-size: 12px;
      font-weight: 700;
      color: #09090b;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .page-btn:hover:not(:disabled) {
      border-color: #09090b;
    }

    .page-btn.active {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }

    .page-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .order-sub-date {
      font-size: 11.5px;
      color: #71717a;
      margin-top: 2px;
    }

    .order-item-line {
      font-size: 12.5px;
      color: #27272a;
      line-height: 1.4;
    }

    .refund-reason-line {
      font-size: 11.5px;
      color: #b45309;
      margin-top: 4px;
      font-weight: 600;
    }

    .order-status-pill {
      display: inline-block;
      padding: 3px 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.4px;
      background: #f4f4f5;
      color: #18181b;
      border: 1px solid #e4e4e7;
    }

    .order-status-pill.status-delivered {
      background: #ecfdf5;
      color: #065f46;
      border-color: #a7f3d0;
    }

    .order-status-pill.status-cancelled {
      background: #fef2f2;
      color: #991b1b;
      border-color: #fecaca;
    }

    .order-status-pill.status-refund {
      background: #fffbeb;
      color: #92400e;
      border-color: #fde68a;
    }

    .btn-deliver {
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      border-radius: 0;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-deliver:hover:not(:disabled) {
      background: #27272a;
    }

    .btn-deliver:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `]
})
export class MerchantComponent implements OnInit {
  products: Product[] = [];
  loading = false;
  submitting = false;
  updating = false;
  isCardMinimized = false;
  editingProduct: Product | null = null;
  merchantOrders: OrderResponse[] = [];
  ordersLoading = false;
  updatingOrderId: number | null = null;
  searchQuery = '';
  pageSize = 8;
  currentPage = 1;

  get filteredProducts(): Product[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return this.products;
    return this.products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q))
    );
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredProducts.length / this.pageSize));
  }

  get paginatedProducts(): Product[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredProducts.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  get startItemIndex(): number {
    return this.filteredProducts.length === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get endItemIndex(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredProducts.length);
  }

  onSearchChange(): void {
    this.currentPage = 1;
    this.cdr.markForCheck();
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.currentPage = 1;
    this.cdr.markForCheck();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.cdr.markForCheck();
  }

  newProduct: CreateProductRequest = {
    name: '',
    category: 'electronics',
    price: 0,
    stockQuantity: 1,
    description: '',
    imageUrl: ''
  };

  editForm: CreateProductRequest = {
    name: '',
    category: 'electronics',
    price: 0,
    stockQuantity: 1,
    description: '',
    imageUrl: ''
  };

  constructor(
    private productService: ProductService,
    private orderService: OrderService,
    public auth: AuthService,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (this.auth.isLoggedIn() && this.auth.isMerchant()) {
      this.loadProducts();
      this.loadMerchantOrders();
    }
  }

  loadMerchantOrders(): void {
    this.ordersLoading = true;
    this.cdr.markForCheck();
    this.orderService.getMerchantOrders().subscribe({
      next: (orders) => {
        this.merchantOrders = orders || [];
        this.ordersLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.ordersLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  onUpdateOrderStatus(orderId: number, status: string): void {
    this.updatingOrderId = orderId;
    this.cdr.markForCheck();
    this.orderService.updateOrderStatus(orderId, status).subscribe({
      next: (updated) => {
        this.updatingOrderId = null;
        this.toast.success('Status updated', `Order #ORD-${orderId} is now ${updated.status}`);
        this.loadMerchantOrders();
      },
      error: (err) => {
        this.updatingOrderId = null;
        this.toast.error('Update failed', err.error?.message || 'Could not update order status');
        this.cdr.markForCheck();
      }
    });
  }

  onUpdateItemStatus(orderId: number, orderItemId: number | undefined, status: string): void {
    if (!orderItemId) {
      this.onUpdateOrderStatus(orderId, status);
      return;
    }
    this.updatingOrderId = orderId;
    this.cdr.markForCheck();
    this.orderService.updateOrderItemStatus(orderId, orderItemId, status).subscribe({
      next: () => {
        this.updatingOrderId = null;
        this.toast.success('Item status updated', `Order #ORD-${orderId} item marked ${status}`);
        this.loadMerchantOrders();
      },
      error: (err) => {
        this.updatingOrderId = null;
        this.toast.error('Update failed', err.error?.message || 'Could not update item status');
        this.cdr.markForCheck();
      }
    });
  }

  onApproveRefund(orderId: number): void {
    if (!confirm(`Approve refund for Order #ORD-${orderId}?`)) return;
    this.updatingOrderId = orderId;
    this.cdr.markForCheck();
    this.orderService.approveRefund(orderId).subscribe({
      next: () => {
        this.updatingOrderId = null;
        this.toast.success('Refund approved', `Order #ORD-${orderId} has been refunded`);
        this.loadMerchantOrders();
      },
      error: (err) => {
        this.updatingOrderId = null;
        this.toast.error('Refund failed', err.error?.message || 'Could not approve refund');
        this.cdr.markForCheck();
      }
    });
  }

  onApproveItemRefund(orderId: number, orderItemId: number | undefined): void {
    if (!orderItemId) {
      this.onApproveRefund(orderId);
      return;
    }
    if (!confirm(`Approve refund for this item in Order #ORD-${orderId}?`)) return;
    this.updatingOrderId = orderId;
    this.cdr.markForCheck();
    this.orderService.approveItemRefund(orderId, orderItemId).subscribe({
      next: () => {
        this.updatingOrderId = null;
        this.toast.success('Item refund approved', `Item in Order #ORD-${orderId} has been refunded`);
        this.loadMerchantOrders();
      },
      error: (err) => {
        this.updatingOrderId = null;
        this.toast.error('Refund failed', err.error?.message || 'Could not approve item refund');
        this.cdr.markForCheck();
      }
    });
  }

  toggleCard(): void {
    this.isCardMinimized = !this.isCardMinimized;
    this.cdr.markForCheck();
  }

  loadProducts(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.productService.getProducts().subscribe({
      next: (data) => {
        const userId = this.auth.currentUser()?.userId;
        if (userId) {
          const myProducts = data.filter((p) => !p.merchantId || p.merchantId === userId);
          this.products = myProducts.length > 0 ? myProducts : data;
        } else {
          this.products = data;
        }
        this.currentPage = Math.min(this.currentPage, this.totalPages);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  onCreateProduct(): void {
    this.submitting = true;
    this.productService.createProduct(this.newProduct).subscribe({
      next: () => {
        this.submitting = false;
        this.toast.success('Product listed!', `${this.newProduct.name} is now in your store`);
        this.newProduct = {
          name: '',
          category: 'electronics',
          price: 0,
          stockQuantity: 1,
          description: '',
          imageUrl: ''
        };
        this.loadProducts();
      },
      error: (err) => {
        this.submitting = false;
        this.toast.error('Failed to list product', err.error?.message || 'Server error');
      }
    });
  }

  onOpenEditModal(p: Product): void {
    this.editingProduct = p;
    this.editForm = {
      name: p.name,
      category: p.category,
      price: p.price,
      stockQuantity: p.stockQuantity,
      description: p.description || '',
      imageUrl: p.imageUrl || ''
    };
    this.cdr.markForCheck();
  }

  onCloseEditModal(): void {
    this.editingProduct = null;
    this.updating = false;
    this.cdr.markForCheck();
  }

  onSaveEdit(): void {
    if (!this.editingProduct) return;
    this.updating = true;
    this.productService.updateProduct(this.editingProduct.id, this.editForm).subscribe({
      next: (updated) => {
        this.updating = false;
        this.toast.success('Product updated!', `${updated.name} has been updated`);
        this.onCloseEditModal();
        this.loadProducts();
      },
      error: (err) => {
        this.updating = false;
        this.toast.error('Update failed', err.error?.message || 'Failed to update product');
        this.cdr.markForCheck();
      }
    });
  }

  onDeleteProduct(p: Product): void {
    if (!confirm(`Are you sure you want to delete "${p.name}"?`)) return;
    this.productService.deleteProduct(p.id).subscribe({
      next: () => {
        this.toast.info('Product removed', `"${p.name}" removed from catalog`);
        this.loadProducts();
      },
      error: (err) => {
        this.toast.error('Deletion failed', err.error?.message || 'Failed to delete product');
      }
    });
  }

  onPreviewError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img) {
      img.style.display = 'none';
    }
  }
}
