package com.authy.security;

import com.authy.repository.RevokedTokenRepository;
import com.authy.repository.UserRepository;
import com.authy.service.JwtService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthFilter.class);

    private final JwtService jwtService;
    private final UserRepository userRepo;
    private final RevokedTokenRepository revokedTokenRepo;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            chain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);
        try {
            if (jwtService.validateToken(token)) {
                Claims claims = jwtService.parseToken(token);
                if ("mfa".equals(claims.get("purpose"))) {
                    chain.doFilter(request, response);
                    return;
                }
                String jti = claims.getId();
                if (jti != null && revokedTokenRepo.existsByJti(jti)) {
                    chain.doFilter(request, response);
                    return;
                }
                String userId = claims.getSubject();
                String sid = claims.get("sid", String.class);
                boolean mfaVerified = Boolean.TRUE.equals(claims.get("mfaVerified"));

                userRepo.findById(UUID.fromString(userId)).filter(u -> !u.isMfaEnabled() || mfaVerified).ifPresent(user -> {
                    CustomUserDetails details = new CustomUserDetails(user, sid == null ? null : UUID.fromString(sid));
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(details, null, details.getAuthorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                });
            }
        } catch (Exception e) {
            log.debug("JWT filter error: {}", e.getMessage());
        }

        chain.doFilter(request, response);
    }
}
