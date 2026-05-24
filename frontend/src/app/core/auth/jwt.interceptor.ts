import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

const PUBLIC_ROUTES = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh',
  '/api/auth/forgot-password', '/api/auth/reset-password', '/api/auth/verify-email',
  '/api/auth/resend-verification'];

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getAccessToken();

  const isPublic = PUBLIC_ROUTES.some(r => req.url.includes(r));
  if (!token || isPublic) return next(req);

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
