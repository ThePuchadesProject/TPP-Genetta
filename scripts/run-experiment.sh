#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-default}"
shift || true

USE_MANGOHUD=0
URL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mangohud)
      USE_MANGOHUD=1
      shift
      ;;
    --url)
      URL="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      echo "Usage: $0 [default|angle-vulkan|zink] [--mangohud] [--url <url>]" >&2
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
if [[ -n "$URL" ]]; then
  export GENETTA_URL="$URL"
fi
if [[ "$USE_MANGOHUD" -eq 1 ]]; then
  export MANGOHUD=1
  export MANGOHUD_CONFIG="fps,frametime,cpu_stats,gpu_stats,gpu_temp,output_folder=$REPO_DIR/logs"
fi

echo "Launching TPP Genetta Phase 0 prototype (renderer=$GENETTA_RENDERER, mangohud=$USE_MANGOHUD)..."
exec ./node_modules/.bin/electron .
