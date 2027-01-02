#!/usr/bin/env python3
"""Record 4 real, 100%-legal demo clips (WebM + Animated WebP) and updated screenshots
from a live isolated TPP Genetta instance using synthetic ffmpeg media.
"""

from __future__ import annotations

import functools
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
APP_BIN = ROOT / "release" / "TPP-Genetta-x86_64.AppImage"
DIST_MAIN = ROOT / "dist" / "main" / "index.js"
BRAND_DIR = ROOT / "assets" / "brand"
DEMOS_DIR = ROOT / "assets" / "demos"
SHOTS_DIR = ROOT / "assets" / "screenshots"


def run(cmd: list[str], **kwargs) -> None:
    print("+", " ".join(str(x) for x in cmd), flush=True)
    subprocess.run(cmd, check=True, **kwargs)


def load_font(size: int, bold: bool = False):
    from PIL import ImageFont
    candidates = [
        "/usr/share/fonts/gnu-free/FreeSansBold.ttf" if bold else "/usr/share/fonts/gnu-free/FreeSans.ttf",
        "/usr/share/fonts/google-crosextra-caladea/Caladea-Bold.ttf" if bold else "/usr/share/fonts/google-crosextra-caladea/Caladea-Regular.ttf",
    ]
    for fp in candidates:
        if Path(fp).is_file():
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def make_text_overlay(
    out_path: Path,
    title: str,
    subtitle: str,
    subtitle_color: tuple[int, int, int, int],
    box: bool = False,
    badge: str | None = None,
    x_center: int | None = None,
) -> Path:
    img = Image.new("RGBA", (1280, 720), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    f_title = load_font(44, bold=True)
    f_sub = load_font(24, bold=False)

    if badge:
        f_badge = load_font(32, bold=True)
        draw.rounded_rectangle((40, 36, 480, 108), radius=10, fill=(0, 0, 0, 170))
        draw.text((64, 54), badge, font=f_badge, fill=(255, 255, 255, 255))

    tb = draw.textbbox((0, 0), title, font=f_title)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    sb = draw.textbbox((0, 0), subtitle, font=f_sub)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]

    cx = 640 if x_center is None else x_center
    tx = int(cx - tw / 2)
    ty = 318 - th // 2
    sx = int(cx - sw / 2)
    sy = 382 - sh // 2

    if box:
        bw = max(tw, sw) + 60
        bx0 = int(cx - bw / 2)
        draw.rounded_rectangle((bx0, ty - 24, bx0 + bw, sy + sh + 26), radius=14, fill=(0, 0, 0, 130))

    draw.text((tx, ty), title, font=f_title, fill=(255, 255, 255, 255))
    draw.text((sx, sy), subtitle, font=f_sub, fill=subtitle_color)
    img.save(out_path, "PNG")
    return out_path


