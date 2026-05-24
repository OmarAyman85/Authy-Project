export interface Session {
  id: string;
  deviceInfo: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt?: string;
  current: boolean;
}

export type SecurityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILURE'
  | 'MFA_ENABLED'
  | 'MFA_DISABLED'
  | 'PASSWORD_CHANGED'
  | 'SESSION_REVOKED'
  | 'OAUTH_LINKED'
  | 'ACCOUNT_LOCKED'
  | 'RECOVERY_CODE_USED'
  | 'EMAIL_VERIFIED';

export interface SecurityEvent {
  id: string;
  eventType: SecurityEventType;
  ipAddress: string;
  userAgent: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ConnectedProvider {
  id: string;
  provider: 'GOOGLE' | 'GITHUB';
  providerEmail: string;
  linkedAt: string;
}

export interface Toast {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message?: string;
}
