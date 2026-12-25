import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { Session, SecurityEvent } from '../models/session.model';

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

  getEvents(limit = 20, page = 0) {
    const params = new HttpParams().set('limit', limit).set('page', page);
    return this.http.get<SecurityEvent[]>('/api/account/events', { params });
  }

  getAccount() {
    return this.http.get<import('../models/user.model').User>('/api/account');
  }

  updateAccount(data: { fullName: string }) {
    return this.http.patch<import('../models/user.model').User>('/api/account', data);
  }

  deleteAccount() {
    return this.http.delete<void>('/api/account');
  }
}
