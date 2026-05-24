import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { SecurityService } from '../../core/services/security.service';
import { NotificationService } from '../../core/services/notification.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { AuthLogoComponent } from '../../shared/components/auth-logo/auth-logo.component';
import { BadgeComponent } from '../../shared/components/badge/badge.component';
import { ButtonComponent } from '../../shared/components/button/button.component';
import type { Session, SecurityEvent } from '../../core/models/session.model';

@Component({
  selector: 'app-security-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, AvatarComponent, AuthLogoComponent, BadgeComponent, ButtonComponent],
  template: `
    <div class="flex min-h-screen" style="background:#0A0A0F;">

      <!-- Sidebar -->
      <aside style="width:240px; background:#13131C; border-right:1px solid rgba(255,255,255,0.06); padding:20px 14px; display:flex; flex-direction:column; gap:18px; flex-shrink:0;">
        <div style="padding:4px 8px;">
          <app-auth-logo [size]="27" [showWordmark]="true" [wordmarkSize]="15" />
        </div>

        <!-- User card -->
        <div style="padding:10px; background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06); border-radius:6px; display:flex; align-items:center; gap:10px;">
          <app-avatar [initials]="userInitials()" [size]="28" />
          <div style="flex:1; min-width:0;">
            <div style="font-size:13px; font-weight:500; color:#F5F5F7; letter-spacing:-0.1px; line-height:1.2;">{{ user()?.fullName }}</div>
            <div class="font-mono truncate" style="font-size:11px; color:#71717A; margin-top:1px;">{{ user()?.email }}</div>
          </div>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#71717A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
        </div>

        <!-- Nav -->
        <div style="display:flex; flex-direction:column; gap:2px;">
          <div class="font-mono uppercase" style="font-size:10.5px; color:#52525B; font-weight:600; letter-spacing:1.2px; padding:4px 8px 8px;">Account</div>
          <a *ngFor="let item of navItems" [routerLink]="item.route"
             [style]="navItemStyle(item.key)"
             style="display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:6px; text-decoration:none; cursor:pointer; font-size:13.5px; letter-spacing:-0.1px; transition:all 0.15s;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                 [attr.stroke]="item.key === activeNav ? '#6366F1' : '#71717A'"
                 stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path [attr.d]="item.icon" />
            </svg>
            <span style="flex:1;">{{ item.label }}</span>
            <app-badge *ngIf="item.key === 'security' && user()?.mfaEnabled" variant="info" [dot]="true">2FA on</app-badge>
          </a>
        </div>

        <div style="margin-top:auto;">
          <button (click)="logout()" class="flex items-center gap-2.5 w-full focus-visible:outline-none rounded-md"
                  style="padding:8px 10px; color:#71717A; font-size:13px; background:none; border:none; cursor:pointer; text-align:left;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
            Sign out
          </button>
        </div>
      </aside>

      <!-- Main content -->
      <div style="flex:1; min-width:0; display:flex; flex-direction:column;">
        <!-- Page header -->
        <div style="padding:24px 36px 20px; border-bottom:1px solid rgba(255,255,255,0.06); display:flex; align-items:center; gap:16px;">
          <div style="flex:1; min-width:0;">
            <h1 style="font-size:22px; font-weight:600; letter-spacing:-0.5px; color:#F5F5F7; margin:0 0 2px;">Security</h1>
            <p style="font-size:13.5px; color:#A1A1AA; margin:0;">Manage how you sign in and protect your account.</p>
          </div>
          <app-badge variant="success" [dot]="true">Score · 92/100</app-badge>
        </div>

        <!-- Dashboard grid -->
        <div style="padding:24px 36px; flex:1; overflow:auto; display:grid; grid-template-columns:1.6fr 1fr; gap:20px;">
          <!-- Left column -->
          <div style="display:flex; flex-direction:column; gap:18px; min-width:0;">

            <!-- Sessions panel -->
            <div style="background:#13131C; border:1px solid rgba(255,255,255,0.09); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; display:flex; align-items:center; gap:12px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="flex:1;">
                  <div style="font-size:14px; font-weight:600; color:#F5F5F7; letter-spacing:-0.2px;">Active sessions</div>
                  <div style="font-size:12px; color:#71717A; margin-top:1px;">Devices currently signed into your account</div>
                </div>
                <app-button variant="ghost" size="sm" (clicked)="revokeAll()">
                  <svg slot="icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
                  Sign out all
                </app-button>
              </div>
              <div *ngIf="sessionsLoading()" class="p-4 space-y-3">
                <div *ngFor="let _ of [1,2,3]" class="skeleton h-14 rounded-lg"></div>
              </div>
              <div *ngFor="let s of sessions()">
                <div style="padding:12px 18px; display:flex; align-items:center; gap:12px; border-bottom:1px solid rgba(255,255,255,0.06);">
                  <div [style]="sessionIconStyle(s)"
                       style="width:32px; height:32px; border-radius:8px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                         [attr.stroke]="s.current ? '#6366F1' : '#71717A'"
                         stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                      <path [attr.d]="isMobile(s) ? 'M5 2h14v20H5zM12 18h.01' : 'M3 4h18v12H3zM8 20h8M12 16v4'" />
                    </svg>
                  </div>
                  <div style="flex:1; min-width:0;">
                    <div style="display:flex; align-items:center; gap:8px; margin-bottom:2px;">
                      <span style="font-size:13.5px; font-weight:500; color:#F5F5F7; letter-spacing:-0.1px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">{{ s.deviceInfo }}</span>
                      <app-badge *ngIf="s.current" variant="success" [dot]="true">This device</app-badge>
                    </div>
                    <div class="font-mono" style="font-size:11.5px; color:#71717A; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">{{ s.ipAddress }} · {{ formatTime(s.lastUsedAt || s.createdAt) }}</div>
                  </div>
                  <app-button *ngIf="!s.current" variant="ghost" size="sm"
                              style="color:#EF4444;" (clicked)="revokeSession(s.id)">Revoke</app-button>
                </div>
              </div>
            </div>

            <!-- Events panel -->
            <div style="background:#13131C; border:1px solid rgba(255,255,255,0.09); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; display:flex; align-items:center; gap:12px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="flex:1;">
                  <div style="font-size:14px; font-weight:600; color:#F5F5F7; letter-spacing:-0.2px;">Recent activity</div>
                  <div style="font-size:12px; color:#71717A; margin-top:1px;">Last 7 days</div>
                </div>
                <a routerLink="/account/events" style="font-size:12.5px; color:#6366F1; font-weight:500;">View all →</a>
              </div>
              <div *ngIf="eventsLoading()" class="p-4 space-y-2">
                <div *ngFor="let _ of [1,2,3,4,5]" class="skeleton h-10 rounded-lg"></div>
              </div>
              <div *ngFor="let e of events()">
                <div style="padding:11px 18px; display:flex; align-items:center; gap:12px; border-bottom:1px solid rgba(255,255,255,0.06);">
                  <div class="flex items-center justify-center rounded-full flex-shrink-0"
                       style="width:24px; height:24px;"
                       [style.background]="eventColor(e.eventType) + '22'">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                         [attr.stroke]="eventColor(e.eventType)"
                         stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                      <path [attr.d]="eventIcon(e.eventType)" />
                    </svg>
                  </div>
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:13px; color:#F5F5F7; font-weight:450; letter-spacing:-0.1px;">{{ eventLabel(e.eventType) }}</div>
                    <div class="font-mono" style="font-size:11.5px; color:#71717A; margin-top:1px;">{{ e.ipAddress }} · {{ formatTime(e.createdAt) }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right column -->
          <div style="display:flex; flex-direction:column; gap:18px; min-width:0;">
            <!-- MFA status -->
            <div style="background:#13131C; border:1px solid rgba(255,255,255,0.09); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="font-size:14px; font-weight:600; color:#F5F5F7; letter-spacing:-0.2px;">Two-factor authentication</div>
                <div style="font-size:12px; color:#71717A; margin-top:1px;">Required to sign in</div>
              </div>
              <div style="padding:18px;">
                <div style="display:flex; align-items:center; gap:12px; padding:12px 14px; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.25); border-radius:8px; margin-bottom:14px;">
                  <div style="width:32px; height:32px; border-radius:8px; background:rgba(16,185,129,0.2); display:flex; align-items:center; justify-content:center; color:#10B981;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 6v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V6l-8-4z"/></svg>
                  </div>
                  <div style="flex:1;">
                    <div style="font-size:13px; color:#F5F5F7; font-weight:500; letter-spacing:-0.1px;">Authenticator app</div>
                    <div class="font-mono" style="font-size:11.5px; color:#71717A; margin-top:1px;">
                      {{ user()?.mfaEnabled ? 'Enabled' : 'Not enabled' }}
                    </div>
                  </div>
                  <a [routerLink]="user()?.mfaEnabled ? null : '/auth/mfa-setup'"
                     style="font-size:12.5px; color:#6366F1; font-weight:500; cursor:pointer;">
                    {{ user()?.mfaEnabled ? 'Disable' : 'Enable' }}
                  </a>
                </div>
                <div style="display:flex; flex-direction:column; gap:8px;">
                  <div *ngFor="let row of mfaRows" style="display:flex; align-items:center; gap:12px; padding:8px 4px; opacity:{{ row.disabled ? 0.5 : 1 }};">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#71717A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0"><path [attr.d]="row.icon" /></svg>
                    <div style="flex:1; min-width:0;">
                      <div style="font-size:13px; color:#F5F5F7; font-weight:450;">{{ row.title }}</div>
                      <div class="font-mono" style="font-size:11.5px; color:#71717A; margin-top:1px;">{{ row.meta }}</div>
                    </div>
                    <a *ngIf="row.action && !row.disabled" style="font-size:12.5px; color:#6366F1; font-weight:500; cursor:pointer;">{{ row.action }}</a>
                  </div>
                </div>
              </div>
            </div>

            <!-- Connected accounts -->
            <div style="background:#13131C; border:1px solid rgba(255,255,255,0.09); border-radius:12px; overflow:hidden;">
              <div style="padding:14px 18px; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="font-size:14px; font-weight:600; color:#F5F5F7; letter-spacing:-0.2px;">Connected accounts</div>
                <div style="font-size:12px; color:#71717A; margin-top:1px;">OAuth providers linked to your account</div>
              </div>
              <div style="padding:14px; display:flex; flex-direction:column; gap:6px;">
                <div *ngFor="let p of providers" style="display:flex; align-items:center; gap:12px; padding:10px 12px; background:rgba(255,255,255,0.035); border:1px solid rgba(255,255,255,0.06); border-radius:6px;">
                  <div style="width:30px; height:30px; border-radius:8px; background:#1F1F2B; border:1px solid rgba(255,255,255,0.09); display:flex; align-items:center; justify-content:center; color:#A1A1AA; flex-shrink:0;">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="p.icon" /></svg>
                  </div>
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:13px; font-weight:500; color:#F5F5F7; letter-spacing:-0.1px;">{{ p.name }}</div>
                    <div class="font-mono truncate" style="font-size:11.5px; color:#71717A; margin-top:1px;">{{ p.sub }}</div>
                  </div>
                  <app-button *ngIf="p.connected" variant="ghost" size="sm">Disconnect</app-button>
                  <app-button *ngIf="!p.connected" variant="secondary" size="sm">Connect</app-button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class SecurityDashboardComponent implements OnInit {
  private auth   = inject(AuthService);
  private sec    = inject(SecurityService);
  private ns     = inject(NotificationService);
  private router = inject(Router);

  user = this.auth.user;
  activeNav = 'security';

  sessions = signal<Session[]>([]);
  events   = signal<SecurityEvent[]>([]);
  sessionsLoading = signal(true);
  eventsLoading   = signal(true);

  navItems = [
    { key: 'overview', label: 'Overview',  route: '/account/overview', icon: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1' },
    { key: 'security', label: 'Security',  route: '/account/security', icon: 'M12 2L4 6v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V6l-8-4z' },
    { key: 'sessions', label: 'Sessions',  route: '/account/sessions', icon: 'M3 4h18v12H3zM8 20h8M12 16v4' },
    { key: 'profile',  label: 'Profile',   route: '/account/profile',  icon: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z' },
    { key: 'settings', label: 'Settings',  route: '/account/settings', icon: 'M12 8a4 4 0 100 8 4 4 0 000-8z' },
  ];

  mfaRows = [
    { icon: 'M14 9a3 3 0 11-2.83 4H8v2H6v2H3v-3l8.17-8.17A3 3 0 0114 9zM17 6.5h.01', title: 'Recovery codes', meta: '8 unused', action: 'View', disabled: false },
    { icon: 'M5 2h14v20H5zM12 18h.01', title: 'Trusted devices', meta: '2 · MacBook · iPhone', action: 'Manage', disabled: false },
    { icon: 'M12 2a9 9 0 00-9 9c0 1 .1 2 .35 3M21 14a9 9 0 00-1-7.5', title: 'Passkeys', meta: 'Coming soon', action: null, disabled: true },
  ];

  providers = [
    { name: 'Google', sub: 'alex@acme.io', connected: true,  icon: 'M21.35 11.1H12v3.2h5.35c-.5 2.6-2.7 4-5.35 4-3.2 0-5.8-2.6-5.8-5.8s2.6-5.8 5.8-5.8c1.45 0 2.75.5 3.8 1.45L18 5.85C16.4 4.35 14.3 3.5 12 3.5 7.3 3.5 3.5 7.3 3.5 12s3.8 8.5 8.5 8.5c5 0 8.3-3.5 8.3-8.4 0-.35-.05-.7-.1-1z' },
    { name: 'GitHub', sub: 'Not connected', connected: false, icon: 'M12 2C6.5 2 2 6.5 2 12c0 4.4 2.85 8.15 6.8 9.5.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.3-3.4-1.3-.5-1.15-1.1-1.45-1.1-1.45-.9-.6.05-.6.05-.6 1 .05 1.5 1 1.5 1 .9 1.55 2.4 1.1 3 .85.1-.65.35-1.1.65-1.35-2.25-.25-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.25-.45-1.3.1-2.7 0 0 .85-.25 2.75 1 .8-.2 1.65-.35 2.5-.35s1.7.1 2.5.35c1.9-1.3 2.75-1 2.75-1 .55 1.4.2 2.45.1 2.7.65.7 1 1.6 1 2.7 0 3.9-2.35 4.75-4.6 5 .35.3.7.9.7 1.8v2.7c0 .3.2.6.7.5C19.15 20.15 22 16.4 22 12c0-5.5-4.5-10-10-10z' },
    { name: 'Single Sign-on (SAML)', sub: 'Not configured', connected: false, icon: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z' },
  ];

  ngOnInit() {
    this.sec.getSessions().subscribe({ next: s => { this.sessions.set(s); this.sessionsLoading.set(false); }, error: () => this.sessionsLoading.set(false) });
    this.sec.getEvents(10).subscribe({ next: e => { this.events.set(e);   this.eventsLoading.set(false);   }, error: () => this.eventsLoading.set(false) });
  }

  get userInitials(): () => string {
    return () => {
      const name = this.user()?.fullName ?? '';
      return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'AU';
    };
  }

  navItemStyle(key: string): string {
    const active = key === this.activeNav;
    return `
      background: ${active ? 'rgba(255,255,255,0.06)' : 'transparent'};
      border: 1px solid ${active ? 'rgba(255,255,255,0.09)' : 'transparent'};
      color: ${active ? '#F5F5F7' : '#A1A1AA'};
      font-weight: ${active ? '500' : '450'};
    `;
  }

  sessionIconStyle(s: Session): string {
    return s.current
      ? 'background: rgba(99,102,241,0.18); border: 1px solid rgba(99,102,241,0.4);'
      : 'background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.09);';
  }

  isMobile(s: Session): boolean {
    return /iphone|android|mobile/i.test(s.userAgent ?? '');
  }

  revokeSession(id: string) {
    this.sec.revokeSession(id).subscribe({
      next: () => {
        this.sessions.update(list => list.filter(s => s.id !== id));
        this.ns.success('Session revoked');
      },
    });
  }

  revokeAll() {
    this.sec.revokeAllSessions().subscribe({
      next: () => {
        this.sessions.update(list => list.filter(s => s.current));
        this.ns.success('All other sessions revoked');
      },
    });
  }

  logout() {
    this.auth.logout().subscribe({ next: () => this.router.navigate(['/auth/login']) });
  }

  formatTime(iso: string): string {
    const d = new Date(iso);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60)   return 'Active now';
    if (diff < 3600) return `${Math.floor(diff/60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff/3600)} hr ago`;
    return `${Math.floor(diff/86400)} days ago`;
  }

  eventColor(type: string): string {
    const map: Record<string, string> = {
      LOGIN_SUCCESS: '#10B981', LOGIN_FAILURE: '#EF4444', MFA_ENABLED: '#6366F1',
      MFA_DISABLED: '#F59E0B', PASSWORD_CHANGED: '#6366F1', SESSION_REVOKED: '#A1A1AA',
      OAUTH_LINKED: '#6366F1', ACCOUNT_LOCKED: '#EF4444', RECOVERY_CODE_USED: '#F59E0B',
      EMAIL_VERIFIED: '#10B981',
    };
    return map[type] ?? '#A1A1AA';
  }

  eventIcon(type: string): string {
    if (type.includes('SUCCESS') || type.includes('VERIFIED') || type.includes('ENABLED')) return 'M22 11.5V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3';
    if (type.includes('FAILURE') || type.includes('LOCKED')) return 'M12 2a10 10 0 100 20 10 10 0 000-20zM15 9l-6 6M9 9l6 6';
    if (type.includes('REVOKED')) return 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9';
    return 'M12 2L4 6v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V6l-8-4z';
  }

  eventLabel(type: string): string {
    const map: Record<string, string> = {
      LOGIN_SUCCESS: 'Successful sign-in', LOGIN_FAILURE: 'Failed sign-in attempt',
      MFA_ENABLED: 'MFA enabled', MFA_DISABLED: 'MFA disabled',
      PASSWORD_CHANGED: 'Password changed', SESSION_REVOKED: 'Session revoked',
      OAUTH_LINKED: 'OAuth provider linked', ACCOUNT_LOCKED: 'Account locked',
      RECOVERY_CODE_USED: 'Recovery code used', EMAIL_VERIFIED: 'Email verified',
    };
    return map[type] ?? type.replace(/_/g, ' ').toLowerCase();
  }
}
