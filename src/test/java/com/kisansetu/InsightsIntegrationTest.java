package com.kisansetu;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * The whole Spring path with the Python service replaced by a small HTTP server that checks the service token,
 * records what it was sent, and answers with the contract files.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfig.class)
@ActiveProfiles("test")
class InsightsIntegrationTest extends AbstractApiTest {

    private static final String SERVICE_TOKEN = "stub-service-token-0123456789abcdef";
    private static final AtomicReference<String> SCREEN_BODY = new AtomicReference<>();
    private static final AtomicReference<String> ANALYTICS_BODY = new AtomicReference<>();
    private static final HttpServer STUB = startStub();

    private static HttpServer startStub() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/v1/screen", ex -> answer(ex, "screen-response", SCREEN_BODY));
            server.createContext("/v1/analytics", ex -> answer(ex, "analytics-response", ANALYTICS_BODY));
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void answer(HttpExchange ex, String fixture, AtomicReference<String> sink) throws IOException {
        try (ex) {
            if (!SERVICE_TOKEN.equals(ex.getRequestHeaders().getFirst("X-Service-Token"))) {
                ex.sendResponseHeaders(401, -1);
                return;
            }
            sink.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] body = Files.readAllBytes(Path.of("insights", "contracts", fixture + ".json"));
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            ex.getResponseBody().write(body);
        }
    }

    @DynamicPropertySource
    static void insightsProperties(DynamicPropertyRegistry registry) {
        registry.add("app.insights.url", () -> "http://127.0.0.1:" + STUB.getAddress().getPort());
        registry.add("app.insights.token", () -> SERVICE_TOKEN);
    }

    @AfterAll
    static void stopStub() {
        STUB.stop(0);
    }

    private MockMultipartFile sample() throws Exception {
        return new MockMultipartFile("file", "sample_claims.csv", "text/csv",
                new ClassPathResource("sample_claims.csv").getContentAsByteArray());
    }

    @Test
    void warningsAreStoredNextToErrorsAndNothingPersonalIsSent() throws Exception {
        String auth = bearer(adminToken());
        String created = mockMvc.perform(multipart("/api/batches").file(sample()).param("dryRun", "true")
                        .header("Authorization", auth))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.screening").value("OK"))
                .andExpect(jsonPath("$.warnings").value(8))
                .andExpect(jsonPath("$.errorRows").value(15)) // warnings never change the error count
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();

        mockMvc.perform(get("/api/batches/" + id + "/errors").header("Authorization", auth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.severity == 'WARNING')]", hasSize(8)))
                .andExpect(jsonPath("$[?(@.severity == 'ERROR')]", hasSize(15)));

        // data minimisation: no Aadhaar number from the file appears in what was sent to the service
        String sent = SCREEN_BODY.get();
        assertThat(sent).contains("\"rows\"");
        for (String line : new String(new ClassPathResource("sample_claims.csv").getContentAsByteArray(),
                StandardCharsets.UTF_8).split("\n")) {
            String aadhaar = line.split(",")[5].replace(" ", "");
            if (aadhaar.matches("\\d{12}")) {
                assertThat(sent.contains(aadhaar)).isFalse();
            }
        }
        JsonNode firstRow = new ObjectMapper().readTree(sent).get("rows").get(0);
        assertThat(firstRow.fieldNames().hasNext()).isTrue();
        Set<String> names = new java.util.TreeSet<>();
        firstRow.fieldNames().forEachRemaining(names::add);
        assertThat(names.contains("aadhaar")).isFalse();
        assertThat(names.contains("fullName")).isFalse();
        assertThat(names.contains("mobile")).isFalse();
    }

    @Test
    void warningsDoNotStopValidRowsFromBeingSaved() throws Exception {
        mockMvc.perform(multipart("/api/batches").file(sample()).header("Authorization", bearer(adminToken())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.validRows").value(85))
                .andExpect(jsonPath("$.warnings").value(8));
        Integer claims = jdbc.queryForObject("SELECT COUNT(*) FROM claim", Integer.class);
        assertThat(claims).isEqualTo(85);
    }

    @Test
    void analyticsGoesThroughTheServiceWithoutPersonalDataAndAddsTheTotal() throws Exception {
        String auth = bearer(adminToken());
        mockMvc.perform(multipart("/api/batches").file(sample()).header("Authorization", auth)).andExpect(status().isCreated());

        mockMvc.perform(get("/api/analytics").header("Authorization", auth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totals.approved").value(2))
                .andExpect(jsonPath("$.totalClaims").value(85));

        JsonNode request = new ObjectMapper().readTree(ANALYTICS_BODY.get());
        assertThat(request.get("claims").size()).isEqualTo(85);
        Set<String> names = new java.util.TreeSet<>();
        request.get("claims").get(0).fieldNames().forEachRemaining(names::add);
        assertThat(names).isEqualTo(Set.of("claimType", "financialYear", "status", "loanAmount", "claimAmount",
                "createdAt", "updatedAt"));
        assertThat(request.get("errorCounts").size() > 0).isTrue();
    }

    @Test
    void analyticsNeedsLoginButNotAdminRights() throws Exception {
        mockMvc.perform(get("/api/analytics")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/users").header("Authorization", bearer(adminToken()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"viewer1\",\"password\":\"viewer-password-12\",\"role\":\"CSC_OPERATOR\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/analytics").header("Authorization", bearer(login("viewer1", "viewer-password-12"))))
                .andExpect(status().isOk());
    }
}
