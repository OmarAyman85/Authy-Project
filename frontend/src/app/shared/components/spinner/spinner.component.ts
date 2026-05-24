import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  standalone: true,
  template: `
    <svg [attr.width]="size" [attr.height]="size" viewBox="0 0 24 24"
         style="animation: authy-spin 0.8s linear infinite; display: block;">
      <circle cx="12" cy="12" r="10" fill="none" [attr.stroke]="color"
              stroke-opacity="0.2" stroke-width="2.5"/>
      <path d="M12 2a10 10 0 0110 10" fill="none" [attr.stroke]="color"
            stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `,
})
export class SpinnerComponent {
  @Input() size = 16;
  @Input() color = '#A1A1AA';
}
