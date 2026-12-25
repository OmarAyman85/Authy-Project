# Authy — Complete Educational Guide

> This document teaches you how to run the project manually and explains every technical concept, design decision, and flow inside it. Read it top-to-bottom once; after that use it as a reference.

---

## Table of Contents

1. [What is Authy?](#1-what-is-authy)
2. [Tech Stack at a Glance](#2-tech-stack-at-a-glance)
3. [Project Structure](#3-project-structure)
4. [How to Run Manually](#4-how-to-run-manually)
5. [Database Schema — Every Table Explained](#5-database-schema--every-table-explained)
6. [Backend Deep Dive](#6-backend-deep-dive)
   - 6.1 Security Filter Chain
   - 6.2 JWT — Access Token vs Refresh Token
   - 6.3 The Full Login Flow
   - 6.4 Registration & Email Verification
   - 6.5 Forgot / Reset Password
   - 6.6 MFA (TOTP) Setup & Login
   - 6.7 OAuth2 (Google / GitHub)
   - 6.8 Account Locking
   - 6.9 Session Management
   - 6.10 Security Event Audit Log
   - 6.11 Encryption — AES-256-GCM
7. [Frontend Deep Dive](#7-frontend-deep-dive)
   - 7.1 Angular 17 Standalone Components
   - 7.2 Signals — Reactive State Without RxJS Boilerplate
   - 7.3 HTTP Interceptors
   - 7.4 Route Guards
   - 7.5 Token Storage Strategy (Why NOT localStorage)
   - 7.6 Proxy — How Frontend Talks to Backend Locally
8. [API Reference](#8-api-reference)
9. [Key Security Decisions Explained](#9-key-security-decisions-explained)
10. [Glossary](#10-glossary)

---

## 1. What is Authy?

Authy is a **production-grade authentication platform** — a full end-to-end system that handles every aspect of user identity:

- Email + password registration with OTP email verification
- Secure login with brute-force protection and account locking
- Two-factor authentication (2FA) via TOTP authenticator apps (Google Authenticator, Authy, etc.)
- OAuth2 social login (Google, GitHub)
- Password reset via secure time-limited email links
- Session management with per-device refresh tokens
- Security event audit trail (every login, failure, password change, etc.)
- A full Angular frontend with a dark-themed, professional UI

It is the kind of auth system you would build before starting any SaaS product.

---

## 2. Tech Stack at a Glance

### Backend
| Layer | Technology | Why |
|---|---|---|
| Language | Java 17 | LTS release, modern features (records, sealed classes) |
| Framework | Spring Boot 3.5.16 | Industry-standard for Java APIs; batteries-included |
| Security | Spring Security 6 | Handles filter chains, session policy, OAuth2 out of the box |
| Database | PostgreSQL 15 | Relational DB; UUID support; JSONB for event metadata |
| ORM | Spring Data JPA + Hibernate | Maps Java classes to DB tables; handles SQL generation |
| Migrations | Flyway | Version-controlled DB schema — runs SQL scripts in order |
| JWT | JJWT 0.12.5 | Signs and validates JSON Web Tokens using HMAC-SHA256 |
| TOTP / MFA | `dev.samstevens.totp` | Generates secrets, QR codes, and verifies 6-digit TOTP codes |
| Encryption | Java JCE (AES-256-GCM) | Encrypts the MFA secret stored in the database |
| Email | Spring Mail (JavaMailSender) | Sends OTP and reset emails via any SMTP server |
| Code generation | Lombok + MapStruct | Reduces boilerplate (getters/setters/builders/mapping) |
| API docs | SpringDoc / Swagger UI | Auto-generates interactive API explorer at `/swagger-ui.html` |

### Frontend
| Layer | Technology | Why |
|---|---|---|
| Language | TypeScript 5.4 | Type-safe JavaScript |
| Framework | Angular 17 | Opinionated full framework; standalone components; built-in DI |
| Styling | Tailwind CSS 3 + inline styles | Utility-first CSS; dark design system |
| State | Angular Signals | Fine-grained reactive primitives (no NgRx needed for this scale) |
| HTTP | Angular HttpClient + Interceptors | Centralized token injection and 401 → refresh handling |
| Routing | Angular Router with lazy loading | Components loaded on-demand; route guards protect pages |
| Build | Angular CLI / esbuild | Fast builds; dev server with proxy |

---

## 3. Project Structure

```
Authy/
├── backend/                     # Spring Boot application
│   ├── pom.xml                  # Maven dependencies
│   └── src/main/java/com/authy/
│       ├── AuthyApplication.java        # Entry point (@SpringBootApplication)
│       ├── config/
│       │   ├── SecurityConfig.java      # The master security filter chain
│       │   └── OpenApiConfig.java       # Swagger/OpenAPI configuration
│       ├── controller/
│       │   ├── AuthController.java      # /api/auth/** endpoints
│       │   └── AccountController.java   # /api/account/** endpoints (protected)
│       ├── service/
│       │   ├── AuthService.java         # Core auth business logic
│       │   ├── JwtService.java          # Token generation, parsing, validation
│       │   ├── MfaService.java          # TOTP codes, QR, recovery codes
│       │   ├── EmailService.java        # Sends emails asynchronously
│       │   ├── EncryptionService.java   # AES-256-GCM encrypt/decrypt
│       │   └── SecurityEventService.java # Writes audit log events
│       ├── security/
│       │   ├── JwtAuthFilter.java       # Reads Bearer token on every request
│       │   ├── OAuth2UserService.java   # Handles OAuth2 user info
│       │   ├── OAuth2SuccessHandler.java # Redirects after OAuth2 success
│       │   ├── CustomUserDetails.java   # Spring Security user wrapper
│       │   └── CustomUserDetailsService.java
│       ├── entity/                      # JPA entities = database tables
│       │   ├── User.java
│       │   ├── RefreshToken.java
│       │   ├── EmailVerificationToken.java
│       │   ├── PasswordResetToken.java
│       │   ├── MfaRecoveryCode.java
│       │   ├── SecurityEvent.java
│       │   ├── SecurityEventType.java   # Enum of all event types
│       │   └── AuthProvider.java        # LOCAL | GOOGLE | GITHUB
│       ├── repository/                  # Spring Data JPA interfaces
│       ├── dto/
│       │   ├── request/                 # What the API receives
│       │   └── response/                # What the API returns
│       └── exception/
│           ├── AuthException.java
│           └── GlobalExceptionHandler.java
│
├── frontend/                    # Angular 17 SPA
│   └── src/app/
│       ├── app.routes.ts               # All route definitions
│       ├── app.config.ts               # App bootstrapping (interceptors, etc.)
│       ├── core/
│       │   ├── auth/
│       │   │   ├── auth.service.ts     # THE central auth state + API calls
│       │   │   ├── auth.guard.ts       # Blocks unauthenticated access
│       │   │   ├── mfa.guard.ts        # Blocks /mfa-login if no MFA pending
│       │   │   ├── jwt.interceptor.ts  # Adds Authorization header
│       │   │   └── token-refresh.interceptor.ts  # Auto-refreshes on 401
│       │   ├── models/                 # TypeScript types
│       │   └── services/
│       │       ├── security.service.ts # Calls /api/account/sessions & events
│       │       └── notification.service.ts # Toast notifications
│       ├── features/
│       │   ├── auth/                   # Login, register, MFA, reset-password pages
│       │   ├── profile/                # Profile management page
│       │   └── security-dashboard/     # Sessions + events + MFA status
│       └── shared/components/          # Reusable UI components
│
├── docker-compose.yml           # Runs DB + backend + frontend via Docker
├── .env.example                 # Template for all environment variables
└── .env                         # Your actual secrets (git-ignored)
```

---

## 4. How to Run Manually

Running manually means starting each piece yourself — no Docker for the app (though you still need a database).

### Prerequisites

Make sure these are installed on your machine:

```bash
java -version       # Must be 17+
mvn -version        # Maven 3.8+
node -v             # Node.js 18+
npm -v              # npm 9+
psql --version      # PostgreSQL client (to check DB is accessible)
```

---

### Step 1 — Start PostgreSQL

You need a running PostgreSQL instance. The easiest way:

**Option A: Docker (just the database)**
```bash
docker run -d \
  --name authy-db \
  -e POSTGRES_USER=authy_user \
  -e POSTGRES_PASSWORD=authy_pass \
  -e POSTGRES_DB=authy \
  -p 5432:5432 \
  postgres:15
```

**Option B: Local PostgreSQL already installed**
```bash
# Connect as superuser
psql -U postgres

# Create the database and user
CREATE USER authy_user WITH PASSWORD 'authy_pass';
CREATE DATABASE authy OWNER authy_user;
\q
```

---

### Step 2 — Configure Environment Variables

The backend reads configuration from environment variables (defined in `application.yml`).

Copy the example file:
```bash
cp .env.example .env
```

Edit `.env` and fill in the values:

```bash
# Database — match what you created in Step 1
DB_HOST=localhost
DB_PORT=5432
DB_NAME=authy
DB_USER=authy_user
DB_PASS=authy_pass

# MFA encryption key — must be exactly 32 characters
JWT_SECRET=replace_with_at_least_32_random_characters
MFA_ENCRYPTION_KEY=replace_with_32_char_random_string

# Email — for development, use Mailtrap (free sandbox)
# Go to mailtrap.io, create inbox, copy SMTP credentials
MAIL_HOST=smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USER=your_mailtrap_username
MAIL_PASS=your_mailtrap_password

# OAuth2 — can leave as placeholder if you don't need social login
GOOGLE_CLIENT_ID=placeholder
GOOGLE_CLIENT_SECRET=placeholder
GITHUB_CLIENT_ID=placeholder
GITHUB_CLIENT_SECRET=placeholder

# Frontend URL (for email links and CORS)
FRONTEND_URL=http://localhost:4200
CORS_ALLOWED_ORIGINS=http://localhost:4200
```

---

### Step 3 — Run the Backend

The backend is a Maven project. Spring Boot has an embedded Tomcat server — no separate server needed.

```bash
cd backend

# Export all env vars from your .env file into the current shell
export $(grep -v '^#' ../.env | xargs)

# Run the application (downloads deps on first run, ~2 minutes)
./mvnw spring-boot:run
```

You'll see Spring Boot output and eventually:
```
Started AuthyApplication in 4.3 seconds
```

The backend is now listening on **http://localhost:8080**

**Verify it works:**
```bash
curl http://localhost:8080/actuator/health
# {"status":"UP"}
```

**Swagger UI** (interactive API explorer):
```
http://localhost:8080/swagger-ui.html
```

> **What happens at startup?** Flyway runs the SQL migration file `V1__init.sql` automatically. It creates all the tables (`users`, `refresh_tokens`, etc.) if they don't exist. You never need to run SQL manually.

---

### Step 4 — Run the Frontend

```bash
cd frontend

# Install dependencies (only needed once)
npm install

# Start the development server
npm start
```

The Angular CLI will compile the app and print:
```
Local:   http://localhost:4200/
```

Open **http://localhost:4200** in your browser. You'll see the login page.

> **Why `npm start` and not `ng serve`?** The `start` script is defined in `package.json` as `ng serve --proxy-config proxy.conf.json`. The `--proxy-config` flag is critical — it tells the dev server to forward all `/api/*` and `/oauth2/*` requests to `http://localhost:8080` (your backend). Without this, the frontend would get CORS errors.

---

### Step 5 — Verify the Full Stack

1. Open http://localhost:4200
2. Click **Create one** to register
3. Fill in name, email, password
4. Check your email (via Mailtrap inbox) for the 6-digit OTP
5. Enter the OTP on the verify-email page
6. You're logged in and land on the Security Dashboard

---

### Running Tests

```bash
# Backend unit & integration tests
cd backend
./mvnw test

# Frontend tests
cd frontend
npm test
```

---

## 5. Database Schema — Every Table Explained

All tables are created by `backend/src/main/resources/db/migration/V1__init.sql`. Flyway runs this automatically.

### `users` — The Core Table

```sql
CREATE TABLE users (
    id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email                VARCHAR(255) UNIQUE NOT NULL,
    password_hash        VARCHAR(255),       -- BCrypt hash, NULL for OAuth-only users
    full_name            VARCHAR(255),
    email_verified       BOOLEAN DEFAULT FALSE,
    mfa_enabled          BOOLEAN DEFAULT FALSE,
    mfa_secret           VARCHAR(255),       -- AES-256-GCM encrypted TOTP secret
    account_locked       BOOLEAN DEFAULT FALSE,
    failed_login_attempts INT DEFAULT 0,
    lock_expires_at      TIMESTAMP,          -- NULL = permanently locked until admin unlock
    provider             VARCHAR(50) DEFAULT 'LOCAL',  -- LOCAL | GOOGLE | GITHUB
    provider_id          VARCHAR(255),       -- OAuth provider's user ID
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Key design decisions:**
- `password_hash` is nullable because OAuth users never set a password.
- `mfa_secret` is stored **encrypted** (AES-256-GCM), not in plaintext. Even if the DB is breached, the secrets are useless without the `MFA_ENCRYPTION_KEY`.
- `lock_expires_at` enables **temporary** locking (15 minutes after 5 failed attempts). The `isLocked()` method on the entity checks if the lock has expired.

---

### `refresh_tokens` — Per-Device Sessions

```sql
CREATE TABLE refresh_tokens (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
    token_hash   VARCHAR(255) NOT NULL,   -- SHA-256 hash, never the raw token
    device_info  VARCHAR(255),            -- "MacBook", "Mobile device", etc.
    ip_address   VARCHAR(45),            -- Supports IPv6
    user_agent   VARCHAR(512),
    expires_at   TIMESTAMP NOT NULL,
    revoked      BOOLEAN DEFAULT FALSE,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Why store the hash, not the token?** The raw refresh token is like a password — if someone reads the database, they shouldn't be able to steal sessions. The token itself is stored only in an HTTP-only cookie on the user's browser.

**Refresh token rotation:** Every time the token is used, the old one is revoked and a new one is issued. This is the industry-standard approach.

---

### `email_verification_tokens`

```sql
CREATE TABLE email_verification_tokens (
    id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id   UUID REFERENCES users(id) ON DELETE CASCADE,
    otp_code  VARCHAR(6) NOT NULL,   -- 6-digit random number
    expires_at TIMESTAMP NOT NULL,   -- 10 minutes from creation
    used      BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

When a user registers, a random 6-digit OTP is generated and emailed. The OTP is stored here and expires in 10 minutes.

---

### `password_reset_tokens`

```sql
CREATE TABLE password_reset_tokens (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(255) NOT NULL,   -- SHA-256 of the raw UUID token
    expires_at  TIMESTAMP NOT NULL,      -- 15 minutes from creation
    used        BOOLEAN DEFAULT FALSE
);
```

When "Forgot password" is submitted, a random UUID token is generated, hashed, and stored here. The raw token is sent in the email link. Same security principle as refresh tokens — hash in DB, raw value in the email.

---

### `mfa_recovery_codes`

```sql
CREATE TABLE mfa_recovery_codes (
    id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id   UUID REFERENCES users(id) ON DELETE CASCADE,
    code_hash VARCHAR(255) NOT NULL,   -- BCrypt hash of the recovery code
    used      BOOLEAN DEFAULT FALSE
);
```

When MFA is enabled, 8 recovery codes are generated (e.g., `abc2-defg-hjkm`). Each is stored as a BCrypt hash. If the user loses their phone, they use one of these codes to bypass MFA.

---

### `security_events` — Audit Log

```sql
CREATE TABLE security_events (
    id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,   -- LOGIN_SUCCESS, LOGIN_FAILURE, etc.
    ip_address VARCHAR(45),
    user_agent VARCHAR(512),
    metadata   JSONB,                  -- Flexible extra data
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Every significant action (login, failure, MFA enable/disable, password change, session revoke, account lock) writes a row here. This is what the Security Dashboard "Recent Activity" panel displays.

---

## 6. Backend Deep Dive

### 6.1 Security Filter Chain

The heart of Spring Security is the **filter chain** — a series of filters that process every HTTP request before it reaches a controller.

Configured in `SecurityConfig.java`:

```
HTTP Request
     │
     ▼
[CORS Filter]         ← handles preflight OPTIONS requests from the browser
     │
     ▼
[JwtAuthFilter]       ← reads the Authorization: Bearer <token> header
     │                   validates the JWT, loads the User, sets SecurityContext
     ▼
[Authorization]       ← Spring checks if the route requires authentication
     │                   Public routes: /api/auth/**, /oauth2/**, /swagger-ui/**
     │                   Protected routes: everything else → requires valid JWT
     ▼
[Controller]          ← handles business logic
```

**The session policy is `STATELESS`** — Spring never creates an HTTP session (no JSESSIONID cookie). Every request must carry a JWT. This is correct for REST APIs.

---

### 6.2 JWT — Access Token vs Refresh Token

JWTs (JSON Web Tokens) are signed strings that encode claims. Anyone can decode them, but only the server can create valid ones (because they're signed with a secret key).

**Access Token:**
- Lives **in memory** on the frontend (a JavaScript variable/Signal)
- Short-lived: **15 minutes**
- Contains: `sub` (user ID), `email`, `mfaVerified`, `mfaEnabled`
- Sent in every request header: `Authorization: Bearer <token>`
- If stolen, it expires in 15 minutes

**Refresh Token:**
- Lives in an **HTTP-only cookie** (JavaScript cannot read it — XSS-safe)
- Long-lived: **7 days**
- Is an opaque random UUID (not a JWT)
- Only the SHA-256 hash is stored in the DB
- Sent automatically by the browser to `/api/auth/refresh`
- Used to get a new access token silently when the old one expires

**Why two tokens?** Short-lived access tokens reduce the damage window if stolen. Long-lived refresh tokens enable "stay logged in" without the user re-entering credentials. Separating them lets you revoke sessions (by marking refresh tokens as revoked) without a logout.

---

### 6.3 The Full Login Flow

```
Browser                     Frontend                    Backend                     DB
  │                              │                           │                       │
  │──── Enter email/password ───►│                           │                       │
  │                              │──── POST /api/auth/login ►│                       │
  │                              │                           │── findByEmail() ──────►│
  │                              │                           │◄─ User record ─────────│
  │                              │                           │                       │
  │                              │   [Check: isLocked?]      │                       │
  │                              │   [Check: passwordEncoder.matches()]              │
  │                              │                           │                       │
  │          ── If MFA enabled ──────────────────────────────│                       │
  │                              │◄── { mfaToken: "..." } ───│                       │
  │                              │                           │                       │
  │◄── Navigate to /mfa-login ───│                           │                       │
  │──── Enter 6-digit TOTP ─────►│                           │                       │
  │                              │── POST /api/auth/mfa/challenge ►│                 │
  │                              │                           │── decrypt mfa_secret  │
  │                              │                           │── verifyCode(secret, code)
  │                              │                           │                       │
  │          ── If MFA not needed (or verified) ─────────────│                       │
  │                              │                           │── generateAccessToken()│
  │                              │                           │── generateRawRefreshToken()
  │                              │                           │── hashToken() → save to DB
  │                              │                           │── set HttpOnly cookie  │
  │                              │◄── { accessToken, expiresIn, user } ──────────────│
  │                              │                           │                       │
  │                              │ store accessToken in Signal                        │
  │◄── Navigate to /account/security ──│                     │                       │
```

---

### 6.4 Registration & Email Verification

```
1. POST /api/auth/register
   - Validate email uniqueness
   - Hash password with BCrypt (cost factor 12)
   - Save user (emailVerified=false)
   - Generate 6-digit OTP, save to email_verification_tokens (expires 10min)
   - Send OTP via email (async — doesn't block the response)
   - Return 201 + message

2. User opens email, gets OTP like "482910"

3. POST /api/auth/verify-email { email, code: "482910" }
   - Allow at most 10 attempts per email per 15 minutes
   - Find the newest OTP record OF THAT USER (unused, not expired)
   - Mark OTP as used
   - Set user.emailVerified = true
   - Return AuthResponse (access token + refresh cookie) — logs them in immediately
```

**Why must the request include the email?** There are only a million 6-digit codes. If the server looked a code up on its own, anyone could guess codes until one matched *some* pending account and be signed in as that person. Tying the code to one account and limiting attempts closes that hole.

**Why is login blocked until this step?** `login()` returns 403 for an unverified email, but only after the password is correct, so it does not reveal which emails exist.

**Why async email sending?** The `@Async` annotation on `EmailService` methods means the email is sent in a background thread. The HTTP response returns immediately without waiting for the SMTP server. If email fails, it logs an error but doesn't fail the registration.

---

### 6.5 Forgot / Reset Password

```
1. POST /api/auth/forgot-password { email: "user@example.com" }
   - Look up user by email
   - IF user exists: generate UUID token, hash it, save to password_reset_tokens
     send email with link: {FRONTEND_URL}/auth/reset-password?token=<raw-uuid>
   - ALWAYS return 200 with same message (prevents email enumeration)

2. User clicks link in email

3. POST /api/auth/reset-password { token: "raw-uuid", newPassword: "...", confirmPassword: "..." }
   - Hash the token, find record in DB
   - Check: not expired (15 min), not used
   - Mark token as used
   - Hash new password with BCrypt
   - Update user.passwordHash
   - REVOKE ALL refresh tokens (force re-login on all devices)
   - Return success message
```

**Security note:** Always return 200 for forgot-password even if the email doesn't exist. This prevents attackers from discovering which emails are registered.

---

### 6.6 MFA (TOTP) Setup & Login

**TOTP = Time-based One-Time Password** (RFC 6238). It's the 6-digit code that changes every 30 seconds in apps like Google Authenticator.

**How TOTP works mathematically:**
1. A shared secret (random base32 string) is generated once
2. Both the server and the authenticator app know this secret
3. They both compute: `HOTP(secret, floor(current_unix_time / 30))`
4. `HOTP` is HMAC-SHA1 applied to the time counter
5. The output is truncated to 6 digits
6. Since both use the same secret and the same 30-second window, they get the same code

**MFA Setup Flow:**
```
1. POST /api/auth/mfa/setup (authenticated)
   - Generate 32-char base32 secret
   - Generate QR code PNG (as base64 data URL) using ZXing
   - Encrypt secret with AES-256-GCM, store in user.mfa_secret
   - Return: { secret, qrCodeUri (data:image/png;base64,...) }

2. User scans QR code with their authenticator app

3. POST /api/auth/mfa/verify { code: "123456" }
   - Decrypt stored secret
   - Verify the 6-digit code using TOTP algorithm
   - If valid: set user.mfaEnabled = true
   - Generate 8 recovery codes, store their BCrypt hashes, return them once
```

**MFA Login Challenge:**
```
1. Login returns { mfaToken: "short-lived-jwt" }  (instead of the access token)
2. Frontend navigates to /auth/mfa-login
3. POST /api/auth/mfa/challenge { mfaToken: "...", code: "123456" }
   - Check the token has purpose "mfa", extract the user ID
   - Allow at most 10 attempts per user per 15 minutes
   - Decrypt mfa_secret, verify TOTP code
   - If valid: issue normal access token + refresh token
```

**The mfaToken** is a special short-lived JWT (5 minutes) with `purpose: "mfa"`. It proves the user passed the password step without giving them a full session yet. `JwtAuthFilter` also rejects any access token without `mfaVerified=true` when the user has MFA enabled, so no sign-in route can skip it.

---

### 6.7 OAuth2 (Google / GitHub)

OAuth2 lets users sign in with their existing Google/GitHub account — no password needed.

**Flow:**
```
1. User clicks "Sign in with Google"
2. Frontend redirects: window.location.href = '/oauth2/authorization/google'
   (This goes to the backend, which redirects to Google's OAuth consent screen)

3. User grants permission on Google's page

4. Google redirects back to: /login/oauth2/code/google?code=<auth-code>
   (Spring Security handles this automatically)

5. Spring Security exchanges the auth-code for user info from Google's API
   (email, name, etc.)

6. OAuth2UserService.java runs:
   - Gets a VERIFIED email (Google: email_verified; GitHub: the /user/emails endpoint,
     because the profile hides private emails)
   - If not found: creates a new user with emailVerified=true
   - If found but never verified: links it and DELETES its password (see below)

7. OAuth2SuccessHandler.java calls AuthService.completeOAuthLogin():
   - Normal user: sets the refresh token cookie, redirects to {FRONTEND_URL}/oauth2/callback
   - MFA user: no session yet, redirects to /oauth2/callback#mfaToken=<challenge>

8. The Angular app starts, calls /api/auth/refresh with the cookie, and gets its access token
```

**Why not put the access token in the URL?** URLs end up in browser history, server logs and Referer headers. The part after `#` never leaves the browser, so the short-lived MFA challenge can go there.

**Why delete the password?** An attacker could register your email first with their own password and never verify it. When you later sign in with Google, that password would still open your account. This is called account pre-hijacking.

---

### 6.8 Account Locking

After **5 consecutive failed login attempts**, the account is locked for **15 minutes**.

```java
// In AuthService.handleFailedAttempt():
int attempts = user.isAccountLocked() ? 1 : user.getFailedLoginAttempts() + 1; // expired lock starts over
user.setFailedLoginAttempts(attempts);
if (attempts >= MAX_ATTEMPTS) {            // MAX_ATTEMPTS = 5
    user.setAccountLocked(true);
    user.setLockExpiresAt(LocalDateTime.now().plusMinutes(15));
    // Logs ACCOUNT_LOCKED security event
}
```

**The rollback trap:** Spring rolls a `@Transactional` method back when it throws a `RuntimeException`. `login()` saves the counter and then throws a 401, so by default the save is undone and the account never locks. The fix is `@Transactional(noRollbackFor = ResponseStatusException.class)`. `refresh()` needs it too, or revoking the stolen tokens is undone. Mock-based tests cannot catch this; `AuthFlowTest` uses a real PostgreSQL.

**The lock check uses a smart method on the entity:**
```java
public boolean isLocked() {
    if (!accountLocked) return false;
    if (lockExpiresAt == null) return true;       // permanent lock
    return lockExpiresAt.isAfter(LocalDateTime.now()); // time-based lock
}
```

After a successful login, `failedLoginAttempts` is reset to 0.

**Timing attack prevention:** When a user is not found, the code still runs one BCrypt check against a dummy hash. Both cases then cost the same, so response time does not reveal whether an email exists.

---

### 6.9 Session Management

Each login creates a refresh token record in `refresh_tokens`. This represents a **session** — one per device/browser.

**What you can do:**
- `GET /api/account/sessions` — see all active sessions (device, IP, time)
- `DELETE /api/account/sessions/{id}` — revoke a specific session (log out one device)
- `DELETE /api/account/sessions` — revoke all sessions except current

**Refresh token rotation (security):**
Every time the refresh token is used, it is **revoked** and a new one is issued. This detects replay attacks:

```java
if (refreshTokenRepo.rotateIfActive(stored.getId()) == 0) {
    if (!refreshTokenRepo.existsByIdAndRotatedTrue(stored.getId())) {
        // Ended by logout, a password change or the sessions page: not theft
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session revoked.");
    }
    // Already used once — possible theft. Revoke ALL tokens for this user.
    refreshTokenRepo.revokeAll(stored.getUser());
    // Logs TOKEN_REUSE_DETECTED
    throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token reuse detected.");
}
```

`rotateIfActive` is one SQL statement: `UPDATE ... SET revoked = true, rotated = true WHERE id = ? AND revoked = false`. If two requests arrive together with the same token, the database lets only one of them change the row. Reading first and writing later would let both through.

The Angular app must therefore never send two refreshes at once. `AuthService.silentRefresh()` shares one request between all callers.

---

### 6.10 Security Event Audit Log

Every sensitive action logs a row to `security_events`:

| Event Type | When it fires |
|---|---|
| `LOGIN_SUCCESS` | Successful login (with or without MFA) |
| `LOGIN_FAILURE` | Wrong password |
| `ACCOUNT_LOCKED` | 5th failed attempt |
| `EMAIL_VERIFIED` | Email OTP accepted |
| `MFA_ENABLED` | MFA successfully set up |
| `MFA_DISABLED` | MFA turned off |
| `TOKEN_REUSE_DETECTED` | An already used refresh token was sent again |
| `OAUTH_LINKED` | Google or GitHub linked to an existing account |
| `PASSWORD_CHANGED` | Password updated (authenticated or via reset) |
| `SESSION_REVOKED` | Logout or explicit session revocation |
| `RECOVERY_CODE_USED` | MFA bypassed with a recovery code |
| `OAUTH_LINKED` | OAuth provider connected |

The Security Dashboard shows these events with icons, colors, and human-readable labels.

---

### 6.11 Encryption — AES-256-GCM

The MFA secret (the TOTP seed) is sensitive. If attackers breach the database, they shouldn't be able to set up a fake authenticator. So it's encrypted at rest.

**Algorithm: AES/GCM/NoPadding**

- **AES** (Advanced Encryption Standard) — symmetric block cipher
- **256-bit key** — derived from the `MFA_ENCRYPTION_KEY` env var
- **GCM** (Galois/Counter Mode) — provides both encryption AND authentication (detects tampering)
- **12-byte random IV** (Initialization Vector) — prepended to the ciphertext so each encryption is unique even for the same plaintext

```
Encrypt flow:
plaintext → [random 12-byte IV] + AES-GCM-256(plaintext, key, IV) → base64 → stored in DB

Decrypt flow:
base64 from DB → extract first 12 bytes as IV → AES-GCM-256.decrypt(rest, key, IV) → plaintext
```

---

## 7. Frontend Deep Dive

### 7.1 Angular 17 Standalone Components

Traditional Angular used **NgModules** — every component had to be declared in a module. Angular 14+ introduced **standalone components** which declare their own imports directly.

```typescript
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ButtonComponent, ...],
  template: `...`,
})
export class LoginComponent { ... }
```

**Benefits:** Less boilerplate, easier to understand, better tree-shaking (unused code is removed from the bundle).

---

### 7.2 Signals — Reactive State Without RxJS Boilerplate

Angular 17 Signals are fine-grained reactive primitives (inspired by Solid.js/Vue's reactivity model).

In `AuthService`:
```typescript
private _accessToken = signal<string | null>(null);
private _user = signal<User | null>(null);

// Derived (computed) value
readonly isAuthenticated = computed(() => this._accessToken() !== null);
```

**Reading a signal:** Call it like a function: `this._accessToken()` — Angular tracks this as a dependency.
**Writing a signal:** `this._accessToken.set('new-value')` — triggers re-renders in components that read it.

**vs. BehaviorSubject (the old way):** Signals are simpler — no `.subscribe()`, no `.pipe()`, no memory leak risk from forgotten subscriptions.

---

### 7.3 HTTP Interceptors

Angular interceptors wrap every HTTP request/response. This app has two:

**`jwtInterceptor`** — adds the access token to every non-public request:
```typescript
// Reads the in-memory access token from AuthService
// Clones the request and adds: Authorization: Bearer <token>
// Skips public routes (login, register, refresh, etc.)
```

**`tokenRefreshInterceptor`** — handles expired access tokens automatically:
```typescript
// If a request gets a 401 Unauthorized response:
//   1. Call POST /api/auth/refresh (uses the httpOnly cookie automatically)
//   2. Get a new access token
//   3. Retry the original failed request with the new token
// If refresh also fails (token expired/revoked):
//   → Clear session, navigate to /auth/login
```

This creates a seamless experience: the user never sees a "session expired" error — requests just silently retry after a refresh.

---

### 7.4 Route Guards

**`authGuard`** — protects `/account/**` routes:
```typescript
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated()) return true;
  return router.createUrlTree(['/auth/login']);  // redirect
};
```

**`mfaGuard`** — protects the `/auth/mfa-login` route:
Only accessible if `auth.mfaPending()` is true (i.e., the user just passed the password step and needs to submit their TOTP code). Without this guard, someone could navigate directly to `/auth/mfa-login` without having logged in.

---

### 7.5 Token Storage Strategy (Why NOT localStorage)

**The access token is stored in a JavaScript `signal` (in-memory).** This is a deliberate security decision.

| Storage | XSS-safe | Survives page refresh | Notes |
|---|---|---|---|
| `localStorage` | NO | Yes | XSS malware can steal it |
| `sessionStorage` | NO | No | XSS malware can steal it |
| `memory` (Signal) | YES | No | Lost on refresh — need silent refresh |
| `httpOnly cookie` | YES | Yes | JavaScript cannot read it at all |

**The refresh token is in an httpOnly cookie** — JavaScript cannot access it at all. Even if an attacker runs script on the page (XSS), they cannot steal the refresh token.

**The tradeoff:** The access token disappears on page refresh. Solution: on app startup, automatically call `POST /api/auth/refresh` with the httpOnly cookie. If the cookie is valid, a new access token is returned silently. This is called a **silent refresh** (implemented in `app.config.ts`).

---

### 7.6 Proxy — How Frontend Talks to Backend Locally

In development, the Angular dev server runs on port 4200 and the backend on port 8080. Direct cross-origin requests would be blocked by CORS or require CORS headers.

Instead, `proxy.conf.json` tells the Angular CLI to **proxy** certain paths:

```json
{
  "/api": { "target": "http://localhost:8080", "changeOrigin": true },
  "/oauth2": { "target": "http://localhost:8080", "changeOrigin": true }
}
```

So when the frontend calls `/api/auth/login`, the dev server:
1. Receives the request on port 4200
2. Forwards it to `http://localhost:8080/api/auth/login`
3. Returns the response to the browser

From the browser's perspective, everything is on `localhost:4200` — no cross-origin issue. In production (Docker), Nginx serves both the Angular files and proxies `/api` to the backend.

---

## 8. API Reference

### Auth Endpoints (`/api/auth/**`) — Public

| Method | Path | Body | Response | Description |
|---|---|---|---|---|
| POST | `/register` | `{ email, fullName, password, confirmPassword }` | `{ message }` | Register new user |
| POST | `/login` | `{ email, password }` | `AuthResponse` or `{ mfaToken }` | Login |
| POST | `/logout` | — | 204 | Revoke refresh token cookie |
| POST | `/refresh` | — | `AuthResponse` | Silent refresh using cookie |
| POST | `/verify-email` | `{ email, code }` | `AuthResponse` | Submit OTP, log in |
| POST | `/resend-verification` | `{ email }` | `{ message }` | Resend OTP email |
| POST | `/forgot-password` | `{ email }` | `{ message }` | Send reset link |
| POST | `/reset-password` | `{ token, newPassword, confirmPassword }` | `{ message }` | Set new password |
| POST | `/mfa/challenge` | `{ mfaToken, code }` | `AuthResponse` | Submit TOTP after login |
| POST | `/mfa/recovery-codes/use` | `{ mfaToken, code }` | `AuthResponse` | Use recovery code |

### Auth Endpoints — Authenticated (requires Bearer token)

| Method | Path | Body | Response | Description |
|---|---|---|---|---|
| POST | `/mfa/setup` | — | `{ secret, qrCodeUri }` | Begin MFA enrollment |
| POST | `/mfa/verify` | `{ code }` | `{ recoveryCodes }` | Complete MFA enrollment |
| POST | `/mfa/disable` | `{ code }` | 204 | Disable MFA |

### Account Endpoints (`/api/account/**`) — All Authenticated

| Method | Path | Body | Response | Description |
|---|---|---|---|---|
| GET | `/` | — | `UserResponse` | Get current user profile |
| PATCH | `/` | `{ fullName }` | `UserResponse` | Update profile |
| PATCH | `/password` | `{ currentPassword, newPassword }` | 204 | Change password |
| GET | `/sessions` | — | `Session[]` | List active sessions |
| DELETE | `/sessions/{id}` | — | 204 | Revoke one session |
| DELETE | `/sessions` | — | 204 | Revoke all sessions |
| GET | `/events` | `?limit=20` | `SecurityEvent[]` | Security audit log |

---

## 9. Key Security Decisions Explained

### Why BCrypt with cost factor 12?
BCrypt is a slow password hashing algorithm. Cost factor 12 means it runs 2^12 = 4096 iterations. This makes brute-force attacks slow — each guess takes ~300ms on a modern server. Attackers can't try billions of passwords per second.

### Why SHA-256 for token hashing?
Refresh tokens are random UUIDs stored in cookies. Their hash is in the database. SHA-256 is a one-way function — it's computationally infeasible to reverse. This means if an attacker reads the database, they see only hashes and can't reconstruct the cookies.

### Why revoke ALL tokens on password change?
If an attacker stole a refresh token and you change your password, they still have the stolen token. Revoking all tokens forces every device (including the attacker) to re-authenticate with the new password.

### Why a dummy BCrypt check on "user not found"?
A real password check takes a few hundred milliseconds at cost 12. Returning at once for unknown emails would let an attacker list valid accounts by timing. Checking against a dummy hash makes both cases cost the same.

### Why SameSite=Strict on the cookie?
CSRF (Cross-Site Request Forgery) tricks a browser into sending requests to your site from another site. With `SameSite=Strict` the browser never attaches the cookie to a request that another site started. `Lax` would still send it on top-level navigations. `Strict` costs nothing here because only the Angular app itself calls `/api/auth/refresh`.

---

## 10. Glossary

| Term | Definition |
|---|---|
| **JWT** | JSON Web Token — a signed token encoding claims (user ID, expiry, etc.) |
| **Access Token** | Short-lived JWT (15 min) sent in every request header |
| **Refresh Token** | Long-lived opaque token (7 days) in an httpOnly cookie; used to get new access tokens |
| **TOTP** | Time-based One-Time Password — the 6-digit code that changes every 30 seconds |
| **HMAC** | Hash-based Message Authentication Code — used to sign JWTs |
| **BCrypt** | Slow password hashing algorithm; resistant to brute-force |
| **AES-GCM** | Symmetric encryption algorithm; GCM mode provides authenticated encryption |
| **IV** | Initialization Vector — random bytes that make each encryption unique |
| **OAuth2** | Authorization protocol letting users grant third-party apps access to their accounts |
| **OIDC** | OpenID Connect — OAuth2 extension that adds identity (name, email) on top |
| **httpOnly cookie** | A cookie JavaScript cannot read — only sent automatically by the browser |
| **SameSite** | Cookie attribute preventing cross-site request forgery |
| **CORS** | Cross-Origin Resource Sharing — browser security policy for cross-domain requests |
| **Flyway** | Database migration tool — runs versioned SQL scripts in order |
| **Spring Security** | Framework for authentication and authorization in Spring applications |
| **Filter Chain** | Series of filters that process every HTTP request before it reaches a controller |
| **Signal** | Angular 17 reactive primitive — like a variable that triggers re-renders when changed |
| **Interceptor** | Angular middleware that wraps every HTTP request/response |
| **Route Guard** | Angular function that decides if navigation to a route is allowed |
| **Standalone Component** | Angular component that declares its own imports (no NgModule needed) |
| **Silent Refresh** | Automatically getting a new access token using the refresh cookie, invisibly |
| **Token Rotation** | Issuing a new refresh token each time the old one is used; old one becomes invalid |
| **MFA Token** | Short-lived JWT (5 min) issued after password check; used to complete MFA step |
| **Recovery Code** | One-time backup code to bypass MFA if the authenticator app is lost |
| **Security Event** | A record of a significant user action stored for audit purposes |
| **CSRF** | Cross-Site Request Forgery — attacker tricks browser into making requests to your site |
| **XSS** | Cross-Site Scripting — attacker injects malicious scripts that run in the victim's browser |
| **Timing Attack** | Inferring information by measuring how long an operation takes |
| **Email Enumeration** | Finding which emails are registered by analyzing server responses |
