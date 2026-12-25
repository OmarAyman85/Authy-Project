package com.authy.security;

import com.authy.entity.AuthProvider;
import com.authy.entity.SecurityEventType;
import com.authy.entity.User;
import com.authy.repository.UserRepository;
import com.authy.service.SecurityEventService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class OAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepo;
    private final SecurityEventService eventService;
    private final RestClient restClient = RestClient.create();

    @Override
    public OAuth2User loadUser(OAuth2UserRequest req) {
        OAuth2User oauthUser = super.loadUser(req);
        boolean google = "google".equals(req.getClientRegistration().getRegistrationId());

        String email = google ? verifiedGoogleEmail(oauthUser) : verifiedGithubEmail(req.getAccessToken().getTokenValue());
        if (email == null) {
            throw new OAuth2AuthenticationException(new OAuth2Error("email_not_verified"), "Provider returned no verified email");
        }
        email = email.toLowerCase(Locale.ROOT);
        findOrCreate(email, oauthUser.getAttribute("name"), oauthUser.getName(),
                google ? AuthProvider.GOOGLE : AuthProvider.GITHUB);

        Map<String, Object> attributes = new HashMap<>(oauthUser.getAttributes());
        attributes.put("email", email);
        return new DefaultOAuth2User(oauthUser.getAuthorities(), attributes, "email");
    }

    void findOrCreate(String email, String name, String providerId, AuthProvider provider) {
        userRepo.findByEmailIgnoreCase(email).ifPresentOrElse(user -> {
            if (!user.isEmailVerified()) {
                // Whoever registered this address never proved they own it, so their password must not survive.
                user.setPasswordHash(null);
                user.setEmailVerified(true);
            }
            if (user.getProviderId() == null) {
                user.setProviderId(providerId);
                eventService.log(user, SecurityEventType.OAUTH_LINKED, null, null, Map.of("provider", provider.name()));
            }
            userRepo.save(user);
        }, () -> userRepo.save(User.builder()
                .email(email)
                .fullName(name != null ? name : email.split("@")[0])
                .provider(provider)
                .providerId(providerId)
                .emailVerified(true)
                .build()));
    }

    private static String verifiedGoogleEmail(OAuth2User user) {
        return Boolean.TRUE.equals(user.getAttribute("email_verified")) ? user.getAttribute("email") : null;
    }

    /** GitHub omits private emails from the profile, so ask the emails endpoint. */
    private String verifiedGithubEmail(String accessToken) {
        List<Map<String, Object>> emails = restClient.get()
                .uri("https://api.github.com/user/emails")
                .headers(h -> h.setBearerAuth(accessToken))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
        if (emails == null) return null;
        return emails.stream()
                .filter(e -> Boolean.TRUE.equals(e.get("primary")) && Boolean.TRUE.equals(e.get("verified")))
                .map(e -> (String) e.get("email"))
                .findFirst().orElse(null);
    }
}
