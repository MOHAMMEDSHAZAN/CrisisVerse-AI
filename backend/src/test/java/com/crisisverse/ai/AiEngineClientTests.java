package com.crisisverse.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.crisisverse.ai.AiBridgeDtos.AiRecommendationResponse;
import com.crisisverse.ai.AiBridgeDtos.CandidateActionV1;
import com.crisisverse.ai.AiBridgeDtos.HazardStateV1;
import com.crisisverse.ai.AiBridgeDtos.ObservationStateV1;
import com.crisisverse.ai.AiBridgeDtos.ShelterStateV1;
import com.crisisverse.ai.AiBridgeDtos.UnitStateV1;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class AiEngineClientTests {

    private static ObservationStateV1 sampleObservation() {
        return new ObservationStateV1(
                "1.0",
                "operation-rising-waters",
                42,
                1337L,
                List.of(new UnitStateV1("unit-1", "RESCUE_BOAT", "IDLE", 10.0, 20.0, 0.9)),
                List.of(new HazardStateV1("haz-1", "FLOOD", 0.85, 25.0, 35.0, 60)),
                List.of(new ShelterStateV1("sh-1", 120, 80.0, 90.0)),
                List.of(
                        new CandidateActionV1("act-hold", "HOLD", "unit-1", "unit-1", true),
                        new CandidateActionV1("act-dispatch", "DISPATCH_UNIT", "unit-1", "haz-1", true)));
    }

    @Test
    void returnsJavaHeuristicFallbackWhenDisabled() {
        AiEngineProperties props = new AiEngineProperties(false, "http://localhost:8090", 250, 3, 15000);
        AiEngineClientService service = new AiEngineClientService(props, new ObjectMapper());

        AiRecommendationResponse res = service.recommendAction(sampleObservation(), "corr-disabled");
        assertEquals("JAVA_HEURISTIC_FALLBACK", res.source());
        assertTrue(res.fallbackUsed());
        assertEquals("DISABLED", res.circuitState());
        assertEquals("HEURISTIC_BASELINE", res.recommendationType());
        assertFalse(res.isTrainedModel());
        assertEquals("act-dispatch", res.actionId());
        assertEquals("corr-disabled", res.correlationId());
    }

    @Test
    void callsPythonAiEngineAndPropagatesCorrelationId() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/api/v1/actions/recommend", exchange -> {
                String corr = exchange.getRequestHeaders().getFirst("X-Correlation-Id");
                String json = """
                        {
                          "modelId": "heuristic-urgency-dispatch-v1",
                          "modelVersion": "1.0.0",
                          "recommendationType": "HEURISTIC_BASELINE",
                          "isTrainedModel": false,
                          "actionId": "act-dispatch",
                          "actionType": "DISPATCH_UNIT",
                          "unitId": "unit-1",
                          "targetId": "haz-1",
                          "confidence": 0.91,
                          "expectedRewardDelta": 4.2,
                          "inferenceMs": 1.4,
                          "explanation": "Urgency score highest for haz-1.",
                          "correlationId": "%s"
                        }
                        """.formatted(corr);
                byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            });
            server.start();

            String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
            AiEngineProperties props = new AiEngineProperties(true, baseUrl, 500, 2, 1000);
            AiEngineClientService service = new AiEngineClientService(props, new ObjectMapper());

            AiRecommendationResponse res = service.recommendAction(sampleObservation(), "corr-py-1");
            assertEquals("PYTHON_AI_ENGINE", res.source());
            assertFalse(res.fallbackUsed());
            assertEquals("CLOSED", res.circuitState());
            assertEquals("heuristic-urgency-dispatch-v1", res.modelId());
            assertEquals("corr-py-1", res.correlationId());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void opensCircuitOnFailuresAndRecoversAfterCooldown() throws Exception {
        AtomicInteger calls = new AtomicInteger(0);
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/api/v1/actions/recommend", exchange -> {
                int count = calls.incrementAndGet();
                if (count <= 2) {
                    exchange.sendResponseHeaders(503, -1);
                    exchange.close();
                    return;
                }
                String json = """
                        {
                          "modelId": "heuristic-urgency-dispatch-v1",
                          "modelVersion": "1.0.0",
                          "recommendationType": "HEURISTIC_BASELINE",
                          "isTrainedModel": false,
                          "actionId": "act-dispatch",
                          "actionType": "DISPATCH_UNIT",
                          "unitId": "unit-1",
                          "targetId": "haz-1",
                          "confidence": 0.88,
                          "expectedRewardDelta": 3.5,
                          "inferenceMs": 1.1,
                          "explanation": "Recovered.",
                          "correlationId": "corr-recover"
                        }
                        """;
                byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            });
            server.start();

            String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
            AiEngineProperties props = new AiEngineProperties(true, baseUrl, 500, 2, 550);
            AiEngineClientService service = new AiEngineClientService(props, new ObjectMapper());

            AiRecommendationResponse first = service.recommendAction(sampleObservation(), "corr-1");
            assertTrue(first.fallbackUsed());
            assertEquals("CLOSED", first.circuitState());

            AiRecommendationResponse second = service.recommendAction(sampleObservation(), "corr-2");
            assertTrue(second.fallbackUsed());
            assertEquals("OPEN", second.circuitState());

            // Third call while OPEN must short-circuit without calling remote
            AiRecommendationResponse third = service.recommendAction(sampleObservation(), "corr-3");
            assertTrue(third.fallbackUsed());
            assertEquals("OPEN", third.circuitState());
            assertEquals(2, calls.get());

            Thread.sleep(620);

            AiRecommendationResponse recovered = service.recommendAction(sampleObservation(), "corr-recover");
            assertFalse(recovered.fallbackUsed());
            assertEquals("PYTHON_AI_ENGINE", recovered.source());
            assertEquals("CLOSED", recovered.circuitState());
            assertEquals(3, calls.get());
        } finally {
            server.stop(0);
        }
    }
}
