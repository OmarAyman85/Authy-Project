package com.authy.security;

import com.authy.entity.AuthProvider;
import com.authy.entity.User;
import com.authy.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class OAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepo;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest req) {
        OAuth2User oAuth2User = super.loadUser(req);
        String registrationId = req.getClientRegistration().getRegistrationId();
        processOAuthLogin(registrationId, oAuth2User);
        return oAuth2User;
    }

    private void processOAuthLogin(String provider, OAuth2User oAuth2User) {
        String email;
        String name;
        String providerId;
        AuthProvider authProvider;

        if ("google".equals(provider)) {
            email      = oAuth2User.getAttribute("email");
            name       = oAuth2User.getAttribute("name");
            providerId = oAuth2User.getAttribute("sub");
            authProvider = AuthProvider.GOOGLE;
        } else { // github
            email      = oAuth2User.getAttribute("email");
            name       = oAuth2User.getAttribute("name");
            providerId = String.valueOf(oAuth2User.getAttribute("id"));
            authProvider = AuthProvider.GITHUB;
        }

        if (email == null) return;
        final String finalEmail = email;
        final String finalName = name;
        final String finalProviderId = providerId;
        final AuthProvider finalProvider = authProvider;

        userRepo.findByEmail(email).ifPresentOrElse(
                user -> {
                    if (user.getProvider() == AuthProvider.LOCAL) {
                        user.setProviderId(finalProviderId);
                    }
                    user.setEmailVerified(true);
                    userRepo.save(user);
                },
                () -> userRepo.save(User.builder()
                        .email(finalEmail)
                        .fullName(finalName != null ? finalName : finalEmail.split("@")[0])
                        .provider(finalProvider)
                        .providerId(finalProviderId)
                        .emailVerified(true)
                        .mfaEnabled(false)
                        .accountLocked(false)
                        .failedLoginAttempts(0)
                        .build())
        );
    }
}
