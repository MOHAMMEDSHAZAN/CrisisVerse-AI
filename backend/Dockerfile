# ==============================================================================
# CrisisVerse AI Backend - Multi-Stage Production Dockerfile
# ==============================================================================

FROM maven:3.9.9-eclipse-temurin-21 AS builder
WORKDIR /build

# Copy POM first for dependency layer caching
COPY pom.xml ./
RUN for attempt in 1 2 3; do \
      mvn dependency:go-offline -B -Dmaven.wagon.http.retryHandler.count=5 && break; \
      echo "Maven go-offline attempt $attempt failed; retrying in 10s..."; \
      sleep 10; \
    done

# Copy application source and package executable JAR (tests run separately in CI)
COPY src/ src/
RUN mvn package -DskipTests -B && \
    cp target/crisisverse-backend-*.jar /build/app.jar

# ==============================================================================
# Minimal Non-Root Java 21 Runtime Stage (Alpine)
# ==============================================================================
FROM eclipse-temurin:21.0.5_11-jre-alpine AS runtime

RUN apk upgrade --no-cache && \
    apk add --no-cache curl && \
    addgroup -g 1001 -S crisisverse && \
    adduser -u 1001 -S crisisverse -G crisisverse

WORKDIR /app
COPY --from=builder --chown=1001:1001 /build/app.jar /app/app.jar

USER 1001:1001

ENV JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom"
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=5 \
  CMD curl -fsS http://localhost:8080/api/v1/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
