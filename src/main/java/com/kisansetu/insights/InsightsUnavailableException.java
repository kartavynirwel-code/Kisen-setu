package com.kisansetu.insights;

public class InsightsUnavailableException extends RuntimeException {

    public InsightsUnavailableException() {
        super("The insights service is not available");
    }
}
