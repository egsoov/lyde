#!/usr/bin/env bash
# Скачивает ядро Xray-core (нужно для серверов с транспортом xhttp) в src-tauri/binaries/.
# Использование: bash scripts/get-xray.sh <rust-target>, например aarch64-apple-darwin
set -euo pipefail
VER="v26.11.9"
TARGET="${1:-$(rustc -vV | sed -n 's/^host: //p')}"
cd "$(dirname "$0")/.."
case "$TARGET" in
  aarch64-apple-darwin)    ASSET="Xray-macos-arm64-v8a.zip"; BIN="xray" ;;
  x86_64-apple-darwin)     ASSET="Xray-macos-64.zip";        BIN="xray" ;;
  x86_64-pc-windows-msvc)  ASSET="Xray-windows-64.zip";      BIN="xray.exe" ;;
  *) echo "Неизвестная платформа: $TARGET"; exit 1 ;;
esac
URL="https://github.com/XTLS/Xray-core/releases/download/${VER}/${ASSET}"
TMP="$(mktemp -d)"
echo "Скачиваю ядро Xray ${VER} (${ASSET})…"
curl -fsSL -o "$TMP/xray.zip" "$URL"
if command -v unzip >/dev/null 2>&1; then unzip -q "$TMP/xray.zip" -d "$TMP"
else powershell -NoProfile -Command "Expand-Archive -Path '$(cygpath -w "$TMP/xray.zip" 2>/dev/null || echo "$TMP/xray.zip")' -DestinationPath '$(cygpath -w "$TMP" 2>/dev/null || echo "$TMP")'"; fi
mkdir -p src-tauri/binaries
OUT="src-tauri/binaries/xray-${TARGET}"
[ "$BIN" = "xray.exe" ] && OUT="${OUT}.exe"
cp "$TMP/$BIN" "$OUT"
chmod +x "$OUT"
if [[ "$TARGET" == *apple-darwin ]]; then codesign --force -s - "$OUT" >/dev/null 2>&1 || true; fi
cp "$TMP/LICENSE" src-tauri/binaries/XRAY-LICENSE 2>/dev/null || true
rm -rf "$TMP"
echo "Ядро: $OUT"
