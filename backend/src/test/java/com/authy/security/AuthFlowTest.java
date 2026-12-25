package com.authy.security;

import com.authy.entity.*;
import com.authy.repository.*;
import com.authy.service.AuthService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Runs the real security chain and transactions against PostgreSQL; mocks would hide rollback bugs. */
@SpringBootTest(properties = {
        "app.security.jwt.secret=integration-test-secret-at-least-32-chars",
        "app.security.mfa.encryption-key=0123456789abcdef0123456789abcdef",
        "app.security.password-breach-check=false"})
@AutoConfigureMockMvc
class AuthFlowTest {

    private static final String PASSWORD = "correct horse battery";

    @ServiceConnection
    static final PostgreSQLContainer<?> DB = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        DB.start();
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired BCryptPasswordEncoder encoder;
    @Autowired UserRepository users;
    @Autowired EmailVerificationTokenRepository otps;
    @Autowired SecurityEventRepository events;
    @Autowired AuthService authService;
    @Autowired OAuth2UserService oauthUsers;

    @Test
    void locksAccountAfterFiveFailures() throws Exception {
        User user = verifiedUser();
        for (int i = 0; i < 5; i++) assertThat(login(user, "wrong").getStatus()).isEqualTo(401);

        assertThat(login(user, PASSWORD).getStatus()).isEqualTo(423);

        user = users.findById(user.getId()).orElseThrow();
        user.setLockExpiresAt(LocalDateTime.now().minusMinutes(1));
        users.save(user);
        assertThat(login(user, "wrong").getStatus()).isEqualTo(401);
        assertThat(login(user, PASSWORD).getStatus()).isEqualTo(200);
    }

    @Test
    void replayedRefreshTokenRevokesEverySession() throws Exception {
        User user = verifiedUser();
        Cookie first = login(user, PASSWORD).getCookie("refreshToken");
        MockHttpServletResponse rotated = refresh(first);
        assertThat(rotated.getStatus()).isEqualTo(200);

        assertThat(refresh(first).getStatus()).isEqualTo(401);
        assertThat(refresh(rotated.getCookie("refreshToken")).getStatus()).isEqualTo(401);
        waitForEvent(user, SecurityEventType.TOKEN_REUSE_DETECTED);
    }

    @Test
    void onlyOneOfManyConcurrentRefreshesWins() throws Exception {
        Cookie cookie = login(verifiedUser(), PASSWORD).getCookie("refreshToken");
        Callable<Integer> call = () -> refresh(cookie).getStatus();
        try (var pool = Executors.newFixedThreadPool(8)) {
            int wins = 0;
            for (var result : pool.invokeAll(java.util.Collections.nCopies(8, call))) if (result.get() == 200) wins++;
            assertThat(wins).isEqualTo(1);
        }
    }

    @Test
    void refreshCookieIsHttpOnlyAndSameSiteStrict() throws Exception {
        assertThat(login(verifiedUser(), PASSWORD).getHeader("Set-Cookie")).contains("HttpOnly", "SameSite=Strict", "Path=/api/auth");
    }

    @Test
    void emailCodeWorksOnlyForItsOwnAccountAndIsRateLimited() throws Exception {
        User victim = user(false);
        otps.save(EmailVerificationToken.builder().user(victim).otpCode("424242").expiresAt(LocalDateTime.now().plusMinutes(5)).build());

        assertThat(login(victim, PASSWORD).getStatus()).isEqualTo(403);
        assertThat(verify(user(false).getEmail(), "424242")).isEqualTo(400);
        assertThat(verify(victim.getEmail(), "424242")).isEqualTo(200);
        assertThat(login(victim, PASSWORD).getStatus()).isEqualTo(200);

        String other = user(false).getEmail();
        for (int i = 0; i < 10; i++) assertThat(verify(other, "000000")).isEqualTo(400);
        assertThat(verify(other, "000000")).isEqualTo(429);
    }

    @Test
    void mfaIsRequiredOnPasswordAndOAuthLogin() throws Exception {
        User user = verifiedUser();
        String access = body(login(user, PASSWORD)).get("accessToken").asText();
        String secret = body(send(post("/api/auth/mfa/setup"), access, null)).get("secret").asText();
        JsonNode enabled = body(send(post("/api/auth/mfa/verify"), access, Map.of("code", totp(secret))));
        String recoveryCode = enabled.get("recoveryCodes").get(0).asText();
        assertThat(enabled.get("recoveryCodes")).hasSize(8);

        JsonNode challenge = body(login(user, PASSWORD));
        assertThat(challenge.has("accessToken")).isFalse();
        String mfaToken = challenge.get("mfaToken").asText();
        assertThat(send(get("/api/account"), mfaToken, null).getStatus()).isEqualTo(401);

        MockHttpServletResponse oauth = new MockHttpServletResponse();
        String redirect = authService.completeOAuthLogin(user.getEmail(), "google", new MockHttpServletRequest(), oauth);
        assertThat(redirect).contains("#mfaToken=");
        assertThat(oauth.getCookie("refreshToken")).isNull();

        var good = Map.of("mfaToken", mfaToken, "code", totp(secret));
        assertThat(body(send(post("/api/auth/mfa/challenge"), null, good)).has("accessToken")).isTrue();
        assertThat(send(post("/api/auth/mfa/challenge"), null, Map.of("mfaToken", access, "code", totp(secret))).getStatus()).isEqualTo(401);

        var recovery = Map.of("mfaToken", mfaToken, "code", recoveryCode);
        assertThat(send(post("/api/auth/mfa/recovery-codes/use"), null, recovery).getStatus()).isEqualTo(200);
        assertThat(send(post("/api/auth/mfa/recovery-codes/use"), null, recovery).getStatus()).isEqualTo(401);
    }

