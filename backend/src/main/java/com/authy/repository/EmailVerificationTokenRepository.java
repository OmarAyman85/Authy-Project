package com.authy.repository;

import com.authy.entity.EmailVerificationToken;
import com.authy.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface EmailVerificationTokenRepository extends JpaRepository<EmailVerificationToken, UUID> {
    Optional<EmailVerificationToken> findTopByUserAndUsedFalseOrderByExpiresAtDesc(User user);

    @Modifying
    @Query("UPDATE EmailVerificationToken t SET t.used = true WHERE t.user = :user")
    void invalidateAll(User user);

    Optional<EmailVerificationToken> findByOtpCodeAndUsedFalse(String code);
}
