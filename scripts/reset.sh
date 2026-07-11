#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
URL="http://127.0.0.1:8080"

require_docker() {
  command -v docker >/dev/null 2>&1 || { printf 'Docker was not found.\n' >&2; exit 1; }
  docker info >/dev/null 2>&1 || { printf 'The Docker engine is not running.\n' >&2; exit 1; }
  docker compose version >/dev/null 2>&1 || { printf 'Docker Compose v2 is required.\n' >&2; exit 1; }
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
  docker compose logs --tail 80 app >&2 || true
  printf 'Reset Bomb Lab did not become healthy within 120 seconds.\n' >&2
  return 1
}

cd "$PROJECT_ROOT"
require_docker
printf 'Removing the current Bomb Lab container and local image...\n'
docker compose down --rmi local --volumes --remove-orphans
sh "$SCRIPT_DIR/prepare-bomb.sh"
printf 'Rebuilding Bomb Lab without the Docker build cache...\n'
docker compose build --no-cache
docker compose up -d --remove-orphans
wait_for_health
printf 'Bomb Lab was reset and is ready at %s\n' "$URL"