def generate_synthetic_media(media_dir: Path) -> dict[str, Path]:
    media_dir.mkdir(parents=True, exist_ok=True)

    # 1. Cinema 21:9 letterboxed video (vivid sunset gradient + moving bar)
    cinema_ov = make_text_overlay(
        media_dir / "cinema_ov.png",
        "CINEMA 21:9 DEMO",
        "OLED · Gamma · Warmth · Shadow lift · Zoom 21:9",
        (242, 194, 207, 255),
        box=True,
    )
    cinema_mp4 = media_dir / "cinema-219.mp4"
    run([
        "ffmpeg", "-y", "-v", "error",
        "-f", "lavfi", "-i",
        "testsrc2=size=1280x540:rate=24:duration=12,hue=H=0.35*t:s=1.3,pad=1280:720:0:90:black",
        "-i", str(cinema_ov),
        "-f", "lavfi", "-i", "sine=frequency=220:duration=12",
        "-filter_complex", "[0:v][1:v]overlay=0:0[v]",
        "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-c:a", "aac", "-shortest", str(cinema_mp4),
    ])

    # 2. Live Sports feed (stadium emerald + scoreboard)
    sports_ov = make_text_overlay(
        media_dir / "sports_ov.png",
        "SPORTS STREAM · 1080p",
        "Multi-View · Solo Audio · Mix",
        (124, 242, 197, 255),
        badge="LIVE  GEN  2 - 1  DEV",
    )
    sports_mp4 = media_dir / "sports-live.mp4"
    run([
        "ffmpeg", "-y", "-v", "error",
        "-f", "lavfi", "-i",
        "color=c=0x134E3A:s=1280x720:r=24:d=12,"
        "drawbox=x='mod(t*220,1280)':y=200:w=18:h=320:color=white@0.22:t=fill",
        "-i", str(sports_ov),
        "-f", "lavfi", "-i", "sine=frequency=330:duration=12",
        "-filter_complex", "[0:v][1:v]overlay=0:0[v]",
        "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-c:a", "aac", "-shortest", str(sports_mp4),
    ])

    # 3. Studio / Music feed (deep violet/pink theme)
    studio_ov = make_text_overlay(
        media_dir / "studio_ov.png",
        "STUDIO & PODCAST FEED",
        "Background Audio · Solo / Mix",
        (216, 180, 254, 255),
        x_center=760,
    )
    studio_mp4 = media_dir / "studio-feed.mp4"
    run([
        "ffmpeg", "-y", "-v", "error",
        "-f", "lavfi", "-i",
        "color=c=0x1C1430:s=1280x720:r=24:d=12,"
        "drawbox=x=120:y='360-120*abs(sin(t*3))':w=60:h='240*abs(sin(t*3))':color=0xE14C79@0.85:t=fill,"
        "drawbox=x=210:y='360-160*abs(sin(t*2.4+1))':w=60:h='320*abs(sin(t*2.4+1))':color=0x8B5CF6@0.85:t=fill,"
        "drawbox=x=300:y='360-140*abs(sin(t*3.7+2))':w=60:h='280*abs(sin(t*3.7+2))':color=0x06B6D4@0.85:t=fill",
        "-i", str(studio_ov),
        "-f", "lavfi", "-i", "sine=frequency=440:duration=12",
        "-filter_complex", "[0:v][1:v]overlay=0:0[v]",
        "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-c:a", "aac", "-shortest", str(studio_mp4),
    ])

    # 4. Local MKV with 2 audio tracks (spa/eng) + 2 embedded SRT subtitles (spa/eng)
    srt_es = media_dir / "es.srt"
    srt_en = media_dir / "en.srt"
    srt_es.write_text(
        "1\n00:00:00,000 --> 00:00:04,000\nSubtítulo incrustado en español (MKV)\n\n"
        "2\n00:00:04,000 --> 00:00:12,000\nCambia pista de audio y sincronía al instante\n",
        encoding="utf-8",
    )
    srt_en.write_text(
        "1\n00:00:00,000 --> 00:00:04,000\nEmbedded English MKV subtitle track\n\n"
        "2\n00:00:04,000 --> 00:00:12,000\nSwitch audio tracks and sync offset live\n",
        encoding="utf-8",
    )
    local_ov = make_text_overlay(
        media_dir / "local_ov.png",
        "LOCAL MEDIA PLAYER",
        "Multi-Audio (SPA / ENG / AC-3) · Auto Subtitles · Resume",
        (168, 181, 209, 255),
    )
    local_mkv = media_dir / "Genetta.Showcase.2026.1080p.mkv"
    run([
        "ffmpeg", "-y", "-v", "error",
        "-f", "lavfi", "-i",
        "color=c=0x141B29:s=1280x720:r=24:d=12,drawbox=x=0:y=0:w=1280:h=8:color=0xE14C79:t=fill",
        "-i", str(local_ov),
        "-f", "lavfi", "-i", "sine=frequency=260:duration=12",
        "-f", "lavfi", "-i", "sine=frequency=390:duration=12",
        "-i", str(srt_es),
        "-i", str(srt_en),
        "-filter_complex", "[0:v][1:v]overlay=0:0[v]",
        "-map", "[v]", "-map", "2:a", "-map", "3:a", "-map", "4:s", "-map", "5:s",
        "-c:v", "libvpx", "-b:v", "700k",
        "-c:a", "libopus",
        "-c:s", "srt",
        "-metadata:s:a:0", "language=spa", "-metadata:s:a:0", "title=Español",
        "-metadata:s:a:1", "language=eng", "-metadata:s:a:1", "title=English",
        "-metadata:s:s:0", "language=spa", "-metadata:s:s:0", "title=Español SRT",
        "-metadata:s:s:1", "language=eng", "-metadata:s:s:1", "title=English SRT",
        "-shortest", str(local_mkv),
    ])

    # 5. Local HLS stream + M3U playlist
    hls_dir = media_dir / "hls"
    hls_dir.mkdir(exist_ok=True)
    live_ov = make_text_overlay(
        media_dir / "live_ov.png",
        "LIVE TV · M3U / HLS DEMO",
        "Docked panel · Zero dimming backdrop",
        (245, 158, 11, 255),
    )
    live_m3u8 = hls_dir / "live.m3u8"
    run([
        "ffmpeg", "-y", "-v", "error",
        "-f", "lavfi", "-i",
        "color=c=0x111927:s=1280x720:r=24:d=10",
        "-i", str(live_ov),
        "-f", "lavfi", "-i", "sine=frequency=300:duration=10",
        "-filter_complex", "[0:v][1:v]overlay=0:0[v]",
        "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-preset", "ultrafast", "-g", "48", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-f", "hls", "-hls_time", "2", "-hls_list_size", "0",
        "-hls_segment_filename", str(hls_dir / "seg_%03d.ts"),
        str(live_m3u8),
    ])

    # HTML wrapper pages for the 3 streams
    watch_dir = media_dir / "watch"
    watch_dir.mkdir(exist_ok=True)
    for slug, video_file in [
        ("cinema", "/cinema-219.mp4"),
        ("sports", "/sports-live.mp4"),
        ("studio", "/studio-feed.mp4"),
    ]:
        (watch_dir / f"{slug}.html").write_text(
            f"""<!doctype html>
<html><head><meta charset="utf-8"><title>{slug.title()}</title>
<style>html,body{{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;}}
video{{width:100%;height:100%;object-fit:contain;display:block;}}</style></head>
<body><video src="{video_file}" autoplay muted loop playsinline></video></body></html>""",
            encoding="utf-8",
        )

    return {
        "local_mkv": local_mkv,
        "live_m3u8": live_m3u8,
    }


