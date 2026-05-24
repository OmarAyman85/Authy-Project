import { Component, Input, Output, EventEmitter, forwardRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule, FormsModule } from '@angular/forms';

export type InputState = 'default' | 'focus' | 'error' | 'success' | 'disabled';

@Component({
  selector: 'app-auth-input',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => AuthInputComponent),
    multi: true,
  }],
  template: `
    <label class="block w-full">
      <div *ngIf="label" class="flex items-baseline justify-between mb-1.5">
        <span style="font-size:13px; color: #A1A1AA; font-weight:500; letter-spacing:-0.1px;">{{ label }}</span>
        <ng-content select="[slot=label-right]" />
      </div>

      <div [style]="wrapperStyle" class="relative transition-all duration-150">
        <!-- Left icon slot -->
        <div *ngIf="icon" class="absolute left-3 top-1/2 -translate-y-1/2 flex items-center"
             style="color: #71717A;">
          <ng-container [ngSwitch]="icon">
            <svg *ngSwitchCase="'mail'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l9 6 9-6M3 7v10h18V7M3 7l9-4 9 4"/></svg>
            <svg *ngSwitchCase="'lock'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11h14v10H5zM8 11V7a4 4 0 018 0v4"/></svg>
            <svg *ngSwitchCase="'user'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z"/></svg>
            <svg *ngSwitchDefault width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          </ng-container>
        </div>

        <!-- Input -->
        <input
          [type]="inputType"
          [placeholder]="placeholder"
          [disabled]="isDisabled"
          [value]="value"
          (input)="onInput($event)"
          (blur)="onTouched(); onBlur.emit($event)"
          (focus)="onFocus.emit($event)"
          [attr.autocomplete]="autocomplete"
          [attr.aria-invalid]="state === 'error'"
          [attr.aria-describedby]="helperId"
          [style]="inputStyle"
          class="focus:outline-none bg-transparent w-full" />

        <!-- Right slot -->
        <div *ngIf="showPasswordToggle || hasSuffix"
             class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5"
             style="color: #71717A;">
          <button *ngIf="showPasswordToggle" type="button"
                  (click)="togglePassword()" class="flex items-center focus-visible:outline-none">
            <svg *ngIf="!passwordVisible" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z"/></svg>
            <svg *ngIf="passwordVisible"  width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.5 10.5a3 3 0 004.24 4.24M9.36 5.64A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3 4.05M6 6a17 17 0 00-4 6s3.5 7 10 7a10 10 0 005.5-1.6"/></svg>
          </button>
          <ng-content select="[slot=suffix]" />
        </div>
      </div>

      <!-- Helper / error -->
      <div *ngIf="helper || error"
           [id]="helperId"
           [attr.role]="state === 'error' ? 'alert' : null"
           class="flex items-center gap-1.5 mt-1.5"
           [style.color]="helperColor"
           style="font-size:12px; font-weight:450;">
        <svg *ngIf="state === 'error'" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L1 21h22L12 2zM12 9v5M12 18h.01"/></svg>
        <svg *ngIf="state === 'success'" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>
        <span>{{ error || helper }}</span>
      </div>
    </label>
  `,
})
export class AuthInputComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() placeholder = '';
  @Input() helper = '';
  @Input() error = '';
  @Input() icon = '';
  @Input() state: InputState = 'default';
  @Input() type: 'text' | 'email' | 'password' | 'number' = 'text';
  @Input() autocomplete = 'off';
  @Input() hasSuffix = false;
  @Input() set disabled(val: boolean) { this.setDisabledState(val); }
  @Output() onFocus = new EventEmitter<FocusEvent>();
  @Output() onBlur = new EventEmitter<FocusEvent>();

  value = '';
  isDisabled = false;
  passwordVisible = false;

  get helperId() { return this.label ? `helper-${this.label.replace(/\s/g, '-').toLowerCase()}` : undefined; }
  get showPasswordToggle() { return this.type === 'password'; }
  get inputType() {
    if (this.type === 'password') return this.passwordVisible ? 'text' : 'password';
    return this.type;
  }

  get wrapperStyle() {
    const borderColor = this.state === 'error' ? '#EF4444'
      : this.state === 'focus'   ? '#6366F1'
      : this.state === 'success' ? '#10B981'
      : 'rgba(255,255,255,0.09)';
    const shadow = this.state === 'focus'
      ? '0 0 0 3px rgba(99,102,241,0.18), 0 1px 0 rgba(255,255,255,0.04) inset'
      : '0 1px 0 rgba(255,255,255,0.04) inset';
    const bg = this.state === 'disabled' ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.035)';
    return `height:40px; background:${bg}; border: 1px solid ${borderColor}; border-radius:6px; box-shadow:${shadow}; display:flex; align-items:center;`;
  }

  get inputStyle() {
    const pl = this.icon ? '36px' : '12px';
    const pr = (this.showPasswordToggle || this.hasSuffix) ? '36px' : '12px';
    return `padding: 0 ${pr} 0 ${pl}; font-size:14px; color: #F5F5F7; letter-spacing:-0.1px;`;
  }

  get helperColor() {
    if (this.state === 'error') return '#EF4444';
    if (this.state === 'success') return '#10B981';
    return '#71717A';
  }

  togglePassword() { this.passwordVisible = !this.passwordVisible; }

  onInput(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.value = val;
    this.onChange(val);
  }

  onChange: (v: string) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(val: string) { this.value = val ?? ''; }
  registerOnChange(fn: (v: string) => void) { this.onChange = fn; }
  registerOnTouched(fn: () => void) { this.onTouched = fn; }
  setDisabledState(disabled: boolean) {
    this.isDisabled = disabled;
    this.state = disabled ? 'disabled' : 'default';
  }
}
