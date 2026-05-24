import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'mono';

@Component({
  selector: 'app-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span [style]="badgeStyle" class="inline-flex items-center whitespace-nowrap">
      <span *ngIf="dot" [style]="dotStyle" class="rounded-full mr-1.5"></span>
      <ng-content />
    </span>
  `,
})
export class BadgeComponent {
  @Input() variant: BadgeVariant = 'neutral';
  @Input() dot = false;

  private readonly variants: Record<BadgeVariant, { bg: string; fg: string; border: string; mono?: boolean }> = {
    neutral: { bg: 'rgba(255,255,255,0.06)', fg: '#A1A1AA', border: 'rgba(255,255,255,0.09)' },
    success: { bg: 'rgba(16,185,129,0.12)',  fg: '#10B981', border: 'rgba(16,185,129,0.3)' },
    warning: { bg: 'rgba(245,158,11,0.12)',  fg: '#F59E0B', border: 'rgba(245,158,11,0.3)' },
    error:   { bg: 'rgba(239,68,68,0.12)',   fg: '#EF4444', border: 'rgba(239,68,68,0.3)' },
    info:    { bg: 'rgba(99,102,241,0.12)',  fg: '#A5B4FC', border: 'rgba(99,102,241,0.3)' },
    mono:    { bg: 'rgba(255,255,255,0.04)', fg: '#A1A1AA', border: 'rgba(255,255,255,0.09)', mono: true },
  };

  get v() { return this.variants[this.variant]; }

  get badgeStyle() {
    return `
      padding: 2px 8px;
      border-radius: 999px;
      background: ${this.v.bg};
      color: ${this.v.fg};
      border: 1px solid ${this.v.border};
      font-family: ${this.v.mono ? '"JetBrains Mono", monospace' : 'inherit'};
      font-size: 11px;
      font-weight: 500;
      letter-spacing: 0.1px;
      line-height: 1.5;
      gap: 5px;
    `;
  }

  get dotStyle() {
    return `width:5px; height:5px; background:${this.v.fg}; box-shadow: 0 0 6px ${this.v.fg};`;
  }
}
