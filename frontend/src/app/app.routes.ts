import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { mfaGuard } from './core/auth/mfa.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/auth/login', pathMatch: 'full' },

  // Auth flows (public)
  {
    path: 'auth',
    children: [
      { path: '', redirectTo: 'login', pathMatch: 'full' },
      { path: 'login',          loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },
      { path: 'register',       loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent) },
      { path: 'forgot-password',loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) },
      { path: 'reset-password', loadComponent: () => import('./features/auth/reset-password/reset-password.component').then(m => m.ResetPasswordComponent) },
      { path: 'verify-email',   loadComponent: () => import('./features/auth/verify-email/verify-email.component').then(m => m.VerifyEmailComponent) },
      { path: 'mfa-login',      canActivate: [mfaGuard], loadComponent: () => import('./features/auth/mfa-login/mfa-login.component').then(m => m.MfaLoginComponent) },
      { path: 'mfa-setup',      loadComponent: () => import('./features/auth/mfa-setup/mfa-setup.component').then(m => m.MfaSetupComponent) },
      { path: 'mfa-recovery',   loadComponent: () => import('./features/auth/mfa-recovery/mfa-recovery.component').then(m => m.MfaRecoveryComponent) },
    ],
  },

  // Protected account routes
  {
    path: 'account',
    canActivate: [authGuard],
    children: [
      { path: '',         redirectTo: 'security', pathMatch: 'full' },
      { path: 'security', loadComponent: () => import('./features/security-dashboard/security-dashboard.component').then(m => m.SecurityDashboardComponent) },
      { path: 'profile',  loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent) },
    ],
  },

  // OAuth2 callback (frontend reads token from URL, then redirects)
  { path: 'oauth2/callback', loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent) },

  { path: '**', redirectTo: '/auth/login' },
];