    @Test
    void oauthLoginSetsAWorkingSessionWithoutPuttingTokensInTheUrl() throws Exception {
        User user = verifiedUser();
        MockHttpServletResponse res = new MockHttpServletResponse();
        assertThat(authService.completeOAuthLogin(user.getEmail(), "github", new MockHttpServletRequest(), res))
                .endsWith("/oauth2/callback");
        assertThat(refresh(res.getCookie("refreshToken")).getStatus()).isEqualTo(200);
        assertThat(waitForEvent(user, SecurityEventType.LOGIN_SUCCESS).getMetadata()).containsEntry("provider", "github");
    }

    @Test
    void oauthTakeoverOfAnUnverifiedAccountDropsItsPassword() {
        User squatted = user(false);
        oauthUsers.findOrCreate(squatted.getEmail(), "Owner", "g-1", AuthProvider.GOOGLE);
        User owner = users.findById(squatted.getId()).orElseThrow();
        assertThat(owner.getPasswordHash()).isNull();
        assertThat(owner.isEmailVerified()).isTrue();
    }

    @Test
    void logoutRevokesTheAccessTokenImmediately() throws Exception {
        MockHttpServletResponse session = login(verifiedUser(), PASSWORD);
        String access = body(session).get("accessToken").asText();
        assertThat(send(get("/api/account"), access, null).getStatus()).isEqualTo(200);
        send(post("/api/auth/logout").cookie(session.getCookie("refreshToken")), access, null);
        assertThat(send(get("/api/account"), access, null).getStatus()).isEqualTo(401);
    }

    @Test
    void accountChangesPersist() throws Exception {
        User user = verifiedUser();
        MockHttpServletResponse other = login(user, PASSWORD);
        String access = body(login(user, PASSWORD)).get("accessToken").asText();

        send(patch("/api/account"), access, Map.of("fullName", "New Name"));
        assertThat(users.findById(user.getId()).orElseThrow().getFullName()).isEqualTo("New Name");

        JsonNode sessions = body(send(get("/api/account/sessions"), access, null));
        assertThat(sessions).hasSize(2);
        assertThat(java.time.Instant.parse(sessions.get(0).get("createdAt").asText()))
                .isCloseTo(java.time.Instant.now(), org.assertj.core.api.Assertions.within(1, java.time.temporal.ChronoUnit.MINUTES));
        assertThat(sessions.findValuesAsText("current")).containsExactlyInAnyOrder("true", "false");

        send(delete("/api/account/sessions"), access, null);
        assertThat(body(send(get("/api/account/sessions"), access, null))).hasSize(1);
        assertThat(refresh(other.getCookie("refreshToken")).getStatus()).isEqualTo(401);
        // The revoked device trying again is not theft, so the current session must survive it
        assertThat(body(send(get("/api/account/sessions"), access, null))).hasSize(1);

        assertThat(send(delete("/api/account"), access, null).getStatus()).isEqualTo(204);
        assertThat(users.findById(user.getId())).isEmpty();
    }

    @Test
    void clientErrorsAreNotReportedAsServerErrorsOrRedirects() throws Exception {
        assertThat(send(get("/api/account"), null, null).getStatus()).isEqualTo(401);
        assertThat(mvc.perform(post("/api/auth/login").contentType("application/json").content("{")).andReturn().getResponse().getStatus()).isEqualTo(400);
        assertThat(send(get("/api/auth/login"), null, null).getStatus()).isEqualTo(405);
    }

    // ─── helpers ───────────────────────────────────────────────────────────

    private User verifiedUser() { return user(true); }

    private User user(boolean verified) {
        return users.save(User.builder().email(UUID.randomUUID() + "@example.com").fullName("Test User")
                .passwordHash(encoder.encode(PASSWORD)).emailVerified(verified).build());
    }

    private MockHttpServletResponse login(User user, String password) throws Exception {
        return send(post("/api/auth/login"), null, Map.of("email", user.getEmail(), "password", password));
    }

    private MockHttpServletResponse refresh(Cookie cookie) throws Exception {
        return send(post("/api/auth/refresh").cookie(cookie), null, null);
    }

    private int verify(String email, String code) throws Exception {
        return send(post("/api/auth/verify-email"), null, Map.of("email", email, "code", code)).getStatus();
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder req, String token, Object body) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType("application/json").content(json.writeValueAsString(body));
        return mvc.perform(req).andReturn().getResponse();
    }

    private JsonNode body(MockHttpServletResponse res) throws Exception {
        assertThat(res.getStatus()).as(res.getContentAsString()).isEqualTo(200);
        return json.readTree(res.getContentAsString());
    }

    private static String totp(String secret) throws Exception {
        return new DefaultCodeGenerator().generate(secret, System.currentTimeMillis() / 1000 / 30);
    }

    /** The audit log is written asynchronously. */
    private SecurityEvent waitForEvent(User user, SecurityEventType type) throws Exception {
        for (int i = 0; i < 50; i++) {
            List<SecurityEvent> found = events.findAllByUserOrderByCreatedAtDesc(user, org.springframework.data.domain.PageRequest.of(0, 20));
            for (SecurityEvent e : found) if (e.getEventType() == type) return e;
            Thread.sleep(100);
        }
        throw new AssertionError("No " + type + " event was recorded");
    }
}
