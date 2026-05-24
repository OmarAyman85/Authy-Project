import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Session, SecurityEvent, ConnectedProvider } from '../models/session.model';

@Injectable({ providedIn: 'root' })
export class SecurityService {
  constructor(private http: HttpClient) {}

  getSessions() {
    return this.http.get<Session[]>('/api/account/sessions');
  }

  revokeSession(id: string) {
    return this.http.delete<void>(`/api/account/sessions/${id}`);
  }

  revokeAllSessions() {
    return this.http.delete<void>('/api/account/sessions');
  }

  getEvents(limit = 20, offset = 0) {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<SecurityEvent[]>('/api/account/events', { params });
  }

  getProviders() {
    return this.http.get<ConnectedProvider[]>('/api/account/providers');
  }

  disconnectProvider(id: string) {
    return this.http.delete<void>(`/api/account/providers/${id}`);
  }

  getAccount() {
    return this.http.get<import('../models/user.model').User>('/api/account');
  }

  updateAccount(data: { fullName?: string }) {
    return this.http.patch<import('../models/user.model').User>('/api/account', data);
  }

  requestExport() {
    return this.http.get('/api/account/export', { responseType: 'blob' });
  }

  deleteAccount() {
    return this.http.delete<void>('/api/account');
  }
}
