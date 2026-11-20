#!/bin/sh
set -e

# ==============================================================================
# ReelGuard Pre-Bundle Container Entrypoint
# Offline-first Intentional Viewing Media Player for Android
# Size constraint: < 30 MB
# ==============================================================================

APP_DIR="${APP_DIR:-/app}"
cd "$APP_DIR"

show_banner() {
  echo "============================================================"
  echo "  ReelGuard Pre-Bundle Container (Target: < 30 MB)"
  echo "  Offline-first Intentional Viewing Media Player (Android)"
  echo "============================================================"
}

print_info() {
  show_banner
  echo "App Name:       ReelGuard (com.reelguard.app)"
  echo "Version:        1.0.0"
  echo "Expo SDK:       58.0.26 (React Native 0.88.1)"
  echo "Stage:          Pre-Bundle Source Container"
  echo "Working Dir:    $APP_DIR"
  echo "------------------------------------------------------------"
  echo "Size Audit:"
  if command -v du >/dev/null 2>&1; then
    du -sh "$APP_DIR" 2>/dev/null | awk '{print "  Total /app Source Size:   " $1}'
  fi
  echo "------------------------------------------------------------"
  echo "Pre-Bundle Verification Checklist:"
  [ -f "$APP_DIR/app.json" ] && echo "  [x] app.json (Expo configuration)" || echo "  [ ] app.json missing"
  [ -f "$APP_DIR/package.json" ] && echo "  [x] package.json (Dependency manifest)" || echo "  [ ] package.json missing"
  [ -d "$APP_DIR/app" ] && echo "  [x] app/ (Expo Router screens)" || echo "  [ ] app/ directory missing"
  [ -d "$APP_DIR/src" ] && echo "  [x] src/ (Core business logic & DB)" || echo "  [ ] src/ directory missing"
  [ -d "$APP_DIR/modules" ] && echo "  [x] modules/ (Local Kotlin native modules)" || echo "  [ ] modules/ missing"
  [ -d "$APP_DIR/assets" ] && echo "  [x] assets/ (App icon & visual assets)" || echo "  [ ] assets/ missing"
  echo "============================================================"
  echo "Available commands:"
  echo "  info     - Display this summary (default)"
  echo "  verify   - Verify file integrity & required manifests"
  echo "  size     - Detailed breakdown of pre-bundle file sizes"
  echo "  health   - Container health check"
  echo "  serve    - Serve pre-bundle source over HTTP (port 8080)"
  echo "  <cmd>    - Execute any custom shell command (e.g. sh, ls)"
  echo "============================================================"
}

verify_integrity() {
  show_banner
  echo "Verifying pre-bundle file integrity..."
  ERRORS=0

  for f in package.json app.json tsconfig.json app/_layout.tsx src/theme/tokens.ts src/db/schema/001_initial_schema.sql.ts; do
    if [ -f "$APP_DIR/$f" ]; then
      echo "  [OK] $f exists"
    else
      echo "  [FAIL] $f is MISSING"
      ERRORS=$((ERRORS + 1))
    fi
  done

  for d in app src modules assets; do
    if [ -d "$APP_DIR/$d" ]; then
      echo "  [OK] $d/ directory exists"
    else
      echo "  [FAIL] $d/ directory is MISSING"
      ERRORS=$((ERRORS + 1))
    fi
  done

  if [ "$ERRORS" -eq 0 ]; then
    echo "------------------------------------------------------------"
    echo "SUCCESS: Pre-bundle workspace integrity verified (0 errors)."
    echo "============================================================"
    return 0
  else
    echo "------------------------------------------------------------"
    echo "ERROR: Pre-bundle verification failed with $ERRORS missing items."
    echo "============================================================"
    return 1
  fi
}

check_size() {
  show_banner
  echo "Pre-Bundle File Size Breakdown:"
  echo "------------------------------------------------------------"
  if command -v du >/dev/null 2>&1; then
    du -h -d 1 "$APP_DIR" 2>/dev/null | sort -h
    echo "------------------------------------------------------------"
    TOTAL_KB=$(du -sk "$APP_DIR" 2>/dev/null | awk '{print $1}')
    TOTAL_MB=$(awk "BEGIN {printf \"%.2f\", $TOTAL_KB / 1024}")
    echo "Total Pre-Bundle Size: ${TOTAL_MB} MB (Limit: < 30 MB)"
    if [ "$TOTAL_KB" -lt 30720 ]; then
      echo "STATUS: PASS (Size is well within the 30 MB constraint)"
    else
      echo "STATUS: FAIL (Size exceeds 30 MB)"
      return 1
    fi
  else
    echo "du utility not available"
  fi
  echo "============================================================"
}

check_health() {
  # Healthcheck probe for Docker
  if [ -f "$APP_DIR/package.json" ] && [ -f "$APP_DIR/app.json" ] && [ -d "$APP_DIR/src" ]; then
    exit 0
  else
    exit 1
  fi
}

serve_http() {
  PORT="${PORT:-8080}"
  echo "Starting lightweight pre-bundle HTTP server on port $PORT..."
  exec busybox httpd -f -p "$PORT" -h "$APP_DIR"
}

# Command dispatching
case "$1" in
  ""|"info")
    print_info
    ;;
  "verify")
    verify_integrity
    ;;
  "size")
    check_size
    ;;
  "health")
    check_health
    ;;
  "serve")
    serve_http
    ;;
  *)
    exec "$@"
    ;;
esac
