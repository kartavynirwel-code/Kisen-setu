package com.kisansetu.insights;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.kisansetu.repository.ClaimRepository;
import com.kisansetu.repository.ValidationErrorRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/**
 * Collects the numbers analytics needs and lets the Python service compute the figures. Not one transaction on
 * purpose: no database connection is held while waiting for the other service.
 */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    static final int MAX_CLAIMS = 20_000;

    private final ClaimRepository claims;
    private final ValidationErrorRepository validationErrors;
    private final InsightsClient client;
    private final Clock clock;

    public JsonNode overview() {
        List<AnalyticsClaim> facts = claims
                .facts(PageRequest.of(0, MAX_CLAIMS, Sort.by(Sort.Direction.DESC, "id"))).stream()
                .map(f -> new AnalyticsClaim(f.claimType().name(), f.financialYear(), f.status().name(),
                        f.loanAmount(), f.claimAmount(), f.createdAt().toString(), f.updatedAt().toString()))
                .toList();
        List<ErrorCount> errors = validationErrors.errorCounts().stream()
                .map(row -> new ErrorCount((String) row[0], ((Number) row[1]).longValue())).toList();

        JsonNode result = client.analytics(new AnalyticsRequest(facts, errors, LocalDateTime.now(clock).toString()));
        // lets the page say "based on the newest 20000 of N claims" when there are more than the cap
        ((ObjectNode) result).put("totalClaims", claims.count());
        return result;
    }
}
