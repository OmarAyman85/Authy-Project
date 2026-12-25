import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { SpinnerComponent } from '../../../shared/components/spinner/spinner.component';

/** Landing page after Google/GitHub sign-in. App startup has already swapped the cookie for a session. */
@Component({
  selector: 'app-oauth-callback',
  standalone: true,
  imports: [SpinnerComponent],
  template: `<div class="min-h-screen flex items-center justify-center"><app-spinner /></div>`,
})
export class OauthCallbackComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  ngOnInit() {
    const mfaToken = new URLSearchParams(window.location.hash.slice(1)).get('mfaToken');
    if (mfaToken) {
      this.auth.beginMfa();
      this.router.navigate(['/auth/mfa-login'], { state: { mfaToken }, replaceUrl: true });
    } else if (this.auth.isAuthenticated()) {
      this.router.navigate(['/account/security'], { replaceUrl: true });
    } else {
      this.router.navigate(['/auth/login'], { queryParams: { error: 'oauth' }, replaceUrl: true });
    }
  }
}