def seed_demo_profile(profile_dir: Path) -> None:
    profile_dir.mkdir(parents=True, exist_ok=True)
    store_data = {
        "version": 1,
        "settings": {
            "locale": "en-GB",
            "onboardingCompleted": True,
            "homeTourCompleted": True,
            "textSize": "normal",
            "uiScale": "deck",
            "theme": "dark",
            "accentPreset": "raspberry",
            "homeLayout": "list",
            "showClock": True,
            "autoLoginProfileId": "demo-profile",
            "animationsEnabled": True,
            "preventSleepDuringPlayback": False,
            "blockTrackers": True,
            "restoreTabsOnStartup": False,
            "maxTabs": 8,
            "videoDecodeMode": "hardware",
            "autoCheckUpdates": False,
            "openSubtitlesApiKey": "",
            "multiViewBgColor": "#0E121B",
            "multiViewGap": 6,
            "multiViewOverlayCorner": "bottom-right",
            "multiViewOverlaySize": "medium",
        },
        "profiles": [
            {
                "id": "demo-profile",
                "name": "Alex",
                "isKids": False,
                "locale": "en-GB",
                "pinSalt": None,
                "pinHash": None,
                "avatarColor": "#E14C79",
                "avatarIcon": "gamepad",
                "shortcuts": [
                    {"id": "youtube", "name": "YouTube", "url": "https://www.youtube.com/", "category": "movies", "accentColor": "#FF0000", "isFavorite": True},
                    {"id": "netflix", "name": "Netflix", "url": "https://www.netflix.com/", "category": "movies", "accentColor": "#E50914"},
                    {"id": "twitch", "name": "Twitch", "url": "https://www.twitch.tv/", "category": "live", "accentColor": "#9146FF"},
                    {"id": "crunchyroll", "name": "Crunchyroll", "url": "https://www.crunchyroll.com/", "category": "anime", "accentColor": "#F47521"},
                    {"id": "jellyfin", "name": "Jellyfin", "url": "https://demo.jellyfin.org/", "category": "selfhosted", "accentColor": "#00A4DC"},
                    {"id": "spotify", "name": "Spotify", "url": "https://open.spotify.com/", "category": "music", "accentColor": "#1DB954", "isFavorite": True},
                    {"id": "audible", "name": "Audible", "url": "https://www.audible.com/", "category": "music", "accentColor": "#F8991D"},
                    {"id": "pocketcasts", "name": "Pocket Casts", "url": "https://play.pocketcasts.com/", "category": "music", "accentColor": "#F43E37"},
                ],
                "allowedDomains": [],
                "extraAllowedDomains": [],
                "continueWatching": [],
                "multiViewPresets": [],
            }
        ],
    }
    (profile_dir / "genetta-store.json").write_text(
        json.dumps(store_data, indent=2), encoding="utf-8"
    )
    import time
    now_ms = int(time.time() * 1000)
    channels_data = {
        "channels": [
            {
                "channelId": "UCGenettaDemoChannel0001",
                "title": "Genetta Tech",
                "group": "Tech",
                "groupIds": ["demo-group-tech"],
                "addedAt": now_ms - 86_400_000,
                "watchCount": 1,
            },
            {
                "channelId": "UCGenettaDemoChannel0002",
                "title": "Deck Gaming",
                "group": "Gaming",
                "groupIds": ["demo-group-gaming"],
                "addedAt": now_ms - 43_200_000,
                "watchCount": 0,
            },
        ],
        "groups": [
            {"id": "demo-group-tech", "name": "Tech"},
            {"id": "demo-group-gaming", "name": "Gaming"},
        ],
        "videos": [],
        "watchLater": [],
        "history": [],
        "searchHistory": ["Steam Deck OLED", "Linux gaming"],
        "hideShorts": True,
        "lastRefreshedAt": now_ms,
    }
    (profile_dir / "channels-demo-profile.json").write_text(
        json.dumps(channels_data, indent=2), encoding="utf-8"
    )


