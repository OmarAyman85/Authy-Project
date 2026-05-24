package com.authy.dto.response;

import com.authy.entity.SecurityEventType;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Data @Builder
public class SecurityEventResponse {
    private UUID id;
    private SecurityEventType eventType;
    private String ipAddress;
    private String userAgent;
    private LocalDateTime createdAt;
}
