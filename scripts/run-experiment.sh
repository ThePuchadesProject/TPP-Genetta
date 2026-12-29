#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-default}"
shift || true

USE_MANGOHUD=0
USE_X11=0
USE_MAKO=0
URL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mangohud)
      USE_MANGOHUD=1
      shift
      ;;
    --x11)
      USE_X11=1
      shift
      ;;
    --mako)
      USE_MAKO=1
      shift
      ;;
    --url)
      URL="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      echo "Usage: $0 [default|angle-vulkan|zink] [--x11] [--mako] [--mangohud] [--url <url>]" >&2
      exit 1
      ;;
  esac
done

case "$MODE" in
  default|angle-vulkan|zink) ;;
  *)
    echo "Invalid mode: $MODE (use default, angle-vulkan, or zink)" >&2
    exit 1
    ;;
esac

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# If not already inside genetta-dev container, re-exec inside it.
if [[ "${CONTAINER_ID:-}" != "genetta-dev" ]]; then
  ARGS=("$MODE")
  [[ "$USE_X11" -eq 1 ]] && ARGS+=("--x11")
  [[ "$USE_MAKO" -eq 1 ]] && ARGS+=("--mako")
  [[ "$USE_MANGOHUD" -eq 1 ]] && ARGS+=("--mangohud")
  [[ -n "$URL" ]] && ARGS+=("--url" "$URL")
  if command -v distrobox >/dev/null 2>&1; then
    exec distrobox enter genetta-dev -- bash -lc "cd '$REPO_DIR' && ./scripts/run-experiment.sh $(printf '%q ' "${ARGS[@]}")"
  else
    exec flatpak-spawn --host distrobox enter genetta-dev -- bash -lc "cd '$REPO_DIR' && ./scripts/run-experiment.sh $(printf '%q ' "${ARGS[@]}")"
  fi
fi

cd "$REPO_DIR"
mkdir -p logs

export GENETTA_RENDERER="$MODE"
if [[ "$MODE" == "zink" ]]; then
  export MESA_LOADER_DRIVER_OVERRIDE=zink
fi
if [[ "$USE_X11" -eq 1 ]]; then
  export GENETTA_OZONE=x11
fi
if [[ -n "$URL" ]]; then
  export GENETTA_URL="$URL"
fi
if [[ "$USE_MANGOHUD" -eq 1 ]]; then
  export MANGOHUD=1
  export MANGOHUD_CONFIG="fps,frametime,cpu_stats,gpu_stats,gpu_temp,output_folder=$REPO_DIR/logs"
fi

CMD=(./node_modules/.bin/electron .)
if [[ "$USE_MAKO" -eq 1 ]]; then
  MAKO_BIN="$HOME/.local/bin/mako-launch"
  if [[ ! -x "$MAKO_BIN" ]]; then
    echo "Error: $MAKO_BIN not found or not executable. Install MAKO first." >&2
    exit 1
  fi
  CMD=("$MAKO_BIN" "${CMD[@]}")
fi

echo "Launching TPP Genetta Phase 0 prototype (renderer=$GENETTA_RENDERER, ozone=${GENETTA_OZONE:-auto}, mako=$USE_MAKO, mangohud=$USE_MANGOHUD)..."
exec "${CMD[@]}"
