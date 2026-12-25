package com.authy.service;

import com.authy.entity.SecurityEvent;
import com.authy.entity.SecurityEventType;
import com.authy.entity.User;
import com.authy.repository.SecurityEventRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class SecurityEventService {

    private static final Logger log = LoggerFactory.getLogger(SecurityEventService.class);
    private final SecurityEventRepository repo;

    @Async
    public void log(User user, SecurityEventType type, String ip, String ua) {
        log(user, type, ip, ua, null);
    }

    @Async
    public void log(User user, SecurityEventType type, String ip, String ua, Map<String, Object> metadata) {
        try {
            repo.save(SecurityEvent.builder()
                    .user(user).eventType(type)
                    .ipAddress(ip).userAgent(ua)
                    .metadata(metadata)
                    .build());
            log.info("Security event: {} for user={} ip={}", type, user.getId(), ip);
        } catch (Exception e) {
            log.error("Failed to persist security event {}: {}", type, e.getMessage());
        }
    }

    public List<SecurityEvent> getEvents(User user, int page, int limit) {
        return repo.findAllByUserOrderByCreatedAtDesc(user, PageRequest.of(Math.max(0, page), Math.clamp(limit, 1, 100)));
    }
}
