#!/usr/bin/env python3
"""Generate a lightweight, language-agnostic looping demo WebM from real app screenshots."""

import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = [
    os.path.join(ROOT, "assets", "screenshots", "home-dark.png"),
    os.path.join(ROOT, "assets", "screenshots", "home-light.png"),
    os.path.join(ROOT, "assets", "screenshots", "controls.png"),
    os.path.join(ROOT, "assets", "screenshots", "settings-general.png"),
]
OUT = os.path.join(ROOT, "assets", "brand", "intro-demo.webm")

DURATION_PER_SLIDE = 3.4  # seconds
FADE = 0.6  # seconds crossfade


def main() -> int:
    for path in SHOTS:
        if not os.path.isfile(path):
            print(f"Missing screenshot: {path}", file=sys.stderr)
            return 1

    os.makedirs(os.path.dirname(OUT), exist_ok=True)

    # Smooth 4-slide crossfade loop: total duration = 4 * 3.4 - 3 * 0.6 = 11.8s
    # (Plus a gentle fade back to slide 0 would make it 12s seamless.)
    inputs = []
    for path in SHOTS:
        inputs.extend(["-loop", "1", "-t", str(DURATION_PER_SLIDE), "-i", path])
    # Repeat first screenshot at the end for a seamless loop transition
    inputs.extend(["-loop", "1", "-t", str(FADE + 0.4), "-i", SHOTS[0]])

    step = DURATION_PER_SLIDE - FADE
    filter_complex = (
        f"[0:v]format=yuv420p,fps=30[v0];"
        f"[1:v]format=yuv420p,fps=30[v1];"
        f"[2:v]format=yuv420p,fps=30[v2];"
        f"[3:v]format=yuv420p,fps=30[v3];"
        f"[4:v]format=yuv420p,fps=30[v4];"
        f"[v0][v1]xfade=transition=fade:duration={FADE}:offset={step:.2f}[x1];"
        f"[x1][v2]xfade=transition=fade:duration={FADE}:offset={step * 2:.2f}[x2];"
        f"[x2][v3]xfade=transition=fade:duration={FADE}:offset={step * 3:.2f}[x3];"
        f"[x3][v4]xfade=transition=fade:duration={FADE}:offset={step * 4:.2f}[out]"
    )

    cmd = [
        "ffmpeg",
        "-y",
        *inputs,
        "-filter_complex",
        filter_complex,
        "-map",
        "[out]",
        "-an",
        "-c:v",
        "libvpx-vp9",
        "-b:v",
        "0",
        "-crf",
        "32",
        "-pix_fmt",
        "yuv420p",
        "-row-mt",
        "1",
        "-deadline",
        "good",
        "-cpu-used",
        "4",
        OUT,
    ]

    print("Running ffmpeg to generate", OUT)
    res = subprocess.run(cmd)
    if res.returncode != 0:
        return res.returncode

    size_kb = os.path.getsize(OUT) / 1024
    print(f"Generated {OUT} ({size_kb:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
