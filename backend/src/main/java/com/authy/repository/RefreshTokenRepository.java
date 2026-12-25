package com.authy.repository;

import com.authy.entity.RefreshToken;
import com.authy.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {
    Optional<RefreshToken> findByTokenHash(String tokenHash);
    List<RefreshToken> findAllByUserAndRevokedFalseAndExpiresAtAfterOrderByCreatedAtDesc(User user, LocalDateTime now);
    long deleteByExpiresAtBefore(LocalDateTime cutoff);

    /** Returns 0 when the token was already revoked. */
    @Modifying
    @Query("UPDATE RefreshToken r SET r.revoked = true, r.rotated = true WHERE r.id = :id AND r.revoked = false")
    int rotateIfActive(UUID id);

    boolean existsByIdAndRotatedTrue(UUID id);

    @Modifying
    @Query("UPDATE RefreshToken r SET r.revoked = true WHERE r.user = :user AND r.id != :excludeId")
    void revokeAllExcept(User user, UUID excludeId);

    @Modifying
    @Query("UPDATE RefreshToken r SET r.revoked = true WHERE r.user = :user")
    void revokeAll(User user);
}
