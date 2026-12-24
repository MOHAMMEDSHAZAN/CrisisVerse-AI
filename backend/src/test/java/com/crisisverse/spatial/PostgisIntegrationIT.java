package com.crisisverse.spatial;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("postgis-test")
@Testcontainers
class PostgisIntegrationIT {

    @Container
    static final PostgreSQLContainer<?> POSTGIS = new PostgreSQLContainer<>(
            DockerImageName.parse("postgis/postgis:16-3.4-alpine").asCompatibleSubstituteFor("postgres"))
            .withDatabaseName("crisisverse_postgis_test")
            .withUsername("crisisverse_test")
            .withPassword("crisisverse_test_pw");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGIS::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGIS::getUsername);
        registry.add("spring.datasource.password", POSTGIS::getPassword);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void postgisSpatialQueriesRoutingImpactAndBenchmark() throws Exception {
        assertThat(POSTGIS.isRunning()).isTrue();

        // 1. Verify actual PostGIS extension version
        String postgisVersion = jdbcTemplate.queryForObject("SELECT PostGIS_Full_Version()", String.class);
        assertThat(postgisVersion).isNotBlank().containsIgnoringCase("POSTGIS");
        System.out.println("POSTGIS_VERSION=" + postgisVersion);

        // 2. Public capabilities endpoint
        mockMvc.perform(get("/api/v1/spatial/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.postgisAvailable").value(true))
                .andExpect(jsonPath("$.postgisVersion").isNotEmpty());

        // 3. Register synthetic test user
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String regBody = objectMapper.writeValueAsString(Map.of(
                "username", "gis_" + suffix,
                "email", "gis_" + suffix + "@example.test",
                "displayName", "PostGIS Tester",
                "password", "Phase6C_PostGIS!123"));
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("accessToken").asText();

        // 4. Datasets & Regions
        mockMvc.perform(get("/api/v1/spatial/datasets")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("synth-city-v1"))
                .andExpect(jsonPath("$[0].synthetic").value(true));

        mockMvc.perform(get("/api/v1/spatial/regions/reg-west")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("reg-west"))
                .andExpect(jsonPath("$.areaSqMeters").value(org.hamcrest.Matchers.greaterThan(0.0)));

        // 5. GeoJSON FeatureCollection
        mockMvc.perform(get("/api/v1/spatial/facilities")
                        .header("Authorization", "Bearer " + token)
                        .param("datasetId", "synth-city-v1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("FeatureCollection"))
                .andExpect(jsonPath("$.features.length()").value(5));

        // 6. Nearby facilities (ST_DWithin + ST_Distance)
        mockMvc.perform(get("/api/v1/spatial/facilities/nearby")
                        .header("Authorization", "Bearer " + token)
                        .param("datasetId", "synth-city-v1")
                        .param("lon", "77.59")
                        .param("lat", "12.97")
                        .param("radiusMeters", "2500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));

        // 7. Distance calculation
        mockMvc.perform(post("/api/v1/spatial/distance")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fromLon", 77.58,
                                "fromLat", 12.96,
                                "toLon", 77.60,
                                "toLat", 12.98))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.distanceMeters").value(org.hamcrest.Matchers.greaterThan(2000.0)));

        // 8. Disaster zone impact (ST_Intersects)
        MvcResult impactRes = mockMvc.perform(post("/api/v1/spatial/disaster-impact")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "datasetId", "synth-city-v1",
                                "disasterZoneId", "zone-flood-1",
                                "closeIntersectingRoads", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.affectedFacilityIds.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.affectedRoadSegmentIds.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andReturn();
        JsonNode impactJson = objectMapper.readTree(impactRes.getResponse().getContentAsString());
        assertThat(impactJson.get("affectedFacilityIds").toString()).contains("fac-resc-1");

        // 9. Spatial routing (Dijkstra & A* avoiding zone-flood-1)
        for (String algo : List.of("DIJKSTRA", "ASTAR")) {
            mockMvc.perform(post("/api/v1/spatial/route")
                            .header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "datasetId", "synth-city-v1",
                                    "fromNodeId", "SN_0_0",
                                    "toNodeId", "SN_2_2",
                                    "algorithm", algo,
                                    "disasterZoneId", "zone-flood-1",
                                    "optimizeByTravelCost", true))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.reachable").value(true))
                    .andExpect(jsonPath("$.nodeIds[0]").value("SN_0_0"));
        }

        // 10. Validation rejections (out-of-bounds bbox & invalid GeoJSON)
        mockMvc.perform(get("/api/v1/spatial/roads/nodes")
                        .header("Authorization", "Bearer " + token)
                        .param("minLon", "200.0")
                        .param("minLat", "12.96")
                        .param("maxLon", "201.0")
                        .param("maxLat", "12.98"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/spatial/intersections")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "datasetId", "synth-city-v1",
                                "polygonGeoJson", "{\"type\":\"Point\",\"coordinates\":[77.59,12.97]}"))))
                .andExpect(status().isBadRequest());

        // 11. Synthetic 1,000-facility GiST index EXPLAIN & latency benchmark
        for (int i = 0; i < 1000; i++) {
            double lon = 77.58 + (i % 40) * 0.0007;
            double lat = 12.96 + (i / 40) * 0.0010;
            jdbcTemplate.update(
                    "INSERT INTO spatial_facilities (id, dataset_id, facility_name, facility_type, simulated_capacity, available, geom) "
                            + "VALUES (?, 'synth-city-v1', ?, 'SHELTER', 100, TRUE, ST_SetSRID(ST_MakePoint(?, ?), 4326))",
                    "bench-fac-" + i,
                    "Bench Shelter " + i,
                    lon,
                    lat);
        }
        jdbcTemplate.execute("ANALYZE spatial_facilities");

        List<String> explainLines = jdbcTemplate.queryForList(
                "EXPLAIN SELECT id FROM spatial_facilities "
                        + "WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(77.59, 12.97), 4326)::geography, 1000.0)",
                String.class);
        String explainText = String.join("\n", explainLines);
        System.out.println("POSTGIS_EXPLAIN=\n" + explainText);
        assertThat(explainText).containsIgnoringCase("idx_spatial_facilities_geog");

        String benchSql = "SELECT id, ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(77.59, 12.97), 4326)::geography) AS dist "
                + "FROM spatial_facilities "
                + "WHERE dataset_id = 'synth-city-v1' "
                + "AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(77.59, 12.97), 4326)::geography, 1500.0) "
                + "ORDER BY dist ASC LIMIT 10";

        for (int w = 0; w < 3; w++) {
            jdbcTemplate.queryForList(benchSql);
        }
        List<Double> latenciesMs = new ArrayList<>();
        for (int run = 0; run < 10; run++) {
            long start = System.nanoTime();
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(benchSql);
            long elapsedNs = System.nanoTime() - start;
            assertThat(rows).hasSize(10);
            latenciesMs.add(elapsedNs / 1_000_000.0);
        }
        Collections.sort(latenciesMs);
        double medianMs = latenciesMs.get(latenciesMs.size() / 2);
        double p95Ms = latenciesMs.get((int) Math.ceil(latenciesMs.size() * 0.95) - 1);
        System.out.printf("POSTGIS_BENCHMARK_1000_FACILITIES: median_ms=%.3f p95_ms=%.3f%n", medianMs, p95Ms);
    }
}
