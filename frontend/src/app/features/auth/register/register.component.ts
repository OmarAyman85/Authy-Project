import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { AuthInputComponent } from '../../../shared/components/auth-input/auth-input.component';
import { PasswordInputComponent } from '../../../shared/components/password-input/password-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';

function passwordMatch(c: AbstractControl): ValidationErrors | null {
  const p = c.get('password')?.value;
  const cp = c.get('confirmPassword')?.value;
  return p && cp && p !== cp ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, RouterLink,
    AuthCardComponent, AuthLogoComponent, AuthInputComponent,
    PasswordInputComponent, ButtonComponent,
  ],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4 py-8">
      <app-auth-card [width]="440">
        <div class="flex flex-col items-center mb-6">
          <app-auth-logo [size]="44" class="mb-5" />
          <h1 style="font-size:24px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 6px;">Create your account</h1>
          <p style="font-size:14px; color:#A1A1AA; margin:0;">Start securing your apps in less than 60 seconds.</p>
        </div>

        <!-- OAuth -->
        <div class="grid grid-cols-2 gap-2.5 mb-4">
          <app-button variant="oauth" [full]="true" (clicked)="oauthLogin('google')">
            <svg slot="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21.35 11.1H12v3.2h5.35c-.5 2.6-2.7 4-5.35 4-3.2 0-5.8-2.6-5.8-5.8s2.6-5.8 5.8-5.8c1.45 0 2.75.5 3.8 1.45L18 5.85C16.4 4.35 14.3 3.5 12 3.5 7.3 3.5 3.5 7.3 3.5 12s3.8 8.5 8.5 8.5c5 0 8.3-3.5 8.3-8.4 0-.35-.05-.7-.1-1z"/></svg>
            Google
          </app-button>
          <app-button variant="oauth" [full]="true" (clicked)="oauthLogin('github')">
            <svg slot="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2C6.5 2 2 6.5 2 12c0 4.4 2.85 8.15 6.8 9.5.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.3-3.4-1.3-.5-1.15-1.1-1.45-1.1-1.45-.9-.6.05-.6.05-.6 1 .05 1.5 1 1.5 1 .9 1.55 2.4 1.1 3 .85.1-.65.35-1.1.65-1.35-2.25-.25-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.25-.45-1.3.1-2.7 0 0 .85-.25 2.75 1 .8-.2 1.65-.35 2.5-.35s1.7.1 2.5.35c1.9-1.3 2.75-1 2.75-1 .55 1.4.2 2.45.1 2.7.65.7 1 1.6 1 2.7 0 3.9-2.35 4.75-4.6 5 .35.3.7.9.7 1.8v2.7c0 .3.2.6.7.5C19.15 20.15 22 16.4 22 12c0-5.5-4.5-10-10-10z"/></svg>
            GitHub
          </app-button>
        </div>

        <div class="flex items-center gap-3 my-5">
          <div class="flex-1" style="height:1px; background:rgba(255,255,255,0.09);"></div>
          <span class="font-mono text-xs uppercase tracking-wider" style="color:#71717A; letter-spacing:0.6px;">or with email</span>
          <div class="flex-1" style="height:1px; background:rgba(255,255,255,0.09);"></div>
        </div>

        <div *ngIf="serverError()" class="mb-4 p-3 rounded-lg flex gap-3"
             role="alert" style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.25);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" class="flex-shrink-0 mt-0.5"><path d="M12 2L1 21h22L12 2zM12 9v5M12 18h.01"/></svg>
          <span style="font-size:13px; color:#FCA5A5;">{{ serverError() }}</span>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3.5">
          <app-auth-input label="Full name" type="text" placeholder="Alex Kovac"
            icon="user" autocomplete="name" formControlName="fullName"
            [error]="fieldError('fullName')" [state]="fieldState('fullName')" />

          <app-auth-input label="Work email" type="email" placeholder="you@company.com"
            icon="mail" autocomplete="email" formControlName="email"
            helper="Used for sign-in and recovery."
            [error]="fieldError('email')" [state]="fieldState('email')" />

          <app-password-input label="Password" [showStrength]="true"
            formControlName="password"
            [error]="fieldError('password')" />

          <app-auth-input label="Confirm password" type="password" placeholder="Repeat password"
            icon="lock" formControlName="confirmPassword"
            [error]="confirmError" [state]="confirmState" />

          <label class="flex items-start gap-2.5 mt-1 cursor-pointer select-none">
            <div [style]="checkboxStyle(!!form.get('acceptTerms')?.value)"
                 (click)="toggleTerms()"
                 class="flex-shrink-0 flex items-center justify-center rounded transition-all duration-150 mt-0.5"
                 style="width:16px; height:16px;">
              <svg *ngIf="form.get('acceptTerms')?.value" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>
            </div>
            <span style="font-size:12.5px; color:#A1A1AA; line-height:1.5;">
              I agree to the <a href="#" style="color:#F5F5F7; text-decoration:underline; text-decoration-color:rgba(255,255,255,0.14);">Terms of Service</a> and <a href="#" style="color:#F5F5F7; text-decoration:underline; text-decoration-color:rgba(255,255,255,0.14);">Privacy Policy</a>.
            </span>
          </label>
          <div *ngIf="form.get('acceptTerms')?.touched && !form.get('acceptTerms')?.value"
               style="font-size:12px; color:#EF4444;">You must accept the terms to continue.</div>

          <app-button type="submit" variant="primary" size="lg" [full]="true"
                      [loading]="loading()" style="margin-top:4px;">
            Create account
            <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
          </app-button>
        </form>

        <div class="mt-6 pt-4.5 text-center" style="border-top:1px solid rgba(255,255,255,0.06); font-size:12.5px; color:#71717A;">
          Already have one?
          <a routerLink="/auth/login" style="color:#F5F5F7; font-weight:500; margin-left:4px;">Sign in →</a>
        </div>
      </app-auth-card>
    </div>
  `,
})
export class RegisterComponent {
  private auth   = inject(AuthService);
  private ns     = inject(NotificationService);
  private router = inject(Router);
  private fb     = inject(FormBuilder);

  loading = signal(false);
  serverError = signal('');

  form = this.fb.group({
    fullName:        ['', [Validators.required, Validators.minLength(2)]],
    email:           ['', [Validators.required, Validators.email]],
    password:        ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
    acceptTerms:     [false],
  }, { validators: passwordMatch });

  get confirmError(): string {
    const c = this.form.get('confirmPassword');
    if (!c?.touched) return '';
    if (this.form.errors?.['passwordMismatch']) return 'Passwords do not match.';
    return '';
  }
  get confirmState(): 'default' | 'error' | 'success' {
    const c = this.form.get('confirmPassword');
    if (!c?.touched || !c.value) return 'default';
    if (this.form.errors?.['passwordMismatch']) return 'error';
    return 'success';
  }

  fieldError(name: string): string {
    const c = this.form.get(name);
    if (!c?.touched || c.valid) return '';
    if (c.errors?.['required'])   return 'This field is required.';
    if (c.errors?.['email'])      return 'Enter a valid email address.';
    if (c.errors?.['minlength'])  return `Minimum ${c.errors['minlength'].requiredLength} characters.`;
    return '';
  }
  fieldState(name: string): 'default' | 'error' {
    const c = this.form.get(name);
    return c?.touched && c.invalid ? 'error' : 'default';
  }

  checkboxStyle(checked: boolean) {
    return checked
      ? 'background:#6366F1; box-shadow:inset 0 1px 0 rgba(255,255,255,0.2); border:1px solid #6366F1;'
      : 'background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.14);';
  }
  toggleTerms() { const c = this.form.get('acceptTerms'); c?.setValue(!c.value); }

  oauthLogin(provider: 'google' | 'github') {
    window.location.href = `/oauth2/authorize/${provider}`;
  }

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid || !this.form.value.acceptTerms) return;
    this.loading.set(true);
    this.serverError.set('');

    const { fullName, email, password, confirmPassword, acceptTerms } = this.form.value;
    this.auth.register({ fullName: fullName!, email: email!, password: password!, confirmPassword: confirmPassword!, acceptTerms: !!acceptTerms }).subscribe({
      next: () => {
        this.loading.set(false);
        this.ns.success('Account created!', 'Check your email for a verification code.');
        this.router.navigate(['/auth/verify-email'], { state: { email } });
      },
      error: err => {
        this.loading.set(false);
        this.serverError.set(err.error?.message || 'Registration failed. Please try again.');
      },
    });
  }
}
