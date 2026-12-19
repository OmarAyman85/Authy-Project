package com.authy.service;

import com.authy.repository.EmailVerificationTokenRepository;
import com.authy.repository.PasswordResetTokenRepository;
import com.authy.repository.RefreshTokenRepository;
import com.authy.repository.RevokedTokenRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/** Periodically purges expired revoked JWTs, refresh tokens, reset tokens, and email OTPs. */
@Service
public class AuthTokenCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(AuthTokenCleanupJob.class);

    private final RevokedTokenRepository revokedTokenRepo;
    private final RefreshTokenRepository refreshTokenRepo;
    private final PasswordResetTokenRepository resetTokenRepo;
    private final EmailVerificationTokenRepository emailTokenRepo;
    private final Clock clock;

    @Autowired
    public AuthTokenCleanupJob(RevokedTokenRepository revokedTokenRepo,
                               RefreshTokenRepository refreshTokenRepo,
                               PasswordResetTokenRepository resetTokenRepo,
                               EmailVerificationTokenRepository emailTokenRepo) {
        this(revokedTokenRepo, refreshTokenRepo, resetTokenRepo, emailTokenRepo, Clock.systemDefaultZone());
    }

    public AuthTokenCleanupJob(RevokedTokenRepository revokedTokenRepo,
                               RefreshTokenRepository refreshTokenRepo,
                               PasswordResetTokenRepository resetTokenRepo,
                               EmailVerificationTokenRepository emailTokenRepo,
                               Clock clock) {
        this.revokedTokenRepo = revokedTokenRepo;
        this.refreshTokenRepo = refreshTokenRepo;
        this.resetTokenRepo = resetTokenRepo;
        this.emailTokenRepo = emailTokenRepo;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 120_000)
    @Transactional
    public void purgeExpired() {
        LocalDateTime now = LocalDateTime.now(clock);
        long revoked = revokedTokenRepo.deleteByExpiresAtBefore(now);
        long refresh = refreshTokenRepo.deleteByExpiresAtBefore(now);
        long resets = resetTokenRepo.deleteByExpiresAtBefore(now);
        long emails = emailTokenRepo.deleteByExpiresAtBefore(now);
        if (revoked > 0 || refresh > 0 || resets > 0 || emails > 0) {
            log.info("Purged expired auth records: revoked={}, refresh={}, reset={}, emailOtp={}",
                    revoked, refresh, resets, emails);
        }
    }
}
