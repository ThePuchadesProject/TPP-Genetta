<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Streaming, TV live, sport, anime, podcast e media locali in un unico hub TV per Steam Deck e Linux.</strong></p>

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
    <strong>Italiano</strong> ·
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

## Tour visivo

### 1. Home pulita, temi e personalizzazione
Barra superiore con orologio, menu profilo, temi Scuro / OLED / Chiaro, 7 accenti e vista Lista/Griglia.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Home pulita, temi e personalizzazione" width="840" />
</div>

### 2. Multi-View (2–4 flussi + PiP sovrapposto)
Fino a 4 flussi live in 16 layout, Audio solo, scene salvate e 4–12 schede configurabili.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multi-View (2–4 flussi + PiP sovrapposto)" width="840" />
</div>

### 3. Filtri GPU e Zoom 21:9
6 preset GPU (Cinema OLED, Sport, Anime, Notte…), Gamma, Calore, Nitidezza, Zoom 21:9 e Boost audio (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Filtri GPU e Zoom 21:9" width="840" />
</div>

### 4. Lettore locale e TV live (M3U / HLS)
File locali multi-audio con estrazione sottotitoli MKV e ricerca OpenSubtitles. Liste M3U/HLS con pannello laterale.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Lettore locale e TV live (M3U / HLS)" width="840" />
</div>

---

## Screenshot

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

## Cos'è TPP Genetta?

Un hub multimediale libero e open source per Steam Deck e Linux con 137+ servizi, TV M3U/HLS, file locali e Plex/Jellyfin/Emby.

## Installazione

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacy

Zero telemetria, nessun server TPP, Scudo offline opzionale, Incognito in RAM e nessun aggiramento DRM.

## Compilare dal sorgente

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autore

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Trasparenza sullo sviluppo

TPP Genetta è un progetto open source personale di uno sviluppatore web e backend. Strumenti di IA sono stati usati ampiamente per gran parte del codice desktop/Electron e delle risorse visive, insieme alla direzione prodotto e UX, ai requisiti di privacy e sicurezza e ai test su hardware reale (Steam Deck OLED). Il 100% del codice sorgente è aperto sotto licenza `GPL-3.0-or-later`, liberamente ispezionabile, verificabile e compilabile.

## Licenza

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
