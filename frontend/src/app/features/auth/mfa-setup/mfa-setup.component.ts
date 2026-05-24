import { Component, inject, signal, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthCardComponent } from '../../../shared/components/auth-card/auth-card.component';
import { AuthLogoComponent } from '../../../shared/components/auth-logo/auth-logo.component';
import { OtpInputComponent } from '../../../shared/components/otp-input/otp-input.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { AlertComponent } from '../../../shared/components/alert/alert.component';

@Component({
  selector: 'app-mfa-setup',
  standalone: true,
  imports: [CommonModule, AuthCardComponent, AuthLogoComponent, OtpInputComponent, ButtonComponent, AlertComponent],
  template: `
    <div class="auth-frame-bg auth-frame-grid min-h-screen relative flex items-center justify-center px-4 py-8">
      <app-auth-card [width]="480">
        <!-- Step indicator -->
        <div class="flex flex-col items-center mb-5">
          <div class="flex items-center gap-1.5">
            <div *ngFor="let s of [0,1,2]; let i = index" class="flex items-center">
              <div class="flex items-center justify-center font-mono font-semibold transition-all duration-200"
                   style="width:22px; height:22px; border-radius:50%; font-size:11px;"
                   [style.background]="i <= step() ? '#6366F1' : 'transparent'"
                   [style.border]="'1px solid ' + (i <= step() ? '#6366F1' : 'rgba(255,255,255,0.14)')"
                   [style.color]="i <= step() ? '#fff' : '#71717A'"
                   [style.boxShadow]="i === step() ? '0 0 0 3px rgba(99,102,241,0.18)' : 'none'">
                {{ i + 1 }}
              </div>
              <div *ngIf="i < 2" style="width:32px; height:1px;"
                   [style.background]="i < step() ? '#6366F1' : 'rgba(255,255,255,0.09)'"></div>
            </div>
          </div>
          <div class="font-mono text-xs uppercase mt-2.5" style="color:#71717A; letter-spacing:0.4px;">Scan · Verify · Backup</div>
        </div>

        <!-- Step 0: Scan QR -->
        <ng-container *ngIf="step() === 0">
          <h2 style="font-size:22px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; text-align:center; margin:0 0 8px;">Scan with authenticator</h2>
          <p style="font-size:13.5px; color:#A1A1AA; text-align:center; line-height:1.5; margin:0 0 20px;">Use 1Password, Authy, or Google Authenticator. Then enter the 6-digit code.</p>

          <div *ngIf="loadingSetup()" class="flex justify-center py-8">
            <div class="skeleton w-32 h-32 rounded-xl"></div>
          </div>

          <div *ngIf="!loadingSetup()" class="flex gap-4 items-center p-4 rounded-lg mb-4"
               style="background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06);">
            <!-- QR code (rendered as an img using the uri) -->
            <div class="flex-shrink-0 rounded-lg overflow-hidden flex items-center justify-center bg-white"
                 style="width:140px; height:140px;">
              <img *ngIf="qrDataUrl()" [src]="qrDataUrl()" alt="TOTP QR code" style="width:100%;height:100%;" />
              <div *ngIf="!qrDataUrl()" class="text-xs text-gray-400 text-center p-2">QR loading...</div>
            </div>
            <!-- Manual entry -->
            <div class="flex-1 min-w-0">
              <div class="font-mono text-xs uppercase mb-2" style="color:#71717A; letter-spacing:0.6px; font-weight:600;">Or enter manually</div>
              <div class="font-mono p-2 rounded-md mb-2" style="font-size:13px; color:#F5F5F7; background:#1F1F2B; border:1px solid rgba(255,255,255,0.09); word-break:break-all; line-height:1.5; letter-spacing:0.5px;">
                {{ secret() }}
              </div>
              <div class="flex gap-1.5 items-center">
                <button (click)="copySecret()" class="flex items-center gap-1.5 focus-visible:outline-none rounded-md px-2 py-1 text-xs"
                        style="color:#A1A1AA; background:transparent; border:none; cursor:pointer;">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h10v14H9zM5 7v14h10M5 7h4"/></svg>
                  Copy
                </button>
                <span class="font-mono ml-auto" style="font-size:11.5px; color:#71717A;">SHA1 · 30s · 6 digits</span>
              </div>
            </div>
          </div>

          <div>
            <div style="font-size:13px; color:#A1A1AA; margin-bottom:10px; font-weight:500;">Enter code from app</div>
            <div class="flex justify-center mb-4">
              <app-otp-input #otp [error]="!!errorMsg()" [autofocus]="true"
                (otpComplete)="code.set($event)" (otpChange)="errorMsg.set('')" />
            </div>
          </div>

          <div *ngIf="errorMsg()" class="mb-4 p-3 rounded-lg flex gap-3"
               role="alert" style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.25);">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" class="flex-shrink-0 mt-0.5"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6"/></svg>
            <span style="font-size:13px; color:#FCA5A5;">{{ errorMsg() }}</span>
          </div>

          <div class="flex gap-2">
            <app-button variant="secondary" style="flex:1" (clicked)="cancel()">Cancel</app-button>
            <app-button variant="primary" [loading]="loading()" [disabled]="code().length < 6"
                        style="flex:2" (clicked)="verifySetup()">
              Verify &amp; enable
              <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
            </app-button>
          </div>
        </ng-container>

        <!-- Step 1: Recovery codes -->
        <ng-container *ngIf="step() === 1">
          <h2 style="font-size:22px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; text-align:center; margin:0 0 6px;">Save your recovery codes</h2>
          <p style="font-size:13.5px; color:#A1A1AA; text-align:center; line-height:1.5; margin:0 0 18px;">
            Each code can be used <span style="color:#F5F5F7; font-weight:500;">once</span> if you lose access to your authenticator.
          </p>

          <div class="p-4 rounded-lg mb-3" style="background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06);">
            <div class="grid grid-cols-2 gap-2">
              <div *ngFor="let c of recoveryCodes(); let i = index"
                   class="flex items-center gap-2 px-2.5 py-1.5 rounded-md"
                   style="background:#1F1F2B; border:1px solid rgba(255,255,255,0.06);">
                <span class="font-mono" style="font-size:10.5px; color:#52525B;">{{ (i+1).toString().padStart(2,'0') }}</span>
                <span class="font-mono" style="font-size:13px; color:#F5F5F7; letter-spacing:0.5px;">{{ c }}</span>
              </div>
            </div>
          </div>

          <div class="flex gap-2 mb-4">
            <app-button variant="secondary" style="flex:1" (clicked)="copyAll()">
              <svg slot="icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h10v14H9zM5 7v14h10M5 7h4"/></svg>
              Copy all
            </app-button>
            <app-button variant="secondary" style="flex:1" (clicked)="download()">
              <svg slot="icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v14M5 12l7 7 7-7M3 21h18"/></svg>
              Download .txt
            </app-button>
          </div>

          <app-alert variant="warning" title="Store these somewhere safe">
            They won't be shown again. Treat them like passwords.
          </app-alert>

          <div class="mt-4">
            <label class="flex items-center gap-2.5 mb-3.5 cursor-pointer select-none">
              <div [style]="checkboxStyle(saved())" (click)="saved.set(!saved())"
                   class="flex-shrink-0 flex items-center justify-center rounded transition-all duration-150"
                   style="width:16px; height:16px;">
                <svg *ngIf="saved()" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5L20 7"/></svg>
              </div>
              <span style="font-size:13px; color:#F5F5F7; font-weight:500;">I've saved these in a secure location</span>
            </label>
            <app-button variant="primary" size="lg" [full]="true" [disabled]="!saved()" (clicked)="complete()">
              Complete setup
              <svg slot="icon-right" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>
            </app-button>
          </div>
        </ng-container>
      </app-auth-card>
    </div>
  `,
})
export class MfaSetupComponent implements OnInit {
  @ViewChild('otp') otpRef!: OtpInputComponent;

