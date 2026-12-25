package com.authy.controller;

import com.authy.entity.User;
import com.authy.repository.RevokedTokenRepository;
import com.authy.service.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TokenControllerTest {

    @Mock private RevokedTokenRepository revokedTokenRepo;
    private JwtService jwtService;
    private TokenController controller;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "jwtSecret", "test-secret-key-at-least-32-bytes-long-123456");
        ReflectionTestUtils.setField(jwtService, "accessTokenExpiration", 900_000L);
        ReflectionTestUtils.setField(jwtService, "refreshTokenExpiration", 604_800_000L);
        controller = new TokenController(jwtService, revokedTokenRepo);
    }

    @Test
    void verifyAcceptsValidNonRevokedAccessToken() {
        UUID id = UUID.randomUUID();
        User user = User.builder().id(id).email("omar@example.com").build();
        String token = jwtService.generateAccessToken(user, true, UUID.randomUUID());
        when(revokedTokenRepo.existsByJti(anyString())).thenReturn(false);

        var res = controller.verify("Bearer " + token);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).containsEntry("valid", true).containsEntry("subject", id.toString());
    }

    @Test
    void verifyRejectsRevokedToken() {
        User user = User.builder().id(UUID.randomUUID()).email("omar@example.com").build();
        String token = jwtService.generateAccessToken(user, true, UUID.randomUUID());
        when(revokedTokenRepo.existsByJti(anyString())).thenReturn(true);

        var res = controller.verify("Bearer " + token);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(res.getBody()).containsEntry("valid", false);
    }

    @Test
    void verifyRejectsMfaToken() {
        User user = User.builder().id(UUID.randomUUID()).email("omar@example.com").build();
        String mfaToken = jwtService.generateMfaToken(user);

        var res = controller.verify("Bearer " + mfaToken);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
