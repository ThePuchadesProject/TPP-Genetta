#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APPDIR="$ROOT/out/AppDir"
TOOLS_DIR="$ROOT/out/tools"
RELEASE_DIR="$ROOT/release"
APPIMAGETOOL="$TOOLS_DIR/appimagetool-x86_64.AppImage"
OUT_APPIMAGE="$RELEASE_DIR/TPP-Genetta-x86_64.AppImage"

cd "$ROOT"

echo "[1/5] Building TypeScript and renderer..."
pnpm run build

echo "[2/5] Preparing AppDir..."
rm -rf "$APPDIR"
mkdir -p "$APPDIR/usr/lib/tpp-genetta/resources/app"
mkdir -p "$APPDIR/usr/share/applications"
mkdir -p "$RELEASE_DIR" "$TOOLS_DIR"

# Copy castLabs ECS Electron runtime
cp -a "$ROOT/node_modules/electron/dist/." "$APPDIR/usr/lib/tpp-genetta/"
mv "$APPDIR/usr/lib/tpp-genetta/electron" "$APPDIR/usr/lib/tpp-genetta/tpp-genetta"
chmod 755 "$APPDIR/usr/lib/tpp-genetta/tpp-genetta"

# Copy app payload
APP_ROOT="$APPDIR/usr/lib/tpp-genetta/resources/app"
cp -a "$ROOT/dist" "$APP_ROOT/dist"
mkdir -p "$APP_ROOT/assets"
cp -a "$ROOT/assets/steam" "$APP_ROOT/assets/steam"
cp -a "$ROOT/assets/icons" "$APP_ROOT/assets/icons"
cp "$ROOT/LICENSE" "$APP_ROOT/LICENSE"
cp "$ROOT/SECURITY.md" "$APP_ROOT/SECURITY.md"

# Minimal runtime package.json (no devDependencies)
node -e '
const fs = require("fs");
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const runtime = {
  name: pkg.name,
  version: pkg.version,
  description: pkg.description,
  license: pkg.license,
  main: pkg.main,
};
fs.writeFileSync(process.argv[1], JSON.stringify(runtime, null, 2) + "\n", "utf8");
' "$APP_ROOT/package.json"

# Desktop entry
cat > "$APPDIR/tpp-genetta.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=TPP Genetta
Comment=Open-source TV-style web media hub for Steam Deck and Linux
Exec=tpp-genetta
Icon=tpp-genetta
Terminal=false
Categories=AudioVideo;Video;Player;
StartupWMClass=tpp-genetta
EOF
cp "$APPDIR/tpp-genetta.desktop" "$APPDIR/usr/share/applications/tpp-genetta.desktop"

if command -v desktop-file-validate >/dev/null 2>&1; then
  desktop-file-validate "$APPDIR/tpp-genetta.desktop"
fi

# Icons (hicolor 16-512 + root 256)
for SIZE in 16 24 32 48 64 128 256 512; do
  SRC="$ROOT/assets/icons/hicolor/${SIZE}x${SIZE}/apps/tpp-genetta.png"
  DST_DIR="$APPDIR/usr/share/icons/hicolor/${SIZE}x${SIZE}/apps"
  mkdir -p "$DST_DIR"
  cp "$SRC" "$DST_DIR/tpp-genetta.png"
done
cp "$ROOT/assets/icons/hicolor/256x256/apps/tpp-genetta.png" "$APPDIR/tpp-genetta.png"

# AppRun launcher
cat > "$APPDIR/AppRun" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/usr/lib/tpp-genetta/tpp-genetta" "$@"
EOF
chmod 755 "$APPDIR/AppRun"

echo "[3/5] Checking appimagetool..."
if [ ! -x "$APPIMAGETOOL" ]; then
  URL="https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage"
  echo "Downloading appimagetool from $URL..."
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL -o "$APPIMAGETOOL" "$URL"
  else
    python3 -c 'import urllib.request, sys; urllib.request.urlretrieve(sys.argv[1], sys.argv[2])' "$URL" "$APPIMAGETOOL"
  fi
  chmod 755 "$APPIMAGETOOL"
fi

echo "[4/5] Building AppImage..."
rm -f "$OUT_APPIMAGE"
ARCH=x86_64 "$APPIMAGETOOL" --appimage-extract-and-run "$APPDIR" "$OUT_APPIMAGE"
chmod 755 "$OUT_APPIMAGE"

echo "[5/5] Writing SHA256SUMS.txt..."
(cd "$RELEASE_DIR" && sha256sum "$(basename "$OUT_APPIMAGE")" > SHA256SUMS.txt)

ls -lh "$OUT_APPIMAGE" "$RELEASE_DIR/SHA256SUMS.txt"
cat "$RELEASE_DIR/SHA256SUMS.txt"
