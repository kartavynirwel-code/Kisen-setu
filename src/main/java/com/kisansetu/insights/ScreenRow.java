package com.kisansetu.insights;

/** One row as the insights service sees it: digests and amounts only. JSON field names match the Python models. */
public record ScreenRow(int rowNo, String farmerKey, String mobileHash, String bankAccountHash, String landHash,
                        String ifsc, String claimType, String financialYear, Double loanAmount, Double claimAmount,
                        Double areaHectares, String village, String district) {
}
