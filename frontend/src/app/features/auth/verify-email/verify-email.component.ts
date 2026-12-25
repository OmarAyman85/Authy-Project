import { Component, inject, signal, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { OtpInputComponent } from '../../../shared/components/otp-input/otp-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, RouterLink, AuthCardComponent, AuthLogoComponent, OtpInputComponent, ButtonComponent],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4">
      <app-auth-card [width]="460">
        <div class="flex flex-col items-center mb-6">
          <app-auth-logo [size]="44" class="mb-5" />
          <div class="font-mono text-xs uppercase mb-1.5" style="color:#6366F1; letter-spacing:0.6px; font-weight:500;">Step 1 of 2</div>
          <h1 style="font-size:24px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 6px;">Verify your email</h1>
          <p style="font-size:14px; color:#A1A1AA; margin:0; text-align:center;">
            We sent a 6-digit code to <span class="font-mono" style="color:#F5F5F7;">{{ email() }}</span>
          </p>
        </div>

        <div *ngIf="errorMsg()" class="mb-4 p-3 rounded-lg flex gap-3"
             role="alert" style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.25);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" class="flex-shrink-0 mt-0.5"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6"/></svg>
          <span style="font-size:13px; color:#FCA5A5;">{{ errorMsg() }}</span>
        </div>

        <div class="flex justify-center mb-4">
          <app-otp-input #otp size="lg" [error]="!!errorMsg()" [autofocus]="true"
            (otpComplete)="onComplete($event)" (otpChange)="errorMsg.set('')" />
        </div>

        <div class="text-center mb-5" style="font-size:12.5px; color:#71717A;">
          Resend code in
          <span class="font-mono" style="color:#A1A1AA;">
            {{ resendCountdown() > 0 ? '0:' + resendCountdown().toString().padStart(2,'0') : '' }}
          </span>
          <button *ngIf="resendCountdown() === 0" (click)="resend()"
                  class="focus-visible:outline-none" style="color:#6366F1; font-weight:500; background:none; border:none; cursor:pointer; padding:0 4px;">Resend now</button>
        </div>

        <app-button variant="primary" size="lg" [full]="true" [loading]="loading()"
                    [disabled]="code().length < 6" (clicked)="submit()">
          Verify email
          <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
        </app-button>

        <div class="mt-6 pt-4.5 text-center" style="border-top:1px solid rgba(255,255,255,0.06); font-size:12.5px; color:#71717A;">
          Wrong email?
          <a routerLink="/auth/register" style="color:#F5F5F7; font-weight:500; margin-left:4px;">Change it →</a>
        </div>
      </app-auth-card>
    </div>
  `,
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
  @ViewChild('otp') otpRef!: OtpInputComponent;

  private auth   = inject(AuthService);
  private ns     = inject(NotificationService);
  private router = inject(Router);

  loading  = signal(false);
  errorMsg = signal('');
  code     = signal('');
  email    = signal('');
  resendCountdown = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    const nav = window.history.state;
    this.email.set(nav?.email ?? '');
    if (!this.email()) { this.router.navigate(['/auth/login']); return; }
    this.startCountdown(60);
  }
  ngOnDestroy() { clearInterval(this.timer); }

  onComplete(code: string) { this.code.set(code); }

  submit() {
    if (this.code().length < 6) return;
    this.loading.set(true);
    this.errorMsg.set('');

    this.auth.verifyEmail({ email: this.email(), code: this.code() }).subscribe({
      next: () => {
        this.loading.set(false);
        this.ns.success('Email verified!', 'You can now set up MFA.');
        this.router.navigate(['/auth/mfa-setup']);
      },
      error: err => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Invalid or expired code.');
        this.otpRef?.reset();
        this.code.set('');
      },
    });
  }

  resend() {
    this.auth.resendVerification(this.email()).subscribe({
      next: () => this.ns.info('Code resent', 'Check your inbox.'),
    });
    this.startCountdown(60);
  }

  private startCountdown(s: number) {
    this.resendCountdown.set(s);
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.resendCountdown.update(n => {
        if (n <= 1) { clearInterval(this.timer); return 0; }
        return n - 1;
      });
    }, 1000);
  }
}
