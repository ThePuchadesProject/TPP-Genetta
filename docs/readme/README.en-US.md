<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Your streaming, live TV, sports, anime, podcasts, and local media in one TV-style hub built for Steam Deck and Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-E14C79?style=flat-square" alt="License: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Platform-Linux%20x86__64-1B202B?style=flat-square" alt="Platform: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetry-Zero-872E48?style=flat-square" alt="Telemetry: Zero" />
    <img src="https://img.shields.io/badge/Languages-20-1B202B?style=flat-square" alt="Languages: 20" />
  </p>

  <p>
    <a href="../../README.md">English (UK)</a> ·
    <strong>English (US)</strong> ·
    <a href="./README.es.md">Español</a> ·
    <a href="./README.ca-valencia.md">Valencià</a> ·
    <a href="./README.ca.md">Català</a> ·
    <a href="./README.eu.md">Euskara</a> ·
    <a href="./README.gl.md">Galego</a> ·
    <a href="./README.fr.md">Français</a> ·
    <a href="./README.de.md">Deutsch</a> ·
    <a href="./README.it.md">Italiano</a> ·
    <a href="./README.pt.md">Português (PT)</a> ·
    <a href="./README.pt-BR.md">Português (BR)</a> ·
    <a href="./README.nl.md">Nederlands</a> ·
    <a href="./README.pl.md">Polski</a> ·
    <a href="./README.ja.md">日本語</a> ·
    <a href="./README.ko.md">한국어</a> ·
    <a href="./README.zh-CN.md">简体中文</a> ·
    <a href="./README.ar.md">العربية</a> ·
    <a href="./README.ru.md">Русский</a> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## Visual Tour

### 1. Uncluttered Home, Themes & Personalization
Single-row topbar with live clock, compact profile menu, Dark, OLED Pure Black, and Light themes, 7 accent colors, List/Grid layouts, and pinned favorites.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Uncluttered Home, Themes & Personalization" width="840" />
</div>

### 2. Multi-View (2–4 Live Screens + PiP Overlay)
Watch up to 4 real DRM-capable streams simultaneously across 16 layouts (50/50, 70/30, centered 16:9, Focus + side, 2×2, Overlay PiP 1+1 / 1+2), Solo audio, saved scenes, and 4–12 configurable open tabs.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multi-View (2–4 Live Screens + PiP Overlay)" width="840" />
</div>

### 3. Docked Media Panel, GPU Filters & Zoom 21:9
Real-time GPU image filters saved per site with 6 presets (Standard, Cinema OLED, Sports, Anime / Vivid, Night, Shadow lift), Brightness, Contrast, Saturation, Sharpness, Gamma, Warmth, Zoom 21:9, Audio Boost (200%), and Night Audio.

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Docked Media Panel, GPU Filters & Zoom 21:9" width="840" />
</div>

### 4. Local Media Player & Live TV (M3U / HLS)
Play local videos & audio with multi-audio track switching, embedded MKV subtitle extraction, sync offset, and optional OpenSubtitles search. Import your own legal M3U/HLS playlists with docked side panels.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Local Media Player & Live TV (M3U / HLS)" width="840" />
</div>

---

## Screenshots

| Dark | OLED |
| :---: | :---: |
| ![Home dark](../../assets/screenshots/home-dark.png) | ![Home OLED](../../assets/screenshots/home-oled.png) |

| Light | Controls |
| :---: | :---: |
| ![Home light](../../assets/screenshots/home-light.png) | ![Controls](../../assets/screenshots/controls.png) |

| Multi-View | Local Player |
| :---: | :---: |
| ![Multi-View](../../assets/screenshots/multiview.png) | ![Local Player](../../assets/screenshots/local-player.png) |

---

## What is TPP Genetta?

TPP Genetta is a free, open-source media hub for Steam Deck and Linux PCs (SteamOS, Bazzite, Ubuntu, Fedora, Arch). It brings 137+ streaming services, Live TV (M3U/HLS), sports, anime, podcasts, local media files, and Plex/Jellyfin/Emby into one controller-first window.

## Installation

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacy & Honest Boundaries

Zero telemetry, no TPP servers, optional offline Ad/Tracker Shield (with strict Widevine safelist), RAM-only Incognito, no DRM/region bypasses, no preloaded M3U lists, and no built-in VPN servers.

## Build from source

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Author & Feedback

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Development transparency

TPP Genetta is a solo open-source hobby project by a web and backend developer. AI tools were used extensively for much of the desktop/Electron code and visual assets, alongside hands-on product and UX direction, privacy/security requirements, and real-hardware testing on a Steam Deck OLED. 100% of the source code is open under `GPL-3.0-or-later` for anyone to inspect, audit, or build from source.

## License

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
