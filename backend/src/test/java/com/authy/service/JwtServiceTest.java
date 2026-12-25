package com.authy.service;

import com.authy.entity.User;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "jwtSecret", "test-secret-key-at-least-32-bytes-long-123456");
        ReflectionTestUtils.setField(jwtService, "accessTokenExpiration", 900_000L);
        ReflectionTestUtils.setField(jwtService, "refreshTokenExpiration", 604_800_000L);
    }

    @Test
    void generateAccessTokenIncludesSubjectEmailJtiAndType() {
        UUID id = UUID.randomUUID();
        User user = User.builder().id(id).email("omar@example.com").mfaEnabled(true).build();

        String token = jwtService.generateAccessToken(user, true, UUID.randomUUID());
        assertThat(jwtService.validateToken(token)).isTrue();

        Claims claims = jwtService.parseToken(token);
        assertThat(claims.getSubject()).isEqualTo(id.toString());
        assertThat(claims.get("email")).isEqualTo("omar@example.com");
        assertThat(claims.get("type")).isEqualTo("access");
        assertThat(claims.get("mfaVerified")).isEqualTo(true);
        assertThat(claims.getId()).isNotBlank();
    }

    @Test
    void generateMfaTokenSetsPurposeClaim() {
        User user = User.builder().id(UUID.randomUUID()).email("omar@example.com").build();
        String token = jwtService.generateMfaToken(user);

        Claims claims = jwtService.parseToken(token);
        assertThat(claims.get("purpose")).isEqualTo("mfa");
    }
}
