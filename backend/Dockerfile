# ==============================================================================
# CrisisVerse AI Backend - Multi-Stage Production Dockerfile
# ==============================================================================

FROM eclipse-temurin:21.0.5_11-jdk-jammy AS builder
WORKDIR /build

RUN apt-get update && \
    apt-get install -y --no-install-recommends unzip && \
    rm -rf /var/lib/apt/lists/*

# Copy Maven Wrapper & POM first for dependency layer caching
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

# Copy application source and package executable JAR (tests run separately in CI)
COPY src/ src/
RUN ./mvnw package -DskipTests -B && \
    cp target/crisisverse-backend-*.jar /build/app.jar

# ==============================================================================
# Minimal Non-Root Java 21 Runtime Stage
# ==============================================================================
FROM eclipse-temurin:21.0.5_11-jre-jammy AS runtime

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/* && \
    groupadd --gid 1001 crisisverse && \
    useradd --uid 1001 --gid 1001 --shell /bin/false --create-home crisisverse

WORKDIR /app
COPY --from=builder --chown=1001:1001 /build/app.jar /app/app.jar

USER 1001:1001

ENV JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom"
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=5 \
  CMD curl -fsS http://localhost:8080/api/v1/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
