package com.kisansetu.insights;

import static org.assertj.core.api.Assertions.assertThat;

import com.kisansetu.security.PiiHasher;
import com.kisansetu.validation.ClaimRow;
import com.kisansetu.validation.Fields;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ScreeningRowMapperTest {

    private final PiiHasher hasher = new PiiHasher(new byte[32]);

    private ClaimRow row(int rowNo, String... overrides) {
        Map<String, String> v = new HashMap<>();
        v.put(Fields.KCC_ACCOUNT_NO, "MP2025000101");
        v.put(Fields.FULL_NAME, "Ramesh Patel");
        v.put(Fields.AADHAAR, "234123412346");
        v.put(Fields.MOBILE, "9876543210");
        v.put(Fields.BANK_ACCOUNT_NO, "12345678901");
        v.put(Fields.IFSC, "SBIN0001234");
        v.put(Fields.LAND_RECORD_ID, "MP/IND/1234");
        v.put(Fields.DISTRICT, "Indore");
        v.put(Fields.VILLAGE, "Mhow");
        v.put(Fields.CLAIM_TYPE, "IS");
        v.put(Fields.FINANCIAL_YEAR, "2025-2026");
        v.put(Fields.LOAN_AMOUNT, "100000");
        v.put(Fields.CLAIM_AMOUNT, "3000");
        v.put(Fields.AREA_HECTARES, "1.25");
        for (int i = 0; i < overrides.length; i += 2) {
            v.put(overrides[i], overrides[i + 1]);
        }
        return new ClaimRow(rowNo, v);
    }

    private ScreenRow one(ClaimRow row) {
        List<ScreenRow> mapped = ScreeningRowMapper.toScreenRows(List.of(row), hasher);
        assertThat(mapped.size()).isEqualTo(1);
        return mapped.get(0);
    }

    @Test
    void mapsAmountsAndKeepsOnlyDigestsOfIdentifiers() {
        ScreenRow s = one(row(7));
        assertThat(s.rowNo()).isEqualTo(7);
        assertThat(s.loanAmount()).isEqualTo(100000.0);
        assertThat(s.claimAmount()).isEqualTo(3000.0);
        assertThat(s.areaHectares()).isEqualTo(1.25);
        assertThat(s.farmerKey()).isEqualTo(hasher.digest("kcc", "MP2025000101"));
        assertThat(s.mobileHash()).isEqualTo(hasher.digest("mobile", "9876543210"));
        assertThat(s.bankAccountHash()).isEqualTo(hasher.digest("bank", "12345678901"));
        assertThat(s.landHash()).isEqualTo(hasher.digest("land", "indore|MP/IND/1234"));
    }

    @Test
    void noPlainIdentifierAppearsInAnyField() {
        String all = one(row(2)).toString();
        for (String secret : new String[] {"9876543210", "12345678901", "234123412346", "Ramesh", "MP2025000101", "MP/IND/1234"}) {
            assertThat(all.contains(secret)).isFalse();
        }
    }

    @Test
    void sameFarmerGetsTheSameKeyOnEveryRow() {
        List<ScreenRow> mapped = ScreeningRowMapper.toScreenRows(List.of(row(2), row(3, Fields.CLAIM_TYPE, "PRI")), hasher);
        assertThat(mapped.get(0).farmerKey()).isEqualTo(mapped.get(1).farmerKey());
    }

    @Test
    void landDigestSeparatesDistrictsAndIgnoresDistrictCase() {
        assertThat(one(row(2, Fields.DISTRICT, "INDORE")).landHash()).isEqualTo(one(row(2)).landHash());
        assertThat(one(row(2, Fields.DISTRICT, "Dhar")).landHash().equals(one(row(2)).landHash())).isFalse();
    }

    @Test
    void blankIdentifiersBecomeEmptyDigests() {
        ScreenRow s = one(row(2, Fields.MOBILE, "", Fields.BANK_ACCOUNT_NO, "", Fields.LAND_RECORD_ID, ""));
        assertThat(s.mobileHash()).isEqualTo("");
        assertThat(s.bankAccountHash()).isEqualTo("");
        assertThat(s.landHash()).isEqualTo("");
    }

    @Test
    void rowsWithoutAKccAccountAreLeftOut() {
        assertThat(ScreeningRowMapper.toScreenRows(List.of(row(2, Fields.KCC_ACCOUNT_NO, "")), hasher).size()).isEqualTo(0);
    }

    @Test
    void unusableAmountsBecomeNullInsteadOfFailingTheWholeRequest() {
        ScreenRow s = one(row(2, Fields.LOAN_AMOUNT, "-5", Fields.CLAIM_AMOUNT, "abc", Fields.AREA_HECTARES, ""));
        assertThat(s.loanAmount()).isEqualTo(null);
        assertThat(s.claimAmount()).isEqualTo(null);
        assertThat(s.areaHectares()).isEqualTo(null);
        assertThat(ScreeningRowMapper.nonNegative("1e999")).isEqualTo(null);
    }

    @Test
    void oversizedTextIsCutToTheServiceLimits() {
        ScreenRow s = one(row(2, Fields.CLAIM_TYPE, "INTEREST SUBVENTION", Fields.FINANCIAL_YEAR, "2025-2026-2027",
                Fields.IFSC, "SBIN0001234567", Fields.VILLAGE, "v".repeat(300)));
        assertThat(s.claimType().length()).isEqualTo(10);
        assertThat(s.financialYear().length()).isEqualTo(9);
        assertThat(s.ifsc().length()).isEqualTo(11);
        assertThat(s.village().length()).isEqualTo(100);
    }

    @Test
    void missingOptionalPlacesBecomeNull() {
        ScreenRow s = one(row(2, Fields.VILLAGE, "", Fields.DISTRICT, ""));
        assertThat(s.village()).isEqualTo(null);
        assertThat(s.district()).isEqualTo(null);
    }
}
