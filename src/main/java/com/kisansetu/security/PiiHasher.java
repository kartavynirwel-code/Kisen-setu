package com.kisansetu.security;

import java.util.Locale;

/**
 * Keyed, domain-separated digests of identifiers that are shared with the insights service. The service can tell
 * "same value" from "different value" but cannot recover the value, and without the key it cannot guess it either.
 */
public final class PiiHasher {

    private final byte[] key;

    public PiiHasher(byte[] key) {
        if (key.length < 32) {
            throw new IllegalArgumentException("HMAC key must be at least 32 bytes");
        }
        this.key = key.clone();
    }

    /** HMAC-SHA256 (lower-case hex) of "domain:value", so a mobile number and an account number never collide. */
    public String digest(String domain, String value) {
        return Hmac.sha256Hex(key, domain.toLowerCase(Locale.ROOT) + ":" + value);
    }
}
