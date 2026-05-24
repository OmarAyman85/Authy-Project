package com.authy.repository;

import com.authy.entity.MfaRecoveryCode;
import com.authy.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MfaRecoveryCodeRepository extends JpaRepository<MfaRecoveryCode, UUID> {
    List<MfaRecoveryCode> findAllByUserAndUsedFalse(User user);
    Optional<MfaRecoveryCode> findFirstByUserAndUsedFalse(User user);

    @Modifying
    @Query("DELETE FROM MfaRecoveryCode c WHERE c.user = :user")
    void deleteAllByUser(User user);
}
