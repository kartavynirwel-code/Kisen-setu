package com.kisansetu.insights;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Calls the Python insights service. Both calls carry the shared service token. Screening is best-effort: if the
 * service is off, slow or failing, the upload carries on without warnings. Analytics has nothing to fall back on,
 * so it reports the service as unavailable instead.
 */
@Component
public class InsightsClient {

    private static final Logger log = LoggerFactory.getLogger(InsightsClient.class);

    /** Null when the service is not configured (INSIGHTS_URL / INSIGHTS_TOKEN empty). */
    private final RestClient http;

    @Autowired
    public InsightsClient(@Value("${app.insights.url:}") String url, @Value("${app.insights.token:}") String token,
                          @Value("${app.insights.timeout-seconds:10}") long timeoutSeconds) {
        if (url.isBlank() || token.isBlank()) {
            this.http = null;
            return;
        }
        JdkClientHttpRequestFactory factory =
                new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.http = RestClient.builder().baseUrl(url).requestFactory(factory)
                .defaultHeader("X-Service-Token", token).build();
    }

    /** For tests: use a client that is already set up (for example bound to a mock server). */
    InsightsClient(RestClient http) {
        this.http = http;
    }

    public boolean enabled() {
        return http != null;
    }

    public Screening screen(List<ScreenRow> rows) {
        if (http == null) {
            return Screening.disabled();
        }
        if (rows.isEmpty()) {
            return Screening.ok(List.of());
        }
        try {
            ScreenResponse response = http.post().uri("/v1/screen").contentType(MediaType.APPLICATION_JSON)
                    .body(new ScreenRequest(rows)).retrieve().body(ScreenResponse.class);
            if (response == null) {
                return Screening.unavailable();
            }
            return Screening.ok(response.warnings() == null ? List.of() : response.warnings());
        } catch (RuntimeException e) {
            log.warn("Pattern screening unavailable ({})", e.getClass().getSimpleName()); // never log the body
            return Screening.unavailable();
        }
    }

    public JsonNode analytics(AnalyticsRequest request) {
        if (http == null) {
            throw new InsightsUnavailableException();
        }
        try {
            JsonNode result = http.post().uri("/v1/analytics").contentType(MediaType.APPLICATION_JSON)
                    .body(request).retrieve().body(JsonNode.class);
            if (result == null || !result.isObject()) {
                throw new InsightsUnavailableException();
            }
            return result;
        } catch (InsightsUnavailableException e) {
            throw e;
        } catch (RuntimeException e) {
            log.warn("Analytics unavailable ({})", e.getClass().getSimpleName());
            throw new InsightsUnavailableException();
        }
    }
}
