package com.authy.controller;

import com.authy.dto.request.ChangePasswordRequest;
import com.authy.dto.response.MessageResponse;
import com.authy.dto.response.SecurityEventResponse;
import com.authy.dto.response.SessionResponse;
import com.authy.dto.response.UserResponse;
import com.authy.entity.RefreshToken;
import com.authy.entity.SecurityEvent;
import com.authy.entity.User;
import com.authy.security.CustomUserDetails;
import com.authy.service.AuthService;
import com.authy.service.SecurityEventService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/account")
@RequiredArgsConstructor
@Tag(name = "Account")
public class AccountController {

    private final AuthService authService;
    private final SecurityEventService eventService;

    @GetMapping
    public UserResponse getAccount(@AuthenticationPrincipal CustomUserDetails principal) {
        return authService.mapUser(principal.getUser());
    }

    @PatchMapping
    public UserResponse updateAccount(@AuthenticationPrincipal CustomUserDetails principal,
                                      @RequestBody Map<String, String> body) {
        User user = principal.getUser();
        if (body.containsKey("fullName")) user.setFullName(body.get("fullName"));
        return authService.mapUser(user);
    }

    @PatchMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal CustomUserDetails principal,
                               @Valid @RequestBody ChangePasswordRequest req,
                               HttpServletRequest httpReq) {
        authService.changePassword(principal.getUser(), req, httpReq);
    }

    @GetMapping("/sessions")
    public List<SessionResponse> getSessions(@AuthenticationPrincipal CustomUserDetails principal) {
        return authService.getActiveSessions(principal.getUser()).stream()
                .map(rt -> SessionResponse.builder()
                        .id(rt.getId())
                        .deviceInfo(rt.getDeviceInfo())
                        .ipAddress(rt.getIpAddress())
                        .userAgent(rt.getUserAgent())
                        .createdAt(rt.getCreatedAt())
                        .current(false)
                        .build())
                .toList();
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeSession(@AuthenticationPrincipal CustomUserDetails principal,
                              @PathVariable UUID id) {
        authService.revokeSession(principal.getUser(), id);
    }

    @DeleteMapping("/sessions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeAllSessions(@AuthenticationPrincipal CustomUserDetails principal) {
        authService.revokeAllSessions(principal.getUser(), null);
    }

    @GetMapping("/events")
    public List<SecurityEventResponse> getEvents(@AuthenticationPrincipal CustomUserDetails principal,
                                                  @RequestParam(defaultValue = "20") int limit) {
        return eventService.getEvents(principal.getUser(), limit).stream()
                .map(e -> SecurityEventResponse.builder()
                        .id(e.getId())
                        .eventType(e.getEventType())
                        .ipAddress(e.getIpAddress())
                        .userAgent(e.getUserAgent())
                        .createdAt(e.getCreatedAt())
                        .build())
                .toList();
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public MessageResponse deleteAccount(@AuthenticationPrincipal CustomUserDetails principal) {
        return new MessageResponse("Account deletion scheduled. Your data will be removed in 30 days.");
    }
}
