import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="auth-split-page">
      <!-- LEFT: VISUAL AMBIENT STAGE WITH ANIMATION -->
      <div class="auth-stage-side">
        <!-- Floating Micro-Badge Top -->
        <div class="stage-badge stage-badge-top">
          <svg class="badge-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
          </svg>
          <span>256-Bit SSL Encrypted</span>
        </div>

        <!-- Center Animation Container -->
        <div class="animation-stage">
          <div class="ambient-glow"></div>
          <img
            src="Shopping Cart Loader.svg"
            alt="Shopping Cart Loader"
            class="shopping-loader-svg"
          />
        </div>

        <!-- Floating Micro-Badge Bottom -->
        <div class="stage-badge stage-badge-bottom">
          <svg class="badge-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          <span>Instant Real-Time Checkout</span>
        </div>
      </div>

      <!-- RIGHT: AUTH CARD STAGE -->
      <div class="auth-form-side">
        <div class="auth-card">
          <!-- Subtle Category Pill -->
          <div class="auth-header-top">
            <div class="portal-pill">
              <span class="portal-dot"></span>
              <span>Secure Authentication</span>
            </div>
            <h2 class="auth-title">{{ isLoginMode ? 'Welcome back' : 'Create an account' }}</h2>
            <p class="auth-subtitle">
              {{ isLoginMode ? 'Enter credentials to access your account' : 'Fill details below to get started' }}
            </p>
          </div>

          <!-- Segmented Tab Switcher -->
          <div class="segmented-control">
            <button
              type="button"
              class="tab-btn"
              [class.active]="isLoginMode"
              (click)="setMode(true)"
            >
              Sign In
            </button>
            <button
              type="button"
              class="tab-btn"
              [class.active]="!isLoginMode"
              (click)="setMode(false)"
            >
              Register
            </button>
          </div>

          <!-- Inline Error Alert (if any) -->
          @if (errorMessage) {
            <div class="alert alert-error">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <span>{{ errorMessage }}</span>
            </div>
          }

          <!-- Login Form -->
          @if (isLoginMode) {
            <form (ngSubmit)="onLogin()" class="auth-form">
              <div class="form-group">
                <label>Email Address</label>
                <div class="input-wrapper">
                  <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect width="20" height="16" x="2" y="4" rx="2"></rect>
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
                  </svg>
                  <input
                    type="email"
                    [(ngModel)]="loginEmail"
                    name="email"
                    required
                    placeholder="name@example.com"
                    autocomplete="email"
                  />
                </div>
              </div>

              <div class="form-group">
                <div class="label-row">
                  <label>Password</label>
                </div>
                <div class="input-wrapper">
                  <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                  <input
                    [type]="showPassword ? 'text' : 'password'"
                    [(ngModel)]="loginPassword"
                    name="password"
                    required
                    minlength="6"
                    placeholder="Min. 6 characters"
                    autocomplete="current-password"
                  />
                  <button
                    type="button"
                    class="btn-eye-toggle"
                    (click)="showPassword = !showPassword"
                    [title]="showPassword ? 'Hide password' : 'Show password'"
                    aria-label="Toggle password visibility"
                  >
                    @if (showPassword) {
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                        <line x1="2" x2="22" y1="2" y2="22"></line>
                      </svg>
                    } @else {
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    }
                  </button>
                </div>
              </div>

              <button type="submit" class="btn-submit" [disabled]="loading">
                @if (loading) {
                  <span class="spinner"></span> Signing in...
                } @else {
                  Sign In
                }
              </button>
            </form>

            <div class="form-footer">
              <span>Don't have an account?</span>
              <a href="javascript:void(0)" (click)="setMode(false)">Sign up</a>
            </div>
          } @else {
            <!-- Register Form with Name, Email, Phone, Password, Address, Role -->
            <form (ngSubmit)="onRegister()" class="auth-form">
              <!-- Row 1: Name & Email -->
              <div class="form-row-2">
                <div class="form-group">
                  <label>Full Name</label>
                  <div class="input-wrapper">
                    <svg class="input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    <input
                      type="text"
                      [(ngModel)]="regName"
                      name="name"
                      required
                      placeholder="John Doe"
                      autocomplete="name"
                    />
                  </div>
                </div>

                <div class="form-group">
                  <label>Email Address</label>
                  <div class="input-wrapper">
                    <svg class="input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect width="20" height="16" x="2" y="4" rx="2"></rect>
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
                    </svg>
                    <input
                      type="email"
                      [(ngModel)]="regEmail"
                      name="email"
                      required
                      placeholder="name@example.com"
                      autocomplete="email"
                    />
                  </div>
                </div>
              </div>

              <!-- Row 2: Phone & Password -->
              <div class="form-row-2">
                <div class="form-group">
                  <label>Phone Number</label>
                  <div class="input-wrapper">
                    <svg class="input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                    </svg>
                    <input
                      type="tel"
                      [(ngModel)]="regPhone"
                      name="phoneNumber"
                      placeholder="+91 98765 43210"
                      autocomplete="tel"
                    />
                  </div>
                </div>

                <div class="form-group">
                  <label>Password</label>
                  <div class="input-wrapper">
                    <svg class="input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                    <input
                      [type]="showPassword ? 'text' : 'password'"
                      [(ngModel)]="regPassword"
                      name="password"
                      required
                      minlength="6"
                      placeholder="Min. 6 characters"
                      autocomplete="new-password"
                    />
                    <button
                      type="button"
                      class="btn-eye-toggle"
                      (click)="showPassword = !showPassword"
                      [title]="showPassword ? 'Hide password' : 'Show password'"
                      aria-label="Toggle password visibility"
                    >
                      @if (showPassword) {
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                          <line x1="2" x2="22" y1="2" y2="22"></line>
                        </svg>
                      } @else {
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      }
                    </button>
                  </div>
                </div>
              </div>

              <!-- Row 3: Delivery Address -->
              <div class="form-group">
                <label>Delivery Address</label>
                <div class="input-wrapper">
                  <svg class="input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
                    <circle cx="12" cy="10" r="3"></circle>
                  </svg>
                  <input
                    type="text"
                    [(ngModel)]="regAddress"
                    name="address"
                    placeholder="Street, City, Postal Code"
                    autocomplete="street-address"
                  />
                </div>
              </div>

              <!-- Row 4: Account Type Pill -->
              <div class="form-group">
                <label>Account Role</label>
                <div class="role-segmented">
                  <button
                    type="button"
                    class="role-tab"
                    [class.active]="regRole === 'CUSTOMER'"
                    (click)="regRole = 'CUSTOMER'"
                  >
                    Customer (Buyer)
                  </button>
                  <button
                    type="button"
                    class="role-tab"
                    [class.active]="regRole === 'MERCHANT'"
                    (click)="regRole = 'MERCHANT'"
                  >
                    Merchant (Seller)
                  </button>
                </div>
              </div>

              <button type="submit" class="btn-submit" [disabled]="loading">
                @if (loading) {
                  <span class="spinner"></span> Creating account...
                } @else {
                  Create Account
                }
              </button>
            </form>

            <div class="form-footer">
              <span>Already have an account?</span>
              <a href="javascript:void(0)" (click)="setMode(true)">Sign in</a>
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-split-page {
      min-height: calc(100vh - 64px);
      display: flex;
      width: 100%;
      background: #fafafa;
    }

    /* LEFT: AMBIENT SHOWCASE STAGE */
    .auth-stage-side {
      flex: 1.1;
      position: relative;
      background-color: #f8f9fa;
      background-image: radial-gradient(#e4e4e7 1.2px, transparent 1.2px);
      background-size: 24px 24px;
      border-right: 1px solid #e4e4e7;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px;
      overflow: hidden;
    }

    .animation-stage {
      position: relative;
      width: 100%;
      max-width: 480px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .ambient-glow {
      position: absolute;
      width: 320px;
      height: 320px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(0, 0, 0, 0.035) 0%, transparent 70%);
      pointer-events: none;
    }

    .shopping-loader-svg {
      width: 100%;
      max-width: 420px;
      height: auto;
      aspect-ratio: 1 / 1;
      display: block;
      object-fit: contain;
      filter: drop-shadow(0 16px 36px rgba(0, 0, 0, 0.06));
      position: relative;
      z-index: 2;
    }

    /* Micro-Badges */
    .stage-badge {
      position: absolute;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 7px 14px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: #3f3f46;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
      z-index: 5;
      user-select: none;
    }

    .stage-badge-top {
      top: 36px;
      left: 36px;
    }

    .stage-badge-bottom {
      bottom: 36px;
      right: 36px;
    }

    .badge-icon {
      color: #18181b;
    }

    /* RIGHT: AUTH FORM SIDE */
    .auth-form-side {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 24px;
      background: #ffffff;
    }

    .auth-card {
      width: 100%;
      max-width: 430px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.03), 0 12px 32px -4px rgba(0, 0, 0, 0.06);
    }

    .auth-header-top {
      text-align: center;
      margin-bottom: 20px;
    }

    .portal-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      color: #52525b;
      letter-spacing: 0.3px;
      text-transform: uppercase;
      margin-bottom: 12px;
    }

    .portal-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #10b981;
    }

    .auth-title {
      font-size: 22px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.4px;
      margin: 0 0 6px 0;
    }

    .auth-subtitle {
      font-size: 13px;
      color: #71717a;
      margin: 0;
    }

    /* Segmented Tab Switcher */
    .segmented-control {
      display: grid;
      grid-template-columns: 1fr 1fr;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      padding: 3px;
      border-radius: 10px;
      margin-bottom: 20px;
    }

    .tab-btn {
      background: transparent;
      border: none;
      color: #71717a;
      padding: 8px 12px;
      border-radius: 7px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .tab-btn.active {
      background: #ffffff;
      color: #09090b;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }

    /* Alert */
    .alert-error {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #dc2626;
      padding: 9px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 500;
      margin-bottom: 16px;
    }

    /* Forms */
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 13px;
    }

    .form-row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    label {
      font-size: 12px;
      font-weight: 600;
      color: #18181b;
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }

    .input-icon {
      position: absolute;
      left: 12px;
      color: #a1a1aa;
      pointer-events: none;
      transition: color 0.15s ease;
    }

    .input-wrapper input {
      width: 100%;
      height: 40px;
      padding: 0 12px 0 36px;
      background: #fafafa;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      font-size: 13px;
      color: #09090b;
      outline: none;
      transition: all 0.15s ease;
    }

    .input-wrapper input::placeholder {
      color: #a1a1aa;
    }

    .input-wrapper:focus-within .input-icon {
      color: #09090b;
    }

    .input-wrapper input:focus {
      background: #ffffff;
      border-color: #09090b;
      box-shadow: 0 0 0 2px rgba(9, 9, 11, 0.07);
    }

    .btn-eye-toggle {
      position: absolute;
      right: 10px;
      background: transparent;
      border: none;
      color: #71717a;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
      border-radius: 4px;
      transition: color 0.15s ease;
    }

    .btn-eye-toggle:hover {
      color: #09090b;
    }

    /* Role Segmented Pill */
    .role-segmented {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .role-tab {
      background: #fafafa;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 12px;
      font-weight: 600;
      color: #71717a;
      cursor: pointer;
      text-align: center;
      transition: all 0.15s ease;
    }

    .role-tab:hover {
      background: #f4f4f5;
      color: #09090b;
    }

    .role-tab.active {
      background: #09090b;
      border-color: #09090b;
      color: #ffffff;
    }

    .btn-submit {
      width: 100%;
      height: 40px;
      background: #09090b;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all 0.15s ease;
    }

    .btn-submit:hover:not(:disabled) {
      background: #27272a;
    }

    .btn-submit:active:not(:disabled) {
      transform: scale(0.99);
    }

    .form-footer {
      margin-top: 18px;
      text-align: center;
      font-size: 12.5px;
      color: #71717a;
    }

    .form-footer a {
      color: #09090b;
      font-weight: 600;
      margin-left: 4px;
      text-decoration: none;
    }

    .form-footer a:hover {
      text-decoration: underline;
    }

    .spinner {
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

    @media (max-width: 900px) {
      .auth-split-page {
        flex-direction: column;
      }

      .auth-stage-side {
        display: none;
      }

      .auth-form-side {
        min-height: calc(100vh - 64px);
        background: #fafafa;
        padding: 24px 16px;
      }
    }
  `]
})
export class LoginComponent {
  isLoginMode = true;
  loading = false;
  errorMessage = '';
  showPassword = false;

  loginEmail = '';
  loginPassword = '';

  regName = '';
  regEmail = '';
  regPassword = '';
  regPhone = '';
  regAddress = '';
  regRole: 'CUSTOMER' | 'MERCHANT' = 'CUSTOMER';

  constructor(
    private auth: AuthService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  setMode(login: boolean): void {
    this.isLoginMode = login;
    this.errorMessage = '';
  }

  onLogin(): void {
    if (!this.loginEmail || !this.loginPassword) {
      this.errorMessage = 'Please enter both email and password';
      return;
    }
    if (this.loginPassword.length < 6) {
      this.errorMessage = 'Password must be at least 6 characters';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.auth.login({ email: this.loginEmail, password: this.loginPassword }).subscribe({
      next: (resp) => {
        this.loading = false;
        this.toast.success('Welcome back!', `Signed in as ${resp.name || resp.email}`);
        if (resp.role === 'MERCHANT') {
          this.router.navigate(['/merchant']);
        } else {
          this.router.navigate(['/products']);
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Invalid email or password';
        this.toast.error('Sign in failed', this.errorMessage);
        this.cdr.markForCheck();
      }
    });
  }

  onRegister(): void {
    if (!this.regName || !this.regEmail || !this.regPassword) {
      this.errorMessage = 'Please complete all required fields';
      return;
    }
    if (this.regPassword.length < 6) {
      this.errorMessage = 'Password must be at least 6 characters';
      this.toast.error('Invalid password', this.errorMessage);
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    this.auth.register({
      name: this.regName,
      email: this.regEmail,
      password: this.regPassword,
      role: this.regRole,
      phoneNumber: this.regPhone || undefined,
      address: this.regAddress || undefined
    }).subscribe({
      next: () => {
        this.loading = false;
        this.toast.success('Account created!', 'You can now sign in with your credentials');
        this.isLoginMode = true;
        this.loginEmail = this.regEmail;
        this.loginPassword = '';
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        if (err.status === 409 || err.status === 500) {
          this.errorMessage = 'An account with this email already exists.';
        } else {
          this.errorMessage = err.error?.message || 'Registration failed. Please try again.';
        }
        this.toast.error('Registration failed', this.errorMessage);
        this.cdr.markForCheck();
      }
    });
  }
}
