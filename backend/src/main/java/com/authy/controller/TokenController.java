package com.authy.controller;

import com.authy.repository.RevokedTokenRepository;
import com.authy.service.JwtService;
import io.jsonwebtoken.Claims;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Standalone token verification / introspection endpoint (/api/token/verify).
 * Allows any downstream service (e.g. Vox or a new app) to verify an Authy JWT
 * and check immediate revocation over HTTP.
 */
@RestController
@RequestMapping("/api/token")
@RequiredArgsConstructor
@Tag(name = "Token Introspection")
public class TokenController {

    private final JwtService jwtService;
    private final RevokedTokenRepository revokedTokenRepo;

    @PostMapping("/verify")
    @Operation(summary = "Verify a Bearer access token and return its claims")
    public ResponseEntity<Map<String, Object>> verify(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("valid", false, "message", "Missing Bearer token"));
        }
        String token = authHeader.substring(7).trim();
        try {
            Claims claims = jwtService.parseToken(token);
            if ("mfa".equals(claims.get("purpose"))) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("valid", false, "message", "MFA challenge token is not an access token"));
            }
            String jti = claims.getId();
            if (jti != null && revokedTokenRepo.existsByJti(jti)) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("valid", false, "message", "Token has been revoked"));
            }
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("valid", true);
            body.put("subject", claims.getSubject());
            body.put("email", claims.get("email"));
            body.put("mfaVerified", Boolean.TRUE.equals(claims.get("mfaVerified")));
            body.put("jti", jti);
            body.put("expiresAt", claims.getExpiration().toInstant().toString());
            return ResponseEntity.ok(body);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("valid", false, "message", "Invalid or expired token"));
        }
    }
}
