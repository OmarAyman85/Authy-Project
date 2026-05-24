package com.authy.repository;

import com.authy.entity.SecurityEvent;
import com.authy.entity.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SecurityEventRepository extends JpaRepository<SecurityEvent, UUID> {
    List<SecurityEvent> findAllByUserOrderByCreatedAtDesc(User user, Pageable pageable);
}
