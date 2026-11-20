# syntax=docker/dockerfile:1

# ==============================================================================
# ReelGuard - Pre-Bundle Container (< 30 MB)
# Offline-first Intentional Viewing Media Player for Android
#
# Base image: alpine:3.20 (~7.4 MB)
# Pre-bundle source: app/, src/, modules/, assets/, configs (~1.4 MB)
# Total Docker image size: ~8.8 MB (Strictly < 30 MB)
# ==============================================================================

FROM alpine:3.20 AS prebundle

# OCI standard container annotations
LABEL org.opencontainers.image.title="ReelGuard Pre-Bundle Container" \
      org.opencontainers.image.description="Containerized pre-bundled source, manifests and native modules for ReelGuard (< 30 MB)" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.vendor="ReelGuard Team" \
      org.opencontainers.image.authors="ReelGuard Team" \
      org.opencontainers.image.licenses="Proprietary" \
      app.target.size="<30MB"

# Environment configuration
ENV APP_DIR=/app \
    NODE_ENV=production \
    APP_ENV=prebundle \
    PORT=8080

# Security: Create dedicated unprivileged user and group
RUN addgroup -g 10001 -S appgroup && \
    adduser -u 10001 -S appuser -G appgroup && \
    mkdir -p /app && \
    chown -R appuser:appgroup /app

WORKDIR /app

# Copy entrypoint script and ensure execution permissions
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Copy package manifests, TypeScript configs and Expo configuration
COPY --chown=appuser:appgroup package.json package-lock.json app.json tsconfig.json expo-env.d.ts ./

# Copy pre-bundle application source directories
COPY --chown=appuser:appgroup assets/ ./assets/
COPY --chown=appuser:appgroup modules/ ./modules/
COPY --chown=appuser:appgroup app/ ./app/
COPY --chown=appuser:appgroup src/ ./src/

# Switch to unprivileged runtime user
USER appuser

# Expose HTTP port for optional pre-bundle manifest inspection
EXPOSE 8080

# Healthcheck validating workspace integrity
HEALTHCHECK --interval=30s --timeout=5s --start-period=3s --retries=3 \
  CMD /usr/local/bin/docker-entrypoint.sh health

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["info"]

