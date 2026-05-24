import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

@Component({
  selector: 'app-alert',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div [style]="containerStyle" role="alert" class="flex gap-3">
      <div [style.color]="v.fg" class="flex-shrink-0 mt-0.5">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path [attr.d]="iconPath" />
        </svg>
      </div>
      <div class="flex-1 min-w-0">
        <div *ngIf="title" style="font-size:13px; font-weight:600; color:#F5F5F7; letter-spacing:-0.1px; margin-bottom:3px;">{{ title }}</div>
        <div style="font-size:12.5px; color:#A1A1AA; line-height:1.55;"><ng-content /></div>
      </div>
    </div>
  `,
})
export class AlertComponent {
  @Input() variant: AlertVariant = 'info';
  @Input() title = '';

  private readonly variants: Record<AlertVariant, { bg: string; fg: string; border: string; icon: string }> = {
    info:    { bg: 'rgba(99,102,241,0.12)',  fg: '#A5B4FC', border: 'rgba(99,102,241,0.25)',  icon: 'info' },
    success: { bg: 'rgba(16,185,129,0.12)',  fg: '#10B981', border: 'rgba(16,185,129,0.25)',  icon: 'check' },
    warning: { bg: 'rgba(245,158,11,0.12)',  fg: '#F59E0B', border: 'rgba(245,158,11,0.25)',  icon: 'alert' },
    error:   { bg: 'rgba(239,68,68,0.12)',   fg: '#EF4444', border: 'rgba(239,68,68,0.25)',   icon: 'x' },
  };

  get v() { return this.variants[this.variant]; }

  get containerStyle() {
    return `background:${this.v.bg}; border:1px solid ${this.v.border}; border-radius:8px; padding:12px 14px;`;
  }

  get iconPath() {
    const paths: Record<string, string> = {
      info:  'M12 2a10 10 0 100 20 10 10 0 000-20zM12 16v-4M12 8h.01',
      check: 'M22 11.5V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3',
      alert: 'M12 2L1 21h22L12 2zM12 9v5M12 18h.01',
      x:     'M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6',
    };
    return paths[this.v.icon];
  }
}
