# ==============================================================================
# CrisisVerse AI Frontend + Nginx Gateway - Multi-Stage Dockerfile
# Build context: repository root (.) so ../simulation-engine is included.
# ==============================================================================

FROM node:22.12.0-alpine3.20 AS builder
WORKDIR /workspace

COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci --no-audit --no-fund

COPY simulation-engine/ ./simulation-engine/
COPY frontend/ ./frontend/

# Same-origin relative API base URL; never hardcode localhost:8080 in container bundle
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_WS_URL=/ws
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_WS_URL=${VITE_WS_URL}

RUN cd frontend && npm run build

# ==============================================================================
# Non-Root Nginx Runtime Stage
# ==============================================================================
FROM nginxinc/nginx-unprivileged:1.27.3-alpine AS runtime

USER root
RUN rm -f /etc/nginx/conf.d/default.conf
COPY infrastructure/nginx/nginx.conf /etc/nginx/nginx.conf
COPY --from=builder --chown=101:101 /workspace/frontend/dist /usr/share/nginx/html
RUN chown -R 101:101 /usr/share/nginx/html /etc/nginx/nginx.conf

USER 101:101
EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/gateway-health || exit 1

CMD ["nginx", "-g", "daemon off;"]
