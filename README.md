# Authy

A production-grade authentication platform built with Angular 17 and Spring Boot 3. Implements JWT with refresh token rotation, OAuth2 social login, TOTP-based MFA, email verification, and account lockout — all designed around a zero-trust, defense-in-depth model.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Angular 17 (standalone components), TailwindCSS v3, Angular Signals |
| Backend | Spring Boot 3.2, Spring Security 6, Spring Data JPA |
| Database | PostgreSQL 16 |
| Auth | JWT (JJWT 0.12), OAuth2 (Google + GitHub), TOTP (dev.samstevens.totp) |
| Email | Spring Mail (SMTP) |
| Migrations | Flyway |
| Container | Docker + Docker Compose, nginx |

## Features

- **JWT authentication** — access token in-memory (never localStorage), refresh token in httpOnly cookie
- **Refresh token rotation** — every refresh issues a new token; reuse of a revoked token triggers family revocation
- **OAuth2 social login** — Google and GitHub, with find-or-create user logic
- **TOTP MFA** — Google Authenticator compatible, QR code setup, 8 BCrypt-hashed recovery codes
- **AES-256-GCM** encryption for TOTP secrets at rest
- **Email OTP verification** — required before first login
- **Account lockout** — 5 failed attempts → 15-minute lock
- **Security event audit log** — all auth events stored with IP, user agent, and JSONB metadata
- **Session management** — view and revoke individual or all sessions
- **Anti-enumeration** — forgot password always returns 200, generic login errors, timing jitter
- **OpenAPI/Swagger** documentation

## Prerequisites

- Java 21+
- Node.js 20+
- Docker & Docker Compose
- Maven 3.9+

## Environment Variables

Create a `.env` file in the project root (used by Docker Compose):

```env
# Database
POSTGRES_DB=authy
POSTGRES_USER=authy
POSTGRES_PASSWORD=change_me_in_production

# JWT
JWT_SECRET=replace_with_64_plus_char_random_hex_string

# MFA encryption key — exactly 32 ASCII characters
MFA_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef

# Email (SMTP)
SPRING_MAIL_HOST=smtp.gmail.com
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=you@example.com
SPRING_MAIL_PASSWORD=your_app_password

# OAuth2 — Google
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# OAuth2 — GitHub
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Frontend origin (for CORS + OAuth2 redirect)
FRONTEND_URL=http://localhost:4200
```

For local dev without Docker, copy values into `backend/src/main/resources/application-local.yml` and run with `-Dspring.profiles.active=local`.

## OAuth2 App Registration

### Google

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **OAuth 2.0 Client ID**
3. Application type: **Web application**
4. Authorized redirect URIs — add:
   - `http://localhost:8080/login/oauth2/code/google` (dev)
   - `https://yourdomain.com/login/oauth2/code/google` (prod)
5. Copy the **Client ID** and **Client Secret** into your `.env`

### GitHub

1. Go to **GitHub** → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**
2. Set:
   - **Homepage URL**: `http://localhost:4200`
   - **Authorization callback URL**: `http://localhost:8080/login/oauth2/code/github`
3. Copy the **Client ID** and generate a **Client Secret** into your `.env`

## Running Locally

### Option A — Docker Compose (recommended)

```bash
# Clone and enter the repo
git clone <repo-url> && cd authy

# Copy and fill in env vars
cp .env.example .env
# edit .env with your OAuth2 credentials, mail config, etc.

# Build and start all services
docker compose up -d --build

# Services:
#   Frontend  → http://localhost:4200
#   Backend   → http://localhost:8080
#   Swagger   → http://localhost:8080/swagger-ui.html
#   DB        → localhost:5432
```

### Option B — Dev mode (hot reload)

**Backend**
```bash
cd backend
# Set environment variables (or use a .env plugin / IntelliJ run config)
export JWT_SECRET=...
export MFA_ENCRYPTION_KEY=...
# ... (remaining vars)

mvn spring-boot:run -Dspring-boot.run.profiles=local
```

**Frontend**
```bash
cd frontend
npm install
npm start   # proxies /api and /oauth2 to localhost:8080
```

Frontend dev server: `http://localhost:4200`

### Database migrations

Flyway runs automatically on backend startup. Migrations live in:
```
backend/src/main/resources/db/migration/V1__init.sql
```

To reset the DB during dev:
```bash
docker compose down -v   # destroys the postgres volume
docker compose up -d
```

## Project Structure

