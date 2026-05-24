import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-auth-card',
  standalone: true,
  template: `
    <div [style]="cardStyle">
      <ng-content />
    </div>
  `,
})
export class AuthCardComponent {
  @Input() width = 408;

  get cardStyle() {
    return `
      background: #13131C;
      border: 1px solid rgba(255,255,255,0.09);
      border-radius: 12px;
      box-shadow: 0 12px 32px -8px rgba(0,0,0,0.5), 0 4px 12px -4px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.06);
      backdrop-filter: blur(20px);
      padding: 36px;
      width: ${this.width}px;
      animation: authy-modal-in 200ms cubic-bezier(.2,.7,.3,1) both;
    `;
  }
}
