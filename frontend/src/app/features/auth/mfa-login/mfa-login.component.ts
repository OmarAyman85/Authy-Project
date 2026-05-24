import { Component, inject, signal, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { OtpInputComponent } from '../../../shared/components/otp-input/otp-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';

@Component({
  selector: 'app-mfa-login',
  standalone: true,
  imports: [CommonModule, RouterLink, AuthCardComponent, AuthLogoComponent, OtpInputComponent, ButtonComponent],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4">
      <app-auth-card [width]="440">
        <div class="flex flex-col items-center mb-6">
          <app-auth-logo [size]="44" class="mb-5" />
          <div class="font-mono text-xs uppercase mb-1.5" style="color:#6366F1; letter-spacing:0.6px; font-weight:500;">Step 2 of 2</div>
          <h1 style="font-size:24px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 6px;">Two-factor authentication</h1>
          <p style="font-size:14px; color:#A1A1AA; margin:0; text-align:center; line-height:1.5;">
            Enter the 6-digit code from your authenticator app for
            <span style="color:#F5F5F7; font-weight:500;">{{ email() }}</span>
          </p>
        </div>

        <div *ngIf="errorMsg()" class="mb-4 p-3 rounded-lg flex gap-3"
             role="alert" style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.25);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" class="flex-shrink-0 mt-0.5"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6"/></svg>
          <span style="font-size:13px; color:#FCA5A5;">{{ errorMsg() }}</span>
        </div>

        <div class="flex justify-center mb-5">
          <app-otp-input #otp size="lg" [error]="!!errorMsg()" [autofocus]="true"
            (otpComplete)="onComplete($event)" (otpChange)="errorMsg.set('')" />
        </div>

        <app-button variant="primary" size="lg" [full]="true"
                    [loading]="loading()" [disabled]="code().length < 6"
                    (clicked)="submit()">
          Verify &amp; sign in
          <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
        </app-button>

        <!-- Recovery code hint -->
        <div class="mt-4.5 rounded-lg p-3 flex items-center gap-3"
             style="background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"><path d="M14 9a3 3 0 11-2.83 4H8v2H6v2H3v-3l8.17-8.17A3 3 0 0114 9zM17 6.5h.01"/></svg>
          <p style="font-size:12.5px; color:#A1A1AA; margin:0;">
            Lost your device?
            <button (click)="useRecovery()" class="focus-visible:outline-none"
                    style="color:#6366F1; font-weight:500; background:none; border:none; cursor:pointer; padding:0 4px;">Use a recovery code</button>
          </p>
        </div>

        <div class="mt-6 pt-4.5 text-center" style="border-top:1px solid rgba(255,255,255,0.06); font-size:12.5px; color:#71717A;">
          Not you?
          <a routerLink="/auth/login" style="color:#F5F5F7; font-weight:500; margin-left:4px;">Sign out →</a>
        </div>
      </app-auth-card>
    </div>
  `,
})
export class MfaLoginComponent implements OnInit {
  @ViewChild('otp') otpRef!: OtpInputComponent;

  private auth   = inject(AuthService);
  private ns     = inject(NotificationService);
  private router = inject(Router);

  loading  = signal(false);
  errorMsg = signal('');
  code     = signal('');
  email    = signal('');
  private mfaToken = '';

  ngOnInit() {
    const state = window.history.state;
    this.mfaToken = state?.mfaToken ?? '';
    this.email.set(state?.email ?? '');
    if (!this.mfaToken) this.router.navigate(['/auth/login']);
  }

  onComplete(code: string) { this.code.set(code); }

  submit() {
    if (this.code().length < 6) return;
    this.loading.set(true);
    this.errorMsg.set('');

    this.auth.submitMfa({ mfaToken: this.mfaToken, code: this.code() }).subscribe({
      next: () => {
        this.loading.set(false);
        this.auth.navigateAfterLogin();
      },
      error: err => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Invalid code. Try again.');
        this.otpRef?.reset();
        this.code.set('');
      },
    });
  }

  useRecovery() {
    this.router.navigate(['/auth/mfa-recovery'], { state: { mfaToken: this.mfaToken, email: this.email() } });
  }
}
