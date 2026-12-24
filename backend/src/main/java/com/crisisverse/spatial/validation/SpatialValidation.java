package com.crisisverse.spatial.validation;

import com.crisisverse.common.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;

public final class SpatialValidation {
    public static final double MAX_RADIUS_METERS = 100_000.0;
    public static final double MAX_BBOX_SPAN_DEG = 2.0;
    public static final int MAX_RESULT_LIMIT = 200;
    public static final int MAX_GEOJSON_BYTES = 65_536;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private SpatialValidation() {}

    public static void validateCoordinate(double lon, double lat) {
        if (!Double.isFinite(lon) || !Double.isFinite(lat)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_COORDINATE", "Coordinates must be finite.");
        }
        if (lon < -180.0 || lon > 180.0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LONGITUDE", "Longitude must be in [-180, 180].");
        }
        if (lat < -90.0 || lat > 90.0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LATITUDE", "Latitude must be in [-90, 90].");
        }
    }

    public static void validateBoundingBox(double minLon, double minLat, double maxLon, double maxLat) {
        validateCoordinate(minLon, minLat);
        validateCoordinate(maxLon, maxLat);
        if (minLon >= maxLon) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_BBOX",
                    "minLon must be strictly less than maxLon (antimeridian-crossing boxes are rejected).");
        }
        if (minLat >= maxLat) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BBOX", "minLat must be strictly less than maxLat.");
        }
        if ((maxLon - minLon) > MAX_BBOX_SPAN_DEG || (maxLat - minLat) > MAX_BBOX_SPAN_DEG) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "BBOX_TOO_LARGE",
                    "Bounding box span exceeds maximum " + MAX_BBOX_SPAN_DEG + " degrees.");
        }
    }

    public static double validateRadiusMeters(double radiusMeters) {
        if (!Double.isFinite(radiusMeters) || radiusMeters <= 0.0 || radiusMeters > MAX_RADIUS_METERS) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_RADIUS",
                    "radiusMeters must be in (0, " + MAX_RADIUS_METERS + "].");
        }
        return radiusMeters;
    }

    public static int validateLimit(int limit) {
        if (limit < 1 || limit > MAX_RESULT_LIMIT) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_LIMIT",
                    "limit must be in [1, " + MAX_RESULT_LIMIT + "].");
        }
        return limit;
    }

    public static void validatePolygonGeoJson(String geoJson) {
        if (geoJson == null || geoJson.isBlank() || geoJson.length() > MAX_GEOJSON_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GEOJSON", "GeoJSON polygon is empty or too large.");
        }
        try {
            JsonNode node = MAPPER.readTree(geoJson);
            if (!node.isObject() || !node.hasNonNull("type") || !node.has("coordinates")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GEOJSON", "GeoJSON must have type and coordinates.");
            }
            String type = node.get("type").asText();
            if (!"Polygon".equals(type) && !"MultiPolygon".equals(type)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST, "UNSUPPORTED_GEOMETRY", "Only Polygon or MultiPolygon GeoJSON is supported.");
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GEOJSON", "Malformed GeoJSON geometry.");
        }
    }
}
