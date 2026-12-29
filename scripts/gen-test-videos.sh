#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="${1:-logs/test-videos}"
mkdir -p "$OUT_DIR"

echo "Generating 15s 1280x720 test clips in $OUT_DIR ..."

gen_clip() {
  local name="$1"
  local fps="$2"
  shift 2
  echo "  -> $name (${fps} fps)"
  ffmpeg -hide_banner -v error -y \
    -f lavfi -i "testsrc2=size=1280x720:rate=${fps}:duration=15" \
    -f lavfi -i "sine=frequency=440:sample_rate=48000:duration=15" \
    -af "volume='if(lt(mod(t,1),0.06),0.9,0.03)':eval=frame" \
    -pix_fmt yuv420p \
    "$@" \
    "$OUT_DIR/$name"
}

gen_clip "h264-24fps.mp4" 24 -c:v libx264 -preset fast -crf 22 -c:a aac -b:a 128k -movflags +faststart
gen_clip "h264-30fps.mp4" 30 -c:v libx264 -preset fast -crf 22 -c:a aac -b:a 128k -movflags +faststart
gen_clip "h264-60fps.mp4" 60 -c:v libx264 -preset fast -crf 22 -c:a aac -b:a 128k -movflags +faststart
gen_clip "hevc-24fps.mp4" 24 -c:v libx265 -preset fast -crf 24 -tag:v hvc1 -c:a aac -b:a 128k -movflags +faststart
gen_clip "vp9-24fps.webm" 24 -c:v libvpx-vp9 -b:v 0 -crf 32 -deadline realtime -cpu-used 4 -c:a libopus -b:a 96k
gen_clip "av1-24fps.mkv" 24 -c:v libsvtav1 -preset 8 -crf 32 -c:a libopus -b:a 96k

cat > "$OUT_DIR/subtitles.vtt" <<'EOF'
WEBVTT

00:00.000 --> 00:02.000
Subtítulo de prueba 1 — verifica nitidez y artefactos (0–2 s)

00:02.000 --> 00:04.000
Subtítulo de prueba 2 — texto fijo sobre movimiento (2–4 s)

00:04.000 --> 00:06.000
Subtítulo de prueba 3 — sincronía de audio y vídeo (4–6 s)

00:06.000 --> 00:08.000
Subtítulo de prueba 4 — comprueba bordes con FG/filtros (6–8 s)

00:08.000 --> 00:10.000
Subtítulo de prueba 5 — pulso de audio cada segundo (8–10 s)

00:10.000 --> 00:12.000
Subtítulo de prueba 6 — texto pequeño y contrastado (10–12 s)

00:12.000 --> 00:15.000
Subtítulo de prueba 7 — fin del ciclo antes del bucle (12–15 s)
EOF

echo "Done:"
ls -lh "$OUT_DIR"
