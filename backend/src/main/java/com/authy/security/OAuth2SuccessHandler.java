package com.authy.security;

import com.authy.entity.User;
import com.authy.repository.UserRepository;
import com.authy.service.JwtService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final JwtService jwtService;
    private final UserRepository userRepo;

    @Value("${app.frontend.url}")
    private String frontendUrl;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest req, HttpServletResponse res, Authentication auth)
            throws IOException, ServletException {

        OAuth2User oauthUser = (OAuth2User) auth.getPrincipal();
        String email = oauthUser.getAttribute("email");
        if (email == null) { res.sendRedirect(frontendUrl + "/auth/login?error=oauth"); return; }

        User user = userRepo.findByEmail(email).orElse(null);
        if (user == null) { res.sendRedirect(frontendUrl + "/auth/login?error=oauth"); return; }

        String accessToken = jwtService.generateAccessToken(user, !user.isMfaEnabled());
        String rawRefresh = jwtService.generateRawRefreshToken();

        Cookie cookie = new Cookie("refreshToken", rawRefresh);
        cookie.setHttpOnly(true);
        cookie.setPath("/api/auth");
        cookie.setMaxAge((int) (jwtService.getRefreshTokenExpiration() / 1000));
        res.addCookie(cookie);

        res.sendRedirect(frontendUrl + "/oauth2/callback?accessToken=" + accessToken);
    }
}
