import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SecurityService } from '../../core/services/security.service';
import { NotificationService } from '../../core/services/notification.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { AuthLogoComponent } from '../../shared/components/auth-logo/auth-logo.component';
import { AuthInputComponent } from '../../shared/components/auth-input/auth-input.component';
import { PasswordInputComponent } from '../../shared/components/password-input/password-input.component';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { BadgeComponent } from '../../shared/components/badge/badge.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterLink, AvatarComponent, AuthLogoComponent, AuthInputComponent, PasswordInputComponent, ButtonComponent, BadgeComponent],
  template: `
    <div class="flex min-h-screen" style="background:#0A0A0F;">
      <!-- Sidebar (reused) -->
      <aside style="width:240px; background:#13131C; border-right:1px solid rgba(255,255,255,0.06); padding:20px 14px; display:flex; flex-direction:column; gap:18px; flex-shrink:0;">
        <div style="padding:4px 8px;">
          <app-auth-logo [size]="27" [showWordmark]="true" [wordmarkSize]="15" />
        </div>
        <div style="padding:10px; background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06); border-radius:6px; display:flex; align-items:center; gap:10px;">
          <app-avatar [initials]="userInitials()" [size]="28" />
          <div style="flex:1; min-width:0;">
            <div style="font-size:13px; font-weight:500; color:#F5F5F7; letter-spacing:-0.1px; line-height:1.2;">{{ user()?.fullName }}</div>
            <div class="font-mono truncate" style="font-size:11px; color:#71717A; margin-top:1px;">{{ user()?.email }}</div>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:2px;">
          <div class="font-mono uppercase" style="font-size:10.5px; color:#52525B; font-weight:600; letter-spacing:1.2px; padding:4px 8px 8px;">Account</div>
          <a *ngFor="let item of navItems" [routerLink]="item.route"
             [style]="navItemStyle(item.key)"
             style="display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:6px; text-decoration:none; font-size:13.5px; transition:all 0.15s;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                 [attr.stroke]="item.key === 'profile' ? '#6366F1' : '#71717A'"
                 stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path [attr.d]="item.icon" />
            </svg>
            {{ item.label }}
          </a>
        </div>
        <div style="margin-top:auto;">
          <button (click)="logout()" style="padding:8px 10px; color:#71717A; font-size:13px; background:none; border:none; cursor:pointer; width:100%; text-align:left; display:flex; align-items:center; gap:10px; border-radius:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
            Sign out
          </button>
        </div>
      </aside>

      <!-- Main -->
      <div style="flex:1; min-width:0; display:flex; flex-direction:column;">
        <div style="padding:24px 36px 20px; border-bottom:1px solid rgba(255,255,255,0.06); display:flex; align-items:center;">
          <div>
            <h1 style="font-size:22px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 2px;">Profile &amp; settings</h1>
            <p style="font-size:13.5px; color:#A1A1AA; margin:0;">Update your account details and manage data.</p>
          </div>
        </div>

        <div style="padding:24px 36px; overflow:auto; flex:1; display:grid; grid-template-columns:1fr 1.4fr; gap:24px;">

          <!-- Left: Identity -->
          <div style="display:flex; flex-direction:column; gap:18px;">
            <div style="background:#13131C; border:1px solid rgba(255,255,255,0.09); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="font-size:14px; font-weight:600; color:#F5F5F7; letter-spacing:-0.2px;">Identity</div>
              </div>
              <div style="padding:18px; display:flex; flex-direction:column; gap:16px;">
                <div style="display:flex; align-items:center; gap:16px;">
                  <app-avatar [initials]="userInitials()" [size]="72" />
                  <div>
                    <app-button variant="secondary" size="sm">Upload photo</app-button>
                    <div class="font-mono" style="font-size:11.5px; color:#71717A; margin-top:8px;">PNG · JPG · ≤ 2 MB</div>
                  </div>
                </div>

                <form [formGroup]="identityForm" (ngSubmit)="saveIdentity()" class="flex flex-col gap-3">
                  <app-auth-input label="Display name" type="text" icon="user"
                    placeholder="Your name" formControlName="fullName" />
                  <div>
                    <div style="font-size:13px; color:#A1A1AA; margin-bottom:6px; font-weight:500;">Role</div>
                    <div style="height:40px; padding:0 12px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06); border-radius:6px; display:flex; align-items:center; gap:10px; color:#A1A1AA; font-size:13.5px;">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 6v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V6l-8-4z"/></svg>
                      <span style="color:#F5F5F7;">Workspace owner</span>
                      <span class="font-mono ml-auto" style="font-size:11px; color:#52525B;">Personal</span>
                    </div>
                  </div>
                  <app-button type="submit" variant="primary" [loading]="savingIdentity()">Save changes</app-button>
                </form>
              </div>
            </div>
          </div>

          <!-- Right: Email & password + Danger zone -->
          <div style="display:flex; flex-direction:column; gap:18px;">
            <div style="background:#13131C; border:1px solid rgba(255,255,255,0.09); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="font-size:14px; font-weight:600; color:#F5F5F7; letter-spacing:-0.2px;">Email &amp; sign-in</div>
              </div>
              <div style="padding:18px; display:flex; flex-direction:column; gap:16px;">
                <app-auth-input label="Email address" type="email" icon="mail"
                  [disabled]="true" [state]="'disabled'"
                  [helper]="user()?.emailVerified ? 'Verified · Primary' : 'Not verified'"
                  [(ngModel)]="emailValue" [ngModelOptions]="{standalone:true}" />

                <div style="height:1px; background:rgba(255,255,255,0.06);"></div>

                <form [formGroup]="passwordForm" (ngSubmit)="changePassword()">
                  <div style="font-size:13.5px; font-weight:500; color:#F5F5F7; margin-bottom:4px;">Change password</div>
                  <div style="font-size:12.5px; color:#71717A; margin-bottom:12px;">You'll be signed out of all other devices.</div>
                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                    <app-auth-input type="password" placeholder="Current password" icon="lock" formControlName="currentPassword" />
                    <app-auth-input type="password" placeholder="New password" icon="lock" formControlName="newPassword" />
                  </div>
                  <app-button type="submit" variant="secondary" [loading]="savingPassword()">Update password</app-button>
                </form>
              </div>
            </div>

            <!-- Danger zone -->
            <div style="background:#13131C; border:1px solid rgba(239,68,68,0.2); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="font-size:14px; font-weight:600; color:#EF4444; letter-spacing:-0.2px;">Danger zone</div>
                <div style="font-size:12px; color:#71717A; margin-top:1px;">Irreversible account actions</div>
              </div>
              <div style="padding:18px; display:flex; flex-direction:column; gap:10px;">
                <div *ngFor="let row of dangerRows" style="display:flex; align-items:center; gap:12px; padding:12px 14px; background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06); border-radius:6px;">
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:13.5px; font-weight:500; color:#F5F5F7; letter-spacing:-0.1px;">{{ row.title }}</div>
                    <div style="font-size:12px; color:#71717A; margin-top:2px; line-height:1.4;">{{ row.meta }}</div>
                  </div>
                  <app-button [variant]="row.variant" size="sm" (clicked)="row.action()">
                    {{ row.label }}
                  </app-button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ProfileComponent implements OnInit {
  private auth = inject(AuthService);
  private sec  = inject(SecurityService);
  private ns   = inject(NotificationService);
  private fb   = inject(FormBuilder);

  user = this.auth.user;
  emailValue = '';
  savingIdentity = signal(false);
  savingPassword = signal(false);

  identityForm = this.fb.group({ fullName: [''] });
  passwordForm = this.fb.group({
    currentPassword: ['', Validators.required],
    newPassword:     ['', [Validators.required, Validators.minLength(8)]],
  });

  navItems = [
    { key: 'overview', label: 'Overview', route: '/account/overview', icon: 'M12 3v3M12 18v3M3 12h3M18 12h3' },
    { key: 'security', label: 'Security', route: '/account/security', icon: 'M12 2L4 6v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V6l-8-4z' },
    { key: 'profile',  label: 'Profile',  route: '/account/profile',  icon: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z' },
    { key: 'settings', label: 'Settings', route: '/account/settings', icon: 'M12 8a4 4 0 100 8 4 4 0 000-8z' },
  ];

  dangerRows = [
    { title: 'Export your data', meta: 'ZIP with sessions, audit log, and connected providers.', label: 'Request', variant: 'secondary' as const, action: () => this.exportData() },
    { title: 'Sign out everywhere', meta: 'Revoke all active sessions immediately.', label: 'Sign out', variant: 'secondary' as const, action: () => this.signOutAll() },
    { title: 'Delete account', meta: 'Permanently delete your account and all data after 30 days.', label: 'Delete', variant: 'destructive' as const, action: () => this.deleteAccount() },
  ];

  ngOnInit() {
    const u = this.user();
    this.identityForm.patchValue({ fullName: u?.fullName ?? '' });
    this.emailValue = u?.email ?? '';
  }

  get userInitials(): () => string {
    return () => {
      const name = this.user()?.fullName ?? '';
      return name.split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2) || 'AU';
    };
  }

  navItemStyle(key: string): string {
    const active = key === 'profile';
    return `background:${active ? 'rgba(255,255,255,0.06)' : 'transparent'}; border:1px solid ${active ? 'rgba(255,255,255,0.09)' : 'transparent'}; color:${active ? '#F5F5F7' : '#A1A1AA'}; font-weight:${active ? '500' : '450'};`;
  }

  saveIdentity() {
    this.savingIdentity.set(true);
    this.sec.updateAccount({ fullName: this.identityForm.value.fullName ?? undefined }).subscribe({
      next: () => { this.savingIdentity.set(false); this.ns.success('Profile updated!'); },
      error: () => { this.savingIdentity.set(false); this.ns.error('Update failed.'); },
    });
  }

  changePassword() {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) return;
    this.savingPassword.set(true);
    const { currentPassword, newPassword } = this.passwordForm.value;
    this.auth.changePassword({ currentPassword: currentPassword!, newPassword: newPassword! }).subscribe({
      next: () => { this.savingPassword.set(false); this.passwordForm.reset(); this.ns.success('Password updated!'); },
      error: err => { this.savingPassword.set(false); this.ns.error(err.error?.message || 'Update failed.'); },
    });
  }

  exportData() { this.sec.requestExport().subscribe(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'account-data.zip'; a.click(); }); }
  signOutAll() { this.sec.revokeAllSessions().subscribe(() => this.ns.success('Signed out everywhere.')); }
  deleteAccount() { if (confirm('Permanently delete your account? This cannot be undone.')) { this.sec.deleteAccount().subscribe(() => this.auth.clearSession()); } }
  logout() { this.auth.logout().subscribe(); }
}
