#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APPDIR="$ROOT/out/AppDir"
DEB_DIR="$ROOT/out/deb"
TOOLS_DIR="$ROOT/out/tools"
RELEASE_DIR="$ROOT/release"
APPIMAGETOOL="$TOOLS_DIR/appimagetool-x86_64.AppImage"
OUT_APPIMAGE="$RELEASE_DIR/TPP-Genetta-x86_64.AppImage"
OUT_TARBALL="$RELEASE_DIR/TPP-Genetta-x86_64.tar.gz"
OUT_DEB="$RELEASE_DIR/TPP-Genetta-amd64.deb"
PORTABLE_DIR="$ROOT/out/portable/tpp-genetta"

cd "$ROOT"

VERSION="$(node -p "require('./package.json').version")"

WIREPROXY_VERSION="v1.1.3"
WIREPROXY_URL="https://github.com/windtf/wireproxy/releases/download/${WIREPROXY_VERSION}/wireproxy_linux_amd64.tar.gz"
WIREPROXY_SHA256="e88c1d090740373fc606c1bafd81d9a5eadc642cce5667616e20e9d7a444f51c"
WIREPROXY_TARBALL="$TOOLS_DIR/wireproxy-${WIREPROXY_VERSION}-linux-amd64.tar.gz"
WIREPROXY_BIN="$TOOLS_DIR/wireproxy"

echo "[1/8] Building TypeScript and renderer (v${VERSION})..."
pnpm run build

echo "[2/8] Checking bundled wireproxy ${WIREPROXY_VERSION}..."
mkdir -p "$TOOLS_DIR"
if [ ! -f "$WIREPROXY_TARBALL" ]; then
  echo "Downloading wireproxy from $WIREPROXY_URL..."
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL -o "$WIREPROXY_TARBALL" "$WIREPROXY_URL"
  else
    python3 -c 'import urllib.request, sys; urllib.request.urlretrieve(sys.argv[1], sys.argv[2])' "$WIREPROXY_URL" "$WIREPROXY_TARBALL"
  fi
fi
echo "${WIREPROXY_SHA256}  ${WIREPROXY_TARBALL}" | sha256sum -c -
if [ ! -x "$WIREPROXY_BIN" ] || [ "$WIREPROXY_TARBALL" -nt "$WIREPROXY_BIN" ]; then
  tar -xzf "$WIREPROXY_TARBALL" -C "$TOOLS_DIR" wireproxy
  chmod 755 "$WIREPROXY_BIN"
fi

echo "[3/8] Preparing AppDir..."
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

# Copy verified wireproxy binary into resources/bin
mkdir -p "$APPDIR/usr/lib/tpp-genetta/resources/bin"
cp "$WIREPROXY_BIN" "$APPDIR/usr/lib/tpp-genetta/resources/bin/wireproxy"
chmod 755 "$APPDIR/usr/lib/tpp-genetta/resources/bin/wireproxy"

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
case "${GTK_IM_MODULE:-}" in
  [Ss]team)
    export GTK_IM_MODULE=simple
    ;;
esac
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/usr/lib/tpp-genetta/tpp-genetta" "$@"
EOF
chmod 755 "$APPDIR/AppRun"

echo "[4/8] Checking appimagetool..."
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

echo "[5/8] Building AppImage..."
rm -f "$OUT_APPIMAGE"
ARCH=x86_64 "$APPIMAGETOOL" --appimage-extract-and-run "$APPDIR" "$OUT_APPIMAGE"
chmod 755 "$OUT_APPIMAGE"

echo "[6/8] Building portable tar.gz..."
rm -rf "$PORTABLE_DIR" "$OUT_TARBALL"
mkdir -p "$PORTABLE_DIR"
cp -a "$APPDIR/usr/lib/tpp-genetta/." "$PORTABLE_DIR/"
cat > "$PORTABLE_DIR/tpp-genetta.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
case "${GTK_IM_MODULE:-}" in
  [Ss]team)
    export GTK_IM_MODULE=simple
    ;;
esac
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/tpp-genetta" "$@"
EOF
chmod 755 "$PORTABLE_DIR/tpp-genetta.sh"
tar -C "$ROOT/out/portable" -czf "$OUT_TARBALL" tpp-genetta

