<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Streaming, TV na żywo, sport, anime, podcasty i pliki lokalne w jednym hubie TV dla Steam Deck i Linux.</strong></p>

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
    <a href="./README.nl.md">Nederlands</a> ·
    <strong>Polski</strong> ·
    <a href="./README.ja.md">日本語</a> ·
    <a href="./README.ko.md">한국어</a> ·
    <a href="./README.zh-CN.md">简体中文</a> ·
    <a href="./README.ar.md">العربية</a> ·
    <a href="./README.ru.md">Русский</a> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## Przegląd wizualny

### 1. Przejrzysty ekran startowy i motywy
Górny pasek z zegarem, menu profilu, motywami Ciemny / OLED / Jasny, 7 akcentami i widokiem Lista/Siatka.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Przejrzysty ekran startowy i motywy" width="840" />
</div>

### 2. Wieloekran (2–4 transmisje + nakładka PiP)
Do 4 transmisji jednocześnie w 16 układach, Tylko dźwięk, zapisane sceny i 4–12 kart.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Wieloekran (2–4 transmisje + nakładka PiP)" width="840" />
</div>

### 3. Filtry GPU i Zoom 21:9
6 presetów GPU (Kino OLED, Sport, Anime, Noc…), Gamma, Ciepło, Ostrość, Zoom 21:9 i Wzmocnienie audio (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Filtry GPU i Zoom 21:9" width="840" />
</div>

### 4. Odtwarzacz lokalny i TV M3U / HLS
Pliki lokalne multi-audio z napisami MKV i wyszukiwaniem OpenSubtitles.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Odtwarzacz lokalny i TV M3U / HLS" width="840" />
</div>

---

## Zrzuty ekranu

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

## Czym jest TPP Genetta?

Wolny hub multimedialny open source dla Steam Deck i Linux: 137+ usług, TV M3U/HLS, pliki lokalne i Plex/Jellyfin/Emby.

## Instalacja

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Prywatność

Zero telemetrii, bez serwerów TPP, opcjonalna tarcza offline, incognito w RAM i bez omijania DRM.

## Budowanie ze źródeł

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autor

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Przejrzystość procesu tworzenia

TPP Genetta to hobbystyczny projekt open source programisty webowego i backendowego. Narzędzia AI były intensywnie wykorzystywane przy tworzeniu dużej części kodu desktopowego/Electron oraz zasobów wizualnych, równolegle z kierowaniem produktem i UX, wymaganiami dotyczącymi prywatności i bezpieczeństwa oraz testami na rzeczywistym sprzęcie Steam Deck OLED. 100% kodu źródłowego jest otwarte na licencji `GPL-3.0-or-later` — każdy może go przejrzeć, zweryfikować lub samodzielnie zbudować.

## Licencja

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
