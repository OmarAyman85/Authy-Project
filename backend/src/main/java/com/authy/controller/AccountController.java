package com.authy.controller;

import com.authy.dto.request.ChangePasswordRequest;
import com.authy.dto.request.UpdateAccountRequest;
import com.authy.dto.response.SecurityEventResponse;
import com.authy.dto.response.SessionResponse;
import com.authy.dto.response.UserResponse;
import com.authy.security.CustomUserDetails;
import com.authy.service.AuthService;
import com.authy.service.SecurityEventService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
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
                                      @Valid @RequestBody UpdateAccountRequest req) {
        return authService.updateFullName(principal.getUser(), req.getFullName());
    }

    @PatchMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal CustomUserDetails principal,
                               @Valid @RequestBody ChangePasswordRequest req,
                               HttpServletRequest httpReq) {
        authService.changePassword(principal.getUser(), principal.getSessionId(), req, httpReq);
    }

    @GetMapping("/sessions")
    public List<SessionResponse> getSessions(@AuthenticationPrincipal CustomUserDetails principal) {
        return authService.getActiveSessions(principal.getUser()).stream()
                .map(rt -> SessionResponse.builder()
                        .id(rt.getId())
                        .deviceInfo(rt.getDeviceInfo())
                        .ipAddress(rt.getIpAddress())
                        .userAgent(rt.getUserAgent())
                        .createdAt(AuthService.toInstant(rt.getCreatedAt()))
                        .current(rt.getId().equals(principal.getSessionId()))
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
    @Operation(summary = "Revoke every session except the current one")
    public void revokeOtherSessions(@AuthenticationPrincipal CustomUserDetails principal) {
        authService.revokeAllSessions(principal.getUser(), principal.getSessionId());
    }

    @GetMapping("/events")
    public List<SecurityEventResponse> getEvents(@AuthenticationPrincipal CustomUserDetails principal,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "20") int limit) {
        return eventService.getEvents(principal.getUser(), page, limit).stream()
                .map(e -> SecurityEventResponse.builder()
                        .id(e.getId())
                        .eventType(e.getEventType())
                        .ipAddress(e.getIpAddress())
                        .userAgent(e.getUserAgent())
                        .metadata(e.getMetadata())
                        .createdAt(AuthService.toInstant(e.getCreatedAt()))
                        .build())
                .toList();
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@AuthenticationPrincipal CustomUserDetails principal) {
        authService.deleteAccount(principal.getUser());
    }
}
