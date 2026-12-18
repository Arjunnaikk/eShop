import { Component, ChangeDetectorRef, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { CartService } from '../../services/cart.service';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive],
  template: `
    <header class="navbar" [class.auth-navbar]="isLoginPage">
      <div class="nav-container">
        <!-- Brand with Platform Logo Icon -->
        <a routerLink="/products" class="brand" title="ESHOP Home" aria-label="ESHOP Home">
          <div class="brand-logo-mark">
            <svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="28" height="28" rx="0" fill="#09090b"/>
              <path d="M7 7h14v3.5H11.5v3h8v3.5h-8v3.5H21V21H7V7z" fill="#ffffff"/>
            </svg>
          </div>
          <span class="brand-text">ESHOP</span>
        </a>

        @if (!isLoginPage) {
          <!-- Search Bar on Top -->
          <div class="search-box">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              class="search-input"
              placeholder="Search products by title, category, keywords..."
              [(ngModel)]="searchQuery"
              (input)="onSearchChange()"
              (keydown.enter)="onSearchEnter()"
            />
            @if (searchQuery) {
              <button type="button" class="btn-clear-search" (click)="clearSearch()" aria-label="Clear search">
                ✕
              </button>
            }
          </div>

          <!-- Navigation Icons -->
          <nav class="nav-links">
            <!-- Products Icon -->
            <a
              routerLink="/products"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{exact: true}"
              class="nav-icon-btn"
              title="Products"
              aria-label="Products"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect width="7" height="7" x="3" y="3" rx="1"></rect>
                <rect width="7" height="7" x="14" y="3" rx="1"></rect>
                <rect width="7" height="7" x="14" y="14" rx="1"></rect>
                <rect width="7" height="7" x="3" y="14" rx="1"></rect>
              </svg>
            </a>

            @if (auth.isLoggedIn()) {
              <!-- Orders Icon -->
              <a
                routerLink="/orders"
                routerLinkActive="active"
                class="nav-icon-btn"
                title="Orders"
                aria-label="Orders"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                  <path d="M9 14h6"></path>
                  <path d="M9 10h6"></path>
                  <path d="M9 18h4"></path>
                </svg>
              </a>

              @if (auth.isMerchant()) {
                <!-- Merchant Portal Icon -->
                <a
                  routerLink="/merchant"
                  routerLinkActive="active"
                  class="nav-icon-btn merchant-pill"
                  title="Merchant Dashboard"
                  aria-label="Merchant Dashboard"
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                    <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
                    <path d="M2 7h20"></path>
                  </svg>
                </a>
              }
            }

            <!-- Cart Icon with Badge Counter -->
            <a
              routerLink="/cart"
              routerLinkActive="active"
              class="nav-icon-btn cart-icon-btn"
              title="Shopping Cart"
              aria-label="Shopping Cart"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="8" cy="21" r="1"></circle>
                <circle cx="19" cy="21" r="1"></circle>
                <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"></path>
              </svg>
              @if (cartCount() > 0) {
                <span class="badge-count">{{ cartCount() }}</span>
              }
            </a>

            <!-- Auth Profile Section with Dropdown Menu -->
            <div class="auth-section">
              @if (auth.isLoggedIn()) {
                <div class="profile-dropdown-anchor">
                  <button
                    type="button"
                    class="user-avatar-btn"
                    (click)="toggleProfileMenu($event)"
                    [class.active]="isProfileMenuOpen"
                    title="User Account"
                    aria-label="User Account"
                    aria-haspopup="true"
                    [attr.aria-expanded]="isProfileMenuOpen"
                  >
                    <span class="avatar-letter">
                      {{ auth.currentUser()?.name?.charAt(0)?.toUpperCase() || 'U' }}
                    </span>
                    <svg class="chevron-icon" [class.rotated]="isProfileMenuOpen" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </button>

                  <!-- Profile Dropdown Menu -->
                  @if (isProfileMenuOpen) {
                    <div class="profile-dropdown-card" (click)="$event.stopPropagation()">
                      <!-- User Header -->
                      <div class="dropdown-header">
                        <div class="header-avatar">
                          {{ auth.currentUser()?.name?.charAt(0)?.toUpperCase() || 'U' }}
                        </div>
                        <div class="header-meta">
                          <span class="dropdown-name">{{ auth.currentUser()?.name }}</span>
                          <span class="dropdown-email">{{ auth.currentUser()?.email }}</span>
                          <span class="dropdown-role" [class.role-merchant]="auth.isMerchant()">
                            {{ auth.currentUser()?.role }}
                          </span>
                        </div>
                      </div>

                      <div class="dropdown-divider"></div>

                      <!-- Menu Links -->
                      <div class="dropdown-links">
                        <a routerLink="/profile" class="dropdown-link-item" (click)="closeProfileMenu()">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
                            <circle cx="12" cy="7" r="4"></circle>
                          </svg>
                          <span>User Profile</span>
                        </a>

                        <a routerLink="/orders" class="dropdown-link-item" (click)="closeProfileMenu()">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                            <path d="M9 14h6"></path>
                            <path d="M9 10h6"></path>
                            <path d="M9 18h4"></path>
                          </svg>
                          <span>My Orders</span>
                        </a>

                        @if (auth.isMerchant()) {
                          <a routerLink="/merchant" class="dropdown-link-item" (click)="closeProfileMenu()">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
                              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                              <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
                              <path d="M2 7h20"></path>
                            </svg>
                            <span>Merchant Portal</span>
                          </a>
                        }
                      </div>

                      <div class="dropdown-divider"></div>

                      <!-- Logout Button -->
                      <button type="button" class="dropdown-link-item dropdown-logout-btn" (click)="onLogoutDropdown()">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                          <polyline points="16 17 21 12 16 7"></polyline>
                          <line x1="21" y1="12" x2="9" y2="12"></line>
                        </svg>
                        <span>Sign Out</span>
                      </button>
                    </div>
                  }
                </div>
              } @else {
                <!-- Sign In Icon Button -->
                <a
                  routerLink="/login"
                  class="nav-icon-btn btn-signin-icon"
                  title="Sign In"
                  aria-label="Sign In"
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                    <polyline points="10 17 15 12 10 7"></polyline>
                    <line x1="15" y1="12" x2="3" y2="12"></line>
                  </svg>
                </a>
              }
            </div>
          </nav>
        } @else {
          <!-- SPECIAL LOGIN PAGE NAVBAR: Minimal, Focused, Back to Store Icon -->
          <nav class="auth-nav-links">
            <a
              routerLink="/products"
              class="nav-icon-btn btn-back-store-icon"
              title="Back to Store"
              aria-label="Back to Store"
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
            </a>
          </nav>
        }
      </div>
    </header>
  `,
  styles: [`
    .navbar {
      position: sticky;
      top: 0;
      z-index: 100;
      width: 100%;
      background: #ffffff;
      border-bottom: 1px solid #e4e4e7;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    }

    .nav-container {
      max-width: 1260px;
      margin: 0 auto;
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      padding: 0 24px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      flex-shrink: 0;
    }

    .brand-logo-mark {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .brand-text {
      font-size: 20px;
      font-weight: 900;
      letter-spacing: 2.2px;
      color: #09090b;
    }

    /* Top Search Bar */
    .search-box {
      flex: 1;
      max-width: 480px;
      position: relative;
      display: flex;
      align-items: center;
    }

    .search-icon {
      position: absolute;
      left: 14px;
      color: #71717a;
      pointer-events: none;
    }

    .search-input {
      width: 100%;
      height: 38px;
      padding: 0 36px 0 38px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 999px;
      font-size: 13px;
      color: #09090b;
      outline: none;
      transition: all 0.2s ease;
    }

    .search-input::placeholder {
      color: #a1a1aa;
    }

    .search-input:focus {
      background: #ffffff;
      border-color: #18181b;
      box-shadow: 0 0 0 2px rgba(24, 24, 27, 0.08);
    }

    .btn-clear-search {
      position: absolute;
      right: 12px;
      background: transparent;
      border: none;
      color: #71717a;
      font-size: 13px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 50%;
    }

    .btn-clear-search:hover {
      color: #09090b;
      background: #e4e4e7;
    }

    /* Navigation Icon Buttons */
    .nav-links {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .nav-icon-btn {
      position: relative;
      width: 38px;
      height: 38px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #52525b;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 0;
      text-decoration: none;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .nav-icon-btn:hover {
      color: #09090b;
      background: #f4f4f5;
      border-color: #e4e4e7;
    }

    .nav-icon-btn.active {
      color: #09090b;
      background: #f4f4f5;
      border-color: #d4d4d8;
    }

    .merchant-pill {
      color: #09090b;
    }

    .cart-icon-btn {
      position: relative;
    }

    .badge-count {
      position: absolute;
      top: 1px;
      right: 1px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #18181b;
      color: #ffffff;
      font-size: 10px;
      font-weight: 700;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      border-radius: 999px;
      box-shadow: 0 0 0 2px #ffffff;
    }

    /* Auth Profile Area & Dropdown */
    .auth-section {
      display: flex;
      align-items: center;
      margin-left: 4px;
      padding-left: 10px;
      border-left: 1px solid #e4e4e7;
    }

    .profile-dropdown-anchor {
      position: relative;
    }

    .user-avatar-btn {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px 3px 4px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .user-avatar-btn:hover,
    .user-avatar-btn.active {
      border-color: #09090b;
      background: #f4f4f5;
    }

    .avatar-letter {
      width: 28px;
      height: 28px;
      background: #09090b;
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .chevron-icon {
      color: #71717a;
      transition: transform 0.2s ease;
    }

    .chevron-icon.rotated {
      transform: rotate(180deg);
    }

    /* Dropdown Menu Card */
    .profile-dropdown-card {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      width: 250px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
      z-index: 200;
      animation: dropdownIn 0.15s ease-out;
    }

    @keyframes dropdownIn {
      from {
        opacity: 0;
        transform: translateY(-6px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .dropdown-header {
      padding: 14px 16px;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .header-avatar {
      width: 36px;
      height: 36px;
      background: #09090b;
      color: #ffffff;
      font-size: 15px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .header-meta {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .dropdown-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #09090b;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dropdown-email {
      font-size: 11.5px;
      color: #71717a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dropdown-role {
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #52525b;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      padding: 1px 6px;
      display: inline-block;
      width: fit-content;
      margin-top: 4px;
    }

    .role-merchant {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }

    .dropdown-divider {
      height: 1px;
      background: #e4e4e7;
    }

    .dropdown-links {
      padding: 6px 0;
    }

    .dropdown-link-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 16px;
      font-size: 13px;
      font-weight: 600;
      color: #09090b;
      text-decoration: none;
      cursor: pointer;
      background: transparent;
      border: none;
      width: 100%;
      text-align: left;
      transition: background 0.12s ease;
    }

    .dropdown-link-item:hover {
      background: #f4f4f5;
    }

    .dropdown-logout-btn {
      color: #dc2626;
      padding: 11px 16px;
    }

    .dropdown-logout-btn:hover {
      background: #fee2e2;
      color: #b91c1c;
    }

    .btn-signin-icon {
      background: #18181b;
      color: #ffffff;
      border-color: #18181b;
      border-radius: 0;
    }

    .btn-signin-icon:hover {
      background: #27272a;
      border-color: #27272a;
      color: #ffffff;
    }

    /* Auth Page Navigation */
    .auth-nav-links {
      display: flex;
      align-items: center;
    }

    .btn-back-store-icon {
      background: #f4f4f5;
      border-color: #e4e4e7;
      border-radius: 0;
      color: #09090b;
    }

    .btn-back-store-icon:hover {
      background: #e4e4e7;
      border-color: #d4d4d8;
    }

    @media (max-width: 768px) {
      .search-box {
        max-width: 200px;
      }
    }

    @media (max-width: 600px) {
      .nav-container {
        height: auto;
        padding: 10px 16px;
        flex-wrap: wrap;
      }
      .search-box {
        order: 3;
        width: 100%;
        max-width: 100%;
        margin-top: 8px;
      }
    }
  `]
})
export class NavbarComponent implements OnInit {
  searchQuery = '';
  isLoginPage = false;
  isProfileMenuOpen = false;

