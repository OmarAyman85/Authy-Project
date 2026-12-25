package com.authy.security;

import com.authy.entity.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public class CustomUserDetails implements UserDetails {

    private final User user;

    private final UUID sessionId;

    public CustomUserDetails(User user) { this(user, null); }

    public CustomUserDetails(User user, UUID sessionId) {
        this.user = user;
        this.sessionId = sessionId;
    }

    /** Refresh-token row behind the current access token; null outside JWT requests. */
    public UUID getSessionId() { return sessionId; }

    public User getUser() { return user; }

    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return List.of(new SimpleGrantedAuthority("ROLE_USER")); }
    @Override public String getPassword()  { return user.getPasswordHash(); }
    @Override public String getUsername()  { return user.getEmail(); }
    @Override public boolean isAccountNonExpired()  { return true; }
    @Override public boolean isAccountNonLocked()   { return !user.isAccountLocked(); }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled()  { return user.isEmailVerified(); }
}
