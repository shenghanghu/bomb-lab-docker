#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)

command -v docker >/dev/null 2>&1 || {
  printf 'Docker was not found. Nothing was stopped.\n' >&2
  exit 1
}
docker compose version >/dev/null 2>&1 || {
  printf 'Docker Compose v2 is required.\n' >&2
  exit 1
}

cd "$PROJECT_ROOT"
printf 'Stopping Bomb Lab...\n'
docker compose down --remove-orphans
printf 'Bomb Lab is stopped.\n'
