package com.kisansetu.insights;

import com.kisansetu.security.PiiHasher;
import com.kisansetu.validation.ClaimRow;
import com.kisansetu.validation.Fields;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Turns validated rows into what the insights service may see. No name, Aadhaar, mobile or account number leaves
 * this process, only keyed digests. The service rejects a whole request if one field is out of shape, so values
 * are cut down or dropped here instead (rows already carry their own validation errors).
 */
public final class ScreeningRowMapper {

    private ScreeningRowMapper() {
    }

    public static List<ScreenRow> toScreenRows(List<ClaimRow> rows, PiiHasher hasher) {
        List<ScreenRow> out = new ArrayList<>();
        for (ClaimRow row : rows) {
            String kcc = row.get(Fields.KCC_ACCOUNT_NO);
            if (kcc.isBlank()) {
                continue; // without an account number there is no farmer to group by
            }
            String district = row.get(Fields.DISTRICT);
            String landId = row.get(Fields.LAND_RECORD_ID);
            out.add(new ScreenRow(
                    row.rowNo(),
                    hasher.digest("kcc", kcc),
                    digestOrEmpty(hasher, "mobile", row.get(Fields.MOBILE)),
                    digestOrEmpty(hasher, "bank", row.get(Fields.BANK_ACCOUNT_NO)),
                    landId.isBlank() ? "" : hasher.digest("land", district.toLowerCase(Locale.ROOT) + "|" + landId),
                    cut(row.get(Fields.IFSC), 11),
                    cut(row.get(Fields.CLAIM_TYPE), 10),
                    cut(row.get(Fields.FINANCIAL_YEAR), 9),
                    nonNegative(row.get(Fields.LOAN_AMOUNT)),
                    nonNegative(row.get(Fields.CLAIM_AMOUNT)),
                    nonNegative(row.get(Fields.AREA_HECTARES)),
                    blankToNull(cut(row.get(Fields.VILLAGE), 100)),
                    blankToNull(cut(district, 100))));
        }
        return out;
    }

    private static String digestOrEmpty(PiiHasher hasher, String domain, String value) {
        return value.isBlank() ? "" : hasher.digest(domain, value);
    }

    private static String cut(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max);
    }

    private static String blankToNull(String text) {
        return text.isBlank() ? null : text;
    }

    /** A usable amount, or null for blank, non-numeric, negative or absurdly large values. */
    static Double nonNegative(String text) {
        if (text.isBlank()) {
            return null;
        }
        try {
            BigDecimal value = new BigDecimal(text);
            double number = value.doubleValue();
            return value.signum() < 0 || Double.isInfinite(number) || Double.isNaN(number) ? null : number;
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
