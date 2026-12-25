package com.authy.dto.response;

import com.authy.entity.SecurityEventType;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Data @Builder
public class SecurityEventResponse {
    private UUID id;
    private SecurityEventType eventType;
    private String ipAddress;
    private String userAgent;
    private Map<String, Object> metadata;
    private Instant createdAt;
}
