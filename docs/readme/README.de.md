<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Streaming, Live-TV, Sport, Anime und Podcasts in einem TV-Mediacenter für Steam Deck und Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/Lizenz-GPL--3.0--or--later-E14C79?style=flat-square" alt="Lizenz: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Plattform-Linux%20x86__64-1B202B?style=flat-square" alt="Plattform: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetrie-Keine-872E48?style=flat-square" alt="Telemetrie: Keine" />
    <img src="https://img.shields.io/badge/Sprachen-18-1B202B?style=flat-square" alt="Sprachen: 18" />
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

## Screenshots

| Startseite (Dunkel) | Startseite (Hell) |
| :---: | :---: |
| ![Startseite im dunklen Design](../../assets/screenshots/home-dark.png) | ![Startseite im hellen Design](../../assets/screenshots/home-light.png) |

| Controller & Tastenkürzel | Einstellungen |
| :---: | :---: |
| ![Controller-Vorschau und Neubelegung](../../assets/screenshots/controls.png) | ![Allgemeine Einstellungen](../../assets/screenshots/settings-general.png) |

---

## Was ist TPP Genetta?

**TPP Genetta** ist ein kostenloses Open-Source-Mediacenter für **Steam Deck** und **Linux-PCs** (SteamOS, Bazzite, Ubuntu, Fedora, Arch und andere Handheld-PCs).

Die meisten Streaming-Dienste bieten keine native Linux-App für Sofa und Controller. TPP Genetta bündelt Streaming, Live-TV, Sport, Anime, Podcasts und eigene Server (**Plex**, **Jellyfin**, **Emby**) in einer übersichtlichen Oberfläche.

## Was es besser macht als Chrome oder einzelne Verknüpfungen

- **Für Controller gebaut** — Steam Deck, Xbox, PlayStation und Nintendo Switch direkt unterstützt, mit 2D-Navigation, virtuellem Cursor, adaptiver SVG-Vorschau und frei belegbaren Tasten.
- **Echte getrennte Profile** — Eigene Logins, Cookies, Sprache, Verknüpfungen, optionale `scrypt`-PIN und Kindermodus mit strikter Domain-Allowlist.
- **Medien-Schnellpanel** — Helligkeit, Kontrast, Sättigung und GPU-Schärfe (`<feConvolveMatrix>`) pro Website, Geschwindigkeit, Sleep-Timer sowie FPS-/Auflösungs-Statistiken inkl. OLED-Hz-Empfehlung.
- **Desktop Picture-in-Picture (PiP)** — Schwebendes Fenster im Vordergrund (mit `kwin_wayland`-Helfer für den SteamOS-Desktopmodus).
- **Audio & Podcasts im Hintergrund** — Eigener Bereich (Spotify, Audible, Pocket Casts, TuneIn, iVoox) mit `♪`-Anzeige und Steuerung auf der Startseite.
- **Lokales Weiterschauen**, **RAM-Inkognitomodus** (mit Netflix DRM getestet), **optionales WireGuard-VPN pro Profil** (`wireproxy v1.1.3`, `AES-256-GCM`, SOCKS5-DNS, **echter Kill Switch**) und **Steam-Integration mit einem Klick**.

## Technische Basis

- **Engine:** Chromium über [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) mit offiziellem **Widevine CDM** (`4.10.3112.0`).
- **Oberfläche:** React `19.3.1`, TypeScript `5.9.3`, Vite `8.4.6`.
- **Optionales VPN:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC`), mit `SHA-256` geprüft.

## Installation

Lade die neueste Version unter [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) herunter:

| Format | Geeignet für | Updates |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | Empfohlen (SteamOS, Bazzite, Linux). Mit „Zu Steam hinzufügen“. | Ja (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Portables Archiv ohne FUSE/AppImage-Abhängigkeit. | Manuell |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Geprüfte Kompatibilität (Steam Deck OLED)

Vollständige Ergebnisse in [COMPATIBILITY.md](../../COMPATIBILITY.md): Netflix `1080p` (auch im Inkognitomodus), DAZN `1080p`, Movistar Plus+ `576p–1080p`, YouTube Web `1080p` (AV1 VA-API), Prime Video `960×400` SD, Disney+ `854×480`, Spotify (Audio + MPRIS).

## Datenschutz & Dokumentation

- **Keine Telemetrie**, keine TPP-Server, nur direkte Verbindungen.
- **Fehler & Vorschläge:** [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (und [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories) für private Sicherheitsmeldungen).
- [SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE).

---

<div align="center">
  <p>Entwickelt von <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta ist ein unabhängiges Projekt und steht in keiner Verbindung zu den genannten Streaming-Anbietern.</sub></p>
</div>
