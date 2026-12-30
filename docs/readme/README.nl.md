<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Streaming, Live TV, sport, anime, podcasts en lokale media in één TV-hub voor Steam Deck en Linux.</strong></p>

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
    <a href="./README.de.md">Deutsch</a> ·
    <a href="./README.it.md">Italiano</a> ·
    <a href="./README.pt.md">Português (PT)</a> ·
    <a href="./README.pt-BR.md">Português (BR)</a> ·
    <strong>Nederlands</strong> ·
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

## Visuele rondleiding

### 1. Rustig startscherm, thema's & personalisatie
Strakke bovenbalk met klok, profielmenu, Donker / OLED / Licht, 7 accenten en Lijst/Raster.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Rustig startscherm, thema's & personalisatie" width="840" />
</div>

### 2. Multi-View (2–4 streams + PiP-overlay)
Tot 4 streams tegelijk in 16 indelingen, Solo-audio, opgeslagen scènes en 4–12 instelbare tabbladen.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multi-View (2–4 streams + PiP-overlay)" width="840" />
</div>

### 3. GPU-filters & Zoom 21:9
6 GPU-presets (Bioscoop OLED, Sport, Anime, Nacht…), Gamma, Warmte, Scherpte, Zoom 21:9 en Audioboost (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPU-filters & Zoom 21:9" width="840" />
</div>

### 4. Lokale speler & Live TV (M3U / HLS)
Lokale media met multi-audio, MKV-ondertitelextractie en OpenSubtitles-zoekfunctie.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Lokale speler & Live TV (M3U / HLS)" width="840" />
</div>

---

## Schermafbeeldingen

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

## Wat is TPP Genetta?

Een gratis open-source mediahub voor Steam Deck en Linux met 137+ diensten, M3U/HLS Live TV, lokale bestanden en Plex/Jellyfin/Emby.

## Installatie

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacy

Geen telemetrie, geen TPP-servers, optioneel offline schild, RAM-incognito en geen DRM-omzeilingen.

## Bouwen vanaf broncode

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Auteur

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparantie over de ontwikkeling

TPP Genetta is een persoonlijk open-source soloproject van een web- en backendontwikkelaar. AI-tools zijn intensief gebruikt voor een groot deel van de desktop-/Electron-code en visuele middelen, naast eigen product- en UX-richting, privacy- en beveiligingseisen en tests op echte hardware (Steam Deck OLED). 100% van de broncode is open onder `GPL-3.0-or-later` en kan door iedereen worden ingekeken, gecontroleerd of zelf gebouwd.

## Licentie

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
