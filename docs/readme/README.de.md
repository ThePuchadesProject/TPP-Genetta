<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Dein Streaming, Live-TV, Sport, Anime, Podcasts und lokale Medien in einem TV-Hub für Steam Deck und Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-E14C79?style=flat-square" alt="License: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Platform-Linux%20x86__64-1B202B?style=flat-square" alt="Platform: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetry-Zero-872E48?style=flat-square" alt="Telemetry: Zero" />
    <img src="https://img.shields.io/badge/Languages-20-1B202B?style=flat-square" alt="Languages: 20" />
  </p>

  <p>
    <a href="../../README.md">English (UK)</a> ·
    <a href="./README.en-US.md">English (US)</a> ·
    <a href="./README.es.md">Español</a> ·
    <a href="./README.ca-valencia.md">Valencià</a> ·
    <a href="./README.ca.md">Català</a> ·
    <a href="./README.eu.md">Euskara</a> ·
    <a href="./README.gl.md">Galego</a> ·
    <a href="./README.fr.md">Français</a> ·
    <strong>Deutsch</strong> ·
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

## Visueller Rundgang

### 1. Aufgeräumter Start, Designs & Personalisierung
Kompakte Kopfzeile mit Uhr, Profilmenü, Dunkel / OLED / Hell-Designs, 7 Akzentfarben und Listen-/Rasteransicht.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Aufgeräumter Start, Designs & Personalisierung" width="840" />
</div>

### 2. Multi-View (2–4 Streams + PiP-Overlay)
Bis zu 4 Live-Streams gleichzeitig in 16 Layouts, Solo-Audio, gespeicherte Szenen und 4–12 konfigurierbare Tabs.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multi-View (2–4 Streams + PiP-Overlay)" width="840" />
</div>

### 3. GPU-Filter & Zoom 21:9
6 GPU-Presets (Kino OLED, Sport, Anime, Nacht…), Gamma, Wärme, Schärfe, Zoom 21:9 und Audio-Boost (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPU-Filter & Zoom 21:9" width="840" />
</div>

### 4. Lokaler Player & Live-TV (M3U / HLS)
Lokale Videos & Audio mit Multi-Audio, eingebetteten MKV-Untertiteln und OpenSubtitles-Suche. M3U/HLS-Playlists mit Seitenpanel.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Lokaler Player & Live-TV (M3U / HLS)" width="840" />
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

## Was ist TPP Genetta?

Ein freier Open-Source-Medienhub für Steam Deck und Linux mit 137+ Diensten, M3U/HLS-TV, lokalen Medien und Plex/Jellyfin/Emby.

## Installation

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Datenschutz

Null Telemetrie, keine TPP-Server, optionaler Offline-Tracker-Schutz, RAM-Inkognito und keine DRM-Umgehungen.

## Aus dem Quellcode bauen

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autor

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparenz bei der Entwicklung

TPP Genetta ist ein privates Open-Source-Soloprojekt eines Web- und Backend-Entwicklers. KI-Tools wurden intensiv für einen Großteil des Desktop-/Electron-Codes und der visuellen Assets eingesetzt – zusammen mit eigener Produkt- und UX-Steuerung, Datenschutz- und Sicherheitsanforderungen sowie Tests auf echter Hardware (Steam Deck OLED). 100 % des Quellcodes sind unter `GPL-3.0-or-later` offen einsehbar, prüfbar und selbst kompilierbar.

## Lizenz

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
