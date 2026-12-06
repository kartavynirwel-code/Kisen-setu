package com.kisansetu.insights;

import java.util.List;

public record AnalyticsRequest(List<AnalyticsClaim> claims, List<ErrorCount> errorCounts, String asOf) {
}
