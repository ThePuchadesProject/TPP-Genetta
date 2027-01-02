<div align="center">
  <img src="./assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Your streaming, live TV, sport, anime, podcasts, and local media in one TV-style hub built for Steam Deck and Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-E14C79?style=flat-square" alt="License: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Platform-Linux%20x86__64-1B202B?style=flat-square" alt="Platform: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetry-Zero-872E48?style=flat-square" alt="Telemetry: Zero" />
    <img src="https://img.shields.io/badge/Languages-20-1B202B?style=flat-square" alt="Languages: 20" />
  </p>

  <p>
    <strong>English (UK)</strong> ·
    <a href="./docs/readme/README.es.md">Español</a>
  </p>
</div>

---

## Visual Tour

### 1. Uncluttered Home, Themes & Personalisation
Single-row topbar with live clock, compact profile menu, **Dark**, **OLED Pure Black**, and **Light** themes, 7 accent colours, List/Grid layouts, and pinned favourites.

<div align="center">
  <img src="./assets/demos/demo-home.webp" alt="Home screen, themes, and Settings demo" width="840" />
</div>

### 2. Multi-View (2–4 Live Screens + PiP Overlay)
Watch up to 4 real DRM-capable streams simultaneously across **16 layouts** (`50/50`, `70/30`, centred `16:9`, `Focus + side`, `2×2`, and **Overlay PiP 1+1 / 1+2**), with **Solo audio**, custom background colour & gap, saved scenes, and **4–12 configurable open tabs**.

<div align="center">
  <img src="./assets/demos/demo-multiview.webp" alt="Multi-View layouts and PiP overlay demo" width="840" />
</div>

### 3. Docked Media Panel, GPU Filters & Zoom 21:9
Real-time GPU image filters saved per site with **8 presets** (*Standard*, *Cinema OLED*, *Sports*, *Anime*, *Night*, *Shadow lift*, *Vivid*, *Documentary*), Brightness, Contrast, Saturation, Sharpness, Gamma, Warmth, **Shadow lift (OLED)**, **Zoom 21:9**, Audio Boost (up to `200%`), **Voice / dialogue boost**, Night Audio compression, and sleep timer.

<div align="center">
  <img src="./assets/demos/demo-filters.webp" alt="GPU image filters and Zoom 21:9 demo" width="840" />
</div>

### 4. Local Media Player & Live TV (M3U / HLS)
Play your own local videos & audio (`MP4`, `MKV`, `WebM`, `MOV`, `MP3`, `FLAC`, `OGG`, `Opus`, `WAV`, `M4A`) with **multi-audio track switching (including live AC-3/E-AC-3/DTS FFmpeg transcoding)**, **automatic sidecar `.srt`/`.vtt` subtitles**, **per-profile playback resume**, **embedded MKV subtitle extraction**, sync offset, and optional **OpenSubtitles search**. Import your own legal `.m3u`/`.m3u8` Live TV playlists with docked side panels and zero dimming backdrop.

<div align="center">
  <img src="./assets/demos/demo-players.webp" alt="Local multi-track player and Live TV M3U demo" width="840" />
</div>

### 5. My YouTube & Compact Fixed-Icon Top Bar
Follow YouTube channels via local RSS feeds with **no Google login and no API key**: custom groups with real channel icons, automatic **watch & search history**, **unwatched-only filter**, native **Subscribe / Save** button interception with live visual sync, and **QR Companion** from your phone. Across Web, Live TV, and Local Player, the top bar uses **fixed-position `20×20` icons** with a smooth animated active-option label pill for both mouse and gamepad (never shifting icons under your cursor).

---

## Screenshots

| Home (Dark) | Home (OLED Pure Black) |
| :---: | :---: |
| ![Home screen in dark theme](./assets/screenshots/home-dark.png) | ![Home screen in OLED theme](./assets/screenshots/home-oled.png) |

| Home (Light) | Controller & Shortcuts |
| :---: | :---: |
| ![Home screen in light theme](./assets/screenshots/home-light.png) | ![Controller preview and remapping](./assets/screenshots/controls.png) |

| Multi-View (Overlay 1+1) | Local Player (Multi-Audio & MKV Subtitles) |
| :---: | :---: |
| ![Multi-View overlay demo](./assets/screenshots/multiview.png) | ![Local player with embedded subtitles](./assets/screenshots/local-player.png) |

| My YouTube (RSS, Groups & History) | GPU Filters & Zoom 21:9 |
| :---: | :---: |
| ![My YouTube screen](./assets/screenshots/my-youtube.png) | ![GPU image filters and Zoom 21:9](./assets/screenshots/filters.png) |

---

## What is TPP Genetta?

**TPP Genetta** is a free, open-source media hub for **Steam Deck** and **Linux PCs** (SteamOS, Bazzite, Ubuntu, Fedora, Arch, and handheld PCs).

Instead of juggling dozens of browser tabs or maintaining separate Chrome shortcuts, TPP Genetta gathers **137+ streaming platforms**, **Live TV (M3U/HLS)**, **sport**, **anime**, **podcasts**, **local video/audio files**, and self-hosted servers (**Plex**, **Jellyfin**, **Emby**) in one clean, controller-first window.

## Why TPP Genetta instead of Chrome tabs?

