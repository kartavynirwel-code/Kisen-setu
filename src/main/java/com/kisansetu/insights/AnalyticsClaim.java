package com.kisansetu.insights;

import java.math.BigDecimal;

/** One claim as analytics sees it: amounts, status and dates. No farmer, no identifiers. */
public record AnalyticsClaim(String claimType, String financialYear, String status, BigDecimal loanAmount,
                             BigDecimal claimAmount, String createdAt, String updatedAt) {
}
