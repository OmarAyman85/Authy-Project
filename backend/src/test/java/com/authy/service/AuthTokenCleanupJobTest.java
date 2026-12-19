package com.authy.service;

import com.authy.repository.EmailVerificationTokenRepository;
import com.authy.repository.PasswordResetTokenRepository;
import com.authy.repository.RefreshTokenRepository;
import com.authy.repository.RevokedTokenRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class AuthTokenCleanupJobTest {

    @Mock private RevokedTokenRepository revokedRepo;
    @Mock private RefreshTokenRepository refreshRepo;
    @Mock private PasswordResetTokenRepository resetRepo;
    @Mock private EmailVerificationTokenRepository emailRepo;

    @Test
    void purgeExpiredDeletesAcrossAllFourTokenTables() {
        Instant instant = Instant.parse("2026-12-19T18:00:00Z");
        Clock clock = Clock.fixed(instant, ZoneOffset.UTC);
        LocalDateTime expected = LocalDateTime.ofInstant(instant, ZoneOffset.UTC);

        AuthTokenCleanupJob job = new AuthTokenCleanupJob(revokedRepo, refreshRepo, resetRepo, emailRepo, clock);
        job.purgeExpired();

        verify(revokedRepo).deleteByExpiresAtBefore(expected);
        verify(refreshRepo).deleteByExpiresAtBefore(expected);
        verify(resetRepo).deleteByExpiresAtBefore(expected);
        verify(emailRepo).deleteByExpiresAtBefore(expected);
    }
}
