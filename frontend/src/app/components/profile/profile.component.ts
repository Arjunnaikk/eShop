import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';
import { UserProfile, LoyaltySummary } from '../../models/user.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="profile-page">
      <div class="profile-container">
        <!-- Page Header -->
        <div class="page-header">
          <div class="header-titles">
            <h1 class="page-title">User Profile</h1>
            <p class="page-subtitle">Manage your personal information and delivery preferences</p>
          </div>
          <a routerLink="/products" class="btn-back">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            <span>Back to Store</span>
          </a>
        </div>

        @if (!auth.isLoggedIn()) {
          <div class="state-card">
            <div class="state-icon-box">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
            </div>
            <h2 class="state-title">Sign In Required</h2>
            <p class="state-desc">Please log in to view and update your profile details.</p>
            <a routerLink="/login" class="btn-primary">Sign In</a>
          </div>
        } @else {
          <div class="profile-grid">
            <!-- Left Overview Column -->
            <div class="profile-card user-overview-card">
              <div class="avatar-large">
                <span class="avatar-text">
                  {{ profile?.name?.charAt(0)?.toUpperCase() || auth.currentUser()?.name?.charAt(0)?.toUpperCase() || 'U' }}
                </span>
              </div>
              <h2 class="overview-name">{{ profile?.name || auth.currentUser()?.name }}</h2>
              <span class="overview-email">{{ profile?.email || auth.currentUser()?.email }}</span>

              <div class="badge-role" [class.badge-merchant]="profile?.role === 'MERCHANT' || auth.currentUser()?.role === 'MERCHANT'">
                {{ profile?.role || auth.currentUser()?.role }}
              </div>

              <div class="loyalty-mini-box">
                <div class="loyalty-mini-top">
                  <div class="loyalty-label-wrap">
                    <span class="loyalty-mini-label">Loyalty Points</span>
                    <span class="info-trigger" tabindex="0" aria-label="Loyalty program info">
                      i
                      <div class="loyalty-tooltip">
                        <div class="tooltip-title">Earn Points ({{ loyalty?.multiplier || 1 }}x)</div>
                        <ul class="tooltip-list">
                          @if (!loyalty?.profileBonusAwarded) {
                            <li><strong>+50 pts:</strong> Add phone &amp; address</li>
                          }
                          @if (!loyalty?.firstOrderBonusAwarded) {
                            <li><strong>+100 pts:</strong> First order</li>
                          }
                          <li><strong>1 pt / ₹100</strong> spent</li>
                          <li>Redeem up to <strong>50%</strong> at checkout</li>
                        </ul>
                      </div>
                    </span>
                  </div>
                  <span class="tier-pill">{{ loyalty?.tier || profile?.tier || 'MEMBER' }}</span>
                </div>
                <div class="loyalty-mini-val">{{ loyalty?.loyaltyPoints ?? profile?.loyaltyPoints ?? 0 }} pts</div>
                <span class="loyalty-mini-sub">1 pt = ₹1 discount at checkout</span>
              </div>

              @if (auth.isMerchant()) {
                <a routerLink="/merchant" class="btn-merchant-shortcut">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                    <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
                    <path d="M2 7h20"></path>
                  </svg>
                  <span>Open Merchant Dashboard</span>
                </a>
              }
            </div>

            <!-- Right Edit Form Column -->
            <div class="profile-card profile-form-card">
              <div class="card-header">
                <h3 class="card-title">Edit Details</h3>
                <span class="card-hint">Keep your phone and address updated for faster checkout</span>
              </div>

              @if (loading) {
                <div class="form-loading">
                  <div class="spinner"></div>
                  <p>Loading profile information...</p>
                </div>
              } @else {
                <form (ngSubmit)="onSave()" class="profile-form">
                  <!-- Row 1: Name & Email -->
                  <div class="form-grid-2">
                    <div class="form-group">
                      <label>Full Name</label>
                      <div class="input-wrap">
                        <svg class="field-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
                          <circle cx="12" cy="7" r="4"></circle>
                        </svg>
                        <input
                          type="text"
                          [(ngModel)]="editName"
                          name="name"
                          required
                          placeholder="Your full name"
                        />
                      </div>
                    </div>

                    <div class="form-group">
                      <label>Email Address</label>
                      <div class="input-wrap input-disabled">
                        <svg class="field-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <rect width="20" height="16" x="2" y="4" rx="2"></rect>
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
                        </svg>
                        <input
                          type="email"
                          [value]="profile?.email || auth.currentUser()?.email"
                          disabled
                          title="Email address cannot be modified"
                        />
                      </div>
                    </div>
                  </div>

                  <!-- Row 2: Phone & Role -->
                  <div class="form-grid-2">
                    <div class="form-group">
                      <label>Phone Number</label>
                      <div class="input-wrap">
                        <svg class="field-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                        </svg>
                        <input
                          type="tel"
                          [(ngModel)]="editPhone"
                          name="phone"
                          placeholder="+91 98765 43210"
                        />
                      </div>
                    </div>

                    <div class="form-group">
                      <label>Account Role</label>
                      <div class="input-wrap input-disabled">
                        <svg class="field-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        </svg>
                        <input
                          type="text"
                          [value]="profile?.role || auth.currentUser()?.role"
                          disabled
                        />
                      </div>
                    </div>
                  </div>

                  <!-- Row 3: Delivery Address -->
                  <div class="form-group">
                    <label>Default Delivery Address</label>
                    <div class="input-wrap textarea-wrap">
                      <svg class="field-icon textarea-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
                        <circle cx="12" cy="10" r="3"></circle>
                      </svg>
                      <textarea
                        [(ngModel)]="editAddress"
                        name="address"
                        rows="3"
                        placeholder="House / Flat No., Street, Area, City, Pin Code"
                      ></textarea>
                    </div>
                  </div>

                  <!-- Actions -->
                  <div class="form-actions">
                    <button type="submit" class="btn-save" [disabled]="saving">
                      @if (saving) {
                        <span class="spinner-small"></span> Saving...
                      } @else {
                        Save Profile
                      }
                    </button>
                    <button type="button" class="btn-cancel" (click)="resetForm()">
                      Cancel
                    </button>
                  </div>
                </form>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .profile-page {
      min-height: calc(100vh - 64px);
      background: #fafafa;
      padding: 32px 20px 80px;
    }

    .profile-container {
      max-width: 1040px;
      margin: 0 auto;
    }

    /* Page Header */
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 28px;
      border-bottom: 1px solid #e4e4e7;
      padding-bottom: 18px;
    }

    .page-title {
      font-size: 26px;
      font-weight: 800;
      color: #09090b;
      margin: 0 0 4px 0;
      letter-spacing: -0.4px;
    }

    .page-subtitle {
      font-size: 13.5px;
      color: #71717a;
      margin: 0;
    }

    .btn-back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      color: #09090b;
      font-size: 12.5px;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.15s ease;
    }

    .btn-back:hover {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }

    /* State Card */
    .state-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 60px 24px;
      text-align: center;
    }

    .state-icon-box {
      color: #71717a;
      margin-bottom: 12px;
    }

    .state-title {
      font-size: 20px;
      font-weight: 700;
      color: #09090b;
      margin-bottom: 8px;
    }

    .state-desc {
      font-size: 14px;
      color: #71717a;
      margin-bottom: 20px;
    }

    .btn-primary {
      display: inline-block;
      padding: 10px 24px;
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      border-radius: 0;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      text-decoration: none;
    }

    /* Grid Layout */
    .profile-grid {
      display: grid;
      grid-template-columns: 320px 1fr;
      gap: 20px;
      align-items: start;
    }

    @media (max-width: 820px) {
      .profile-grid {
        grid-template-columns: 1fr;
      }
    }

    .profile-card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    }

    /* Left Overview Card */
    .user-overview-card {
      padding: 30px 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .avatar-large {
      width: 76px;
      height: 76px;
      border-radius: 0;
      background: #09090b;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
      border: 2px solid #09090b;
    }

    .avatar-text {
      font-size: 32px;
      font-weight: 800;
    }

    .overview-name {
      font-size: 19px;
      font-weight: 700;
      color: #09090b;
      margin: 0 0 4px 0;
    }

    .overview-email {
      font-size: 13px;
      color: #71717a;
      margin-bottom: 14px;
      word-break: break-all;
    }

    .badge-role {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      padding: 4px 10px;
      background: #f4f4f5;
      color: #09090b;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      margin-bottom: 24px;
    }

    .badge-merchant {
      background: #09090b;
      color: #ffffff;
      border-color: #09090b;
    }

    .btn-merchant-shortcut {
      margin-top: 24px;
      width: 100%;
      padding: 10px 14px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      color: #09090b;
      font-size: 12.5px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-decoration: none;
      border-radius: 0;
      transition: all 0.15s ease;
    }

    .btn-merchant-shortcut:hover {
      background: #e4e4e7;
    }

    /* Right Form Card */
    .profile-form-card {
      padding: 28px;
    }

    .card-header {
      margin-bottom: 22px;
      border-bottom: 1px solid #f4f4f5;
      padding-bottom: 14px;
    }

    .card-title {
      font-size: 17px;
      font-weight: 700;
      color: #09090b;
      margin: 0 0 4px 0;
    }

    .card-hint {
      font-size: 12.5px;
      color: #71717a;
    }

    .form-loading {
      text-align: center;
      padding: 40px;
      color: #71717a;
      font-size: 13px;
    }

    .profile-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .form-grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    @media (max-width: 580px) {
      .form-grid-2 {
        grid-template-columns: 1fr;
      }
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .form-group label {
      font-size: 12px;
      font-weight: 700;
      color: #09090b;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .input-wrap {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }

    .field-icon {
      position: absolute;
      left: 12px;
      color: #a1a1aa;
      pointer-events: none;
    }

    .input-wrap input,
    .input-wrap textarea {
      width: 100%;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 10px 12px 10px 38px;
      font-size: 13.5px;
      color: #09090b;
      outline: none;
      font-family: inherit;
      transition: all 0.15s ease;
    }

    .input-wrap input:focus,
    .input-wrap textarea:focus {
      border-color: #09090b;
      box-shadow: 0 0 0 1px #09090b;
    }

    .input-disabled input {
      background: #f4f4f5;
      color: #71717a;
      cursor: not-allowed;
    }

    .textarea-wrap {
      align-items: flex-start;
    }

    .textarea-icon {
      top: 12px;
    }

    .textarea-wrap textarea {
      resize: vertical;
      min-height: 80px;
    }

    .form-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 10px;
      padding-top: 18px;
      border-top: 1px solid #f4f4f5;
    }

    .btn-save {
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      border-radius: 0;
      padding: 10px 24px;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      transition: all 0.15s ease;
    }

    .btn-save:hover:not(:disabled) {
      background: #27272a;
    }

    .btn-cancel {
      background: #ffffff;
      color: #71717a;
      border: 1px solid #e4e4e7;
      border-radius: 0;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-cancel:hover {
      color: #09090b;
      border-color: #a1a1aa;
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

    .spinner-small {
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

    /* Loyalty UI */
    .loyalty-mini-box {
      width: 100%;
      border: 1px solid #e4e4e7;
      background: #fafafa;
      padding: 14px;
      text-align: left;
      margin-top: 4px;
    }

    .loyalty-mini-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }

    .loyalty-label-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .loyalty-mini-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #71717a;
    }

    .info-trigger {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 15px;
      height: 15px;
      border: 1px solid #a1a1aa;
      border-radius: 50%;
      font-size: 10px;
      font-weight: 800;
      color: #52525b;
      background: #ffffff;
      cursor: pointer;
      line-height: 1;
      transition: all 0.15s ease;
    }

    .info-trigger:hover,
    .info-trigger:focus {
      border-color: #09090b;
      color: #ffffff;
      background: #09090b;
      outline: none;
    }

    .loyalty-tooltip {
      display: none;
      position: absolute;
      left: 0;
      top: calc(100% + 8px);
      width: 260px;
      background: #09090b;
      color: #ffffff;
      border: 1px solid #09090b;
      padding: 12px 14px;
      z-index: 50;
      text-align: left;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
      pointer-events: none;
    }

    .info-trigger:hover .loyalty-tooltip,
    .info-trigger:focus .loyalty-tooltip {
      display: block;
    }

    .tooltip-title {
      font-size: 11.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
      color: #ffffff;
    }

    .tooltip-list {
      margin: 0;
      padding-left: 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 400;
      line-height: 1.4;
      color: #e4e4e7;
    }

    .tier-pill {
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 2px 8px;
      background: #09090b;
      color: #ffffff;
    }

    .loyalty-mini-val {
      font-size: 22px;
      font-weight: 800;
      color: #09090b;
      letter-spacing: -0.4px;
    }

    .loyalty-mini-sub {
      font-size: 11.5px;
      color: #71717a;
      display: block;
      margin-top: 2px;
    }
  `]
})
export class ProfileComponent implements OnInit {
  profile: UserProfile | null = null;
  loyalty: LoyaltySummary | null = null;
  loading = false;
  saving = false;

  editName = '';
  editPhone = '';
  editAddress = '';

  constructor(
    public auth: AuthService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (!this.auth.isLoggedIn()) {
      return;
    }
    this.fetchProfile();
    this.fetchLoyalty();
  }

  fetchLoyalty(): void {
    const userId = this.auth.currentUser()?.userId;
    if (!userId) return;
    this.auth.getLoyaltySummary(userId).subscribe({
      next: (summary) => {
        this.loyalty = summary;
        this.cdr.markForCheck();
      },
      error: () => {}
    });
  }

  fetchProfile(): void {
    const userId = this.auth.currentUser()?.userId;
    if (!userId) return;

    this.loading = true;
    this.cdr.markForCheck();

    this.auth.getProfile(userId).subscribe({
      next: (data) => {
        this.profile = data;
        this.editName = data.name || '';
        this.editPhone = data.phoneNumber || '';
        this.editAddress = data.address || '';
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        // Fallback to stored user in session
        const current = this.auth.currentUser();
        if (current) {
          this.editName = current.name || '';
          this.editPhone = current.phoneNumber || '';
          this.editAddress = current.address || '';
        }
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  onSave(): void {
    const userId = this.auth.currentUser()?.userId;
    if (!userId) return;

    if (!this.editName.trim()) {
      this.toast.error('Validation Error', 'Full Name is required');
      return;
    }

    this.saving = true;
    this.cdr.markForCheck();

    this.auth.updateProfile(userId, {
      name: this.editName.trim(),
      phoneNumber: this.editPhone.trim() || undefined,
      address: this.editAddress.trim() || undefined
    }).subscribe({
      next: (updated) => {
        this.profile = updated;
        this.saving = false;
        this.toast.success('Profile Updated', 'Your profile details have been saved successfully');
        this.fetchLoyalty();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.saving = false;
        this.toast.error('Update Failed', err.error?.message || 'Could not update profile');
        this.cdr.markForCheck();
      }
    });
  }

  resetForm(): void {
    if (this.profile) {
      this.editName = this.profile.name || '';
      this.editPhone = this.profile.phoneNumber || '';
      this.editAddress = this.profile.address || '';
    } else {
      const current = this.auth.currentUser();
      this.editName = current?.name || '';
      this.editPhone = current?.phoneNumber || '';
      this.editAddress = current?.address || '';
    }
    this.toast.info('Cancelled', 'Form restored to saved values');
  }
}