def composite_png(png_path: Path, json_path: Path | None) -> Image.Image:
    base = Image.open(png_path).convert("RGBA")
    if json_path and json_path.is_file():
        overlays = json.loads(json_path.read_text(encoding="utf-8"))
        for ov in overlays:
            ov_path = png_path.parent / ov["file"]
            if not ov_path.is_file():
                continue
            child = Image.open(ov_path).convert("RGBA")
            w, h = int(ov["width"]), int(ov["height"])
            if w > 0 and h > 0 and child.size != (w, h):
                child = child.resize((w, h), Image.Resampling.LANCZOS)
            base.alpha_composite(child, (int(ov["x"]), int(ov["y"])))
    return base


def frame_canvas(img: Image.Image, out_w: int = 960, out_h: int = 600) -> Image.Image:
    canvas = Image.new("RGBA", (out_w, out_h), (13, 16, 23, 255))
    inner_w = out_w - 36
    inner_h = out_h - 36
    resized = img.resize((inner_w, inner_h), Image.Resampling.LANCZOS)
    radius = 16
    mask = Image.new("L", (inner_w, inner_h), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, inner_w - 1, inner_h - 1), radius=radius, fill=255)

    # Subtle drop shadow
    shadow = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((18, 22, out_w - 18, out_h - 14), radius=radius, fill=(0, 0, 0, 140))
    shadow = shadow.filter(ImageFilter.GaussianBlur(8))
    canvas.alpha_composite(shadow)

    canvas.paste(resized, (18, 18), mask)
    bd = ImageDraw.Draw(canvas)
    bd.rounded_rectangle((18, 18, out_w - 19, out_h - 19), radius=radius, outline=(242, 240, 244, 28), width=1)
    return canvas.convert("RGB")


