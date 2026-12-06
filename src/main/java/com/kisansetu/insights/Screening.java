package com.kisansetu.insights;

import java.util.List;

/** Outcome of asking the insights service to screen a file. Screening never blocks an upload. */
public record Screening(String status, List<ScreenWarning> warnings) {

    public static final String OK = "OK";
    public static final String UNAVAILABLE = "UNAVAILABLE";
    public static final String DISABLED = "DISABLED";

    public static Screening ok(List<ScreenWarning> warnings) {
        return new Screening(OK, warnings);
    }

    public static Screening unavailable() {
        return new Screening(UNAVAILABLE, List.of());
    }

    public static Screening disabled() {
        return new Screening(DISABLED, List.of());
    }
}
