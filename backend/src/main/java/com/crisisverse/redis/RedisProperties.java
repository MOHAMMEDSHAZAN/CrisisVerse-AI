package com.crisisverse.redis;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class RedisProperties {
    private final boolean cacheEnabled;
    private final String cacheHost;
    private final int cachePort;
    private final String cachePassword;
    private final boolean cacheSsl;
    private final long cacheTimeoutMs;

    private final boolean securityEnabled;
    private final String securityHost;
    private final int securityPort;
    private final String securityPassword;
    private final boolean securitySsl;
    private final long securityTimeoutMs;
    private final boolean securityFailClosed;

    private final String keyPrefix;
    private final long ttlMissionsSec;
    private final long ttlAlgorithmsSec;
    private final long ttlSpatialDatasetsSec;
    private final long ttlSpatialRegionsSec;
    private final long ttlSpatialNearbySec;
    private final int ttlJitterPercent;
    private final boolean trustProxyHeaders;

    public RedisProperties(
            @Value("${crisisverse.redis.cache.enabled:false}") boolean cacheEnabled,
            @Value("${crisisverse.redis.cache.host:localhost}") String cacheHost,
            @Value("${crisisverse.redis.cache.port:6379}") int cachePort,
            @Value("${crisisverse.redis.cache.password:}") String cachePassword,
            @Value("${crisisverse.redis.cache.ssl:false}") boolean cacheSsl,
            @Value("${crisisverse.redis.cache.timeout-ms:1500}") long cacheTimeoutMs,
            @Value("${crisisverse.redis.security.enabled:false}") boolean securityEnabled,
            @Value("${crisisverse.redis.security.host:localhost}") String securityHost,
            @Value("${crisisverse.redis.security.port:6380}") int securityPort,
            @Value("${crisisverse.redis.security.password:}") String securityPassword,
            @Value("${crisisverse.redis.security.ssl:false}") boolean securitySsl,
            @Value("${crisisverse.redis.security.timeout-ms:1500}") long securityTimeoutMs,
            @Value("${crisisverse.redis.security.fail-closed:true}") boolean securityFailClosed,
            @Value("${crisisverse.redis.key-prefix:crisisverse:v1}") String keyPrefix,
            @Value("${crisisverse.redis.ttl.missions-sec:600}") long ttlMissionsSec,
            @Value("${crisisverse.redis.ttl.algorithms-sec:1800}") long ttlAlgorithmsSec,
            @Value("${crisisverse.redis.ttl.spatial-datasets-sec:600}") long ttlSpatialDatasetsSec,
            @Value("${crisisverse.redis.ttl.spatial-regions-sec:600}") long ttlSpatialRegionsSec,
            @Value("${crisisverse.redis.ttl.spatial-nearby-sec:60}") long ttlSpatialNearbySec,
            @Value("${crisisverse.redis.ttl.jitter-percent:10}") int ttlJitterPercent,
            @Value("${crisisverse.security.trust-proxy:false}") boolean trustProxyHeaders) {
        this.cacheEnabled = cacheEnabled;
        this.cacheHost = cacheHost;
        this.cachePort = cachePort;
        this.cachePassword = cachePassword;
        this.cacheSsl = cacheSsl;
        this.cacheTimeoutMs = cacheTimeoutMs;
        this.securityEnabled = securityEnabled;
        this.securityHost = securityHost;
        this.securityPort = securityPort;
        this.securityPassword = securityPassword;
        this.securitySsl = securitySsl;
        this.securityTimeoutMs = securityTimeoutMs;
        this.securityFailClosed = securityFailClosed;
        this.keyPrefix = keyPrefix;
        this.ttlMissionsSec = ttlMissionsSec;
        this.ttlAlgorithmsSec = ttlAlgorithmsSec;
        this.ttlSpatialDatasetsSec = ttlSpatialDatasetsSec;
        this.ttlSpatialRegionsSec = ttlSpatialRegionsSec;
        this.ttlSpatialNearbySec = ttlSpatialNearbySec;
        this.ttlJitterPercent = Math.max(0, Math.min(30, ttlJitterPercent));
        this.trustProxyHeaders = trustProxyHeaders;
    }

    public boolean isCacheEnabled() { return cacheEnabled; }
    public String getCacheHost() { return cacheHost; }
    public int getCachePort() { return cachePort; }
    public String getCachePassword() { return cachePassword; }
    public boolean isCacheSsl() { return cacheSsl; }
    public long getCacheTimeoutMs() { return cacheTimeoutMs; }
    public boolean isSecurityEnabled() { return securityEnabled; }
    public String getSecurityHost() { return securityHost; }
    public int getSecurityPort() { return securityPort; }
    public String getSecurityPassword() { return securityPassword; }
    public boolean isSecuritySsl() { return securitySsl; }
    public long getSecurityTimeoutMs() { return securityTimeoutMs; }
    public boolean isSecurityFailClosed() { return securityFailClosed; }
    public String getKeyPrefix() { return keyPrefix; }
    public long getTtlMissionsSec() { return ttlMissionsSec; }
    public long getTtlAlgorithmsSec() { return ttlAlgorithmsSec; }
    public long getTtlSpatialDatasetsSec() { return ttlSpatialDatasetsSec; }
    public long getTtlSpatialRegionsSec() { return ttlSpatialRegionsSec; }
    public long getTtlSpatialNearbySec() { return ttlSpatialNearbySec; }
    public int getTtlJitterPercent() { return ttlJitterPercent; }
    public boolean isTrustProxyHeaders() { return trustProxyHeaders; }
}
