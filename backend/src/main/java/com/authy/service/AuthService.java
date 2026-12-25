package com.authy.service;

import com.authy.dto.request.*;
import com.authy.dto.response.*;
import com.authy.entity.*;
import com.authy.exception.AuthException;
import com.authy.repository.*;
import com.authy.security.RateLimiter;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final int MAX_ATTEMPTS = 5;
    private static final int MAX_CODE_ATTEMPTS = 10;
    private static final String DUMMY_HASH = new BCryptPasswordEncoder(12).encode("unknown-user");
    private static final long LOCK_DURATION_MINUTES = 15;

    private final UserRepository userRepo;
    private final RefreshTokenRepository refreshTokenRepo;
    private final RevokedTokenRepository revokedTokenRepo;
    private final EmailVerificationTokenRepository emailTokenRepo;
    private final PasswordResetTokenRepository resetTokenRepo;
    private final JwtService jwtService;
    private final BCryptPasswordEncoder passwordEncoder;
    private final PasswordBreachService passwordBreachService;
    private final EmailService emailService;
    private final MfaService mfaService;
    private final SecurityEventService eventService;
    private final RateLimiter rateLimiter;
    private final Environment environment;

    @Value("${app.frontend.url}")
    private String frontendUrl;

    // ─── Register ─────────────────────────────────────────────────────────────

    @Transactional
    public MessageResponse register(RegisterRequest req) {
        if (!req.getPassword().equals(req.getConfirmPassword())) {
            throw new AuthException("Passwords do not match.");
        }
        if (passwordBreachService.isBreached(req.getPassword())) {
            throw new AuthException("This password has appeared in a known data breach. Please choose a different password.");
        }
        if (userRepo.existsByEmailIgnoreCase(req.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered.");
        }

        User user = User.builder()
                .email(req.getEmail().toLowerCase(Locale.ROOT))
                .fullName(req.getFullName())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .provider(AuthProvider.LOCAL)
                .emailVerified(false)
                .mfaEnabled(false)
                .accountLocked(false)
                .failedLoginAttempts(0)
                .build();
        userRepo.save(user);

        sendVerificationOtp(user);
        return new MessageResponse("Registration successful. Please check your email to verify your account.");
    }

    // ─── Login ────────────────────────────────────────────────────────────────

    // Failed-attempt counters must survive the 401 that reports them.
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public Object login(LoginRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        User user = userRepo.findByEmailIgnoreCase(req.getEmail())
                .orElse(null);

        if (user == null) {
            // Same BCrypt cost as a real check, so timing does not reveal unknown emails
            passwordEncoder.matches(req.getPassword(), DUMMY_HASH);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials.");
        }

        if (user.isLocked()) {
            throw new ResponseStatusException(HttpStatus.LOCKED, "Account temporarily locked. Try again later.");
        }

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            handleFailedAttempt(user, httpReq);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials.");
        }

        // Reset failed attempts
        user.setFailedLoginAttempts(0);
        user.setAccountLocked(false);
        user.setLockExpiresAt(null);
        userRepo.save(user);

        if (!user.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Please verify your email before signing in.");
        }

        if (user.isMfaEnabled()) {
            String mfaToken = jwtService.generateMfaToken(user);
            return MfaRequiredResponse.builder().mfaToken(mfaToken).build();
        }

        eventService.log(user, SecurityEventType.LOGIN_SUCCESS, getClientIp(httpReq), httpReq.getHeader("User-Agent"));
        return buildAuthResponse(user, httpReq, httpRes, true);
    }

    // ─── MFA Challenge ────────────────────────────────────────────────────────

    @Transactional
    public AuthResponse mfaChallenge(MfaChallengeRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        User user = requireMfaChallengeUser(req.getMfaToken());

        String secret = mfaService.decryptSecret(user.getMfaSecret());
        if (!mfaService.verifyCode(secret, req.getCode())) {
            eventService.log(user, SecurityEventType.LOGIN_FAILURE, getClientIp(httpReq), httpReq.getHeader("User-Agent"));
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid MFA code.");
        }

        eventService.log(user, SecurityEventType.LOGIN_SUCCESS, getClientIp(httpReq), httpReq.getHeader("User-Agent"));
        return buildAuthResponse(user, httpReq, httpRes, true);
    }

    // ─── Logout ───────────────────────────────────────────────────────────────

    @Transactional
    public void logout(HttpServletRequest req, HttpServletResponse res) {
        String raw = extractRefreshTokenCookie(req);
        if (raw != null) {
            String hash = jwtService.hashToken(raw);
            refreshTokenRepo.findByTokenHash(hash).ifPresent(t -> {
                t.setRevoked(true);
                refreshTokenRepo.save(t);
                eventService.log(t.getUser(), SecurityEventType.SESSION_REVOKED, getClientIp(req), req.getHeader("User-Agent"));
            });
        }
        revokeAccessToken(req);
        clearRefreshTokenCookie(res);
    }

    // ─── Refresh ──────────────────────────────────────────────────────────────

    // Family revocation must survive the 401 that reports the reuse.
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public AuthResponse refresh(HttpServletRequest req, HttpServletResponse res) {
        String raw = extractRefreshTokenCookie(req);
        if (raw == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No refresh token.");

        String hash = jwtService.hashToken(raw);
        RefreshToken stored = refreshTokenRepo.findByTokenHash(hash)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token."));

        if (stored.isExpired()) {
            clearRefreshTokenCookie(res);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token expired.");
        }
        // Atomic claim: of two concurrent requests with the same token, only one can rotate it.
        if (refreshTokenRepo.rotateIfActive(stored.getId()) == 0) {
            if (!refreshTokenRepo.existsByIdAndRotatedTrue(stored.getId())) {
                // Ended by logout, a password change or the sessions page: not a sign of theft
                clearRefreshTokenCookie(res);
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session revoked.");
            }
            // Reuse attack — revoke all tokens for this user
            refreshTokenRepo.revokeAll(stored.getUser());
            eventService.log(stored.getUser(), SecurityEventType.TOKEN_REUSE_DETECTED, getClientIp(req),
                    req.getHeader("User-Agent"), Map.of("sessionId", stored.getId().toString()));
            revokeAccessToken(req);
            clearRefreshTokenCookie(res);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token reuse detected.");
        }
        return buildAuthResponse(stored.getUser(), req, res, true);
    }

    // ─── Email Verification ───────────────────────────────────────────────────

    @Transactional
    public AuthResponse verifyEmail(VerifyEmailRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        // A 6-digit code is only safe when tied to one account and limited in attempts.
        enforceLimit("verify-email:" + req.getEmail().toLowerCase(Locale.ROOT));
        EmailVerificationToken token = userRepo.findByEmailIgnoreCase(req.getEmail())
                .flatMap(emailTokenRepo::findTopByUserAndUsedFalseOrderByExpiresAtDesc)
                .filter(t -> t.getOtpCode().equals(req.getCode()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired verification code."));

        if (token.isExpired()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Verification code has expired.");
        }

        token.setUsed(true);
        emailTokenRepo.save(token);

        User user = token.getUser();
        user.setEmailVerified(true);
        userRepo.save(user);

        eventService.log(user, SecurityEventType.EMAIL_VERIFIED, getClientIp(httpReq), httpReq.getHeader("User-Agent"));
        return buildAuthResponse(user, httpReq, httpRes, !user.isMfaEnabled());
    }

    @Transactional
    public MessageResponse resendVerification(String email) {
        userRepo.findByEmailIgnoreCase(email).ifPresent(user -> {
            if (!user.isEmailVerified()) {
                emailTokenRepo.invalidateAll(user);
                sendVerificationOtp(user);
            }
        });
        return new MessageResponse("If the email exists and is unverified, a new code has been sent.");
    }

    // ─── Forgot / Reset Password ──────────────────────────────────────────────

    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest req) {
        // Always return 200 to prevent enumeration
        userRepo.findByEmailIgnoreCase(req.getEmail()).ifPresent(user -> {
            resetTokenRepo.invalidateAll(user);
            String rawToken = UUID.randomUUID().toString();
            String hash = jwtService.hashToken(rawToken);
            resetTokenRepo.save(PasswordResetToken.builder()
                    .user(user)
                    .tokenHash(hash)
                    .expiresAt(LocalDateTime.now().plusMinutes(15))
                    .build());
            emailService.sendPasswordReset(user.getEmail(), frontendUrl + "/auth/reset-password?token=" + rawToken);
        });
        return new MessageResponse("If an account exists with this email, a reset link has been sent.");
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest req) {
        if (!req.getNewPassword().equals(req.getConfirmPassword())) {
            throw new AuthException("Passwords do not match.");
        }
        if (passwordBreachService.isBreached(req.getNewPassword())) {
            throw new AuthException("This password has appeared in a known data breach. Please choose a different password.");
        }

        String hash = jwtService.hashToken(req.getToken());
        PasswordResetToken token = resetTokenRepo.findByTokenHashAndUsedFalse(hash)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset token."));

        if (token.isExpired()) {
            throw new ResponseStatusException(HttpStatus.GONE, "Reset token has expired.");
        }

        token.setUsed(true);
        resetTokenRepo.save(token);

        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        user.setFailedLoginAttempts(0);
        user.setAccountLocked(false);
        user.setLockExpiresAt(null);
        userRepo.save(user);

        // Revoke all refresh tokens on password change
        refreshTokenRepo.revokeAll(user);
        eventService.log(user, SecurityEventType.PASSWORD_CHANGED, null, null);

        return new MessageResponse("Password updated successfully. Please sign in again.");
    }

    // ─── MFA Setup ────────────────────────────────────────────────────────────

    @Transactional
    public MfaSetupResponse initiateMfaSetup(User user) {
        if (user.isMfaEnabled()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "MFA is already enabled.");
        }
        String secret = mfaService.generateSecret();
        String qrDataUrl = mfaService.generateQrCodeDataUrl(secret, user.getEmail());

        // Temporarily store encrypted secret (not committed until verify)
        user.setMfaSecret(mfaService.encryptSecret(secret));
        userRepo.save(user);

        return MfaSetupResponse.builder()
                .secret(secret)
                .qrCodeUri(qrDataUrl)
                .build();
    }

    @Transactional
    public List<String> verifyMfaSetup(User user, String code) {
        if (user.isMfaEnabled() || user.getMfaSecret() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No MFA setup in progress.");
        }
        String decrypted = mfaService.decryptSecret(user.getMfaSecret());
        if (!mfaService.verifyCode(decrypted, code)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid TOTP code.");
        }
        user.setMfaEnabled(true);
        userRepo.save(user);
        eventService.log(user, SecurityEventType.MFA_ENABLED, null, null);
        return mfaService.generateAndSaveRecoveryCodes(user);
    }

    @Transactional
    public void disableMfa(User user, String code) {
        if (!user.isMfaEnabled()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "MFA is not enabled.");
        }
        enforceLimit("mfa:" + user.getId());
        String decrypted = mfaService.decryptSecret(user.getMfaSecret());
        if (!mfaService.verifyCode(decrypted, code)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid TOTP code.");
        }
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        userRepo.save(user);
        eventService.log(user, SecurityEventType.MFA_DISABLED, null, null);
    }

    @Transactional
    public AuthResponse useRecoveryCode(String rawCode, String mfaToken, HttpServletRequest req, HttpServletResponse res) {
        User user = requireMfaChallengeUser(mfaToken);

        if (!mfaService.useRecoveryCode(user, rawCode)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or already-used recovery code.");
        }
        eventService.log(user, SecurityEventType.RECOVERY_CODE_USED, getClientIp(req), req.getHeader("User-Agent"));
        return buildAuthResponse(user, req, res, true);
    }

    // ─── Change Password (authenticated) ─────────────────────────────────────

    @Transactional
    public void changePassword(User user, UUID currentSessionId, ChangePasswordRequest req,
                               HttpServletRequest httpReq) {
        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }
        if (passwordBreachService.isBreached(req.getNewPassword())) {
            throw new AuthException("This password has appeared in a known data breach. Please choose a different password.");
        }
        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        userRepo.save(user);
        revokeAllSessions(user, currentSessionId);
        eventService.log(user, SecurityEventType.PASSWORD_CHANGED, getClientIp(httpReq), httpReq.getHeader("User-Agent"));
    }

    // ─── Sessions ─────────────────────────────────────────────────────────────

    public List<RefreshToken> getActiveSessions(User user) {
        return refreshTokenRepo.findAllByUserAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(user, LocalDateTime.now());
    }

    @Transactional
    public void revokeSession(User user, UUID sessionId) {
        RefreshToken token = refreshTokenRepo.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found."));
        if (!token.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session.");
        }
        token.setRevoked(true);
        refreshTokenRepo.save(token);
        eventService.log(user, SecurityEventType.SESSION_REVOKED, null, null);
    }

    @Transactional
    public void revokeAllSessions(User user, UUID currentSessionId) {
        if (currentSessionId == null) refreshTokenRepo.revokeAll(user);
        else refreshTokenRepo.revokeAllExcept(user, currentSessionId);
    }

    // ─── Account ──────────────────────────────────────────────────────────────

    @Transactional
    public UserResponse updateFullName(User user, String fullName) {
        user.setFullName(fullName.trim());
        return mapUser(userRepo.save(user));
    }

    /** Child rows are removed by ON DELETE CASCADE. */
    @Transactional
    public void deleteAccount(User user) {
        userRepo.deleteById(user.getId());
    }

    // ─── OAuth2 ───────────────────────────────────────────────────────────────

    /**
     * Finishes a social login and returns the frontend URL to redirect to. Tokens never go in the URL:
     * the SPA exchanges the HttpOnly cookie for an access token. MFA users get a challenge instead.
     */
    @Transactional
    public String completeOAuthLogin(String email, String provider, HttpServletRequest req, HttpServletResponse res) {
        User user = userRepo.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user."));
        String callback = frontendUrl + "/oauth2/callback";
        if (user.isMfaEnabled()) {
            // URL fragments are not sent to servers, so the challenge stays out of access logs
            return callback + "#mfaToken=" + jwtService.generateMfaToken(user);
        }
        eventService.log(user, SecurityEventType.LOGIN_SUCCESS, getClientIp(req), req.getHeader("User-Agent"),
                Map.of("provider", provider));
        buildAuthResponse(user, req, res, true);
        return callback;
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private AuthResponse buildAuthResponse(User user, HttpServletRequest req, HttpServletResponse res, boolean mfaVerified) {
        String rawRefresh = jwtService.generateRawRefreshToken();
        String refreshHash = jwtService.hashToken(rawRefresh);

        String ua = req.getHeader("User-Agent");
        RefreshToken rt = RefreshToken.builder()
                .user(user)
                .tokenHash(refreshHash)
                .deviceInfo(parseDevice(ua))
                .ipAddress(getClientIp(req))
                .userAgent(ua)
                .expiresAt(LocalDateTime.now().plusNanos(jwtService.getRefreshTokenExpiration() * 1_000_000L))
                .build();
        rt = refreshTokenRepo.save(rt);
        String accessToken = jwtService.generateAccessToken(user, mfaVerified, rt.getId());

        setRefreshTokenCookie(res, rawRefresh);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .expiresIn(jwtService.getAccessTokenExpirationSeconds())
                .user(mapUser(user))
                .build();
    }

    private void setRefreshTokenCookie(HttpServletResponse res, String rawToken) {
        boolean isProd = environment.acceptsProfiles(Profiles.of("prod", "production"));
        ResponseCookie cookie = ResponseCookie.from("refreshToken", rawToken)
                .httpOnly(true)
                .secure(isProd)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(jwtService.getRefreshTokenExpiration() / 1000)
                .build();
        res.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearRefreshTokenCookie(HttpServletResponse res) {
        boolean isProd = environment.acceptsProfiles(Profiles.of("prod", "production"));
        ResponseCookie cookie = ResponseCookie.from("refreshToken", "")
                .httpOnly(true)
                .secure(isProd)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(0)
                .build();
        res.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String extractRefreshTokenCookie(HttpServletRequest req) {
        if (req.getCookies() == null) return null;
        for (Cookie c : req.getCookies()) {
            if ("refreshToken".equals(c.getName())) return c.getValue();
        }
        return null;
    }

    private void handleFailedAttempt(User user, HttpServletRequest req) {
        // An expired lock starts a fresh count
        int attempts = user.isAccountLocked() ? 1 : user.getFailedLoginAttempts() + 1;
        user.setAccountLocked(false);
        user.setFailedLoginAttempts(attempts);
        if (attempts >= MAX_ATTEMPTS) {
            user.setAccountLocked(true);
            user.setLockExpiresAt(LocalDateTime.now().plusMinutes(LOCK_DURATION_MINUTES));
            eventService.log(user, SecurityEventType.ACCOUNT_LOCKED, getClientIp(req), req.getHeader("User-Agent"));
            log.warn("Account locked for user={}", user.getId());
        } else {
            eventService.log(user, SecurityEventType.LOGIN_FAILURE, getClientIp(req), req.getHeader("User-Agent"));
        }
        userRepo.save(user);
    }

    private void sendVerificationOtp(User user) {
        String otp = generateOtp();
        emailTokenRepo.save(EmailVerificationToken.builder()
                .user(user)
                .otpCode(otp)
                .expiresAt(LocalDateTime.now().plusMinutes(10))
                .build());
        emailService.sendVerificationOtp(user.getEmail(), otp);
    }

    private String generateOtp() {
        return String.format("%06d", new SecureRandom().nextInt(1_000_000));
    }

    /** Tomcat already resolves X-Forwarded-For from trusted proxies; reading the header here would allow spoofing. */
    private String getClientIp(HttpServletRequest req) {
        return req.getRemoteAddr();
    }

    /** Blacklists the caller's access token by jti so it stops working before it expires. */
    private void revokeAccessToken(HttpServletRequest req) {
        String authHeader = req.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) return;
        try {
            Claims claims = jwtService.parseToken(authHeader.substring(7).trim());
            String jti = claims.getId();
            if (jti != null && !revokedTokenRepo.existsByJti(jti)) {
                var exp = LocalDateTime.ofInstant(claims.getExpiration().toInstant(), ZoneId.systemDefault());
                revokedTokenRepo.save(RevokedToken.builder().jti(jti).expiresAt(exp).build());
            }
        } catch (JwtException | IllegalArgumentException ignored) {
            // Expired or invalid access token — nothing to revoke.
        }
    }

    private User requireMfaChallengeUser(String mfaToken) {
        String userId;
        try {
            Claims claims = jwtService.parseToken(mfaToken);
            if (!"mfa".equals(claims.get("purpose"))) throw new JwtException("Not an MFA token");
            userId = claims.getSubject();
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "MFA session expired. Please sign in again.");
        }
        enforceLimit("mfa:" + userId);
        return userRepo.findById(UUID.fromString(userId))
                .filter(User::isMfaEnabled)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid MFA token."));
    }

    private void enforceLimit(String key) {
        if (!rateLimiter.allow(key, MAX_CODE_ATTEMPTS, Duration.ofMinutes(LOCK_DURATION_MINUTES))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Please try again later.");
        }
    }

    private String parseDevice(String ua) {
        if (ua == null) return "Unknown device";
        if (ua.contains("iPhone") || ua.contains("Android")) return "Mobile device";
        if (ua.contains("Mac"))     return "MacBook";
        if (ua.contains("Windows")) return "Windows PC";
        return "Desktop browser";
    }

    /** Entities hold server-local times; clients need an unambiguous instant. */
    public static Instant toInstant(LocalDateTime local) {
        return local == null ? null : local.atZone(ZoneId.systemDefault()).toInstant();
    }

    public UserResponse mapUser(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .emailVerified(user.isEmailVerified())
                .mfaEnabled(user.isMfaEnabled())
                .provider(user.getProvider())
                .createdAt(toInstant(user.getCreatedAt()))
                .build();
    }
}
