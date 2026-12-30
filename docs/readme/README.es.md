<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Tu streaming, TV en directo, deportes, anime, pódcast y archivos locales en un solo centro estilo TV para Steam Deck y Linux.</strong></p>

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
    <strong>Español</strong> ·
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

## Recorrido visual

### 1. Inicio despejado, temas y personalización
Barra superior en una sola fila con reloj, menú de perfil compacto, temas Oscuro, OLED puro y Claro, 7 acentos, vistas Lista/Cuadrícula y favoritos fijados.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Inicio despejado, temas y personalización" width="840" />
</div>

### 2. Multipantalla (2–4 emisiones + PiP superpuesto)
Ve hasta 4 emisiones reales con DRM simultáneamente en 16 distribuciones (50/50, 70/30, 16:9 centrado, 2×2 y PiP superpuesto 1+1 / 1+2), Solo audio, escenas guardadas y 4–12 pestañas configurables.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multipantalla (2–4 emisiones + PiP superpuesto)" width="840" />
</div>

### 3. Panel multimedia acoplado, filtros GPU y Zoom 21:9
Filtros GPU en tiempo real guardados por web con 6 presets (Estándar, Cine OLED, Deportes, Anime, Noche, Levantar sombras), Brillo, Contraste, Saturación, Nitidez, Gamma, Calidez, Zoom 21:9, Refuerzo de audio (200%) y Modo Noche.

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Panel multimedia acoplado, filtros GPU y Zoom 21:9" width="840" />
</div>

### 4. Reproductor local y TV en directo (M3U / HLS)
Reproduce vídeos y audios locales con selección de pista de audio, extracción de subtítulos MKV incrustados, ajuste de sincronía y búsqueda opcional en OpenSubtitles. Importa tus listas M3U/HLS legales con paneles acoplados sin oscurecer el vídeo.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Reproductor local y TV en directo (M3U / HLS)" width="840" />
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

## ¿Qué es TPP Genetta?

TPP Genetta es un centro multimedia libre y de código abierto para Steam Deck y PCs Linux (SteamOS, Bazzite, Ubuntu, Fedora, Arch). Reúne más de 137 plataformas, TV en directo (M3U/HLS), deportes, anime, pódcast, archivos locales y Plex/Jellyfin/Emby en una sola ventana diseñada para mando.

## Instalación

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacidad y límites honestos

Cero telemetría, sin servidores propios, Escudo offline anti-rastreadores (respetando Widevine), Incógnito en RAM, sin saltarse DRM ni regiones, sin listas M3U precargadas y sin servidores VPN integrados.

## Compilar desde el código fuente

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autor y comentarios

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparencia sobre el desarrollo

TPP Genetta es un proyecto personal de código abierto de un desarrollador web y backend. Se han utilizado herramientas de IA de forma intensiva para gran parte del código de escritorio/Electron y los recursos visuales, junto con dirección de producto y UX, requisitos de privacidad y seguridad, y pruebas en hardware real con una Steam Deck OLED. El 100 % del código fuente está abierto bajo `GPL-3.0-or-later` para que cualquiera pueda revisarlo, auditarlo o compilarlo.

## Licencia

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
