import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'info';
  actionLabel?: string;
  action?: () => void;
  timestamp: string;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  toasts = signal<ToastMessage[]>([]);
  private nextId = 1;

  show(
    title: string,
    description?: string,
    type: 'success' | 'error' | 'info' = 'info',
    actionLabel?: string,
    action?: () => void,
    durationMs: number = 4000
  ): void {
    const id = this.nextId++;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const newToast: ToastMessage = {
      id,
      title,
      description: description || `Today at ${timeStr}`,
      type,
      actionLabel,
      action,
      timestamp: timeStr
    };

    this.toasts.update((list) => [...list, newToast]);

    setTimeout(() => {
      this.remove(id);
    }, durationMs);
  }

  success(title: string, description?: string, actionLabel?: string, action?: () => void): void {
    this.show(title, description, 'success', actionLabel, action);
  }

  error(title: string, description?: string): void {
    this.show(title, description, 'error', undefined, undefined, 5000);
  }

  info(title: string, description?: string, actionLabel?: string, action?: () => void): void {
    this.show(title, description, 'info', actionLabel, action);
  }

  remove(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
