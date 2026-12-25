#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/flutter-hud"

echo "Compiling flutter-hud..."
swiftc -O -framework Cocoa -o "$OUT" "$DIR/main.swift"
echo "Built: $OUT"

if [[ "${1:-}" == "--run" ]]; then
  nohup "$OUT" </dev/null >/dev/null 2>&1 &
  echo "Started flutter-hud (background)."
fi
