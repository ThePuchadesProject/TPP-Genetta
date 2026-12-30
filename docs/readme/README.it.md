<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Streaming, TV in diretta, sport, anime e podcast in un unico hub stile TV per Steam Deck e Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/Licenza-GPL--3.0--or--later-E14C79?style=flat-square" alt="Licenza: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Piattaforma-Linux%20x86__64-1B202B?style=flat-square" alt="Piattaforma: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetria-Zero-872E48?style=flat-square" alt="Telemetria: Zero" />
    <img src="https://img.shields.io/badge/Lingue-18-1B202B?style=flat-square" alt="Lingue: 18" />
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

## Screenshot

| Home (Scuro) | Home (Chiaro) |
| :---: | :---: |
| ![Schermata Home tema scuro](../../assets/screenshots/home-dark.png) | ![Schermata Home tema chiaro](../../assets/screenshots/home-light.png) |

| Controller e scorciatoie | Impostazioni |
| :---: | :---: |
| ![Anteprima e rimappatura controller](../../assets/screenshots/controls.png) | ![Impostazioni generali](../../assets/screenshots/settings-general.png) |

---

## Che cos'è TPP Genetta?

**TPP Genetta** è un centro multimediale gratuito e open source per **Steam Deck** e **PC Linux** (SteamOS, Bazzite, Ubuntu, Fedora, Arch e handheld PC).

Molte piattaforme di streaming non offrono app Linux native adatte al divano e al controller. TPP Genetta riunisce streaming, TV in diretta, sport, anime, podcast e server personali (**Plex**, **Jellyfin**, **Emby**) in un'unica interfaccia pulita.

## Cosa offre in più rispetto a Chrome

- **Pensato per controller e divano** — Supporto Steam Deck, Xbox, PlayStation e Nintendo Switch con navigazione 2D, cursore virtuale, anteprima SVG interattiva e tasti personalizzabili.
- **Profili isolati** — Accessi, cookie, lingua, scorciatoie, PIN opzionale (`scrypt`) e modalità bambini con lista bianca di domini.
- **Pannello rapido multimediale** — Luminosità, contrasto, saturazione e nitidezza GPU (`<feConvolveMatrix>`) salvati per sito, velocità, timer di spegnimento e statistiche FPS/risoluzione (con consigli Hz OLED).
- **Picture-in-Picture (PiP) su desktop** — Finestra flottante sempre in primo piano (helper `kwin_wayland` per la modalità desktop di SteamOS).
- **Audio e podcast in background** — Sezione dedicata (Spotify, Audible, Pocket Casts, TuneIn, iVoox) con indicatore `♪` e controlli dalla Home.
- **«Continua a guardare» locale**, **incognito in RAM** (verificato con Netflix DRM), **VPN WireGuard opzionale** (`wireproxy v1.1.3`, `AES-256-GCM`, DNS SOCKS5, **kill switch reale**) e **aggiunta a Steam in un clic**.

## Su cosa è basato

- **Motore:** Chromium tramite [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) con **Widevine CDM** ufficiale (`4.10.3112.0`).
- **Interfaccia:** React `19.3.1`, TypeScript `5.9.3`, Vite `8.4.6`.
- **VPN opzionale:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC`), verificato con `SHA-256`.

## Installazione

Scarica l'ultima versione da [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest):

| Formato | Consigliato per | Aggiornamenti |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | SteamOS, Bazzite e la maggior parte delle distro Linux. | Sì (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Archivio portatile senza FUSE/AppImage. | Manuali |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Compatibilità verificata (Steam Deck OLED)

Dettagli completi in [COMPATIBILITY.md](../../COMPATIBILITY.md): Netflix `1080p` (anche in incognito), DAZN `1080p`, Movistar Plus+ `576p–1080p`, YouTube web `1080p` (AV1 VA-API), Prime Video `960×400` SD, Disney+ `854×480`, Spotify (audio + MPRIS).

## Privacy e documentazione

- **Zero telemetria**, nessun server TPP, solo connessioni dirette.
- **Bug e suggerimenti:** [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (e [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories) per segnalazioni di sicurezza private).
- [SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE).

---

<div align="center">
  <p>Creato da <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta è un progetto indipendente non affiliato a nessuna piattaforma di streaming di terze parti.</sub></p>
</div>
