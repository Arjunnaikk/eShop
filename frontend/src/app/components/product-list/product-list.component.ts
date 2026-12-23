import { Component, OnInit, ChangeDetectorRef, effect, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { CartService } from '../../services/cart.service';
import { OrderService } from '../../services/order.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { Product, ProductReviewSummary } from '../../models/product.model';
import { RecommendationItem } from '../../models/order.model';

interface CategoryItem {
  id: string;
  name: string;
  gridClass: string;
  imageUrl: string;
  keywords: string[];
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="home-container">
      <!-- PART 1: 8-CATEGORY ASYMMETRIC BENTO GRID (6PX TIGHT GAP) -->
      <section class="categories-section">
        <div class="bento-mosaic">
          @for (cat of categories; track cat.id) {
            <div
              class="bento-tile {{ cat.gridClass }}"
              [class.active]="activeCategory === cat.id"
              (click)="selectCategory(cat.id)"
            >
              <img
                [src]="cat.imageUrl"
                [alt]="cat.name"
                class="bento-bg"
                loading="eager"
              />
              <div class="bento-overlay"></div>
              <div class="bento-content">
                <h3 class="cat-name">{{ cat.name }}</h3>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- PART 1.5: RECOMMENDED FOR YOU (ASSOCIATION + USER HISTORY) -->
      @if (recommendedProducts.length > 0 && !activeCategory && !searchKeyword && !loading) {
        <section class="recommended-section">
          <div class="rec-header">
            <h2 class="section-title">Recommended for You</h2>
            <span class="rec-subtitle">{{ auth.isLoggedIn() ? 'Based on your orders & shopper trends' : 'Popular picks' }}</span>
          </div>
          <div class="rec-grid">
            @for (rec of recommendedProducts; track rec.product.id) {
              <div class="rec-card" (click)="openProductModal(rec.product)">
                <img
                  [src]="getProductImage(rec.product)"
                  [alt]="rec.product.name"
                  class="rec-thumb"
                  loading="lazy"
                  (error)="onImageError($event, rec.product)"
                />
                <div class="rec-body">
                  <span class="rec-reason">{{ rec.reason }}</span>
                  <h4 class="rec-title">{{ rec.product.name }}</h4>
                  <span class="rec-price">₹{{ rec.product.price }}</span>
                </div>
              </div>
            }
          </div>
        </section>
      }

      <!-- PART 2: SHARP MODERN PRODUCT CARDS -->
      <section id="products-section" class="products-section">
        <div class="section-header">
          <div class="title-with-pill">
            <h2 class="section-title">Products</h2>
            @if (activeCategory) {
              <span class="active-pill">
                {{ getActiveCategoryName() }}
                <button class="btn-pill-reset" (click)="selectCategory('')" title="Reset filter">✕</button>
              </span>
            }
          </div>
          <div class="header-right-controls">
            <label class="stock-filter-toggle">
              <input type="checkbox" [(ngModel)]="inStockOnly" (ngModelChange)="onFilterOptionChange()" />
              <span>In Stock Only</span>
            </label>
            <select [(ngModel)]="sortBy" (ngModelChange)="onFilterOptionChange()" class="sort-select" aria-label="Sort products">
              <option value="relevance">Sort: Relevance</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
            <span class="product-count">{{ filteredProducts.length }} products found</span>
          </div>
        </div>

        <!-- SKELETON LOADING STATE -->
        @if (loading) {
          <div class="product-grid">
            @for (sk of skeletonItems; track sk) {
              <div class="skeleton-card">
                <div class="skeleton-img shimmer"></div>
                <div class="skeleton-body">
                  <div class="skeleton-badge shimmer"></div>
                  <div class="skeleton-line skeleton-title shimmer"></div>
                  <div class="skeleton-line skeleton-desc shimmer"></div>
                  <div class="skeleton-line skeleton-desc-short shimmer"></div>
                  <div class="skeleton-footer">
                    <div class="skeleton-price shimmer"></div>
                    <div class="skeleton-btn shimmer"></div>
                  </div>
                </div>
              </div>
            }
          </div>
        } @else if (filteredProducts.length === 0) {
          <div class="state-container">
            <p class="empty-title">No products found</p>
            <p class="empty-desc">No items matched your filter or search query.</p>
            <button class="btn-reset-catalog" (click)="resetAllFilters()">
              Clear Filters
            </button>
          </div>
        } @else {
          <div class="product-grid">
            @for (p of visibleProducts; track p.id) {
              <div class="product-card" (click)="openProductModal(p)">
                <!-- Image Flush at Top (No rounded corners, covers top completely) -->
                <div class="card-image-box">
                  <img
                    [src]="getProductImage(p)"
                    [alt]="p.name"
                    class="product-thumb-img"
                    loading="lazy"
                    (error)="onImageError($event, p)"
                  />
                  <!-- Sharp Modern Badges Overlay -->
                  <div class="card-badges-overlay">
                    <span class="category-badge">{{ p.category }}</span>
                    <span class="stock-badge" [class.out-of-stock]="p.stockQuantity === 0">
                      {{ p.stockQuantity > 0 ? (p.stockQuantity + ' in stock') : 'Out of Stock' }}
                    </span>
                  </div>
                </div>

                <!-- Product Body Details -->
                <div class="card-body">
                  <div class="card-content">
                    <h3 class="product-name" [title]="p.name">{{ p.name }}</h3>
                    <p class="product-desc">{{ p.description }}</p>
                  </div>

                  <!-- Card Bottom (Price + Action) -->
                  <div class="card-footer">
                    <div class="price-block">
                      <span class="price-label">Price</span>
                      <div class="price-value">
                        <span class="currency">₹</span>
                        <span class="amount">{{ p.price }}</span>
                      </div>
                    </div>

                    <div class="action-block">
                      @if (p.stockQuantity === 0) {
                        <button class="btn-disabled" disabled>Sold Out</button>
                      } @else if (getCartQuantity(p.id) === 0) {
                        <button class="btn-add-cart" (click)="handleAddToCart($event, p)">
                          Add to Cart
                        </button>
                      } @else {
                        <div class="qty-control" (click)="$event.stopPropagation()">
                          <button class="btn-qty" (click)="handleDecreaseQty($event, p)">-</button>
                          <span class="qty-num">{{ getCartQuantity(p.id) }}</span>
                          <button
                            class="btn-qty"
                            [class.btn-qty-limit]="getCartQuantity(p.id) >= p.stockQuantity"
                            (click)="handleIncreaseQty($event, p)"
                          >
                            +
                          </button>
                        </div>
                      }
                    </div>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- INFINITE SCROLL FOOTER -->
          @if (hasMoreProducts) {
            <div class="infinite-scroll-bar">
              <span class="infinite-info">
                @if (loadingMore) {
                  Loading more products...
                } @else {
                  Showing {{ visibleProducts.length }} of {{ filteredProducts.length }} products
                }
              </span>
              <button type="button" class="btn-load-more" (click)="loadMoreProducts()">
                Load More
              </button>
            </div>
          } @else if (filteredProducts.length > pageSize) {
            <div class="infinite-scroll-bar">
              <span class="infinite-info">All {{ filteredProducts.length }} products loaded</span>
            </div>
          }
        }
      </section>

      <!-- PART 3: PRODUCT POPUP DIALOG (MODAL) -->
      @if (selectedProduct) {
        <div class="modal-backdrop" (click)="closeProductModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <!-- Close Button -->
            <button
              type="button"
              class="btn-modal-close"
              (click)="closeProductModal()"
              title="Close dialog (Esc)"
              aria-label="Close dialog"
            >
              ✕
            </button>

            <!-- Modal Content Grid -->
            <div class="modal-grid">
              <!-- Left: Image Showcase -->
              <div class="modal-image-col">
                <img
                  [src]="getProductImage(selectedProduct)"
                  [alt]="selectedProduct.name"
                  class="modal-product-img"
                  (error)="onImageError($event, selectedProduct)"
                />
                <div class="modal-image-badges">
                  <span class="category-badge">{{ selectedProduct.category }}</span>
                  <span class="stock-badge" [class.out-of-stock]="selectedProduct.stockQuantity === 0">
                    {{ selectedProduct.stockQuantity > 0 ? (selectedProduct.stockQuantity + ' in stock') : 'Out of Stock' }}
                  </span>
                </div>
              </div>

              <!-- Right: Detailed Information & Actions -->
              <div class="modal-details-col">
                <div class="modal-header-meta">
                  <span class="modal-category-label">{{ selectedProduct.category }}</span>
                </div>

                <h2 class="modal-title">{{ selectedProduct.name }}</h2>

                <!-- Price Row -->
                <div class="modal-price-box">
                  <div class="modal-price-wrap">
                    <span class="modal-currency">₹</span>
                    <span class="modal-price-val">{{ selectedProduct.price }}</span>
                  </div>
                  <span class="modal-tax-tag">Inclusive of all taxes</span>
                </div>

                <div class="modal-divider"></div>

                <!-- Product Description -->
                <div class="modal-desc-wrap">
                  <h4 class="modal-section-title">Overview & Specifications</h4>
                  <p class="modal-desc-text">{{ selectedProduct.description }}</p>
                </div>

                <div class="modal-divider"></div>

                <!-- Purchase Action Controls -->
                <div class="modal-actions-box">
                  @if (selectedProduct.stockQuantity === 0) {
                    <button class="btn-disabled modal-full-btn" disabled>Out of Stock</button>
                  } @else if (getCartQuantity(selectedProduct.id) === 0) {
                    <button class="btn-modal-add-cart" (click)="onAddToCart(selectedProduct)">
                      Add to Cart • ₹{{ selectedProduct.price }}
                    </button>
                  } @else {
                    <div class="modal-in-cart-block">
                      <span class="in-cart-msg">Already in your cart:</span>
                      <div class="qty-control modal-qty-control">
                        <button class="btn-qty" (click)="decreaseQty(selectedProduct)">-</button>
                        <span class="qty-num">{{ getCartQuantity(selectedProduct.id) }}</span>
                        <button
                          class="btn-qty"
                          [class.btn-qty-limit]="getCartQuantity(selectedProduct.id) >= selectedProduct.stockQuantity"
                          (click)="increaseQty(selectedProduct)"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  }
                </div>

                @if (modalAssociatedProducts.length > 0) {
                  <div class="modal-fbt-section">
                    <span class="modal-section-title">Frequently Bought Together</span>
                    <div class="modal-fbt-list">
                      @for (item of modalAssociatedProducts; track item.product.id) {
                        <div class="modal-fbt-chip" (click)="openProductModal(item.product)">
                          <img [src]="getProductImage(item.product)" [alt]="item.product.name" class="fbt-thumb" />
                          <div class="fbt-info">
                            <span class="fbt-name">{{ item.product.name }}</span>
                            <span class="fbt-meta">₹{{ item.product.price }} • {{ item.reason }}</span>
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                }

                <!-- CUSTOMER REVIEWS & FEEDBACK -->
                <div class="modal-reviews-section">
                  <div class="reviews-header-row">
                    <span class="modal-section-title">Customer Reviews</span>
                    @if (reviewsSummary && reviewsSummary.reviewCount > 0) {
                      <span class="avg-rating-pill">
                        ★ {{ reviewsSummary.averageRating }} ({{ reviewsSummary.reviewCount }})
                      </span>
                    }
                  </div>

                  @if (auth.isLoggedIn()) {
                    <div class="review-form">
                      <div class="star-picker">
                        @for (star of [1, 2, 3, 4, 5]; track star) {
                          <button
                            type="button"
                            class="star-btn"
                            [class.active]="star <= reviewRating"
                            (click)="reviewRating = star"
                          >
                            ★
                          </button>
                        }
                        <span class="star-label">{{ reviewRating }}/5</span>
                      </div>
                      <textarea
                        [(ngModel)]="reviewComment"
                        rows="2"
                        class="review-textarea"
                        placeholder="Share your feedback on this product..."
                      ></textarea>
                      <button
                        type="button"
                        class="btn-submit-review"
                        [disabled]="submittingReview || !reviewComment.trim()"
                        (click)="submitReview()"
                      >
                        {{ submittingReview ? 'Submitting...' : 'Submit Review' }}
                      </button>
                    </div>
                  }

                  @if (reviewsLoading) {
                    <p class="reviews-empty">Loading reviews...</p>
                  } @else if (!reviewsSummary || reviewsSummary.reviews.length === 0) {
                    <p class="reviews-empty">No reviews yet. Be the first to review this product.</p>
                  } @else {
                    <div class="reviews-list">
                      @for (rev of reviewsSummary.reviews; track rev.id) {
                        <div class="review-item">
                          <div class="review-item-top">
                            <span class="review-author">{{ rev.userName }}</span>
                            <span class="review-stars">{{ '★'.repeat(rev.rating) }}{{ '☆'.repeat(5 - rev.rating) }}</span>
                          </div>
                          <p class="review-text">{{ rev.comment }}</p>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .home-container {
      max-width: 1260px;
      margin: 0 auto;
      padding: 24px 20px 80px;
    }

    /* TOP 8-CATEGORY BENTO GRID (6PX TIGHT GAP) */
    .categories-section {
      margin-bottom: 36px;
    }

    .bento-mosaic {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }

    .tile-1 { grid-column: span 2; height: 210px; }
    .tile-2 { grid-column: span 1; height: 210px; }
    .tile-3 { grid-column: span 1; height: 210px; }

    .tile-4 { grid-column: span 1; height: 180px; }
    .tile-5 { grid-column: span 1; height: 180px; }
    .tile-6 { grid-column: span 2; height: 180px; }

    .tile-7 { grid-column: span 2; height: 180px; }
    .tile-8 { grid-column: span 2; height: 180px; }

    @media (max-width: 960px) {
      .bento-mosaic {
        grid-template-columns: repeat(2, 1fr);
      }
      .tile-1, .tile-2, .tile-3, .tile-4, .tile-5, .tile-6, .tile-7, .tile-8 {
        grid-column: span 1 !important;
        height: 180px !important;
      }
    }

    @media (max-width: 580px) {
      .bento-mosaic {
        grid-template-columns: 1fr;
      }
      .tile-1, .tile-2, .tile-3, .tile-4, .tile-5, .tile-6, .tile-7, .tile-8 {
        grid-column: span 1 !important;
        height: 160px !important;
      }
    }

    .bento-tile {
      position: relative;
      border-radius: 0;
      border: 1px solid #e4e4e7;
      overflow: hidden;
      cursor: pointer;
      background: #ffffff;
      box-shadow: none;
      transition: all 0.2s ease;
    }

    .bento-tile:hover {
      border-color: #09090b;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
      transform: translateY(-1px);
    }

    .bento-tile.active {
      border-color: #09090b;
      box-shadow: 0 0 0 2px #09090b;
    }

    .bento-bg {
      position: absolute;
      top: -10px;
      left: -10px;
      width: calc(100% + 20px);
      height: calc(100% + 20px);
      object-fit: cover;
      filter: blur(2.5px) brightness(0.82);
      transform: scale(1.04);
      transition: filter 0.35s ease, transform 0.35s ease;
      display: block;
      pointer-events: none;
    }

    .bento-tile:hover .bento-bg {
      filter: blur(0.5px) brightness(0.92);
      transform: scale(1.01);
    }

    .bento-tile.active .bento-bg {
      filter: blur(0px) brightness(0.96);
      transform: scale(1.0);
    }

    .bento-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(0, 0, 0, 0.74) 0%, rgba(0, 0, 0, 0.22) 55%, rgba(0, 0, 0, 0.08) 100%);
      transition: background 0.3s ease;
    }

    .bento-tile:hover .bento-overlay {
      background: linear-gradient(to top, rgba(0, 0, 0, 0.65) 0%, rgba(0, 0, 0, 0.15) 55%, transparent 100%);
    }

    .bento-content {
      position: relative;
      z-index: 10;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      padding: 18px 20px;
    }

    .cat-name {
      font-size: 17px;
      font-weight: 700;
      color: #ffffff;
      margin: 0;
      letter-spacing: -0.3px;
      line-height: 1.25;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.4);
    }

    /* PRODUCTS CATALOG */
    .products-section {
      scroll-margin-top: 80px;
    }

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
    }

    .section-title {
      font-size: 24px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.5px;
    }

    .title-with-pill {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .active-pill {
      font-size: 11.5px;
      font-weight: 700;
      padding: 4px 10px;
      background: #f4f4f5;
      color: #09090b;
      border-radius: 0;
      border: 1px solid #09090b;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .btn-pill-reset {
      background: transparent;
      border: none;
      color: #71717a;
      cursor: pointer;
      font-size: 11px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2px;
    }

    .btn-pill-reset:hover {
      color: #09090b;
    }

    .product-count {
      font-size: 13px;
      color: #71717a;
      font-weight: 500;
    }

    /* PRODUCT GRID */
    .product-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
    }

    /* SKELETON CARDS */
    .skeleton-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .skeleton-img {
      width: 100%;
      height: 230px;
      border-bottom: 1px solid #e4e4e7;
    }

    .skeleton-body {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .skeleton-badge {
      width: 60px;
      height: 18px;
    }

    .skeleton-line {
      height: 14px;
      border-radius: 0;
    }

    .skeleton-title {
      width: 75%;
      height: 18px;
    }

    .skeleton-desc {
      width: 95%;
    }

    .skeleton-desc-short {
      width: 60%;
    }

    .skeleton-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 10px;
      padding-top: 12px;
      border-top: 1px solid #f4f4f5;
    }

    .skeleton-price {
      width: 70px;
      height: 22px;
    }

    .skeleton-btn {
      width: 96px;
      height: 36px;
    }

    .shimmer {
      background: linear-gradient(90deg, #f4f4f5 25%, #e4e4e7 50%, #f4f4f5 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
    }

    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }

    /* SHARP MODERN PRODUCT CARD */
    .product-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      box-shadow: none;
      transition: all 0.2s ease;
      position: relative;
      overflow: hidden;
      cursor: pointer;
    }

    .product-card:hover {
      border-color: #09090b;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
      transform: translateY(-2px);
    }

    /* IMAGE COVERS TOP ENTIRELY */
    .card-image-box {
      position: relative;
      width: 100%;
      height: 230px;
      border-radius: 0;
      overflow: hidden;
      background: #f4f4f5;
      border-bottom: 1px solid #e4e4e7;
      margin: 0;
    }

    .product-thumb-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transition: transform 0.35s ease;
    }

    .product-card:hover .product-thumb-img {
      transform: scale(1.04);
    }

    /* SHARP BADGES OVERLAY */
    .card-badges-overlay {
      position: absolute;
      inset: 0;
      padding: 10px 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      pointer-events: none;
      background: linear-gradient(to bottom, rgba(0, 0, 0, 0.28) 0%, transparent 45%);
    }

    .category-badge {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      background: #ffffff;
      color: #09090b;
      border: 1px solid #09090b;
      padding: 3px 8px;
      border-radius: 0;
      font-weight: 800;
    }

    .stock-badge {
      font-size: 10.5px;
      font-weight: 700;
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(4px);
      color: #27272a;
      border: 1px solid rgba(228, 228, 231, 0.9);
      padding: 3px 8px;
      border-radius: 0;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .stock-badge.out-of-stock {
      background: #09090b;
      border-color: #09090b;
      color: #ffffff;
      font-weight: 800;
    }

    /* CARD BODY */
    .card-body {
      padding: 16px 18px 18px;
      display: flex;
      flex-direction: column;
      flex: 1;
      justify-content: space-between;
      gap: 14px;
    }

    .card-content {
      flex: 1;
    }

    .product-name {
      font-size: 16.5px;
      font-weight: 700;
      color: #09090b;
      margin: 0 0 6px 0;
      letter-spacing: -0.2px;
      line-height: 1.35;
    }

    .product-desc {
      font-size: 13px;
      color: #71717a;
      line-height: 1.5;
      margin: 0;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 14px;
      border-top: 1px solid #f4f4f5;
    }

    .price-block {
      display: flex;
      flex-direction: column;
    }

    .price-label {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #a1a1aa;
      font-weight: 700;
    }

    .price-value {
      display: flex;
      align-items: baseline;
      color: #09090b;
    }

    .currency {
      font-size: 14px;
      font-weight: 600;
      color: #71717a;
      margin-right: 2px;
    }

    .amount {
      font-size: 21px;
      font-weight: 800;
      letter-spacing: -0.4px;
    }

    /* SHARP BUTTONS (NO ROUNDED CORNERS) */
    .btn-add-cart {
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      border-radius: 0;
      height: 38px;
      padding: 0 16px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-add-cart:hover {
      background: #ffffff;
      color: #09090b;
    }

    .btn-disabled {
      background: #f4f4f5;
      color: #a1a1aa;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      height: 38px;
      padding: 0 14px;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .qty-control {
      display: flex;
      align-items: center;
      background: #ffffff;
      border: 1px solid #09090b;
      border-radius: 0;
      height: 38px;
      overflow: hidden;
    }

    .btn-qty {
      background: transparent;
      color: #09090b;
      border: none;
      border-radius: 0;
      width: 32px;
      height: 100%;
      font-size: 16px;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.12s ease;
    }

    .btn-qty:hover {
      background: #f4f4f5;
    }

    .btn-qty-limit {
      color: #a1a1aa;
      opacity: 0.45;
      cursor: not-allowed;
    }

    .qty-num {
      padding: 0 10px;
      font-size: 13px;
      font-weight: 700;
      color: #09090b;
    }

    .state-container {
      text-align: center;
      padding: 70px 20px;
      color: #71717a;
    }

    .empty-title {
      font-size: 17px;
      font-weight: 700;
      color: #09090b;
      margin-bottom: 6px;
    }

    .empty-desc {
      font-size: 14px;
    }

    .btn-reset-catalog {
      margin-top: 16px;
      background: #18181b;
      color: #ffffff;
      padding: 8px 18px;
      border-radius: 0;
      border: 1px solid #18181b;
      font-size: 12.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-reset-catalog:hover {
      background: #ffffff;
      color: #18181b;
    }

    /* PART 3: PRODUCT POPUP DIALOG (MODAL) */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(4px);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .modal-dialog {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      width: 100%;
      max-width: 860px;
      max-height: 88vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      position: relative;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.25);
      animation: modalFadeIn 0.2s ease-out;
    }

    @keyframes modalFadeIn {
      from {
        opacity: 0;
        transform: scale(0.97);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }

    .btn-modal-close {
      position: absolute;
      top: 14px;
      right: 18px;
      z-index: 20;
      width: 34px;
      height: 34px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      font-size: 15px;
      color: #09090b;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .btn-modal-close:hover {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }

    .modal-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .modal-image-col {
      position: relative;
      background: #f4f4f5;
      min-height: 360px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-right: 1px solid #e4e4e7;
      overflow: hidden;
    }

    .modal-product-img {
      width: 100%;
      height: 100%;
      min-height: 360px;
      max-height: 88vh;
      object-fit: cover;
      display: block;
    }

    .modal-image-badges {
      position: absolute;
      top: 14px;
      left: 14px;
      display: flex;
      gap: 8px;
    }

    .modal-details-col {
      padding: 32px 30px 32px 28px;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      max-height: 88vh;
      scrollbar-width: thin;
      scrollbar-color: rgba(113, 113, 122, 0.45) transparent;
    }

    .modal-details-col::-webkit-scrollbar,
    .reviews-list::-webkit-scrollbar {
      width: 5px;
    }

    .modal-details-col::-webkit-scrollbar-track,
    .reviews-list::-webkit-scrollbar-track {
      background: transparent;
    }

    .modal-details-col::-webkit-scrollbar-thumb,
    .reviews-list::-webkit-scrollbar-thumb {
      background: rgba(113, 113, 122, 0.4);
      border-radius: 999px;
    }

    .modal-details-col::-webkit-scrollbar-thumb:hover,
    .reviews-list::-webkit-scrollbar-thumb:hover {
      background: rgba(113, 113, 122, 0.75);
    }

    @media (max-width: 760px) {
      .modal-dialog {
        overflow-y: auto;
      }

      .modal-grid {
        grid-template-columns: 1fr;
        overflow: visible;
      }

      .modal-details-col {
        overflow-y: visible;
        max-height: none;
      }
    }

    .modal-header-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
    }

    .modal-category-label {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #71717a;
    }

    .modal-title {
      font-size: 22px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.4px;
      margin: 0 0 16px 0;
      line-height: 1.3;
    }

    .modal-price-box {
      display: flex;
      align-items: baseline;
      gap: 12px;
      margin-bottom: 18px;
    }

    .modal-price-wrap {
      display: flex;
      align-items: baseline;
    }

    .modal-currency {
      font-size: 18px;
      font-weight: 600;
      color: #71717a;
      margin-right: 2px;
    }

    .modal-price-val {
      font-size: 28px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.5px;
    }

    .modal-tax-tag {
      font-size: 11.5px;
      color: #10b981;
      font-weight: 600;
    }

    .modal-divider {
      height: 1px;
      background: #f4f4f5;
      margin: 16px 0;
    }

    .modal-desc-wrap {
      margin-bottom: 16px;
    }

    .modal-section-title {
      font-size: 12px;
      font-weight: 700;
      color: #09090b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0 0 8px 0;
    }

    .modal-desc-text {
      font-size: 13.5px;
      line-height: 1.6;
      color: #52525b;
      margin: 0;
    }

    .modal-actions-box {
      margin-top: 10px;
    }

    .btn-modal-add-cart {
      width: 100%;
      height: 44px;
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      border-radius: 0;
      font-size: 13.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-modal-add-cart:hover {
      background: #ffffff;
      color: #09090b;
    }

    .modal-full-btn {
      width: 100%;
      height: 44px;
    }

    .modal-in-cart-block {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
    }

    .in-cart-msg {
      font-size: 13px;
      font-weight: 600;
      color: #09090b;
    }

    .modal-qty-control {
      background: #ffffff;
    }

    .infinite-scroll-bar {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 24px 0 8px;
    }

    .infinite-info {
      font-size: 12.5px;
      font-weight: 600;
      color: #71717a;
    }

    .btn-load-more {
      background: #ffffff;
      color: #09090b;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 7px 16px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-load-more:hover {
      border-color: #09090b;
      background: #09090b;
      color: #ffffff;
    }

    .header-right-controls {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .stock-filter-toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 10px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      font-size: 12px;
      font-weight: 600;
      color: #09090b;
      cursor: pointer;
    }

    .stock-filter-toggle input {
      accent-color: #09090b;
      cursor: pointer;
    }

    .sort-select {
      height: 30px;
      padding: 0 10px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      font-size: 12px;
      font-weight: 600;
      color: #09090b;
      cursor: pointer;
      outline: none;
    }

    .sort-select:focus {
      border-color: #09090b;
    }

    /* RECOMMENDED FOR YOU */
    .recommended-section {
      margin-bottom: 36px;
    }

    .rec-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 14px;
      gap: 12px;
      flex-wrap: wrap;
    }

    .rec-subtitle {
      font-size: 12.5px;
      color: #71717a;
      font-weight: 500;
    }

    .rec-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }

    @media (max-width: 960px) {
      .rec-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 540px) {
      .rec-grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    .rec-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px;
      min-width: 0;
      overflow: hidden;
      box-sizing: border-box;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      cursor: pointer;
      transition: border-color 0.15s ease;
    }

    .rec-card:hover {
      border-color: #09090b;
    }

    .rec-thumb {
      width: 56px;
      height: 56px;
      object-fit: cover;
      background: #f4f4f5;
      flex-shrink: 0;
    }

    .rec-body {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .rec-reason {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #71717a;
    }

    .rec-title {
      font-size: 13px;
      font-weight: 700;
      color: #09090b;
      margin: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .rec-price {
      font-size: 13px;
      font-weight: 800;
      color: #09090b;
    }

    /* MODAL FREQUENTLY BOUGHT TOGETHER */
    .modal-fbt-section {
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid #f4f4f5;
    }

    .modal-fbt-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 8px;
    }

    .modal-fbt-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px;
      background: #fafafa;
      border: 1px solid #e4e4e7;
      cursor: pointer;
      transition: border-color 0.15s ease;
    }

    .modal-fbt-chip:hover {
      border-color: #09090b;
    }

    .fbt-thumb {
      width: 38px;
      height: 38px;
      object-fit: cover;
      flex-shrink: 0;
    }

    .fbt-info {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .fbt-name {
      font-size: 12.5px;
      font-weight: 700;
      color: #09090b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .fbt-meta {
      font-size: 11px;
      color: #71717a;
    }

    /* MODAL REVIEWS */
    .modal-reviews-section {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid #f4f4f5;
    }

    .reviews-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }

    .avg-rating-pill {
      font-size: 12px;
      font-weight: 800;
      color: #09090b;
      background: #f4f4f5;
      padding: 2px 8px;
      border: 1px solid #e4e4e7;
    }

    .review-form {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
      padding: 10px;
      background: #fafafa;
      border: 1px solid #e4e4e7;
    }

    .star-picker {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .star-btn {
      background: transparent;
      border: none;
      font-size: 18px;
      line-height: 1;
      color: #d4d4d8;
      cursor: pointer;
      padding: 0 2px;
    }

    .star-btn.active {
      color: #f59e0b;
    }

    .star-label {
      font-size: 11.5px;
      font-weight: 700;
      color: #52525b;
      margin-left: 6px;
    }

    .review-textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #e4e4e7;
      padding: 8px 10px;
      font-size: 12.5px;
      font-family: inherit;
      resize: vertical;
      outline: none;
    }

    .review-textarea:focus {
      border-color: #09090b;
    }

    .btn-submit-review {
      align-self: flex-end;
      background: #09090b;
      color: #ffffff;
      border: none;
      padding: 6px 14px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-submit-review:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .reviews-empty {
      font-size: 12.5px;
      color: #71717a;
      margin: 4px 0 0;
    }

    .reviews-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 180px;
      overflow-y: auto;
    }

    .review-item {
      padding: 8px 10px;
      border: 1px solid #f4f4f5;
      background: #ffffff;
    }

    .review-item-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }

    .review-author {
      font-size: 12px;
      font-weight: 700;
      color: #09090b;
    }

    .review-stars {
      font-size: 12px;
      color: #f59e0b;
      letter-spacing: 1px;
    }

    .review-text {
      font-size: 12.5px;
      color: #3f3f46;
      margin: 0;
      line-height: 1.4;
    }
  `]
})
export class ProductListComponent implements OnInit {
  products: Product[] = [];
  filteredProducts: Product[] = [];
  loading = false;
  loadingMore = false;
  pageSize = 12;
  visibleCount = 12;
  activeCategory = '';
  searchKeyword = '';
  inStockOnly = false;
  sortBy: 'relevance' | 'price-asc' | 'price-desc' = 'relevance';
  skeletonItems = [1, 2, 3, 4, 5, 6];
  selectedProduct: Product | null = null;
  recommendedProducts: { product: Product; reason: string }[] = [];
  modalAssociatedProducts: { product: Product; reason: string }[] = [];
  reviewsSummary: ProductReviewSummary | null = null;
  reviewsLoading = false;
  reviewRating = 5;
  reviewComment = '';
  submittingReview = false;

  get visibleProducts(): Product[] {
    return this.filteredProducts.slice(0, this.visibleCount);
  }

  get hasMoreProducts(): boolean {
    return this.visibleCount < this.filteredProducts.length;
  }

  categories: CategoryItem[] = [
    {
      id: 'electronics',
      name: 'Electronics',
      gridClass: 'tile-1',
      imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
      keywords: ['electronic', 'tech', 'device', 'phone', 'laptop', 'gadget', 'charger', 'audio', 'headphone', 'computer']
    },
    {
      id: 'fashion',
      name: 'Fashion',
      gridClass: 'tile-2',
      imageUrl: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80',
      keywords: ['fashion', 'apparel', 'clothing', 'shirt', 'hoodie', 'jacket', 'cloth', 'denim', 'wear', 'dress', 'pant']
    },
    {
      id: 'home',
      name: 'Home & Kitchen',
      gridClass: 'tile-3',
      imageUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&q=80',
      keywords: ['home', 'kitchen', 'furniture', 'decor', 'living', 'lamp', 'cookware', 'dining', 'desk', 'bedding']
    },
    {
      id: 'beauty',
      name: 'Beauty & Personal Care',
      gridClass: 'tile-4',
      imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800&q=80',
      keywords: ['beauty', 'cosmetic', 'skincare', 'hair', 'care', 'grooming', 'fragrance', 'perfume', 'makeup', 'wellness']
    },
    {
      id: 'sports',
      name: 'Sports & Fitness',
      gridClass: 'tile-5',
      imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&q=80',
      keywords: ['sport', 'fitness', 'gym', 'workout', 'yoga', 'exercise', 'athletic', 'training', 'running', 'outdoor']
    },
    {
      id: 'books',
      name: 'Books & Stationery',
      gridClass: 'tile-6',
      imageUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&q=80',
      keywords: ['book', 'stationery', 'novel', 'reading', 'paper', 'notebook', 'pen', 'office', 'art', 'journal']
    },
    {
      id: 'toys',
      name: 'Toys & Games',
      gridClass: 'tile-7',
      imageUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&q=80',
      keywords: ['toy', 'game', 'gaming', 'boardgame', 'puzzle', 'kid', 'baby', 'play', 'figure', 'console']
    },
    {
      id: 'automotive',
      name: 'Automotive & Tools',
      gridClass: 'tile-8',
      imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=80',
      keywords: ['auto', 'automotive', 'car', 'vehicle', 'tool', 'hardware', 'repair', 'motor', 'garage', 'diy']
    }
  ];

  constructor(
    private productService: ProductService,
    public cartService: CartService,
    private orderService: OrderService,
    public auth: AuthService,
    private toast: ToastService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {
    // Listen to navbar search changes
    effect(() => {
      const navQuery = this.productService.searchQuery();
      if (this.searchKeyword !== navQuery) {
        this.searchKeyword = navQuery;
        this.applyFilter();
        this.cdr.markForCheck();
      }
    });
  }

  ngOnInit(): void {
    this.loadProducts();
    if (this.auth.isLoggedIn()) {
      this.cartService.getCart().subscribe({
        next: () => this.cdr.markForCheck(),
        error: () => {}
      });
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.selectedProduct) {
      this.closeProductModal();
    }
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.loading || this.loadingMore || !this.hasMoreProducts) {
      return;
    }
    const scrollPos = window.innerHeight + window.scrollY;
    const threshold = document.documentElement.scrollHeight - 280;
    if (scrollPos >= threshold) {
      this.loadMoreProducts();
    }
  }

  loadMoreProducts(): void {
    if (!this.hasMoreProducts || this.loadingMore) return;
    this.loadingMore = true;
    this.cdr.markForCheck();

    setTimeout(() => {
      this.visibleCount = Math.min(this.visibleCount + this.pageSize, this.filteredProducts.length);
      this.loadingMore = false;
      this.cdr.markForCheck();
    }, 150);
  }

  openProductModal(product: Product): void {
    this.selectedProduct = product;
    this.modalAssociatedProducts = this.buildSameCategoryFallback(product, [], 3);
    this.reviewRating = 5;
    this.reviewComment = '';
    this.loadProductReviews(product.id);
    this.cdr.markForCheck();

    this.orderService.getFrequentlyBoughtTogether([product.id], 3).subscribe({
      next: (recs) => {
        const associated = this.resolveRecommendations(recs);
        this.modalAssociatedProducts = this.buildSameCategoryFallback(product, associated, 3);
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  loadProductReviews(productId: number): void {
    this.reviewsLoading = true;
    this.reviewsSummary = null;
    this.productService.getProductReviews(productId).subscribe({
      next: (summary) => {
        this.reviewsSummary = summary;
        this.reviewsLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.reviewsLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  submitReview(): void {
    if (!this.selectedProduct || !this.reviewComment.trim() || this.submittingReview) return;
    this.submittingReview = true;
    const userName = this.auth.currentUser()?.name || 'Customer';
    this.productService.addProductReview(this.selectedProduct.id, {
      rating: this.reviewRating,
      comment: this.reviewComment.trim(),
      userName
    }).subscribe({
      next: () => {
        this.submittingReview = false;
        this.reviewComment = '';
        this.toast.success('Review submitted', 'Thank you for your feedback!');
        this.loadProductReviews(this.selectedProduct!.id);
      },
      error: (err) => {
        this.submittingReview = false;
        this.toast.error('Review failed', err.error?.message || 'Could not submit review');
        this.cdr.markForCheck();
      }
    });
  }

  private buildSameCategoryFallback(
    source: Product,
    existing: { product: Product; reason: string }[],
    limit: number
  ): { product: Product; reason: string }[] {
    const out = [...existing];
    if (out.length >= limit) return out.slice(0, limit);

    const seen = new Set<number>([source.id, ...out.map((x) => x.product.id)]);
    const targetCat = (source.category || '').toLowerCase();

    for (const p of this.products) {
      if (out.length >= limit) break;
      if (seen.has(p.id) || p.stockQuantity <= 0) continue;
      if ((p.category || '').toLowerCase() === targetCat) {
        out.push({ product: p, reason: `Related in ${source.category}` });
        seen.add(p.id);
      }
    }
    return out;
  }

  closeProductModal(): void {
    this.selectedProduct = null;
    this.modalAssociatedProducts = [];
    this.cdr.markForCheck();
  }

  loadProducts(): void {
    this.loading = true;
    this.cdr.markForCheck();
    this.productService.getProducts().subscribe({
      next: (data) => {
        this.products = data || [];
        this.applyFilter();
        this.loading = false;
        this.loadRecommendations();

        const targetId = Number(this.route.snapshot.queryParamMap.get('productId'));
        if (targetId) {
          const match = this.products.find((p) => p.id === targetId);
          if (match) {
            this.openProductModal(match);
          }
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  loadRecommendations(): void {
    this.orderService.getRecommendationsForUser(4).subscribe({
      next: (recs) => {
        this.recommendedProducts = this.resolveRecommendations(recs);
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  private resolveRecommendations(recs: RecommendationItem[]): { product: Product; reason: string }[] {
    const byId = new Map(this.products.map((p) => [p.id, p]));
    const resolved: { product: Product; reason: string }[] = [];
    for (const r of recs || []) {
      const prod = byId.get(r.productId);
      if (prod) {
        resolved.push({ product: prod, reason: r.reason });
      }
    }
    return resolved;
  }

  selectCategory(catId: string): void {
    if (this.activeCategory === catId) {
      this.activeCategory = '';
    } else {
      this.activeCategory = catId;
    }
    this.applyFilter();
    this.cdr.markForCheck();

    setTimeout(() => {
      const el = document.getElementById('products-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  }

  resetAllFilters(): void {
    this.activeCategory = '';
    this.searchKeyword = '';
    this.inStockOnly = false;
    this.sortBy = 'relevance';
    this.productService.searchQuery.set('');
    this.applyFilter();
    this.cdr.markForCheck();
  }

  onFilterOptionChange(): void {
    this.applyFilter();
    this.cdr.markForCheck();
  }

  applyFilter(): void {
    let result = [...this.products];

    // 1. Category filter
    if (this.activeCategory) {
      const catObj = this.categories.find((c) => c.id === this.activeCategory);
      const keywords = catObj ? catObj.keywords : [this.activeCategory.toLowerCase()];

      result = result.filter((p) => {
        const cat = (p.category || '').toLowerCase();
        const name = (p.name || '').toLowerCase();
        return keywords.some((kw) => cat.includes(kw) || name.includes(kw));
      });
    }

    // 2. In-stock filter
    if (this.inStockOnly) {
      result = result.filter((p) => p.stockQuantity > 0);
    }

    // 3. Multi-word + Fuzzy Search with Relevance Scoring
    const query = (this.searchKeyword || '').trim().toLowerCase();
    const scoreMap = new Map<number, number>();
    if (query) {
      const tokens = query.split(/\s+/).filter((t) => t.length > 0);
      const scored: Product[] = [];
      for (const p of result) {
        const score = this.computeSearchScore(p, query, tokens);
        if (score > 0) {
          scoreMap.set(p.id, score);
          scored.push(p);
        }
      }
      result = scored;
    }

    // 4. Sorting
    if (this.sortBy === 'price-asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (this.sortBy === 'price-desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (query) {
      result.sort((a, b) => (scoreMap.get(b.id) || 0) - (scoreMap.get(a.id) || 0));
    }

    this.filteredProducts = result;
    this.visibleCount = this.pageSize;
  }

  private computeSearchScore(p: Product, fullQuery: string, tokens: string[]): number {
    const name = (p.name || '').toLowerCase();
    const cat = (p.category || '').toLowerCase();
    const desc = (p.description || '').toLowerCase();
    const titleWords = (name + ' ' + cat).split(/[^a-z0-9]+/).filter((w) => w.length > 0);

    let totalScore = 0;
    if (name.includes(fullQuery)) {
      totalScore += 100;
    }

    for (const token of tokens) {
      let tokenScore = 0;

      if (name.includes(token)) {
        tokenScore = 30;
      } else if (cat.includes(token)) {
        tokenScore = 20;
      } else if (desc.includes(token)) {
        tokenScore = 8;
      } else if (token.length >= 3) {
        const maxDist = token.length <= 4 ? 1 : 2;
        for (const word of titleWords) {
          if (word.startsWith(token)) {
            tokenScore = Math.max(tokenScore, 22);
            break;
          }
          if (Math.abs(word.length - token.length) <= maxDist) {
            const dist = this.levenshtein(token, word);
            if (dist <= maxDist) {
              tokenScore = Math.max(tokenScore, 16 - dist * 4);
            }
          }
        }
      }

      if (tokenScore === 0) {
        return 0; // Every search word must match (exact or fuzzy)
      }
      totalScore += tokenScore;
    }

    return totalScore;
  }

  private levenshtein(a: string, b: string): number {
    const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const temp = dp[j];
        if (a[i - 1] === b[j - 1]) {
          dp[j] = prev;
        } else {
          dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
        }
        prev = temp;
      }
    }
    return dp[b.length];
  }

  getActiveCategoryName(): string {
    const found = this.categories.find((c) => c.id === this.activeCategory);
    return found ? found.name : this.activeCategory;
  }

  getProductImage(p: Product): string {
    if (p.imageUrl && p.imageUrl.trim()) {
      return p.imageUrl.trim();
    }
    return this.getDefaultImage(p.category, p.name);
  }

  getDefaultImage(category?: string, name?: string): string {
    const text = ((category || '') + ' ' + (name || '')).toLowerCase();
    if (text.includes('phone') || text.includes('iphone') || text.includes('mobile')) {
      return 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=700&q=80';
    }
    if (text.includes('tv') || text.includes('television') || text.includes('screen') || text.includes('display')) {
      return 'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=700&q=80';
    }
    if (text.includes('vegie') || text.includes('vegetable') || text.includes('food') || text.includes('fresh')) {
      return 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=700&q=80';
    }
    if (text.includes('headphone') || text.includes('audio') || text.includes('earbud') || text.includes('sound')) {
      return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700&q=80';
    }
    if (text.includes('elect') || text.includes('tech') || text.includes('laptop') || text.includes('gadget') || text.includes('device')) {
      return 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=700&q=80';
    }
    if (text.includes('fash') || text.includes('apparel') || text.includes('cloth') || text.includes('shirt') || text.includes('hoodie') || text.includes('jacket') || text.includes('wear')) {
      return 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=700&q=80';
    }
    if (text.includes('home') || text.includes('kitchen') || text.includes('decor') || text.includes('living') || text.includes('furnitur') || text.includes('desk') || text.includes('chair')) {
      return 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=700&q=80';
    }
    if (text.includes('beaut') || text.includes('cosmet') || text.includes('skin') || text.includes('care') || text.includes('perfume')) {
      return 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=700&q=80';
    }
    if (text.includes('sport') || text.includes('fit') || text.includes('gym') || text.includes('work') || text.includes('yoga') || text.includes('run')) {
      return 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=700&q=80';
    }
    if (text.includes('book') || text.includes('stat') || text.includes('read') || text.includes('novel') || text.includes('pen')) {
      return 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=700&q=80';
    }
    if (text.includes('toy') || text.includes('game') || text.includes('gaming') || text.includes('play') || text.includes('keyboard') || text.includes('mouse') || text.includes('console')) {
      return 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=700&q=80';
    }
    if (text.includes('watch') || text.includes('access') || text.includes('wallet') || text.includes('bag') || text.includes('pack')) {
      return 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700&q=80';
    }
    if (text.includes('auto') || text.includes('car') || text.includes('vehic') || text.includes('tool') || text.includes('motor')) {
      return 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=700&q=80';
    }
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700&q=80';
  }

  onImageError(event: Event, p: Product): void {
    const img = event.target as HTMLImageElement;
    if (img) {
      img.src = this.getDefaultImage(p.category, p.name);
    }
  }

  getCartQuantity(productId: number): number {
    return this.cartService.getItemQuantity(productId);
  }

  handleAddToCart(event: MouseEvent, product: Product): void {
    event.stopPropagation();
    this.onAddToCart(product);
  }

  handleIncreaseQty(event: MouseEvent, product: Product): void {
    event.stopPropagation();
    this.increaseQty(product);
  }

  handleDecreaseQty(event: MouseEvent, product: Product): void {
    event.stopPropagation();
    this.decreaseQty(product);
  }

  onAddToCart(product: Product): void {
    if (!this.auth.isLoggedIn()) {
      this.toast.info('Authentication required', 'Please sign in to add items to your cart.');
      this.router.navigate(['/login']);
      return;
    }
    this.cartService.addToCart(product.id, 1).subscribe({
      next: () => {
        this.toast.success(
          'Added to cart',
          `${product.name} was added to your cart`,
          'View Cart',
          () => this.router.navigate(['/cart'])
        );
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.toast.error('Could not add item', err.error?.message || 'Cart operation failed');
        this.cdr.markForCheck();
      }
    });
  }

  increaseQty(product: Product): void {
    const current = this.getCartQuantity(product.id);
    if (product.stockQuantity > 0 && current >= product.stockQuantity) {
      this.toast.error(
        'Stock limit reached',
        `More items cannot be added — only ${product.stockQuantity} in stock.`
      );
      return;
    }
    this.cartService.updateQuantity(product.id, current + 1).subscribe({
      next: () => {
        this.toast.info('Quantity updated', `${product.name} quantity is now ${current + 1}`);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.toast.error(
          'Cannot add more items',
          err.error?.message || 'More items cannot be added — stock limit reached.'
        );
        this.cdr.markForCheck();
      }
    });
  }

  decreaseQty(product: Product): void {
    const current = this.getCartQuantity(product.id);
    if (current > 1) {
      this.cartService.updateQuantity(product.id, current - 1).subscribe({
        next: () => {
          this.toast.info('Quantity updated', `${product.name} quantity is now ${current - 1}`);
          this.cdr.markForCheck();
        }
      });
    } else {
      if (!confirm(`Remove ${product.name} from your cart?`)) return;
      this.cartService.removeItem(product.id).subscribe({
        next: () => {
          this.toast.info('Item removed', `${product.name} removed from cart`);
          this.cdr.markForCheck();
        }
      });
    }
  }
}