- **Built for controllers & sofas** — Works with Steam Deck, Xbox, PlayStation, and Nintendo Switch controllers out of the box, with 2D spatial navigation, a virtual cursor, live SVG button previews, and customisable keyboard/gamepad bindings.
- **Truly isolated profiles** — Separate logins, cookies, language, avatars (custom colour/icon or photo), optional `scrypt`-hashed PIN, kids mode with strict domain allowlist, and drag-and-drop reorder.
- **Multi-View & configurable tabs** — Watch 2–4 live streams at once (16 layouts + PiP overlay + saved scenes) and pick your open-tab limit (`4`, `6`, `8`, or `12`).
- **Real media controls & GPU filters** — 8 OLED-ready presets, Shadow lift (OLED), Gamma, Warmth, Sharpness, Zoom 21:9, Audio Boost (`200%`), Voice/dialogue boost, Night Audio, desktop PiP (with `kwin_wayland` helper for SteamOS), and live FPS/resolution advisor.
- **Local Media Player & Live TV** — Multi-audio track selector (with live AC-3/E-AC-3/DTS FFmpeg transcoding), automatic sidecar `.srt`/`.vtt` subtitles, per-profile playback resume, embedded `.mkv` subtitle extraction (`SRT`/`ASS`/`WebVTT`), optional OpenSubtitles API key / web search, YouTube-style OSD with auto-hiding cursor, and docked side panels.
- **My YouTube (no Google login)** — Follow channels via local RSS feeds with custom groups, real channel icons, automatic watch & search history, unwatched-only filter, native Subscribe/Save interception with visual sync, and QR Companion from your phone.
- **Privacy & optional VPN** — Optional offline **Ad / Tracker / Popup Shield** (with strict Widevine/streaming safelist), RAM-only **Incognito mode** (verified working with Netflix DRM), and optional per-profile **WireGuard VPN** (config encrypted at rest with `AES-256-GCM`, bundled `wireproxy v1.1.3`, remote SOCKS5 DNS, real kill switch).
- **One-click Steam integration** — Add TPP Genetta as a non-Steam game with custom matte artwork directly from Settings.

## Built on

- **Runtime:** Chromium via [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) with official **Widevine CDM** (`4.10.3112.0`).
- **Interface:** React `19.3.1`, TypeScript `5.9.3`, and Vite `8.4.6` with Dark, OLED Pure Black, and Light themes + 7 accent presets.
- **Optional VPN engine:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC`), bundled and verified by `SHA-256`.
- **Optional HLS playback:** [`hls.js` `v1.7.5`](https://github.com/video-dev/hls.js) (`Apache-2.0`) for user-supplied M3U/M3U8 streams.
- **Honest User-Agent:** Identifies as standard Chrome for Linux — it never spoofs Windows, macOS, or Smart TVs.

## Installation

Download the latest release from [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest):

| Format | Best for | Auto-updates |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | Recommended for Steam Deck (SteamOS), Bazzite, and most Linux distros. Works with **Add to Steam**. | Yes (`SHA-256`) |
| **`TPP-Genetta-amd64.deb`** | Ubuntu, Debian, Linux Mint, and Pop!_OS (`sudo apt install ./TPP-Genetta-amd64.deb`). | Link to Releases |
| **`TPP-Genetta-x86_64.tar.gz`** | Portable archive for Linux setups without FUSE/AppImage support. | Manual |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
```

Verify download integrity (`SHA-256`):

```bash
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Verified compatibility (Steam Deck OLED)

Measured on real hardware — see [COMPATIBILITY.md](./COMPATIBILITY.md) for full logs and VA-API tables.

| Service | Plays | Real resolution | Notes |
| :--- | :---: | :--- | :--- |
| Netflix | Yes | `1920×1080` | Widevine ok; also verified in RAM-only Incognito |
| DAZN | Yes | `1920×1080` | Widevine ok, 0 dropped frames |
| Movistar Plus+ | Yes | `1024×576` – `1920×1080` | Widevine ok with GPU sharpness |
| YouTube (web) | Yes | `1920×1080` | `VaapiVideoDecoder` AV1 confirmed |
| Prime Video | Yes | `960×400` | SD without VMP (service limit on Linux) |
| Disney+ | Yes | `854×480` | Widevine ok (short test clip) |
| Spotify | Yes | Audio | Web player + MPRIS media keys |

## Privacy & honest boundaries

- **Zero telemetry:** no analytics, crash reporters, remote configs, or tracking.
- **No TPP servers:** nothing is sent to ThePuchadesProject.
- **Optional offline Shield:** blocks known ad/tracker/popup domains locally without weakening Widevine/streaming domains.
- **Opt-in external requests only:** websites you open, Google for Widevine CDM, optional GitHub Releases update checks, and optional on-demand OpenSubtitles searches you trigger yourself.
- **No DRM/region bypasses**, **no preloaded M3U lists**, **no built-in VPN servers**, and **no cloud sync**.

## Building from source

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Author & feedback

Created by **José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/)

Found a bug or want to suggest a feature? Open an issue in [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (you can paste the anonymised summary from **Settings → About → Copy system info**).

### Development transparency

TPP Genetta is a solo open-source hobby project by a web and backend developer. AI tools were used extensively for much of the desktop/Electron code and visual assets, alongside hands-on product and UX direction, privacy/security requirements, and real-hardware testing on a Steam Deck OLED. 100% of the source code is open under `GPL-3.0-or-later` for anyone to inspect, audit, or build from source.

## Licence

Licensed under **`GPL-3.0-or-later`** with the Widevine CDM exception (§7). See [LICENSE](./LICENSE).
