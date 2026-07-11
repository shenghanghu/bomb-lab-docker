#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
LAB_DIR="$PROJECT_ROOT/lab"
TARGET_ARCHIVE="$LAB_DIR/bomb.tar"
OFFICIAL_URL="http://csapp.cs.cmu.edu/3e/bomb.tar"
OFFICIAL_SHA256="4b005c5d13d53b77fcbb435b87c1e5ef88027144594bb39e1e494f1f93d39ed9"

assert_bomb_archive() {
  archive=$1

  if [ ! -f "$archive" ]; then
    printf 'Bomb archive does not exist: %s\n' "$archive" >&2
    return 1
  fi

  if ! tar -tf "$archive" >/dev/null 2>&1; then
    printf 'Bomb archive is not a readable tar file: %s\n' "$archive" >&2
    return 1
  fi

  if ! tar -tf "$archive" | sed 's#^\./##' | grep -Fxq 'bomb/bomb'; then
    printf 'Bomb archive does not contain bomb/bomb: %s\n' "$archive" >&2
    return 1
  fi
}

mkdir -p "$LAB_DIR"

if [ -n "${BOMB_ARCHIVE:-}" ]; then
  assert_bomb_archive "$BOMB_ARCHIVE"
  source_archive=$(CDPATH= cd -- "$(dirname -- "$BOMB_ARCHIVE")" && pwd)/$(basename -- "$BOMB_ARCHIVE")

  if [ "$source_archive" != "$TARGET_ARCHIVE" ]; then
    cp -f "$source_archive" "$TARGET_ARCHIVE"
  fi

  assert_bomb_archive "$TARGET_ARCHIVE"
  printf 'Bomb archive prepared from BOMB_ARCHIVE: %s\n' "$TARGET_ARCHIVE"
  exit 0
fi

if [ -f "$TARGET_ARCHIVE" ]; then
  assert_bomb_archive "$TARGET_ARCHIVE"
  printf 'Using existing Bomb archive: %s\n' "$TARGET_ARCHIVE"
  exit 0
fi

temporary_archive="$TARGET_ARCHIVE.download-$$"
trap 'rm -f "$temporary_archive"' EXIT HUP INT TERM

printf 'Downloading the official Bomb Lab archive...\n'
if command -v curl >/dev/null 2>&1; then
  curl --fail --location --show-error --silent --retry 3 --retry-delay 3 \
    "$OFFICIAL_URL" --output "$temporary_archive"
elif command -v wget >/dev/null 2>&1; then
  wget --tries=3 -q "$OFFICIAL_URL" -O "$temporary_archive"
else
  printf 'curl or wget is required to download the Bomb archive.\n' >&2
  exit 1
fi

assert_bomb_archive "$temporary_archive"
if command -v sha256sum >/dev/null 2>&1; then
  actual_sha256=$(sha256sum "$temporary_archive" | awk '{print $1}')
elif command -v shasum >/dev/null 2>&1; then
  actual_sha256=$(shasum -a 256 "$temporary_archive" | awk '{print $1}')
else
  printf 'sha256sum or shasum is required to verify the official archive.\n' >&2
  exit 1
fi

if [ "$actual_sha256" != "$OFFICIAL_SHA256" ]; then
  printf 'Official Bomb archive checksum mismatch. Expected %s, got %s.\n' \
    "$OFFICIAL_SHA256" "$actual_sha256" >&2
  exit 1
fi

mv -f "$temporary_archive" "$TARGET_ARCHIVE"
trap - EXIT HUP INT TERM
printf 'Bomb archive downloaded to: %s\n' "$TARGET_ARCHIVE"
