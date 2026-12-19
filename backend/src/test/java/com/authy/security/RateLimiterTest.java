package com.authy.security;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimiterTest {

    @Test
    void blocksRequestsAboveWindowAndAllowsAfterExpiry() {
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-19T12:00:00Z"));
        Clock clock = new Clock() {
            @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return now.get(); }
        };
        RateLimiter limiter = new RateLimiter(clock);
        Duration window = Duration.ofMinutes(15);

        assertThat(limiter.allow("login:1.2.3.4", 2, window)).isTrue();
        assertThat(limiter.allow("login:1.2.3.4", 2, window)).isTrue();
        assertThat(limiter.allow("login:1.2.3.4", 2, window)).isFalse();

        now.set(now.get().plus(Duration.ofMinutes(16)));
        assertThat(limiter.allow("login:1.2.3.4", 2, window)).isTrue();
    }
}
