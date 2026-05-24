import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `
    <div [style]="avatarStyle" class="flex-shrink-0 flex items-center justify-center select-none">
      {{ initials }}
    </div>
  `,
})
export class AvatarComponent {
  @Input() initials = 'AU';
  @Input() size = 32;
  @Input() color = '#6366F1';

  get avatarStyle() {
    return `
      width: ${this.size}px;
      height: ${this.size}px;
      border-radius: 50%;
      background: linear-gradient(135deg, ${this.color}, #8B5CF6);
      color: #fff;
      font-weight: 600;
      font-size: ${Math.round(this.size * 0.36)}px;
      letter-spacing: -0.3px;
      font-family: 'Inter', sans-serif;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.15);
    `;
  }
}
