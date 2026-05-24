import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SpinnerComponent } from '../spinner/spinner.component';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'oauth';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [CommonModule, SpinnerComponent],
  template: `
    <button
      [type]="type"
      [disabled]="disabled || loading"
      (click)="clicked.emit($event)"
      [class]="buttonClass"
      [style]="buttonStyle">
      <app-spinner *ngIf="loading" [size]="spinnerSize" [color]="spinnerColor" />
      <ng-content select="[slot=icon]" />
      <ng-content />
      <ng-content select="[slot=icon-right]" />
    </button>
  `,
})
export class ButtonComponent {
  @Input() variant: ButtonVariant = 'primary';
  @Input() size: ButtonSize = 'md';
  @Input() loading = false;
  @Input() disabled = false;
  @Input() full = false;
  @Input() type: 'button' | 'submit' | 'reset' = 'button';
  @Output() clicked = new EventEmitter<MouseEvent>();

  get heights() { return { sm: 32, md: 38, lg: 44 }; }
  get pads()    { return { sm: 12, md: 14, lg: 18 }; }
  get fonts()   { return { sm: 13, md: 14, lg: 15 }; }
  get spinnerSize() { return this.fonts[this.size] - 1; }
  get spinnerColor() { return this.variant === 'primary' ? '#fff' : '#A1A1AA'; }

  get buttonStyle() {
    const styles: Record<ButtonVariant, string> = {
      primary:     'background: linear-gradient(180deg, #7679F3, #6366F1); color: #fff; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 1px 0 rgba(255,255,255,0.2) inset, 0 4px 12px -2px rgba(99,102,241,0.5);',
      secondary:   'background: rgba(255,255,255,0.06); color: #F5F5F7; border: 1px solid rgba(255,255,255,0.09); box-shadow: 0 1px 0 rgba(255,255,255,0.04) inset;',
      ghost:       'background: transparent; color: #A1A1AA; border: 1px solid transparent;',
      destructive: 'background: rgba(239,68,68,0.12); color: #FCA5A5; border: 1px solid rgba(239,68,68,0.3);',
      oauth:       'background: #13131C; color: #F5F5F7; border: 1px solid rgba(255,255,255,0.09); box-shadow: 0 1px 0 rgba(255,255,255,0.04) inset;',
    };
    return `
      height: ${this.heights[this.size]}px;
      padding: 0 ${this.pads[this.size]}px;
      font-size: ${this.fonts[this.size]}px;
      font-weight: 500;
      font-family: inherit;
      border-radius: 6px;
      cursor: ${(this.disabled || this.loading) ? 'not-allowed' : 'pointer'};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: ${this.full ? '100%' : 'auto'};
      letter-spacing: -0.1px;
      opacity: ${this.disabled ? 0.5 : 1};
      transition: all 0.15s ease;
      ${styles[this.variant]}
    `;
  }

  get buttonClass() {
    const hover: Record<ButtonVariant, string> = {
      primary:     'hover:opacity-90',
      secondary:   'hover:bg-white/10',
      ghost:       'hover:bg-white/5',
      destructive: 'hover:bg-red-500/20',
      oauth:       'hover:bg-white/5',
    };
    return `focus-visible:outline-none ${hover[this.variant]}`;
  }
}