  constructor(
    public auth: AuthService,
    public cartService: CartService,
    private productService: ProductService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd)
    ).subscribe((e) => {
      this.isLoginPage = e.urlAfterRedirects.split('?')[0] === '/login' || this.router.url.split('?')[0] === '/login';
      this.isProfileMenuOpen = false;
      this.cdr.markForCheck();
    });
  }

  ngOnInit(): void {
    this.isLoginPage = this.router.url.split('?')[0] === '/login';
    if (this.auth.isLoggedIn()) {
      this.cartService.getCart().subscribe({
        next: () => this.cdr.markForCheck(),
        error: () => {}
      });
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isProfileMenuOpen) {
      this.isProfileMenuOpen = false;
      this.cdr.markForCheck();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isProfileMenuOpen) {
      this.isProfileMenuOpen = false;
      this.cdr.markForCheck();
    }
  }

  toggleProfileMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
    this.cdr.markForCheck();
  }

  closeProfileMenu(): void {
    this.isProfileMenuOpen = false;
    this.cdr.markForCheck();
  }

  onLogoutDropdown(): void {
    this.closeProfileMenu();
    this.auth.logout();
    this.router.navigate(['/products']);
  }

  cartCount(): number {
    return this.cartService.cart()?.totalItemsCount || 0;
  }

  onSearchChange(): void {
    this.productService.searchQuery.set(this.searchQuery);
    if (!this.router.url.startsWith('/products')) {
      this.router.navigate(['/products']);
    }
  }

  onSearchEnter(): void {
    this.onSearchChange();
    const el = document.getElementById('products-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.productService.searchQuery.set('');
  }
}
