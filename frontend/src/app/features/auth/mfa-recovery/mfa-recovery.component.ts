import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { AuthInputComponent } from '../../../shared/components/auth-input/auth-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';

@Component({
  selector: 'app-mfa-recovery',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AuthCardComponent, AuthLogoComponent, AuthInputComponent, ButtonComponent],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4">
      <app-auth-card [width]="440">
        <div class="flex flex-col items-center mb-6">
          <app-auth-logo [size]="44" class="mb-5" />
          <h1 style="font-size:24px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 6px;">Use a recovery code</h1>
          <p style="font-size:14px; color:#A1A1AA; margin:0; text-align:center;">Enter one of your 8-digit recovery codes to sign in.</p>
        </div>

        <div *ngIf="errorMsg()" class="mb-4 p-3 rounded-lg flex gap-3"
             role="alert" style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.25);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" class="flex-shrink-0 mt-0.5"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6"/></svg>
          <span style="font-size:13px; color:#FCA5A5;">{{ errorMsg() }}</span>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3.5">
          <app-auth-input label="Recovery code" type="text" placeholder="xxxx-xxxx-xxxx"
            icon="key" autocomplete="off" formControlName="code"
            helper="Format: xxxx-xxxx-xxxx. Each code can only be used once."
            [state]="form.get('code')?.touched && form.get('code')?.invalid ? 'error' : 'default'"
            [error]="form.get('code')?.touched && form.get('code')?.invalid ? 'Enter your recovery code.' : ''" />

          <app-button type="submit" variant="primary" size="lg" [full]="true" [loading]="loading()">
            Verify &amp; sign in
            <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
          </app-button>
        </form>

        <div class="mt-6 pt-4.5 text-center" style="border-top:1px solid rgba(255,255,255,0.06); font-size:12.5px; color:#71717A;">
          Have your device?
          <a routerLink="/auth/mfa-login" [state]="{ mfaToken: mfaToken }" style="color:#F5F5F7; font-weight:500; margin-left:4px;">Use authenticator →</a>
        </div>
      </app-auth-card>
    </div>
  `,
})
export class MfaRecoveryComponent implements OnInit {
  private auth   = inject(AuthService);
  private ns     = inject(NotificationService);
  private router = inject(Router);
  private fb     = inject(FormBuilder);

  loading  = signal(false);
  errorMsg = signal('');
  mfaToken = '';

  form = this.fb.group({ code: ['', Validators.required] });

  ngOnInit() {
    const state = window.history.state;
    this.mfaToken = state?.mfaToken ?? '';
    if (!this.mfaToken) this.router.navigate(['/auth/login']);
  }

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.loading.set(true);
    this.errorMsg.set('');

    this.auth.useRecoveryCode(this.form.value.code!, this.mfaToken).subscribe({
      next: () => {
        this.loading.set(false);
        this.ns.success('Signed in!', 'Consider re-generating your recovery codes.');
        this.auth.navigateAfterLogin();
      },
      error: err => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Invalid or already-used recovery code.');
      },
    });
  }
}
