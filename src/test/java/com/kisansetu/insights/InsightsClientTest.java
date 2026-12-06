package com.kisansetu.insights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class InsightsClientTest {

    private static String fixture(String name) throws IOException {
        return Files.readString(Path.of("insights", "contracts", name + ".json"));
    }

    private static final ScreenRow ROW = new ScreenRow(2, "a".repeat(64), "", "", "", "SBIN0001234", "IS", "2025-2026",
            100000.0, 3000.0, 2.0, "Mhow", "Indore");

    private RestClient.Builder builder() {
        return RestClient.builder().baseUrl("http://insights");
    }

    @Test
    void notConfiguredMeansDisabledAndAnalyticsIsUnavailable() {
        InsightsClient client = new InsightsClient("", "", 5);
        assertThat(client.enabled()).isFalse();
        assertThat(client.screen(List.of(ROW)).status()).isEqualTo(Screening.DISABLED);
        assertThatThrownBy(() -> client.analytics(new AnalyticsRequest(List.of(), List.of(), null)))
                .isInstanceOf(InsightsUnavailableException.class);
    }

    @Test
    void screenSendsJsonAndParsesTheWarnings() throws IOException {
        RestClient.Builder builder = builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://insights/v1/screen")).andExpect(method(HttpMethod.POST))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.rows[0].rowNo").value(2))
                .andExpect(jsonPath("$.rows[0].farmerKey").value("a".repeat(64)))
                .andRespond(withSuccess(fixture("screen-response"), MediaType.APPLICATION_JSON));

        Screening result = new InsightsClient(builder.build()).screen(List.of(ROW));

        assertThat(result.status()).isEqualTo(Screening.OK);
        assertThat(result.warnings().size()).isEqualTo(8);
        assertThat(result.warnings().get(0).code()).isEqualTo("SHARED_MOBILE");
        server.verify();
    }

    @Test
    void aFailingServiceNeverBreaksScreening() {
        RestClient.Builder builder = builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://insights/v1/screen")).andRespond(withServerError());

        Screening result = new InsightsClient(builder.build()).screen(List.of(ROW));

        assertThat(result.status()).isEqualTo(Screening.UNAVAILABLE);
        assertThat(result.warnings().isEmpty()).isTrue();
    }

    @Test
    void anEmptyFileIsNotSentAtAll() {
        RestClient.Builder builder = builder();
        MockRestServiceServer.bindTo(builder).build(); // no expectations: any call would fail the test
        assertThat(new InsightsClient(builder.build()).screen(List.of()).status()).isEqualTo(Screening.OK);
    }

    @Test
    void analyticsReturnsTheJsonAndReportsFailureAsUnavailable() throws IOException {
        RestClient.Builder ok = builder();
        MockRestServiceServer.bindTo(ok).build().expect(requestTo("http://insights/v1/analytics"))
                .andRespond(withSuccess(fixture("analytics-response"), MediaType.APPLICATION_JSON));
        assertThat(new InsightsClient(ok.build()).analytics(new AnalyticsRequest(List.of(), List.of(), null))
                .get("totals").get("claims").asInt()).isEqualTo(5);

        RestClient.Builder failing = builder();
        MockRestServiceServer.bindTo(failing).build().expect(requestTo("http://insights/v1/analytics"))
                .andRespond(withServerError());
        InsightsClient broken = new InsightsClient(failing.build());
        assertThatThrownBy(() -> broken.analytics(new AnalyticsRequest(List.of(), List.of(), null)))
                .isInstanceOf(InsightsUnavailableException.class);
    }
}
