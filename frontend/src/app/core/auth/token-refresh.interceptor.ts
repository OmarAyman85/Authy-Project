import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const tokenRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Only an authenticated call can fail because its token expired; a 401 from login means bad credentials.
  if (!req.headers.has('Authorization')) return next(req);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401) return throwError(() => err);

      return auth.silentRefresh().pipe(
        catchError(refreshErr => {
          auth.clearSession();
          router.navigate(['/auth/login']);
          return throwError(() => refreshErr);
        }),
        switchMap(res => next(req.clone({ setHeaders: { Authorization: `Bearer ${res.accessToken}` } }))),
      );
    }),
  );
};
