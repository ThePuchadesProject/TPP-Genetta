<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Votre streaming, TV en direct, sport, anime, podcasts et médias locaux dans un seul hub TV pour Steam Deck et Linux.</strong></p>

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

## Visite visuelle

### 1. Accueil épuré, thèmes & personnalisation
Barre supérieure avec horloge, menu profil compact, thèmes Sombre / OLED / Clair, 7 accents et vues Liste/Grille.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Accueil épuré, thèmes & personnalisation" width="840" />
</div>

### 2. Multi-vues (2–4 flux + PiP superposé)
Jusqu'à 4 flux simultanés dans 16 dispositions, Audio solo, scènes enregistrées et 4–12 onglets configurables.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multi-vues (2–4 flux + PiP superposé)" width="840" />
</div>

### 3. Panneau média, filtres GPU & Zoom 21:9
6 préréglages GPU (Cinéma OLED, Sport, Anime, Nuit…), Gamma, Chaleur, Netteté, Zoom 21:9 et Boost audio (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Panneau média, filtres GPU & Zoom 21:9" width="840" />
</div>

### 4. Lecteur local & TV en direct (M3U / HLS)
Fichiers locaux multi-audio avec extraction des sous-titres MKV et recherche OpenSubtitles. Listes M3U/HLS avec panneau latéral.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Lecteur local & TV en direct (M3U / HLS)" width="840" />
</div>

---

## Captures d'écran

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

## Qu'est-ce que TPP Genetta ?

Un hub multimédia libre et open source pour Steam Deck et Linux réunissant 137+ services, TV M3U/HLS, fichiers locaux et Plex/Jellyfin/Emby.

## Installation

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Confidentialité

Zéro télémétrie, aucun serveur TPP, Bouclier hors ligne optionnel, Incognito RAM et aucun contournement DRM.

## Compiler depuis les sources

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Auteur

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparence sur le développement

TPP Genetta est un projet open source personnel mené par un développeur web et backend. Des outils d'IA ont été largement utilisés pour une grande partie du code desktop/Electron et des ressources visuelles, en complément de la direction produit et UX, des exigences de confidentialité et de sécurité, et des tests sur matériel réel (Steam Deck OLED). 100 % du code source est ouvert sous licence `GPL-3.0-or-later` pour être librement inspecté, audité ou compilé.

## Licence

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
