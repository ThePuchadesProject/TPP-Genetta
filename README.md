<div align="center">
  <img src="./assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Your streaming, live TV, sport, anime, and podcasts in one TV-style hub built for Steam Deck and Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-E14C79?style=flat-square" alt="License: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Platform-Linux%20x86__64-1B202B?style=flat-square" alt="Platform: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetry-Zero-872E48?style=flat-square" alt="Telemetry: Zero" />
    <img src="https://img.shields.io/badge/Languages-20-1B202B?style=flat-square" alt="Languages: 20" />
  </p>

  <p>
    <strong>English (UK)</strong> ·
    <a href="./docs/readme/README.en-US.md">English (US)</a> ·
    <a href="./docs/readme/README.es.md">Español</a> ·
    <a href="./docs/readme/README.ca-valencia.md">Valencià</a> ·
    <a href="./docs/readme/README.ca.md">Català</a> ·
    <a href="./docs/readme/README.eu.md">Euskara</a> ·
    <a href="./docs/readme/README.gl.md">Galego</a> ·
    <a href="./docs/readme/README.fr.md">Français</a> ·
    <a href="./docs/readme/README.de.md">Deutsch</a> ·
    <a href="./docs/readme/README.it.md">Italiano</a> ·
    <a href="./docs/readme/README.pt.md">Português (PT)</a> ·
    <a href="./docs/readme/README.pt-BR.md">Português (BR)</a> ·
    <a href="./docs/readme/README.nl.md">Nederlands</a> ·
    <a href="./docs/readme/README.pl.md">Polski</a> ·
    <a href="./docs/readme/README.ja.md">日本語</a> ·
    <a href="./docs/readme/README.ko.md">한국어</a> ·
    <a href="./docs/readme/README.zh-CN.md">简体中文</a> ·
    <a href="./docs/readme/README.ar.md">العربية</a> ·
    <a href="./docs/readme/README.ru.md">Русский</a> ·
    <a href="./docs/readme/README.tr.md">Türkçe</a>
  </p>
</div>

---

## Screenshots

| Home (Dark) | Home (Light) |
| :---: | :---: |
| ![Home screen in dark theme](./assets/screenshots/home-dark.png) | ![Home screen in light theme](./assets/screenshots/home-light.png) |

| Controller & Shortcuts | Settings |
| :---: | :---: |
| ![Controller preview and remapping](./assets/screenshots/controls.png) | ![General settings](./assets/screenshots/settings-general.png) |

---

## What is TPP Genetta?

**TPP Genetta** is a free, open-source media hub for **Steam Deck** and **Linux PCs** (SteamOS, Bazzite, Ubuntu, Fedora, Arch, and other handheld PCs).

Most streaming services do not offer native Linux or sofa-friendly TV apps. Instead of juggling browser tabs or maintaining dozens of separate Chrome shortcuts, TPP Genetta brings your favourite streaming platforms, live TV, sport, anime, podcasts, and home servers (**Plex**, **Jellyfin**, **Emby**) together in one clean, controller-first window.

## Why TPP Genetta instead of Chrome or loose shortcuts?

