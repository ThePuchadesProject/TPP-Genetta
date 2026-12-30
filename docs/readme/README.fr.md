<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Vos plateformes de streaming, TV en direct, sports, anime et podcasts réunies dans un centre façon TV pour Steam Deck et Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/Licence-GPL--3.0--or--later-E14C79?style=flat-square" alt="Licence: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Plateforme-Linux%20x86__64-1B202B?style=flat-square" alt="Plateforme: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/T%C3%A9l%C3%A9m%C3%A9trie-Z%C3%A9ro-872E48?style=flat-square" alt="Télémétrie: Zéro" />
    <img src="https://img.shields.io/badge/Langues-18-1B202B?style=flat-square" alt="Langues: 18" />
  </p>

  <p>
    <a href="../../README.md">English (UK)</a> ·
    <a href="./README.en-US.md">English (US)</a> ·
    <a href="./README.es.md">Español</a> ·
    <a href="./README.ca-valencia.md">Valencià</a> ·
    <a href="./README.ca.md">Català</a> ·
    <a href="./README.eu.md">Euskara</a> ·
    <a href="./README.gl.md">Galego</a> ·
    <strong>Français</strong> ·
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

## Captures d'écran

| Accueil (Sombre) | Accueil (Clair) |
| :---: | :---: |
| ![Accueil thème sombre](../../assets/screenshots/home-dark.png) | ![Accueil thème clair](../../assets/screenshots/home-light.png) |

| Manette et raccourcis | Paramètres |
| :---: | :---: |
| ![Aperçu et remappage de la manette](../../assets/screenshots/controls.png) | ![Paramètres généraux](../../assets/screenshots/settings-general.png) |

---

## Qu'est-ce que TPP Genetta ?

**TPP Genetta** est un centre multimédia gratuit et open source pour **Steam Deck** et **PC Linux** (SteamOS, Bazzite, Ubuntu, Fedora, Arch et consoles PC portables).

La plupart des services de streaming ne proposent pas d'application Linux native pensée pour la manette et le canapé. TPP Genetta rassemble vos services de streaming, TV en direct, sports, anime, podcasts et serveurs personnels (**Plex**, **Jellyfin**, **Emby**) dans une seule interface claire.

## Ce qu'il apporte en plus par rapport à Chrome

- **Conçu pour la manette** — Compatible Steam Deck, Xbox, PlayStation et Nintendo Switch avec navigation 2D, curseur virtuel, aperçu SVG interactif et raccourcis personnalisables.
- **Profils isolés** — Sessions, cookies, langue, raccourcis, code PIN (`scrypt`) optionnel et mode enfant avec liste blanche stricte.
- **Panneau rapide multimédia** — Luminosité, contraste, saturation et netteté GPU (`<feConvolveMatrix>`) mémorisés par site, vitesse, minuterie de veille et statistiques FPS/résolution (avec conseils Hz OLED).
- **Picture-in-Picture (PiP) sur le bureau** — Fenêtre flottante au premier plan (assistant `kwin_wayland` inclus pour le mode bureau de SteamOS).
- **Audio et podcasts en arrière-plan** — Section dédiée (Spotify, Audible, Pocket Casts, TuneIn, iVoox), badge `♪` et commandes depuis l'accueil.
- **« Reprendre » local**, **navigation privée en RAM** (vérifiée avec Netflix DRM), **VPN WireGuard optionnel** (`wireproxy v1.1.3`, `AES-256-GCM`, DNS SOCKS5 et **kill switch réel**), et **ajout à Steam en un clic**.

## Bases techniques

- **Moteur :** Chromium via [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) avec **Widevine CDM** (`4.10.3112.0`).
- **Interface :** React `19.3.1`, TypeScript `5.9.3`, Vite `8.4.6`.
- **VPN optionnel :** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC`), vérifié par `SHA-256`.

## Installation

Téléchargez la dernière version depuis [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) :

| Format | Usage | Mises à jour |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | Recommandé (SteamOS, Bazzite, Linux). Compatible « Ajouter à Steam ». | Oui (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Archive portable sans dépendance FUSE/AppImage. | Manuelles |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Compatibilité vérifiée (Steam Deck OLED)

Détails complets dans [COMPATIBILITY.md](../../COMPATIBILITY.md) : Netflix `1080p` (y compris en mode privé), DAZN `1080p`, Movistar Plus+ `576p–1080p`, YouTube web `1080p` (AV1 VA-API), Prime Video `960×400` SD, Disney+ `854×480`, Spotify (audio + MPRIS).

## Confidentialité et documentation

- **Zéro télémétrie**, aucun serveur TPP, connexions directes uniquement.
- **Bugs et suggestions :** [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (et [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories) pour les failles de sécurité).
- [SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE).

---

<div align="center">
  <p>Créé par <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta est un projet indépendant non affilié aux plateformes de streaming tierces.</sub></p>
</div>
