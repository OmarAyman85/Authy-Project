import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { PasswordInputComponent } from '../../../shared/components/password-input/password-input.component';
import { AuthInputComponent } from '../../../shared/components/auth-input/auth-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';

function matchPasswords(c: AbstractControl): ValidationErrors | null {
  const p = c.get('newPassword')?.value;
  const cp = c.get('confirmPassword')?.value;
  return p && cp && p !== cp ? { mismatch: true } : null;
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AuthCardComponent, AuthLogoComponent, PasswordInputComponent, AuthInputComponent, ButtonComponent],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4">
      <app-auth-card>
        <div class="flex flex-col items-center mb-6">
          <app-auth-logo [size]="44" class="mb-5" />
          <h1 style="font-size:24px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 6px;">Set a new password</h1>
          <p style="font-size:14px; color:#A1A1AA; margin:0;">Make it long, unique, and memorable to you.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4">
          <app-password-input label="New password" [showStrength]="true" formControlName="newPassword"
            [error]="fieldError('newPassword')" />

          <app-auth-input label="Confirm new password" type="password" icon="lock"
            placeholder="Repeat new password" formControlName="confirmPassword"
            [state]="confirmState"
            [error]="confirmError"
            [helper]="confirmState === 'success' ? 'Passwords match' : ''" />

          <!-- Requirements panel -->
          <div class="rounded-lg p-3" style="background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06);">
            <div class="font-mono text-xs uppercase mb-2.5" style="color:#71717A; letter-spacing:0.6px; font-weight:600;">Requirements</div>
            <div class="grid grid-cols-2 gap-y-1.5">
              <div *ngFor="let req of requirements" class="flex items-center gap-1.5 text-xs"
                   [style.color]="req.met ? '#10B981' : '#71717A'">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                     [attr.stroke]="req.met ? '#10B981' : '#71717A'"
                     stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path [attr.d]="req.met ? 'M5 12l5 5L20 7' : 'M18 6L6 18M6 6l12 12'" />
                </svg>
                <span style="color:#A1A1AA;">{{ req.label }}</span>
              </div>
            </div>
          </div>

          <app-button type="submit" variant="primary" size="lg" [full]="true"
                      [loading]="loading()" [disabled]="form.invalid">
            Update password
            <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
          </app-button>
        </form>
      </app-auth-card>
    </div>
  `,
})
export class ResetPasswordComponent implements OnInit {
  private auth   = inject(AuthService);
  private ns     = inject(NotificationService);
  private router = inject(Router);
  private route  = inject(ActivatedRoute);
  private fb     = inject(FormBuilder);

  loading = signal(false);
  private token = '';

  form = this.fb.group({
    newPassword:     ['', [Validators.required, Validators.minLength(12)]],
    confirmPassword: ['', Validators.required],
  }, { validators: matchPasswords });

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
  }

  get pw() { return this.form.get('newPassword')?.value ?? ''; }

  get requirements() {
    const v = this.pw;
    return [
      { label: 'At least 12 characters', met: v.length >= 12 },
      { label: 'One uppercase',          met: /[A-Z]/.test(v) },
      { label: 'One number',             met: /\d/.test(v) },
      { label: 'One symbol',             met: /[^A-Za-z0-9]/.test(v) },
      { label: 'No common patterns',     met: v.length > 0 && !/(password|123456|qwerty)/i.test(v) },
      { label: 'Not your email',         met: v.length > 0 },
    ];
  }

  get confirmState(): 'default' | 'error' | 'success' {
    const c = this.form.get('confirmPassword');
    if (!c?.touched || !c.value) return 'default';
    return this.form.errors?.['mismatch'] ? 'error' : 'success';
  }
  get confirmError(): string {
    const c = this.form.get('confirmPassword');
    if (!c?.touched) return '';
    return this.form.errors?.['mismatch'] ? 'Passwords do not match.' : '';
  }

  fieldError(name: string): string {
    const c = this.form.get(name);
    if (!c?.touched || c.valid) return '';
    if (c.errors?.['required'])  return 'This field is required.';
    if (c.errors?.['minlength']) return 'Password must be at least 12 characters.';
    return '';
  }

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.loading.set(true);

    const { newPassword, confirmPassword } = this.form.value;
    this.auth.resetPassword({ token: this.token, newPassword: newPassword!, confirmPassword: confirmPassword! }).subscribe({
      next: () => {
        this.loading.set(false);
        this.ns.success('Password updated!', 'Please sign in with your new password.');
        this.router.navigate(['/auth/login']);
      },
      error: err => {
        this.loading.set(false);
        this.ns.error('Reset failed', err.error?.message || 'Invalid or expired reset link.');
      },
    });
  }
}
