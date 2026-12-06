package com.kisansetu.insights;

import com.kisansetu.domain.enums.ClaimStatus;
import com.kisansetu.domain.enums.ClaimType;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Result row of the repository query that feeds analytics. */
public record ClaimFact(ClaimType claimType, String financialYear, ClaimStatus status, BigDecimal loanAmount,
                        BigDecimal claimAmount, LocalDateTime createdAt, LocalDateTime updatedAt) {
}