echo "[7/8] Building Debian/Ubuntu .deb package..."
rm -rf "$DEB_DIR" "$OUT_DEB"
mkdir -p "$DEB_DIR/data/usr/lib/tpp-genetta" \
         "$DEB_DIR/data/usr/bin" \
         "$DEB_DIR/data/usr/share/applications" \
         "$DEB_DIR/data/usr/share/icons" \
         "$DEB_DIR/control"

cp -a "$APPDIR/usr/lib/tpp-genetta/." "$DEB_DIR/data/usr/lib/tpp-genetta/"
cp -a "$APPDIR/usr/share/icons/hicolor" "$DEB_DIR/data/usr/share/icons/hicolor"

cat > "$DEB_DIR/data/usr/bin/tpp-genetta" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
case "${GTK_IM_MODULE:-}" in
  [Ss]team)
    export GTK_IM_MODULE=simple
    ;;
esac
exec /usr/lib/tpp-genetta/tpp-genetta "$@"
EOF
chmod 755 "$DEB_DIR/data/usr/bin/tpp-genetta"

cat > "$DEB_DIR/data/usr/share/applications/tpp-genetta.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=TPP Genetta
Comment=Open-source TV-style web media hub for Steam Deck and Linux
Exec=/usr/bin/tpp-genetta
Icon=tpp-genetta
Terminal=false
Categories=AudioVideo;Video;Player;
StartupWMClass=tpp-genetta
EOF

INSTALLED_SIZE="$(du -sk "$DEB_DIR/data" | awk '{print $1}')"
cat > "$DEB_DIR/control/control" <<EOF
Package: tpp-genetta
Version: ${VERSION}
Section: video
Priority: optional
Architecture: amd64
Installed-Size: ${INSTALLED_SIZE}
Maintainer: José Luis Puchades Nova <https://github.com/ThePuchadesProject>
Homepage: https://github.com/ThePuchadesProject/TPP-Genetta
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libasound2 | libasound2t64, libgbm1, libxss1, libxtst6, libdrm2, libatk-bridge2.0-0 | libatk-bridge2.0-0t64, libcups2 | libcups2t64, libatspi2.0-0 | libatspi2.0-0t64
Recommends: ffmpeg
Description: Open-source TV-style web media hub for Steam Deck and Linux
 Brings streaming platforms, Live TV (M3U/HLS), Multi-View (2-4 live screens),
 GPU image filters, and a local multi-track media player together in one
 controller-first window with Widevine DRM support and zero telemetry.
EOF

cat > "$DEB_DIR/control/postinst" <<'EOF'
#!/usr/bin/env bash
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
exit 0
EOF
chmod 755 "$DEB_DIR/control/postinst"

cat > "$DEB_DIR/control/postrm" <<'EOF'
#!/usr/bin/env bash
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
exit 0
EOF
chmod 755 "$DEB_DIR/control/postrm"

printf '2.0\n' > "$DEB_DIR/debian-binary"
tar --format=gnu --owner=0 --group=0 -C "$DEB_DIR/control" -czf "$DEB_DIR/control.tar.gz" .
tar --format=gnu --owner=0 --group=0 -C "$DEB_DIR/data" -czf "$DEB_DIR/data.tar.gz" .
ar rcs "$OUT_DEB" "$DEB_DIR/debian-binary" "$DEB_DIR/control.tar.gz" "$DEB_DIR/data.tar.gz"

echo "[8/8] Writing SHA256SUMS.txt..."
(cd "$RELEASE_DIR" && sha256sum \
  "$(basename "$OUT_APPIMAGE")" \
  "$(basename "$OUT_TARBALL")" \
  "$(basename "$OUT_DEB")" > SHA256SUMS.txt)

echo "Cleaning temporary staging directories..."
rm -rf "$APPDIR" "$ROOT/out/portable" "$DEB_DIR"

ls -lh "$OUT_APPIMAGE" "$OUT_TARBALL" "$OUT_DEB" "$RELEASE_DIR/SHA256SUMS.txt"
cat "$RELEASE_DIR/SHA256SUMS.txt"
