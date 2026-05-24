import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-auth-logo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex items-center" [style.gap.px]="10">
      <!-- AuthyMark -->
      <div
        class="flex items-center justify-center flex-shrink-0"
        [style.width.px]="size"
        [style.height.px]="size"
        [style.borderRadius.px]="size * 0.28"
        style="background: linear-gradient(135deg, #6366F1, #8B5CF6);
               box-shadow: 0 6px 20px -4px rgba(99,102,241,0.35), inset 0 1px 0 rgba(255,255,255,0.2);">
        <svg [attr.width]="size * 0.5" [attr.height]="size * 0.5" viewBox="0 0 24 24" fill="none">
          <path d="M12 2L4 6v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V6l-8-4z"
            fill="rgba(255,255,255,0.18)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
          <circle cx="12" cy="11" r="2" fill="#fff"/>
          <path d="M12 13v3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>
      <!-- Wordmark -->
      <ng-container *ngIf="showWordmark">
        <span class="font-sans font-semibold text-text-primary" [style.fontSize.px]="wordmarkSize" style="letter-spacing: -0.5px;">
          Authy<span style="color: #6366F1;">.</span>
        </span>
      </ng-container>
    </div>
  `,
})
export class AuthLogoComponent {
  @Input() size = 44;
  @Input() showWordmark = false;
  @Input() wordmarkSize = 18;
}
