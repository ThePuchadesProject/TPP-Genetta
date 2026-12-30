<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>O teu streaming, TV en directo, deportes, anime, pódcasts e ficheiros locais nun só centro estilo TV para Steam Deck e Linux.</strong></p>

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
    <strong>Galego</strong> ·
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

## Percorrido visual

### 1. Inicio despexado, temas e personalización
Barra superior con reloxo, menú de perfil, temas Escuro, OLED puro e Claro, 7 acentos e vistas Lista/Grella.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Inicio despexado, temas e personalización" width="840" />
</div>

### 2. Multipantalla (2–4 emisións + PiP superposto)
Ata 4 emisións simultáneas en 16 distribucións, Só audio, escenas gardadas e 4–12 pestanas configurables.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multipantalla (2–4 emisións + PiP superposto)" width="840" />
</div>

### 3. Filtros GPU e Zoom 21:9
6 preaxustes GPU (Cinema OLED, Deportes, Anime, Noite...), Gamma, Calidez, Nitidez, Zoom 21:9 e Reforzo de audio (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Filtros GPU e Zoom 21:9" width="840" />
</div>

### 4. Reprodutor local e TV M3U/HLS
Vídeo e audio locais con multiaudio, subtítulos MKV integrados e busca opcional en OpenSubtitles.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Reprodutor local e TV M3U/HLS" width="840" />
</div>

---

## Capturas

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

## Que é TPP Genetta?

Centro multimedia libre e de código aberto para Steam Deck e Linux con 137+ plataformas, TV M3U/HLS, ficheiros locais e Plex/Jellyfin/Emby.

## Instalación

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacidade

Cero telemetría, sen servidores propios, Escudo sen conexión, Incógnito en RAM e sen eludir DRM.

## Compilar desde a fonte

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autor

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparencia sobre o desenvolvemento

TPP Genetta é un proxecto persoal de código aberto dun programador web e backend. Empregáronse ferramentas de IA de forma intensiva para gran parte do código de escritorio/Electron e dos recursos visuais, xunto con dirección de produto e UX, requisitos de privacidade e seguridade, e probas en hardware real cunha Steam Deck OLED. O 100 % do código fonte está aberto baixo `GPL-3.0-or-later` para que calquera poida revisalo, auditalo ou compilalo.

## Licenza

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
