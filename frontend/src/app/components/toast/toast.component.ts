import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService, ToastMessage } from '../../services/toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="sonner-toaster"
      (mouseenter)="isHovered = true"
      (mouseleave)="isHovered = false"
      aria-live="polite"
    >
      @for (toast of visibleToasts(); track toast.id; let idx = $index) {
        <div
          class="sonner-toast"
          [class.expanded]="isHovered"
          [style.z-index]="getZIndex(idx)"
          [style.transform]="getTransform(idx)"
          [style.opacity]="getOpacity(idx)"
          [style.filter]="getFilter(idx)"
        >
          <div class="toast-content">
            <div class="toast-title-row">
              <span class="toast-indicator" [class]="'indicator-' + toast.type"></span>
              <strong class="toast-title">{{ toast.title }}</strong>
            </div>
            @if (toast.description) {
              <span class="toast-description">{{ toast.description }}</span>
            }
          </div>

          <div class="toast-actions">
            @if (toast.actionLabel) {
              <button
                type="button"
                class="btn-toast-action"
                (click)="onActionClick(toast)"
              >
                {{ toast.actionLabel }}
              </button>
            }

            <button
              type="button"
              class="btn-toast-close"
              (click)="toastService.remove(toast.id)"
              aria-label="Close notification"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .sonner-toaster {
      position: fixed;
      bottom: 28px;
      right: 28px;
      z-index: 99999;
      width: 380px;
      height: 72px;
      display: flex;
      justify-content: flex-end;
      align-items: flex-end;
      pointer-events: auto;
    }

    .sonner-toast {
      position: absolute;
      bottom: 0;
      right: 0;
      width: 100%;
      min-height: 66px;
      background: #18181b;
      border: 1px solid #27272a;
      border-radius: 12px;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.4), 0 2px 8px rgba(0, 0, 0, 0.2);
      transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1),
                  opacity 0.25s ease,
                  filter 0.25s ease,
                  box-shadow 0.25s ease;
      cursor: default;
      transform-origin: bottom center;
    }

    .sonner-toast:hover {
      box-shadow: 0 16px 42px rgba(0, 0, 0, 0.55);
      border-color: #3f3f46;
    }

    .toast-content {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
      flex: 1;
    }

    .toast-title-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .toast-indicator {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
      background: #fafafa;
    }

    .indicator-success {
      background: #4ade80;
      box-shadow: 0 0 6px rgba(74, 222, 128, 0.6);
    }

    .indicator-error {
      background: #f87171;
      box-shadow: 0 0 6px rgba(248, 113, 113, 0.6);
    }

    .indicator-info {
      background: #38bdf8;
    }

    .toast-title {
      font-size: 14px;
      font-weight: 600;
      color: #fafafa;
      letter-spacing: -0.2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .toast-description {
      font-size: 13px;
      color: #a1a1aa;
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .toast-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .btn-toast-action {
      background: #27272a;
      color: #fafafa;
      border: 1px solid #3f3f46;
      border-radius: 8px;
      padding: 6px 14px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-toast-action:hover {
      background: #3f3f46;
      color: #ffffff;
    }

    .btn-toast-close {
      background: transparent;
      border: none;
      color: #71717a;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .btn-toast-close:hover {
      color: #fafafa;
      background: #27272a;
    }

    @media (max-width: 480px) {
      .sonner-toaster {
        right: 14px;
        left: 14px;
        width: auto;
      }
    }
  `]
})
export class ToastComponent {
  isHovered = false;

  constructor(public toastService: ToastService) {}

  visibleToasts(): ToastMessage[] {
    // Show up to the last 3 toasts, ordered from oldest to newest in slice
    const all = this.toastService.toasts();
    return all.slice(-3);
  }

  // Offset from top (latest toast has offset 0, previous has offset 1, etc.)
  private getOffset(index: number): number {
    const total = this.visibleToasts().length;
    return total - 1 - index;
  }

  getZIndex(index: number): number {
    const offset = this.getOffset(index);
    return 100 - offset * 10;
  }

  getTransform(index: number): string {
    const offset = this.getOffset(index);
    if (this.isHovered) {
      // Expanded view on hover
      const translateY = -offset * 74;
      return `translateY(${translateY}px) scale(1)`;
    }
    // Sonner stacked card deck
    const translateY = -offset * 14;
    const scale = 1 - offset * 0.05;
    return `translateY(${translateY}px) scale(${scale})`;
  }

  getOpacity(index: number): number {
    const offset = this.getOffset(index);
    if (this.isHovered) return 1;
    if (offset === 0) return 1;
    if (offset === 1) return 0.9;
    return 0.75;
  }

  getFilter(index: number): string {
    const offset = this.getOffset(index);
    if (this.isHovered || offset === 0) return 'none';
    if (offset === 1) return 'brightness(0.92)';
    return 'brightness(0.82)';
  }

  onActionClick(toast: ToastMessage): void {
    if (toast.action) {
      toast.action();
    }
    this.toastService.remove(toast.id);
  }
}
