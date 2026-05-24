import { Component, Input, Output, EventEmitter, forwardRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, FormsModule } from '@angular/forms';
import { AuthInputComponent } from '../auth-input/auth-input.component';

interface StrengthLevel { label: string; color: string; fill: number; }

@Component({
  selector: 'app-password-input',
  standalone: true,
  imports: [CommonModule, FormsModule, AuthInputComponent],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => PasswordInputComponent),
    multi: true,
  }],
  template: `
    <div>
      <app-auth-input
        [label]="label"
        type="password"
        [placeholder]="placeholder"
        icon="lock"
        [error]="error"
        [helper]="helper"
        [state]="state"
        [(ngModel)]="value"
        (ngModelChange)="onValueChange($event)" />

      <div *ngIf="showStrength && value" class="mt-2">
        <div class="flex gap-1">
          <div *ngFor="let i of [1,2,3,4]"
               class="flex-1 transition-all duration-300"
               style="height: 3px; border-radius: 2px;"
               [style.background]="i <= strengthLevel.fill ? strengthLevel.color : 'rgba(255,255,255,0.08)'"></div>
        </div>
        <div class="mt-1.5 font-mono uppercase text-xs font-medium tracking-[0.4px]"
             [style.color]="strengthLevel.color">{{ strengthLevel.label }}</div>
      </div>
    </div>
  `,
})
export class PasswordInputComponent implements ControlValueAccessor {
  @Input() label = 'Password';
  @Input() placeholder = 'Enter password';
  @Input() showStrength = false;
  @Input() error = '';
  @Input() helper = '';
  @Input() state: 'default' | 'error' | 'focus' | 'success' | 'disabled' = 'default';

  value = '';

  get strengthLevel(): StrengthLevel {
    const v = this.value;
    let score = 0;
    if (v.length >= 12) score++;
    if (/[A-Z]/.test(v)) score++;
    if (/\d/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;

    const levels: StrengthLevel[] = [
      { label: 'Weak',   color: '#EF4444', fill: 1 },
      { label: 'Fair',   color: '#F59E0B', fill: 2 },
      { label: 'Good',   color: '#3B82F6', fill: 3 },
      { label: 'Strong', color: '#10B981', fill: 4 },
    ];
    return levels[Math.max(0, score - 1)];
  }

  onValueChange(v: string) {
    this.value = v;
    this.onChange(v);
  }

  onChange: (v: string) => void = () => {};
  onTouched: () => void = () => {};
  writeValue(v: string) { this.value = v ?? ''; }
  registerOnChange(fn: (v: string) => void) { this.onChange = fn; }
  registerOnTouched(fn: () => void) { this.onTouched = fn; }
  setDisabledState(d: boolean) { this.state = d ? 'disabled' : 'default'; }
}