  private auth   = inject(AuthService);
  private ns     = inject(NotificationService);
  private router = inject(Router);

  step         = signal(0);
  loading      = signal(false);
  loadingSetup = signal(true);
  errorMsg     = signal('');
  secret       = signal('');
  qrDataUrl    = signal('');
  recoveryCodes = signal<string[]>([]);
  code         = signal('');
  saved        = signal(false);

  ngOnInit() {
    this.auth.initiateMfaSetup().subscribe({
      next: res => {
        this.secret.set(res.secret);
        this.qrDataUrl.set(res.qrCodeUri);
        this.loadingSetup.set(false);
      },
      error: () => {
        this.loadingSetup.set(false);
        this.ns.error('Could not load MFA setup. Try again.');
      },
    });
  }

  verifySetup() {
    if (this.code().length < 6) return;
    this.loading.set(true);
    this.errorMsg.set('');

    this.auth.verifyMfaSetup(this.code()).subscribe({
      next: res => {
        this.loading.set(false);
        this.recoveryCodes.set(res.recoveryCodes);
        this.step.set(1);
      },
      error: err => {
        this.loading.set(false);
        this.errorMsg.set(err.error?.message || 'Invalid code. Try again.');
        this.otpRef?.reset();
        this.code.set('');
      },
    });
  }

  copySecret() {
    navigator.clipboard.writeText(this.secret());
    this.ns.success('Copied!', 'Secret copied to clipboard.');
  }

  copyAll() {
    navigator.clipboard.writeText(this.recoveryCodes().join('\n'));
    this.ns.success('Copied!', 'Recovery codes copied.');
  }

  download() {
    const content = this.recoveryCodes().map((c, i) => `${(i+1).toString().padStart(2,'0')}. ${c}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'authy-recovery-codes.txt';
    a.click(); URL.revokeObjectURL(url);
  }

  checkboxStyle(checked: boolean) {
    return checked
      ? 'background:#6366F1; box-shadow:inset 0 1px 0 rgba(255,255,255,0.2); border:1px solid #6366F1;'
      : 'background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.14);';
  }

  complete() {
    this.ns.success('MFA enabled!', 'Your account is now protected with two-factor authentication.');
    this.router.navigate(['/account/security']);
  }

  cancel() { this.router.navigate(['/account/security']); }
}