```
authy/
├── backend/
│   ├── src/main/java/com/authy/
│   │   ├── config/          # SecurityConfig, OpenApiConfig
│   │   ├── controller/      # AuthController, AccountController
│   │   ├── dto/             # Request + Response records
│   │   ├── entity/          # JPA entities + enums
│   │   ├── exception/       # AuthException, GlobalExceptionHandler
│   │   ├── repository/      # Spring Data JPA repositories
│   │   ├── security/        # JwtAuthFilter, OAuth2UserService, OAuth2SuccessHandler
│   │   └── service/         # AuthService, MfaService, JwtService, ...
│   └── src/main/resources/
│       ├── application.yml
│       └── db/migration/V1__init.sql
│
└── frontend/
    └── src/app/
        ├── core/
        │   ├── auth/        # AuthService, guards, interceptors
        │   └── models/      # User, AuthResponse interfaces
        ├── features/
        │   ├── auth/        # login, register, mfa-setup, mfa-login, ...
        │   ├── security-dashboard/
        │   └── profile/
        └── shared/
            └── components/  # button, otp-input, toast, ...
```

## Security Architecture

### Token Storage

| Token | Storage | Lifetime | Why |
|---|---|---|---|
| Access token | Angular signal (memory only) | 15 minutes | Never touches the DOM or any Web Storage — survives only for the tab lifetime |
| Refresh token | httpOnly, Secure, SameSite=Strict cookie | 7 days | Invisible to JavaScript; CSRF-safe via SameSite |

### Refresh Token Rotation

Every call to `POST /api/auth/refresh` issues a **new** refresh token and invalidates the old one. The old token hash is kept in the DB with `revoked=true`.

**Reuse attack detection**: if a client presents a token whose hash is already marked `revoked`, the system immediately revokes **all** refresh tokens for that user (family revocation) and logs a `SUSPICIOUS_ACTIVITY` security event.

### MFA

- TOTP secrets are generated, then encrypted with **AES-256-GCM** before being stored in the DB column
- Each encrypt call generates a fresh random 12-byte IV (prepended to ciphertext)
- QR codes are generated server-side as base64 PNG data URLs — the raw secret is never sent to the client after setup
- 8 recovery codes in `xxxx-xxxx-xxxx` format, each individually **BCrypt**-hashed (cost 12) in the DB

### Password Security

- BCrypt cost 12 for all user passwords
- Strength enforced at registration: minimum 8 characters, must contain uppercase, digit, and special character
- `changePassword` verifies the current password before updating and revokes all refresh tokens on success

### Account Lockout

- 5 consecutive failed login attempts → account locked for 15 minutes
- Counter resets on successful login
- Lockout is per-user (not per-IP) and stored in the DB — survives server restarts
- Returns HTTP 423 Locked so the frontend can display a specific message and remaining lock duration

### Anti-Enumeration

- `POST /api/auth/forgot-password` always returns 200 regardless of whether the email exists
- Login errors use a single generic message ("Invalid credentials") regardless of whether the email is unknown or the password is wrong
- Email sending is `@Async` — response time is not affected by whether the user was found

## API Reference

Full interactive docs at `http://localhost:8080/swagger-ui.html` once the backend is running.

Core endpoints:

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new account |
| POST | `/api/auth/login` | Login (returns tokens or MFA challenge) |
| POST | `/api/auth/refresh` | Rotate refresh token |
| POST | `/api/auth/logout` | Revoke refresh token + clear cookie |
| POST | `/api/auth/verify-email` | Verify email OTP |
| POST | `/api/auth/forgot-password` | Request password reset link |
| POST | `/api/auth/reset-password` | Reset password with token |
| POST | `/api/auth/mfa/verify` | Complete MFA challenge |
| GET | `/api/account/mfa/setup` | Get QR code + secret for TOTP setup |
| POST | `/api/account/mfa/enable` | Confirm TOTP and enable MFA |
| DELETE | `/api/account/mfa/disable` | Disable MFA |
| GET | `/api/account/sessions` | List active sessions |
| DELETE | `/api/account/sessions/{id}` | Revoke a specific session |
| DELETE | `/api/account/sessions` | Revoke all other sessions |
| GET | `/api/account/security-events` | Paginated security audit log |
| PUT | `/api/account/profile` | Update display name |
| PUT | `/api/account/change-password` | Change password |
| DELETE | `/api/account/delete` | Delete account |

## License

MIT
