package com.crisisverse.cache;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;

/**
 * Canonical, versioned cache key builder for CrisisVerse AI.
 * Avoids unbounded key cardinality and collisions by hashing normalized spatial query parameters.
 */
public final class CacheKeys {
    private CacheKeys() {}

    public static String missionsCatalog(String prefix, String catalogVersion) {
        return prefix + ":cache:missions:" + sanitize(catalogVersion);
    }

    public static String missionById(String prefix, String missionId, String catalogVersion) {
        return prefix + ":cache:mission:" + sanitize(missionId) + ":" + sanitize(catalogVersion);
    }

    public static String algorithmDescriptors(String prefix, String algorithmVersion) {
        return prefix + ":cache:algorithms:" + sanitize(algorithmVersion);
    }

    public static String spatialDatasets(String prefix, String datasetVersion) {
        return prefix + ":cache:spatial:datasets:" + sanitize(datasetVersion);
    }

    public static String spatialRegions(String prefix, String datasetId, String datasetVersion) {
        return prefix + ":cache:spatial:regions:" + sanitize(datasetId) + ":" + sanitize(datasetVersion);
    }

    public static String spatialNearby(
            String prefix,
            String datasetId,
            String datasetVersion,
            double lon,
            double lat,
            double radiusMeters,
            String facilityType,
            boolean availableOnly,
            int limit) {
        String canonical = String.format(
                Locale.ROOT,
                "ds=%s|v=%s|lon=%.6f|lat=%.6f|r=%.2f|ft=%s|av=%s|lim=%d",
                sanitize(datasetId),
                sanitize(datasetVersion),
                lon,
                lat,
                radiusMeters,
                facilityType == null ? "ALL" : sanitize(facilityType.toUpperCase(Locale.ROOT)),
                availableOnly,
                limit);
        return prefix + ":cache:spatial:nearby:" + sha256Hex(canonical);
    }

    private static String sanitize(String raw) {
        if (raw == null || raw.isBlank()) {
            return "default";
        }
        return raw.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
