#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$APP_DIR"
DESK="$APP_DIR/dropzone-royale.desktop"
cat > "$DESK" <<EOF
[Desktop Entry]
Type=Application
Name=Dropzone Royale
Comment=Linux battle royale (fan-inspired, offline)
Exec=$ROOT/scripts/run-linux.sh
Path=$ROOT
Icon=applications-games
Terminal=false
Categories=Game;ActionGame;
Keywords=battle;royale;linux;
EOF
chmod +x "$ROOT/scripts/run-linux.sh"
chmod +x "$DESK"
echo "Installed: $DESK"
echo "Launch from your app menu or: $ROOT/scripts/run-linux.sh"
