package com.authy.security;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory sliding-window rate limiter keyed by endpoint + IP or identifier.
 * shortcut: counts are per instance, move to Redis before running more than one replica.
 */
@Component
public class RateLimiter {

    private final ConcurrentHashMap<String, Deque<Long>> buckets = new ConcurrentHashMap<>();
    private final Clock clock;

    public RateLimiter() {
        this(Clock.systemUTC());
    }

    public RateLimiter(Clock clock) {
        this.clock = clock;
    }

    public boolean allow(String key, int maxRequests, Duration window) {
        long now = clock.millis();
        long cutoff = now - window.toMillis();
        boolean[] allowed = {false};
        buckets.compute(key, (k, existing) -> {
            Deque<Long> timestamps = existing == null ? new ArrayDeque<>() : existing;
            while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() < maxRequests) {
                timestamps.addLast(now);
                allowed[0] = true;
            }
            return timestamps;
        });
        return allowed[0];
    }

    /** Drops idle keys so the map cannot grow forever. An hour is longer than any window in use. */
    @Scheduled(fixedDelay = 3_600_000)
    void evictIdle() {
        long cutoff = clock.millis() - Duration.ofHours(1).toMillis();
        for (String key : buckets.keySet()) {
            buckets.computeIfPresent(key, (k, t) -> t.isEmpty() || t.peekLast() <= cutoff ? null : t);
        }
    }
}
