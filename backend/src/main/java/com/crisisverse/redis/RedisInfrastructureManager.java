package com.crisisverse.redis;

import io.lettuce.core.ClientOptions;
import io.lettuce.core.SocketOptions;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import org.apache.commons.pool2.impl.GenericObjectPoolConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisPassword;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.connection.lettuce.LettucePoolingClientConfiguration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Manages two isolated Redis connections (Application Cache vs Security Rate Limiting)
 * using StringRedisTemplate (UTF-8 JSON/String serialization, never Java native serialization).
 */
@Component
public class RedisInfrastructureManager {
    private static final Logger log = LoggerFactory.getLogger(RedisInfrastructureManager.class);

    public enum CacheMode {
        DISABLED_CACHE,
        REDIS_DISTRIBUTED,
        REDIS_UNAVAILABLE
    }

    public enum RateLimiterMode {
        LOCAL_MEMORY,
        REDIS_DISTRIBUTED,
        REDIS_UNAVAILABLE
    }

    private final RedisProperties props;
    private final LettuceConnectionFactory cacheConnectionFactory;
    private final StringRedisTemplate cacheRedisTemplate;
    private final LettuceConnectionFactory securityConnectionFactory;
    private final StringRedisTemplate securityRedisTemplate;

    public RedisInfrastructureManager(RedisProperties props) {
        this.props = props;
        if (props.isCacheEnabled()) {
            this.cacheConnectionFactory = buildFactory(
                    props.getCacheHost(),
                    props.getCachePort(),
                    props.getCachePassword(),
                    props.isCacheSsl(),
                    props.getCacheTimeoutMs());
            this.cacheRedisTemplate = new StringRedisTemplate(this.cacheConnectionFactory);
            this.cacheRedisTemplate.afterPropertiesSet();
        } else {
            this.cacheConnectionFactory = null;
            this.cacheRedisTemplate = null;
        }

        if (props.isSecurityEnabled()) {
            this.securityConnectionFactory = buildFactory(
                    props.getSecurityHost(),
                    props.getSecurityPort(),
                    props.getSecurityPassword(),
                    props.isSecuritySsl(),
                    props.getSecurityTimeoutMs());
            this.securityRedisTemplate = new StringRedisTemplate(this.securityConnectionFactory);
            this.securityRedisTemplate.afterPropertiesSet();
        } else {
            this.securityConnectionFactory = null;
            this.securityRedisTemplate = null;
        }
    }

    private LettuceConnectionFactory buildFactory(
            String host, int port, String password, boolean ssl, long timeoutMs) {
        RedisStandaloneConfiguration standalone = new RedisStandaloneConfiguration(host, port);
        if (password != null && !password.isBlank()) {
            standalone.setPassword(RedisPassword.of(password));
        }

        GenericObjectPoolConfig<?> poolConfig = new GenericObjectPoolConfig<>();
        poolConfig.setMaxTotal(16);
        poolConfig.setMaxIdle(8);
        poolConfig.setMinIdle(1);
        poolConfig.setMaxWait(Duration.ofMillis(Math.min(timeoutMs, 1000)));

        ClientOptions clientOptions = ClientOptions.builder()
                .socketOptions(SocketOptions.builder()
                        .connectTimeout(Duration.ofMillis(timeoutMs))
                        .build())
                .build();

        LettucePoolingClientConfiguration.LettucePoolingClientConfigurationBuilder builder =
                LettucePoolingClientConfiguration.builder()
                        .commandTimeout(Duration.ofMillis(timeoutMs))
                        .poolConfig(poolConfig)
                        .clientOptions(clientOptions);
        if (ssl) {
            builder.useSsl();
        }

        LettuceConnectionFactory factory = new LettuceConnectionFactory(standalone, builder.build());
        factory.afterPropertiesSet();
        return factory;
    }

    public StringRedisTemplate getCacheRedisTemplate() {
        return cacheRedisTemplate;
    }

    public StringRedisTemplate getSecurityRedisTemplate() {
        return securityRedisTemplate;
    }

    public boolean pingCache() {
        return ping(cacheConnectionFactory, "cache");
    }

    public boolean pingSecurity() {
        return ping(securityConnectionFactory, "security");
    }

    private boolean ping(LettuceConnectionFactory factory, String label) {
        if (factory == null) {
            return false;
        }
        try (RedisConnection conn = factory.getConnection()) {
            String pong = conn.ping();
            return "PONG".equalsIgnoreCase(pong);
        } catch (Exception ex) {
            log.debug("Redis {} ping failed: {}", label, ex.getMessage());
            return false;
        }
    }

    public CacheMode getCacheMode() {
        if (!props.isCacheEnabled()) {
            return CacheMode.DISABLED_CACHE;
        }
        return pingCache() ? CacheMode.REDIS_DISTRIBUTED : CacheMode.REDIS_UNAVAILABLE;
    }

    public RateLimiterMode getRateLimiterMode() {
        if (!props.isSecurityEnabled()) {
            return RateLimiterMode.LOCAL_MEMORY;
        }
        return pingSecurity() ? RateLimiterMode.REDIS_DISTRIBUTED : RateLimiterMode.REDIS_UNAVAILABLE;
    }

    @PreDestroy
    public void shutdown() {
        if (cacheConnectionFactory != null) {
            cacheConnectionFactory.destroy();
        }
        if (securityConnectionFactory != null) {
            securityConnectionFactory.destroy();
        }
    }
}
