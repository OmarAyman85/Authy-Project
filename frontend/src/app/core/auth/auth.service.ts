import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap, catchError, throwError } from 'rxjs';
import type {
  LoginRequest, RegisterRequest, AuthResponse, LoginResponse,
  MfaChallengeRequest, ForgotPasswordRequest, ResetPasswordRequest,
  VerifyEmailRequest, ChangePasswordRequest, MfaSetupResponse,
} from '../models/auth.model';
import type { User } from '../models/user.model';

const API = '/api/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Access token: in-memory ONLY — never localStorage/sessionStorage
  private _accessToken = signal<string | null>(null);
  private _user = signal<User | null>(null);
  private _mfaPending = signal<boolean>(false);
  private _sessionExpiresAt = signal<number>(0);

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly mfaPending = this._mfaPending.asReadonly();
  readonly isAuthenticated = computed(() => this._accessToken() !== null);

  constructor(private http: HttpClient, private router: Router) {}

  getAccessToken(): string | null {
    return this._accessToken();
  }

  register(body: RegisterRequest) {
    return this.http.post<{ message: string }>(`${API}/register`, body);
  }

  login(body: LoginRequest) {
    return this.http.post<LoginResponse>(`${API}/login`, body, { withCredentials: true }).pipe(
      tap(res => {
        if ('accessToken' in res) {
          this.storeSession(res);
        } else {
          this._mfaPending.set(true);
        }
      }),
    );
  }

  submitMfa(body: MfaChallengeRequest) {
    return this.http.post<AuthResponse>(`${API}/mfa/challenge`, body, { withCredentials: true }).pipe(
      tap(res => {
        this._mfaPending.set(false);
        this.storeSession(res);
      }),
    );
  }

  logout() {
    return this.http.post<void>(`${API}/logout`, {}, { withCredentials: true }).pipe(
      tap(() => this.clearSession()),
      catchError(err => { this.clearSession(); return throwError(() => err); }),
    );
  }

  /** Silent refresh — called on app init to restore session from httpOnly cookie */
  silentRefresh() {
    return this.http.post<AuthResponse>(`${API}/refresh`, {}, { withCredentials: true }).pipe(
      tap(res => this.storeSession(res)),
    );
  }

  /** Called by interceptor on 401 */
  refreshToken() {
    return this.silentRefresh();
  }

  forgotPassword(body: ForgotPasswordRequest) {
    return this.http.post<{ message: string }>(`${API}/forgot-password`, body);
  }

  resetPassword(body: ResetPasswordRequest) {
    return this.http.post<{ message: string }>(`${API}/reset-password`, body);
  }

  verifyEmail(body: VerifyEmailRequest) {
    return this.http.post<AuthResponse>(`${API}/verify-email`, body, { withCredentials: true }).pipe(
      tap(res => this.storeSession(res)),
    );
  }

  resendVerification(email: string) {
    return this.http.post<{ message: string }>(`${API}/resend-verification`, { email });
  }

  // MFA setup
  initiateMfaSetup() {
    return this.http.post<MfaSetupResponse>(`${API}/mfa/setup`, {});
  }

  verifyMfaSetup(code: string) {
    return this.http.post<{ recoveryCodes: string[] }>(`${API}/mfa/verify`, { code });
  }

  disableMfa(code: string) {
    return this.http.post<void>(`${API}/mfa/disable`, { code });
  }

  useRecoveryCode(code: string, mfaToken: string) {
    return this.http.post<AuthResponse>(`${API}/mfa/recovery-codes/use`, { code, mfaToken }, { withCredentials: true }).pipe(
      tap(res => this.storeSession(res)),
    );
  }

  changePassword(body: ChangePasswordRequest) {
    return this.http.patch<void>('/api/account/password', body);
  }

  private storeSession(res: AuthResponse) {
    this._accessToken.set(res.accessToken);
    this._user.set(res.user);
    this._sessionExpiresAt.set(Date.now() + res.expiresIn * 1000);
  }

  clearSession() {
    this._accessToken.set(null);
    this._user.set(null);
    this._mfaPending.set(false);
    this._sessionExpiresAt.set(0);
  }

  navigateAfterLogin() {
    this.router.navigateByUrl('/account/security');
  }
}
