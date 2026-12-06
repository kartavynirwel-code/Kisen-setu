package com.kisansetu.insights;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

/**
 * The Python service's tests check the same files in insights/contracts/. If a field is renamed on one side only,
 * a test on the other side fails.
 */
class InsightsContractTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private JsonNode fixture(String name) throws IOException {
        return mapper.readTree(Files.readString(Path.of("insights", "contracts", name + ".json")));
    }

    /** Java records to JSON and back, compared as JSON trees (numbers read the same way on both sides). */
    private <T> JsonNode roundTrip(JsonNode original, Class<T> type) throws IOException {
        T parsed = mapper.treeToValue(original, type);
        return mapper.readTree(mapper.writeValueAsString(parsed));
    }

    @Test
    void screenRequestFixtureMatchesTheJavaRecords() throws IOException {
        JsonNode original = fixture("screen-request");
        assertThat(roundTrip(original, ScreenRequest.class)).isEqualTo(original);
    }

    @Test
    void screenResponseFixtureMatchesTheJavaRecords() throws IOException {
        JsonNode original = fixture("screen-response");
        assertThat(roundTrip(original, ScreenResponse.class)).isEqualTo(original);
    }

    @Test
    void analyticsRequestFixtureMatchesTheJavaRecords() throws IOException {
        JsonNode original = fixture("analytics-request");
        assertThat(roundTrip(original, AnalyticsRequest.class)).isEqualTo(original);
    }

    @Test
    void analyticsResponseIsPassedThroughAsJson() throws IOException {
        JsonNode response = fixture("analytics-response");
        assertThat(response.get("totals").get("approved").asInt()).isEqualTo(2);
        assertThat(response.get("pendingAgeing").size()).isEqualTo(4);
    }
}
