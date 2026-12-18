#!/usr/bin/env bash
# iOS codesign fails when the project lives on iCloud-synced Desktop.
# This syncs the app to a local folder and runs Flutter from there.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${ROAD_YOUTH_IOS_BUILD_DIR:-$HOME/Developer/mra_youth-/app}"

mkdir -p "$DEST"
rsync -a --delete \
  --exclude build \
  --exclude .dart_tool \
  --exclude ios/Flutter/ephemeral \
  "$APP_DIR/" "$DEST/"

cd "$DEST"
flutter pub get
exec flutter run "$@"