- **Built for controllers & sofas** — Works with Steam Deck, Xbox, PlayStation, and Nintendo Switch controllers straight out of the box, with 2D navigation, a virtual cursor, live SVG button previews, and customisable keyboard/gamepad bindings.
- **Truly isolated profiles** — Everyone gets their own separate logins, cookies, language, shortcuts, optional `scrypt`-hashed PIN, and kids mode with a strict domain allowlist.
- **Media controls that actually help** — A docked **Quick Media Panel** gives you brightness, contrast, saturation, and GPU sharpening (`<feConvolveMatrix>`) saved per website, playback speed, sleep timer, and real-time FPS/resolution stats with OLED refresh-rate tips.
- **Desktop Picture-in-Picture (PiP)** — Keep a compact floating window on top while working or browsing (includes a `kwin_wayland` helper for SteamOS Desktop Mode).
- **Audio & podcasts in the background** — Dedicated section for Spotify, Audible, Pocket Casts, TuneIn, and iVoox, with live `♪` tab indicators and Play/Pause/Mute controls right on Home.
- **Local Continue watching** — Remembers where you left off on long videos (`>= 2 min`) on your own device, with zero cloud accounts.
- **Private when you want it** — One-click **Incognito mode** runs 100% in RAM with WebRTC local-IP protection (verified working with Netflix DRM).
- **Optional per-profile WireGuard VPN** — Bring your own `.conf` file (100% optional, no built-in servers). Configs are encrypted with `AES-256-GCM`, run via bundled `wireproxy v1.1.3` with remote SOCKS5 DNS, WebRTC protection, and a **real kill switch** (no `DIRECT` fallback).
- **Empty M3U / HLS Live TV player** — Bring your own legal `.m3u`/`.m3u8` files or stream URLs (powered by `hls.js`, zero preloaded playlists), with groups, favourites, search, GPU filters, synced subtitles with offset adjustment, PiP, and quality/audio/subtitle selectors.
- **Multi-View split-screen (2–4 tabs)** — Watch up to 4 real DRM-capable streams simultaneously (including multiple tabs of the same site) with 6 layouts (`50/50`, `centred 16:9`, `top/bottom`, `focus + side`, `2×2`), custom background colour & gap, **Solo audio**, and zero-reload slot swapping.
- **One-click Steam integration** — Add TPP Genetta as a non-Steam game with custom matte artwork directly from Settings (duplicate-safe).

## What it is based on

- **Runtime:** Chromium via [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) with official **Widevine CDM** (`4.10.3112.0`).
- **Interface:** React `19.3.1`, TypeScript `5.9.3`, and Vite `8.4.6` following a clean boxless design with dark (default) and optional light themes.
- **Optional VPN engine:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC` licence), bundled and verified by `SHA-256`.
- **Optional HLS playback:** [`hls.js` `v1.7.5`](https://github.com/video-dev/hls.js) (`Apache-2.0` licence) for user-supplied M3U/M3U8 streams.
- **Honest User-Agent:** Identifies as standard Chrome for Linux — it never spoofs Windows, macOS, or Smart TVs to bypass service rules.

## Installation

Download the latest release from [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest):

| Format | Best for | Auto-updates |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | Recommended for Steam Deck (SteamOS), Bazzite, and most Linux distros. Works with **Add to Steam**. | Yes (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Portable archive for Linux setups without FUSE/AppImage support. | Manual |

### Run the AppImage

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
```

### Verify the download (`SHA-256`)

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

## Privacy & what it intentionally does NOT do

- **Zero telemetry:** no analytics, crash reporters, remote configs, or tracking.
- **No TPP servers:** nothing is sent to ThePuchadesProject.
- **Direct connections only:** traffic goes solely to websites you open, Google for Widevine CDM, and GitHub Releases for optional update checks (can be disabled in Settings).
- **No DRM/region bypasses:** respects each platform's own quality limits and terms on Linux.
- **No built-in VPN servers, no ad blocker, no cloud sync, no browser extensions** in v1.
- **No frame generation (MAKO / `lsfg-vk`):** tested on Steam Deck OLED and dropped because Chromium Vulkan presentation does not coexist reliably with GPU/VA-API decoding.

## Building from source

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
pnpm install
pnpm run typecheck
pnpm run package:appimage
```

Build outputs are written to `release/` (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-x86_64.tar.gz`, and `SHA256SUMS.txt`).

## Feedback, bugs & suggestions

Found a bug, want to suggest a platform/feature, or tested a streaming service?  
Open a form in [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (you can paste the anonymised summary from **Settings → About → Copy system info**).  
For private security reports, use [GitHub Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories).

## Documentation

- [SECURITY.md](./SECURITY.md) — security architecture, honest threat model, and privacy guarantees
- [COMPATIBILITY.md](./COMPATIBILITY.md) — real streaming & VA-API test results
- [DECISIONS.md](./DECISIONS.md) — chronological technical & product decisions
- [LEGAL.md](./LEGAL.md) — licensing, DRM, trademark, and compliance notes
- [CHANGELOG.md](./CHANGELOG.md) — release history
- [docs/steam-input.md](./docs/steam-input.md) — recommended Steam Input layout
- [LICENSE](./LICENSE) — GNU GPL v3.0 (`GPL-3.0-or-later` with GPLv3 §7 Widevine exception)

---

<div align="center">
  <p>Made by <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta is an independent project and is not affiliated with or endorsed by any third-party streaming platform.</sub></p>
</div>
