package com.crisisverse.health;

import java.sql.Connection;
import java.time.Instant;
import javax.sql.DataSource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/health")
public class HealthController {
    private final DataSource dataSource;

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    public record HealthStatusResponse(
            String status,
            String service,
            String phase,
            String javaVersion,
            String database,
            Instant timestamp) {}

    @GetMapping
    public ResponseEntity<HealthStatusResponse> health() {
        String dbStatus = "DOWN";
        try (Connection conn = dataSource.getConnection()) {
            if (conn.isValid(2)) {
                dbStatus = "UP";
            }
        } catch (Exception ignored) {
            dbStatus = "DOWN";
        }

        String overall = "UP".equals(dbStatus) ? "UP" : "DEGRADED";
        return ResponseEntity.ok(new HealthStatusResponse(
                overall,
                "crisisverse-backend",
                "5A",
                System.getProperty("java.version"),
                dbStatus,
                Instant.now()));
    }
}
