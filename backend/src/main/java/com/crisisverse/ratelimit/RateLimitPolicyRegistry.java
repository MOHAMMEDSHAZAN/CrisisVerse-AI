package com.crisisverse.ratelimit;

import com.crisisverse.ratelimit.RateLimiter.RateLimitPolicy;
import org.springframework.stereotype.Component;

/**
 * Normalizes API routes into bounded rate-limit policy groups to prevent unbounded Redis key cardinality.
 */
@Component
public class RateLimitPolicyRegistry {

    public static final RateLimitPolicy AUTH_REGISTER =
            new RateLimitPolicy("AUTH_REGISTER", 40, 0.67, 120, true);
    public static final RateLimitPolicy AUTH_LOGIN =
            new RateLimitPolicy("AUTH_LOGIN", 30, 0.5, 120, true);
    public static final RateLimitPolicy AUTH_REFRESH =
            new RateLimitPolicy("AUTH_REFRESH", 40, 0.67, 120, true);
    public static final RateLimitPolicy AUTH_PASSWORD_CHANGE =
            new RateLimitPolicy("AUTH_PASSWORD_CHANGE", 10, 0.17, 120, true);

    public static final RateLimitPolicy OPTI_ROUTE =
            new RateLimitPolicy("OPTI_ROUTE", 120, 2.0, 120, true);
    public static final RateLimitPolicy OPTI_ASSIGN =
            new RateLimitPolicy("OPTI_ASSIGN", 90, 1.5, 120, true);
    public static final RateLimitPolicy OPTI_FLOW =
            new RateLimitPolicy("OPTI_FLOW", 60, 1.0, 120, true);
    public static final RateLimitPolicy OPTI_KNAPSACK =
            new RateLimitPolicy("OPTI_KNAPSACK", 90, 1.5, 120, true);

    public static final RateLimitPolicy SPATIAL_NEARBY =
            new RateLimitPolicy("SPATIAL_NEARBY", 120, 2.0, 120, true);
    public static final RateLimitPolicy SPATIAL_INTERSECTION =
            new RateLimitPolicy("SPATIAL_INTERSECTION", 60, 1.0, 120, true);
    public static final RateLimitPolicy SPATIAL_ROUTE =
            new RateLimitPolicy("SPATIAL_ROUTE", 90, 1.5, 120, true);

    public static final RateLimitPolicy SAVE_UPLOAD =
            new RateLimitPolicy("SAVE_UPLOAD", 60, 1.0, 120, false);
    public static final RateLimitPolicy REPLAY_UPLOAD =
            new RateLimitPolicy("REPLAY_UPLOAD", 30, 0.5, 120, false);
    public static final RateLimitPolicy TIMELINE_UPLOAD =
            new RateLimitPolicy("TIMELINE_UPLOAD", 45, 0.75, 120, false);
    public static final RateLimitPolicy AI_RECOMMEND =
            new RateLimitPolicy("AI_RECOMMEND", 90, 1.5, 120, false);
    public static final RateLimitPolicy AI_EXPLAIN =
            new RateLimitPolicy("AI_EXPLAIN", 30, 0.5, 120, true);

    public static final RateLimitPolicy API_GENERAL =
            new RateLimitPolicy("API_GENERAL", 240, 4.0, 120, false);

    public RateLimitPolicy resolve(String method, String uri) {
        if (uri == null) {
            return API_GENERAL;
        }
        if ("POST".equalsIgnoreCase(method)) {
            if ("/api/v1/auth/register".equals(uri)) return AUTH_REGISTER;
            if ("/api/v1/auth/login".equals(uri)) return AUTH_LOGIN;
            if ("/api/v1/auth/refresh".equals(uri)) return AUTH_REFRESH;
            if ("/api/v1/auth/change-password".equals(uri)) return AUTH_PASSWORD_CHANGE;
            if ("/api/v1/optimization/route".equals(uri) || "/api/v1/optimization/route/compare".equals(uri)) return OPTI_ROUTE;
            if ("/api/v1/optimization/assign".equals(uri) || "/api/v1/optimization/assign/compare".equals(uri)) return OPTI_ASSIGN;
            if ("/api/v1/optimization/evacuation-flow".equals(uri)) return OPTI_FLOW;
            if ("/api/v1/optimization/allocate-supplies".equals(uri)) return OPTI_KNAPSACK;
            if ("/api/v1/spatial/intersections".equals(uri) || "/api/v1/spatial/disaster-impact".equals(uri)) return SPATIAL_INTERSECTION;
            if ("/api/v1/spatial/route".equals(uri)) return SPATIAL_ROUTE;
            if ("/api/v1/saves".equals(uri)) return SAVE_UPLOAD;
            if ("/api/v1/replays".equals(uri)) return REPLAY_UPLOAD;
            if ("/api/v1/timelines".equals(uri)) return TIMELINE_UPLOAD;
            if ("/api/v1/ai/recommend".equals(uri) || "/api/v1/ai/inference/predict".equals(uri)) return AI_RECOMMEND;
            if (uri.startsWith("/api/v1/ai/explanations/") || uri.startsWith("/api/v1/ai/counterfactuals/")) return AI_EXPLAIN;
            if (uri.startsWith("/api/v1/geospatial/routing/")) return SPATIAL_ROUTE;
            if (uri.startsWith("/api/v1/geospatial/optimization/dispatch") || uri.startsWith("/api/v1/geospatial/optimization/schedule")) return OPTI_ASSIGN;
            if (uri.startsWith("/api/v1/geospatial/optimization/evacuation")) return OPTI_FLOW;
        }
        if ("PUT".equalsIgnoreCase(method) && uri.startsWith("/api/v1/saves/")) {
            return SAVE_UPLOAD;
        }
        if ("GET".equalsIgnoreCase(method) && "/api/v1/spatial/facilities/nearby".equals(uri)) {
            return SPATIAL_NEARBY;
        }
        return API_GENERAL;
    }
}
