#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
URL="http://127.0.0.1:8080"

require_docker() {
  command -v docker >/dev/null 2>&1 || {
    printf 'Docker was not found. Install and start Docker, then try again.\n' >&2
    exit 1
  }
  docker info >/dev/null 2>&1 || {
    printf 'Docker is installed but the engine is not running.\n' >&2
    exit 1
  }
  docker compose version >/dev/null 2>&1 || {
    printf 'Docker Compose v2 is required.\n' >&2
    exit 1
  }
}

wait_for_health() {
  deadline=$(( $(date +%s) + 120 ))
  while [ "$(date +%s)" -lt "$deadline" ]; do
    container_id=$(docker compose ps -q app 2>/dev/null || true)
    if [ -n "$container_id" ]; then
      health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_id" 2>/dev/null || true)
      [ "$health" = "healthy" ] && return 0
      case "$health" in unhealthy|exited|dead) break ;; esac
    fi
    sleep 2
  done

  printf '\nRecent container logs:\n' >&2
  docker compose logs --tail 80 app >&2 || true
  printf 'Bomb Lab did not become healthy within 120 seconds.\n' >&2
  return 1
}

cd "$PROJECT_ROOT"
require_docker
sh "$SCRIPT_DIR/prepare-bomb.sh"

printf 'Building Bomb Lab...\n'
docker compose build
printf 'Starting Bomb Lab...\n'
docker compose up -d --remove-orphans
printf 'Waiting for the application health check...\n'
wait_for_health
printf 'Bomb Lab is ready at %s\n' "$URL"

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
  open "$URL" >/dev/null 2>&1 &
fi
