#!/usr/bin/env bash
# Dropzone Royale — local Linux launcher (no deps beyond python3 + browser)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8765}"
cd "$ROOT/www"

if ! command -v python3 >/dev/null; then
  echo "python3 required" >&2
  exit 1
fi

# free port if stale
if command -v fuser >/dev/null 2>&1; then
  fuser -k "${PORT}/tcp" 2>/dev/null || true
fi

python3 -m http.server "$PORT" --bind 127.0.0.1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT

URL="http://127.0.0.1:${PORT}/"
echo "Dropzone Royale → $URL"
sleep 0.4
if command -v xdg-open >/dev/null; then
  xdg-open "$URL" 2>/dev/null || true
elif command -v sensible-browser >/dev/null; then
  sensible-browser "$URL" 2>/dev/null || true
else
  echo "Open $URL in your browser"
fi

wait $PID
