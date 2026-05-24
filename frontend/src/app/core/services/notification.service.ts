import { Injectable, signal } from '@angular/core';
import type { Toast } from '../models/session.model';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  show(type: Toast['type'], title: string, message?: string, durationMs = 5000) {
    const id = crypto.randomUUID();
    this._toasts.update(list => [...list.slice(-2), { id, type, title, message }]);
    setTimeout(() => this.dismiss(id), durationMs);
  }

  success(title: string, message?: string) { this.show('success', title, message); }
  error(title: string, message?: string)   { this.show('error',   title, message); }
  warning(title: string, message?: string) { this.show('warning', title, message); }
  info(title: string, message?: string)    { this.show('info',    title, message); }

  dismiss(id: string) {
    this._toasts.update(list => list.filter(t => t.id !== id));
  }
}
