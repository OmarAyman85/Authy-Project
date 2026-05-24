package com.authy.dto.response;

import com.authy.entity.AuthProvider;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Data @Builder
public class UserResponse {
    private UUID id;
    private String email;
    private String fullName;
    private boolean emailVerified;
    private boolean mfaEnabled;
    private AuthProvider provider;
    private LocalDateTime createdAt;
}
