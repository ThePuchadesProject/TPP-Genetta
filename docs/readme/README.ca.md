<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>El teu streaming, TV en directe, esports, anime i pòdcasts en un centre tipus TV creat per a Steam Deck i Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/Llic%C3%A8ncia-GPL--3.0--or--later-E14C79?style=flat-square" alt="Llicència: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Plataforma-Linux%20x86__64-1B202B?style=flat-square" alt="Plataforma: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetria-Zero-872E48?style=flat-square" alt="Telemetria: Zero" />
    <img src="https://img.shields.io/badge/Idiomes-18-1B202B?style=flat-square" alt="Idiomes: 18" />
  </p>

  <p>
    <a href="../../README.md">English (UK)</a> ·
    <a href="./README.en-US.md">English (US)</a> ·
    <a href="./README.es.md">Español</a> ·
    <a href="./README.ca-valencia.md">Valencià</a> ·
    <strong>Català</strong> ·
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

## Captures

| Inici (Fosc) | Inici (Clar) |
| :---: | :---: |
| ![Pantalla d'inici en tema fosc](../../assets/screenshots/home-dark.png) | ![Pantalla d'inici en tema clar](../../assets/screenshots/home-light.png) |

| Comandament i dreceres | Configuració |
| :---: | :---: |
| ![Vista prèvia i remapatge del comandament](../../assets/screenshots/controls.png) | ![Configuració general](../../assets/screenshots/settings-general.png) |

---

## Què és TPP Genetta?

**TPP Genetta** és un centre multimèdia gratuït i de codi obert per a **Steam Deck** i **PC amb Linux** (SteamOS, Bazzite, Ubuntu, Fedora, Arch i altres portàtils PC).

La majoria de plataformes de streaming no disposen d'aplicació oficial per a Linux ni adaptada a sofà i comandament. En lloc de gestionar pestanyes soltes o desenes de dreceres de Chrome, TPP Genetta aplega les teues plataformes preferides de streaming, TV en directe, esports, anime, pòdcasts i servidors propis (**Plex**, **Jellyfin**, **Emby**) en una sola finestra neta.

## Què aporta de nou respecte a Chrome o dreceres soltes?

- **Pensat per a comandament i sofà** — Funciona amb comandaments de Steam Deck, Xbox, PlayStation i Nintendo Switch, amb navegació 2D, cursor virtual, vista prèvia SVG interactiva i dreceres personalitzables.
- **Perfils realment aïllats** — Cada persona té les seues sessions, galetes, idioma, dreceres, PIN opcional (`scrypt`) i mode infantil amb llista blanca estricta de dominis.
- **Controls multimèdia útils** — Un **Panell ràpid multimèdia** acoblat permet ajustar brillantor, contrast, saturació i nitidesa GPU (`<feConvolveMatrix>`) desats per web, velocitat, temporitzador i estadístiques reals amb recomanació de Hz OLED.
- **Picture-in-Picture (PiP) a l'escriptori** — Mantén un vídeo flotant damunt de la resta de finestres (amb assistent `kwin_wayland` per al mode escriptori de SteamOS).
- **Àudio i pòdcasts en segon pla** — Secció pròpia per a Spotify, Audible, Pocket Casts, TuneIn i iVoox, amb indicador `♪` i controls des d'Inici.
- **«Continuar mirant» local** — Recorda on eres en vídeos llargs (`>= 2 min`) només al teu dispositiu.
- **Mode d'incògnit en RAM** — Sessió 100 % en memòria amb protecció WebRTC (verificat amb Netflix DRM).
- **VPN WireGuard opcional per perfil** — Porta el teu `.conf` (100 % opcional, sense servidors propis), xifrat amb `AES-256-GCM`, `wireproxy v1.1.3` integrat, DNS remot SOCKS5 i **kill switch real**.
- **Integració amb Steam en un clic** — Afegeix TPP Genetta com a joc no de Steam amb caràtules pròpies des de Configuració.

## En què està basat?

- **Motor:** Chromium mitjançant [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) amb **Widevine CDM** oficial (`4.10.3112.0`).
- **Interfície:** React `19.3.1`, TypeScript `5.9.3` i Vite `8.4.6` amb disseny «Sense caixes» en tema fosc i clar opcional.
- **VPN opcional:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC`), verificat amb `SHA-256`.
- **User-Agent honest:** S'identifica com a Chrome estàndard per a Linux.

## Instal·lació

Descarrega l'última versió a [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest):

| Format | Recomanat per a | Actualitzacions |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | Steam Deck (SteamOS), Bazzite i la majoria de distros Linux. | Sí (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Arxiu portable per a Linux sense suport FUSE/AppImage. | Manual |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
# Verificació SHA-256:
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Compatibilitat verificada (Steam Deck OLED)

Consulta [COMPATIBILITY.md](../../COMPATIBILITY.md) per als registres complets i la taula VA-API.

- **Netflix:** `1920×1080` (també verificat en incògnit en RAM)
- **DAZN:** `1920×1080` (0 fotogrames perduts)
- **Movistar Plus+:** `1024×576` – `1920×1080` (amb nitidesa GPU)
- **YouTube (web):** `1920×1080` (`VaapiVideoDecoder` AV1 confirmat)
- **Prime Video:** `960×400` (SD sense VMP a Linux)
- **Disney+:** `854×480` (clip curt de prova)
- **Spotify:** Àudio + tecles multimèdia MPRIS

## Privacitat i documentació

- **Zero telemetria** i **sense servidors de TPP**.
- Connexions directes només als llocs web que obres, Google (Widevine CDM) i GitHub Releases (actualitzacions opcionals).
- **Errors i suggeriments:** [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (i [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories) per a seguretat en privat).
- Documentació: [SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE).

---

<div align="center">
  <p>Fet per <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta és un projecte independent i no està afiliat ni avalat per cap plataforma de streaming de tercers.</sub></p>
</div>