def encode_clip(clip_dir: Path, name: str) -> None:
    raw_frames = sorted(p for p in clip_dir.glob("frame-*.png") if "-slot" not in p.name)
    if not raw_frames:
        print(f"WARNING: no frames captured for {name}", file=sys.stderr)
        return
    comp_dir = clip_dir / "comp"
    comp_dir.mkdir(exist_ok=True)
    for idx, p in enumerate(raw_frames):
        jp = p.with_suffix(".json")
        comp = composite_png(p, jp if jp.is_file() else None)
        framed = frame_canvas(comp, 960, 600)
        framed.save(comp_dir / f"c-{idx:04d}.png", "PNG")

    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    DEMOS_DIR.mkdir(parents=True, exist_ok=True)
    out_webm = BRAND_DIR / f"demo-{name}.webm"
    out_webp = DEMOS_DIR / f"demo-{name}.webp"

    # WebM (VP9, compact for AppImage)
    run([
        "ffmpeg", "-y", "-v", "error",
        "-framerate", "12",
        "-i", str(comp_dir / "c-%04d.png"),
        "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "33",
        "-pix_fmt", "yuv420p", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4",
        str(out_webm),
    ])

    # Animated WebP (24-bit crisp loop for GitHub README)
    run([
        "ffmpeg", "-y", "-v", "error",
        "-framerate", "10",
        "-i", str(comp_dir / "c-%04d.png"),
        "-vcodec", "libwebp_anim", "-loop", "0",
        "-quality", "72", "-compression_level", "4",
        "-an", str(out_webp),
    ])

    print(
        f"Encoded {name}: WebM={out_webm.stat().st_size / 1024:.0f} KB, "
        f"WebP={out_webp.stat().st_size / 1024:.0f} KB ({len(raw_frames)} frames)"
    )


def main() -> int:
    work = Path(tempfile.mkdtemp(prefix="genetta-demo-"))
    try:
        media_dir = work / "media"
        profile_dir = work / "profile"
        frames_dir = work / "frames"
        frames_dir.mkdir(parents=True, exist_ok=True)

        assets = generate_synthetic_media(media_dir)
        seed_demo_profile(profile_dir)

        # Start local HTTP server on ephemeral port
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(media_dir))
        httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
        port = httpd.server_address[1]
        server_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        server_thread.start()

        base_url = f"http://127.0.0.1:{port}"
        channels_m3u = media_dir / "channels.m3u"
        channels_m3u.write_text(
            "#EXTM3U\n"
            '#EXTINF:-1 group-title="Demo",Genetta Live TV\n'
            f"{base_url}/hls/live.m3u8\n"
            '#EXTINF:-1 group-title="Demo",Cinema 21:9 Stream\n'
            f"{base_url}/cinema-219.mp4\n"
            '#EXTINF:-1 group-title="Sports",Sports Feed HD\n'
            f"{base_url}/sports-live.mp4\n",
            encoding="utf-8",
        )

        env = os.environ.copy()
        env.pop("ELECTRON_RUN_AS_NODE", None)
        env["GENETTA_RECORD_SUITE"] = str(frames_dir)
        env["GENETTA_DEMO_URL"] = base_url
        env["GENETTA_DEMO_MKV"] = str(assets["local_mkv"])
        env["GENETTA_DEMO_M3U"] = f"{base_url}/channels.m3u"

        electron_bin = ROOT / "node_modules" / ".bin" / "electron"
        cmd = [str(electron_bin), str(ROOT), f"--user-data-dir={profile_dir}"]
        if os.environ.get("GENETTA_USE_APPIMAGE") == "1" and APP_BIN.is_file():
            cmd = [str(APP_BIN), f"--user-data-dir={profile_dir}"]

        run(cmd, env=env)
        httpd.shutdown()

        # Composite & encode the 4 clips
        for clip_name in ("home", "multiview", "filters", "players"):
            cdir = frames_dir / clip_name
            if cdir.is_dir():
                encode_clip(cdir, clip_name)

        # Save refreshed static screenshots
        SHOTS_DIR.mkdir(parents=True, exist_ok=True)
        cap_shots = frames_dir / "screenshots"
        if cap_shots.is_dir():
            for png in sorted(cap_shots.glob("*.png")):
                if "-slot" in png.name:
                    continue
                jp = png.with_suffix(".json")
                comp = composite_png(png, jp if jp.is_file() else None)
                comp.convert("RGB").save(SHOTS_DIR / png.name, "PNG", optimize=True)
                print(f"Saved screenshot: {SHOTS_DIR / png.name}")
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
