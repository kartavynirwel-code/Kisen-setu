package com.kisansetu.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class PiiHasherTest {

    private static byte[] key() {
        byte[] key = new byte[32];
        for (int i = 0; i < key.length; i++) {
            key[i] = (byte) i;
        }
        return key;
    }

    private final PiiHasher hasher = new PiiHasher(key());

    /** Expected values were computed independently with Python's hmac module. */
    @Test
    void matchesPythonHmacSha256() {
        assertThat(hasher.digest("mobile", "9876543210"))
                .isEqualTo("a07c530b5c681e28e82eff2d0f0369e8a74d27d0ff4776f69b3772e3940ad345");
        assertThat(hasher.digest("kcc", "MP2025000101"))
                .isEqualTo("20926dae710548f2f18c70a9abf15543eac95ddcb7031b191b9076f658f37fdc");
        assertThat(hasher.digest("land", "indore|MP/IND/1234"))
                .isEqualTo("6148e9321ca5950ac9dfc99ab60e2e371fc76830e8222436e9bedba07237d823");
        assertThat(hasher.digest("bank", "12345678901"))
                .isEqualTo("ad26cbeab9489529c1ab55e2b82cc2a1d64d26cc8ea618a88fddf89863af2942");
    }

    @Test
    void domainsAreSeparatedAndDomainCaseIsIgnored() {
        assertThat(hasher.digest("mobile", "123").equals(hasher.digest("bank", "123"))).isFalse();
        assertThat(hasher.digest("MOBILE", "123")).isEqualTo(hasher.digest("mobile", "123"));
    }

    @Test
    void outputLooksLikeWhatThePythonServiceExpects() {
        assertThat(hasher.digest("kcc", "x").matches("[0-9a-f]{64}")).isTrue();
    }

    @Test
    void rejectsShortKey() {
        assertThatThrownBy(() -> new PiiHasher(new byte[16])).isInstanceOf(IllegalArgumentException.class);
    }
}
