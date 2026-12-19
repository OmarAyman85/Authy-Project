package com.authy.controller;

import com.authy.dto.request.*;
import com.authy.dto.response.*;
import com.authy.security.RateLimiter;
import com.authy.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Locale;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication")
public class AuthController {

    private static final Duration RATE_WINDOW = Duration.ofMinutes(15);

    private final AuthService authService;
    private final RateLimiter rateLimiter;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a new user")
    public MessageResponse register(@Valid @RequestBody RegisterRequest req, HttpServletRequest httpReq) {
        enforceLimit("register:ip:" + httpReq.getRemoteAddr(), 15);
        return authService.register(req);
    }

    @PostMapping("/login")
    @Operation(summary = "Login — returns JWT pair or MFA challenge")
    public ResponseEntity<Object> login(@Valid @RequestBody LoginRequest req,
                                        HttpServletRequest httpReq, HttpServletResponse httpRes) {
        enforceLimit("login:ip:" + httpReq.getRemoteAddr(), 60);
        Object result = authService.login(req, httpReq, httpRes);
        return ResponseEntity.ok(result);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest req, HttpServletResponse res) {
        authService.logout(req, res);
    }

    @PostMapping("/refresh")
    @Operation(summary = "Silent refresh — rotate refresh token")
    public AuthResponse refresh(HttpServletRequest req, HttpServletResponse res) {
        return authService.refresh(req, res);
    }

    @PostMapping("/verify-email")
    @Operation(summary = "Submit email OTP code")
    public AuthResponse verifyEmail(@Valid @RequestBody VerifyEmailRequest req,
                                    HttpServletRequest httpReq, HttpServletResponse httpRes) {
        return authService.verifyEmail(req, httpReq, httpRes);
    }

    @PostMapping("/resend-verification")
    public MessageResponse resendVerification(@RequestBody @Valid ForgotPasswordRequest req, HttpServletRequest httpReq) {
        enforceLimit("resend:ip:" + httpReq.getRemoteAddr(), 10);
        enforceLimit("resend:email:" + req.getEmail().toLowerCase(Locale.ROOT), 5);
        return authService.resendVerification(req.getEmail());
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Send password reset email")
    public MessageResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest req, HttpServletRequest httpReq) {
        enforceLimit("forgot:ip:" + httpReq.getRemoteAddr(), 10);
        enforceLimit("forgot:email:" + req.getEmail().toLowerCase(Locale.ROOT), 5);
        return authService.forgotPassword(req);
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password with token")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        return authService.resetPassword(req);
    }

    // ─── MFA endpoints ──────────────────────────────────────────────────────

    @PostMapping("/mfa/challenge")
    @Operation(summary = "Submit MFA code during login")
    public AuthResponse mfaChallenge(@Valid @RequestBody MfaChallengeRequest req,
                                     HttpServletRequest httpReq, HttpServletResponse httpRes) {
        return authService.mfaChallenge(req, httpReq, httpRes);
    }

    @PostMapping("/mfa/setup")
    @Operation(summary = "Initiate MFA setup — returns secret + QR code")
    public MfaSetupResponse initiateMfaSetup(HttpServletRequest req) {
        return authService.initiateMfaSetup(currentUser(req));
    }

    @PostMapping("/mfa/verify")
    @Operation(summary = "Verify TOTP code to complete MFA enrollment")
    public ResponseEntity<Object> verifyMfaSetup(@Valid @RequestBody MfaVerifyRequest req,
                                                  HttpServletRequest httpReq) {
        var codes = authService.verifyMfaSetup(currentUser(httpReq), req.getCode());
        return ResponseEntity.ok(java.util.Map.of("recoveryCodes", codes));
    }

    @PostMapping("/mfa/disable")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void disableMfa(@Valid @RequestBody MfaVerifyRequest req, HttpServletRequest httpReq) {
        authService.disableMfa(currentUser(httpReq), req.getCode());
    }

    @PostMapping("/mfa/recovery-codes/use")
    @Operation(summary = "Sign in with a recovery code")
    public AuthResponse useRecoveryCode(@RequestBody java.util.Map<String, String> body,
                                         HttpServletRequest req, HttpServletResponse res) {
        return authService.useRecoveryCode(body.get("code"), body.get("mfaToken"), req, res);
    }

    private void enforceLimit(String key, int maxRequests) {
        if (!rateLimiter.allow(key, maxRequests, RATE_WINDOW)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Please try again later.");
        }
    }

    private com.authy.entity.User currentUser(HttpServletRequest req) {
        com.authy.security.CustomUserDetails details = (com.authy.security.CustomUserDetails)
                org.springframework.security.core.context.SecurityContextHolder
                        .getContext().getAuthentication().getPrincipal();
        return details.getUser();
    }
}
