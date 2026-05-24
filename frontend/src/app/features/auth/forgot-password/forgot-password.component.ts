import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { AuthInputComponent } from '../../../shared/components/auth-input/auth-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AuthCardComponent, AuthLogoComponent, AuthInputComponent, ButtonComponent],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4">
      <app-auth-card>
        <div class="flex flex-col items-center mb-6">
          <app-auth-logo [size]="44" class="mb-5" />
          <h1 style="font-size:24px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 6px;">
            {{ sent() ? 'Check your inbox' : 'Reset your password' }}
          </h1>
          <p style="font-size:14px; color:#A1A1AA; margin:0; text-align:center; line-height:1.5;">
            <ng-container *ngIf="!sent()">
              Enter the email you signed up with and we'll send you a secure reset link.
            </ng-container>
            <ng-container *ngIf="sent()">
              We sent a reset link to <span class="font-mono" style="color:#F5F5F7;">{{ submittedEmail() }}</span>. The link expires in <span style="color:#F5F5F7;">15 minutes</span>.
            </ng-container>
          </p>
        </div>

        <!-- Sent state -->
        <ng-container *ngIf="sent()">
          <div class="p-5 text-center rounded-lg mb-4"
               style="background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06);">
            <div class="mx-auto mb-3 flex items-center justify-center rounded-xl"
                 style="width:56px; height:56px; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.3);">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l9 6 9-6M3 7v10h18V7M3 7l9-4 9 4"/></svg>
            </div>
            <p style="font-size:13px; color:#A1A1AA; line-height:1.5; margin:0;">
              Didn't see it? Check spam, or
              <button *ngIf="resendCountdown() === 0" (click)="resend()"
                      class="focus-visible:outline-none" style="color:#6366F1; font-weight:500; background:none; border:none; cursor:pointer; padding:0;">resend now</button>
              <span *ngIf="resendCountdown() > 0" class="font-mono" style="color:#A1A1AA;">resend in 0:{{ resendCountdown().toString().padStart(2,'0') }}</span>
            </p>
          </div>
          <app-button variant="secondary" [full]="true" (clicked)="goBack()">
            <svg slot="icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 5l-7 7 7 7"/></svg>
            Back to sign in
          </app-button>
        </ng-container>

        <!-- Input state -->
        <ng-container *ngIf="!sent()">
          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3.5">
            <app-auth-input label="Email" type="email" placeholder="you@company.com"
              icon="mail" autocomplete="email" formControlName="email"
              [state]="form.get('email')?.touched && form.get('email')?.invalid ? 'error' : 'default'"
              [error]="form.get('email')?.touched && form.get('email')?.invalid ? 'Enter a valid email.' : ''" />

            <app-button type="submit" variant="primary" size="lg" [full]="true" [loading]="loading()">
              Send reset link
              <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
            </app-button>
            <a routerLink="/auth/login" class="flex items-center justify-center gap-2"
               style="font-size:14px; color:#A1A1AA; margin-top:2px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 5l-7 7 7 7"/></svg>
              Back to sign in
            </a>
          </form>
        </ng-container>
      </app-auth-card>
    </div>
  `,
})
export class ForgotPasswordComponent {
  private auth = inject(AuthService);
  private fb   = inject(FormBuilder);

  loading = signal(false);
  sent = signal(false);
  submittedEmail = signal('');
  resendCountdown = signal(0);
  private resendTimer?: ReturnType<typeof setInterval>;

  form = this.fb.group({ email: ['', [Validators.required, Validators.email]] });

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.loading.set(true);

    this.auth.forgotPassword({ email: this.form.value.email! }).subscribe({
      next: () => {
        this.loading.set(false);
        this.submittedEmail.set(this.form.value.email!);
        this.sent.set(true);
        this.startCountdown(60);
      },
      error: () => {
        // Always show sent state to prevent enumeration
        this.loading.set(false);
        this.submittedEmail.set(this.form.value.email!);
        this.sent.set(true);
        this.startCountdown(60);
      },
    });
  }

  resend() {
    this.auth.forgotPassword({ email: this.submittedEmail() }).subscribe();
    this.startCountdown(60);
  }

  goBack() { window.history.back(); }

  private startCountdown(seconds: number) {
    this.resendCountdown.set(seconds);
    clearInterval(this.resendTimer);
    this.resendTimer = setInterval(() => {
      this.resendCountdown.update(n => {
        if (n <= 1) { clearInterval(this.resendTimer); return 0; }
        return n - 1;
      });
    }, 1000);
  }
}
