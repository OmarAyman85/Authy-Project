import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService } from '../../../core/services/notification.service';
import type { Toast } from '../../../core/models/session.model';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="fixed z-50 flex flex-col gap-2"
         style="top: 24px; right: 24px; width: 360px;">
      <div *ngFor="let toast of toasts()"
           class="toast-enter flex items-start gap-3 rounded-lg"
           role="alert"
           style="background: #1F1F2B; border: 1px solid rgba(255,255,255,0.09);
                  box-shadow: 0 12px 32px -8px rgba(0,0,0,0.5), 0 4px 12px -4px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.06);
                  padding: 12px 14px;">
        <!-- Icon circle -->
        <div class="flex-shrink-0 flex items-center justify-center rounded-full"
             style="width:22px; height:22px;"
             [style.background]="getBg(toast)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
               [style.stroke]="getColor(toast)"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path [attr.d]="getIcon(toast)" />
          </svg>
        </div>
        <!-- Text -->
        <div class="flex-1 min-w-0">
          <div style="font-size:13px; font-weight:600; color:#F5F5F7; letter-spacing:-0.1px;">{{ toast.title }}</div>
          <div *ngIf="toast.message" style="font-size:12px; color:#A1A1AA; margin-top:2px;">{{ toast.message }}</div>
        </div>
        <!-- Dismiss -->
        <button (click)="dismiss(toast.id)" class="flex-shrink-0 focus-visible:outline-none"
                style="color:#71717A; margin-top:1px; background:none; border:none; cursor:pointer; padding:0;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
    </div>
  `,
})
export class ToastComponent {
  private ns = inject(NotificationService);
  readonly toasts = this.ns.toasts;

  dismiss(id: string) { this.ns.dismiss(id); }

  getColor(t: Toast) {
    return { success: '#10B981', warning: '#F59E0B', error: '#EF4444', info: '#A5B4FC' }[t.type];
  }
  getBg(t: Toast) {
    return { success: 'rgba(16,185,129,0.2)', warning: 'rgba(245,158,11,0.2)', error: 'rgba(239,68,68,0.2)', info: 'rgba(99,102,241,0.2)' }[t.type];
  }
  getIcon(t: Toast) {
    return {
      success: 'M5 12l5 5L20 7',
      warning: 'M12 2L1 21h22L12 2zM12 9v5M12 18h.01',
      error:   'M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6',
      info:    'M12 2a10 10 0 100 20 10 10 0 000-20zM12 16v-4M12 8h.01',
    }[t.type];
  }
}
