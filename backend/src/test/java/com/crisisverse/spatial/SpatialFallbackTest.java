package com.crisisverse.spatial;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.crisisverse.common.ApiException;
import com.crisisverse.spatial.validation.SpatialValidation;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SpatialFallbackTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void h2ModeReportsSpatialUnavailableAndRejectsUnauthenticatedQueries() throws Exception {
        mockMvc.perform(get("/api/v1/spatial/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.postgisAvailable").value(false))
                .andExpect(jsonPath("$.databaseProduct").value("H2"));

        mockMvc.perform(get("/api/v1/spatial/datasets"))
                .andExpect(status().isUnauthorized());

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "sp_" + suffix,
                                "email", "sp_" + suffix + "@example.test",
                                "displayName", "Spatial H2",
                                "password", "Phase6C_Pass!123"))))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(reg.getResponse().getContentAsString()).get("accessToken").asText();

        mockMvc.perform(get("/api/v1/spatial/datasets")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.title").value("SPATIAL_UNAVAILABLE"));
    }

    @Test
    void spatialValidationRejectsInvalidCoordinatesBboxAndGeoJson() {
        assertThatThrownBy(() -> SpatialValidation.validateCoordinate(200.0, 12.0))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> SpatialValidation.validateBoundingBox(170.0, 10.0, -170.0, 20.0))
                .isInstanceOf(ApiException.class); // antimeridian crossing
        assertThatThrownBy(() -> SpatialValidation.validateRadiusMeters(500_000.0))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> SpatialValidation.validatePolygonGeoJson("{\"type\":\"Point\",\"coordinates\":[0,0]}"))
                .isInstanceOf(ApiException.class);
    }
}
