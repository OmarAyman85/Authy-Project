package com.authy.service;

import com.authy.dto.request.*;
import com.authy.dto.response.*;
import com.authy.entity.*;
import com.authy.exception.AuthException;
import com.authy.repository.*;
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
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final int MAX_ATTEMPTS = 5;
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
        if (userRepo.existsByEmail(req.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered.");
        }

        User user = User.builder()
                .email(req.getEmail())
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

    @Transactional
    public Object login(LoginRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        User user = userRepo.findByEmail(req.getEmail())
                .orElse(null);

        if (user == null) {
            sleepBriefly();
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
        userRepo.save(user);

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
        String userId = jwtService.extractUserId(req.getMfaToken());
        User user = userRepo.findById(UUID.fromString(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid MFA token."));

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
        // Also revoke the caller's access token immediately via jti blacklist.
        String authHeader = req.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                var claims = jwtService.parseToken(authHeader.substring(7).trim());
                String jti = claims.getId();
                if (jti != null && !revokedTokenRepo.existsByJti(jti)) {
                    var exp = LocalDateTime.ofInstant(claims.getExpiration().toInstant(), java.time.ZoneId.systemDefault());
                    revokedTokenRepo.save(RevokedToken.builder().jti(jti).expiresAt(exp).build());
                }
            } catch (Exception ignored) {
                // Expired or invalid access token — nothing to revoke.
            }
        }
        clearRefreshTokenCookie(res);
    }

    // ─── Refresh ──────────────────────────────────────────────────────────────

    @Transactional
    public AuthResponse refresh(HttpServletRequest req, HttpServletResponse res) {
        String raw = extractRefreshTokenCookie(req);
        if (raw == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No refresh token.");

        String hash = jwtService.hashToken(raw);
        RefreshToken stored = refreshTokenRepo.findByTokenHash(hash)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token."));

        if (stored.isRevoked()) {
            // Reuse attack — revoke all tokens for this user
            refreshTokenRepo.revokeAll(stored.getUser());
            // Also revoke the caller's access token immediately via jti blacklist.
        String authHeader = req.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                var claims = jwtService.parseToken(authHeader.substring(7).trim());
                String jti = claims.getId();
                if (jti != null && !revokedTokenRepo.existsByJti(jti)) {
                    var exp = LocalDateTime.ofInstant(claims.getExpiration().toInstant(), java.time.ZoneId.systemDefault());
                    revokedTokenRepo.save(RevokedToken.builder().jti(jti).expiresAt(exp).build());
                }
            } catch (Exception ignored) {
                // Expired or invalid access token — nothing to revoke.
            }
        }
        clearRefreshTokenCookie(res);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token reuse detected.");
        }
        if (stored.isExpired()) {
            stored.setRevoked(true);
            refreshTokenRepo.save(stored);
            // Also revoke the caller's access token immediately via jti blacklist.
        String authHeader = req.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                var claims = jwtService.parseToken(authHeader.substring(7).trim());
                String jti = claims.getId();
                if (jti != null && !revokedTokenRepo.existsByJti(jti)) {
                    var exp = LocalDateTime.ofInstant(claims.getExpiration().toInstant(), java.time.ZoneId.systemDefault());
                    revokedTokenRepo.save(RevokedToken.builder().jti(jti).expiresAt(exp).build());
                }
            } catch (Exception ignored) {
                // Expired or invalid access token — nothing to revoke.
            }
        }
        clearRefreshTokenCookie(res);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token expired.");
        }

        stored.setRevoked(true);
        refreshTokenRepo.save(stored);

        return buildAuthResponse(stored.getUser(), req, res, true);
    }

    // ─── Email Verification ───────────────────────────────────────────────────

    @Transactional
    public AuthResponse verifyEmail(VerifyEmailRequest req, HttpServletRequest httpReq, HttpServletResponse httpRes) {
        EmailVerificationToken token = emailTokenRepo.findByOtpCodeAndUsedFalse(req.getCode())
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
        return buildAuthResponse(user, httpReq, httpRes, false);
    }

    @Transactional
    public MessageResponse resendVerification(String email) {
        userRepo.findByEmail(email).ifPresent(user -> {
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
        userRepo.findByEmail(req.getEmail()).ifPresent(user -> {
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
        userRepo.save(user);

        // Revoke all refresh tokens on password change
        refreshTokenRepo.revokeAll(user);
        eventService.log(user, SecurityEventType.PASSWORD_CHANGED, null, null);

        return new MessageResponse("Password updated successfully. Please sign in again.");
    }

    // ─── MFA Setup ────────────────────────────────────────────────────────────

    @Transactional
    public MfaSetupResponse initiateMfaSetup(User user) {
        String secret = mfaService.generateSecret();
        String qrDataUrl = mfaService.generateQrCodeDataUrl(secret, user.getEmail());
        List<String> recoveryCodes = mfaService.generateAndSaveRecoveryCodes(user);

        // Temporarily store encrypted secret (not committed until verify)
        user.setMfaSecret(mfaService.encryptSecret(secret));
        userRepo.save(user);

        return MfaSetupResponse.builder()
                .secret(secret)
                .qrCodeUri(qrDataUrl)
                .recoveryCodes(recoveryCodes)
                .build();
    }

    @Transactional
    public List<String> verifyMfaSetup(User user, String code) {
        String decrypted = mfaService.decryptSecret(user.getMfaSecret());
        if (!mfaService.verifyCode(decrypted, code)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid TOTP code.");
        }
        user.setMfaEnabled(true);
        userRepo.save(user);
        eventService.log(user, SecurityEventType.MFA_ENABLED, null, null);
        return mfaService.generateAndSaveRecoveryCodes(user);
    }

    @Transactional
    public void disableMfa(User user, String code) {
        String decrypted = mfaService.decryptSecret(user.getMfaSecret());
        if (!mfaService.verifyCode(decrypted, code)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid TOTP code.");
        }
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        userRepo.save(user);
        eventService.log(user, SecurityEventType.MFA_DISABLED, null, null);
    }

    @Transactional
    public AuthResponse useRecoveryCode(String rawCode, String mfaToken, HttpServletRequest req, HttpServletResponse res) {
        String userId = jwtService.extractUserId(mfaToken);
        User user = userRepo.findById(UUID.fromString(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid token."));

        if (!mfaService.useRecoveryCode(user, rawCode)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or already-used recovery code.");
        }
        eventService.log(user, SecurityEventType.RECOVERY_CODE_USED, getClientIp(req), req.getHeader("User-Agent"));
        return buildAuthResponse(user, req, res, true);
    }

    // ─── Change Password (authenticated) ─────────────────────────────────────

    @Transactional
    public void changePassword(User user, com.authy.dto.request.ChangePasswordRequest req,
                               jakarta.servlet.http.HttpServletRequest httpReq) {
        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Current password is incorrect.");
        }
        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        userRepo.save(user);
        refreshTokenRepo.revokeAll(user);
        eventService.log(user, SecurityEventType.PASSWORD_CHANGED, getClientIp(httpReq), httpReq.getHeader("User-Agent"));
    }

    // ─── Sessions ─────────────────────────────────────────────────────────────

    public List<RefreshToken> getActiveSessions(User user) {
        return refreshTokenRepo.findAllByUserAndRevokedFalse(user);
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
        refreshTokenRepo.revokeAllExcept(user, currentSessionId);
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private AuthResponse buildAuthResponse(User user, HttpServletRequest req, HttpServletResponse res, boolean mfaVerified) {
        String accessToken = jwtService.generateAccessToken(user, mfaVerified);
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
                .sameSite("Lax")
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
                .sameSite("Lax")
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
        int attempts = user.getFailedLoginAttempts() + 1;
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

    private String getClientIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        return xff != null ? xff.split(",")[0].trim() : req.getRemoteAddr();
    }

    private String parseDevice(String ua) {
        if (ua == null) return "Unknown device";
        if (ua.contains("iPhone") || ua.contains("Android")) return "Mobile device";
        if (ua.contains("Mac"))     return "MacBook";
        if (ua.contains("Windows")) return "Windows PC";
        return "Desktop browser";
    }

    public UserResponse mapUser(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .emailVerified(user.isEmailVerified())
                .mfaEnabled(user.isMfaEnabled())
                .provider(user.getProvider())
                .createdAt(user.getCreatedAt())
                .build();
    }

    private void sleepBriefly() {
        try { Thread.sleep(100 + new SecureRandom().nextInt(150)); } catch (InterruptedException ignored) {}
    }
}
