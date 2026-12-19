package com.authy.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;

/**
 * Checks passwords against HaveIBeenPwned using k-anonymity (only the first 5
 * chars of the SHA-1 hash are sent). Fails open on network errors so external
 * outages never block registration or password resets.
 */
@Service
public class PasswordBreachService {

    private static final Logger log = LoggerFactory.getLogger(PasswordBreachService.class);

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    @Value("${app.security.password-breach-check:true}")
    private boolean enabled;

    public boolean isBreached(String password) {
        if (!enabled || password == null || password.isBlank()) return false;
        try {
            String sha1 = sha1Hex(password).toUpperCase();
            String prefix = sha1.substring(0, 5);
            String suffix = sha1.substring(5);

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.pwnedpasswords.com/range/" + prefix))
                    .timeout(Duration.ofSeconds(3))
                    .header("Add-Padding", "true")
                    .GET()
                    .build();

            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) return false;

            for (String line : res.body().split("\\R")) {
                int colon = line.indexOf(':');
                if (colon > 0 && line.substring(0, colon).trim().equalsIgnoreCase(suffix)) {
                    int count = Integer.parseInt(line.substring(colon + 1).trim());
                    return count > 0;
                }
            }
            return false;
        } catch (Exception e) {
            log.debug("HIBP breach check skipped (network/timeout): {}", e.getMessage());
            return false;
        }
    }

    private static String sha1Hex(String input) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        byte[] bytes = md.digest(input.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format("%02x", b));
        return sb.toString();
    }
}
