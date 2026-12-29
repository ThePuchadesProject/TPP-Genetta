<div align="center">
  <img src="./assets/brand/genetta-2048.png" alt="TPP Genetta Logo" width="80" />
  <h1>TPP Genetta</h1>
  <p><a href="#english">English</a> | <a href="#español">Español</a></p>
</div>

---

<a name="english"></a>

## English

Open-source media browser for Linux and Steam Deck: TV-style home, full gamepad control, DRM streaming via castLabs Electron, video filters and stats.

**Status:** Early development — not usable yet.

### What it is expected to do

TPP Genetta is a desktop and gaming-mode browser designed for watching video and listening to music on Linux, especially on Steam Deck. It aims to provide:

- Profile selection on launch (when more than one profile exists) and a TV-style home screen with large shortcuts to streaming services and custom URLs.
- Full navigation with controller, touch screen, keyboard, and mouse, including a virtual cursor, Steam Input integration, and an "Add to Steam" button with custom artwork.
- Isolated `WebContentsView` per website, tabs, bookmarks, history, basic downloads, and real fullscreen scaling for `1280x800` and TV displays.
- DRM playback via castLabs Electron with Widevine, strictly respecting the quality limits each service enforces on Linux (without VMP).
- Video filters, real playback statistics, per-service image profiles, MPRIS/media keys, picture-in-picture on desktop, and background audio.
- Per-profile WireGuard VPN support via local proxy (user-supplied configuration, no built-in servers), zero telemetry, and UI localization in Spanish, English, and Valencian.

### What it does right now

- Repository configured under `GPL-3.0-or-later` (with GPLv3 §7 additional permission for runtime-loaded Widevine CDM), app icons and brand assets organized.
- Legal and compliance review documented in [LEGAL.md](LEGAL.md).
- Hardware video decode capabilities verified on Steam Deck OLED via `libva` (`H.264`, `HEVC`, `VP9`, and `AV1`; AV1 720p24 tested with `ffmpeg` VA-API).
- Minimal diagnostic prototype built on castLabs ECS `v45.5.0+wvcus` (Chromium `156.0.8078.109`): isolated `WebContentsView`, honest Linux Chrome User-Agent, Widevine CDM (`4.10.3112.0` verified ready), real-time playback stats, CSS video filters, JSON log export, and local test-video generator (`H.264`, `HEVC`, `VP9`, `AV1` + VTT subtitles).
- Netflix desktop playback verified at `1920×1080` (~24 fps, 0 dropped frames); MAKO frame generation tested across 4 Vulkan/Zink paths and **dropped** (see [COMPATIBILITY.md](COMPATIBILITY.md) and [DECISIONS.md](DECISIONS.md)).
- There is **no** final TV-style browser UI, controller navigation, or installable build yet.

### Tech Stack

*(Planned stack — versions pinned as they are adopted.)*

* **Runtime:** castLabs Electron for Content Security `v45.5.0+wvcus` (Widevine)
* **Language & UI:** TypeScript, React
* **Packaging:** AppImage / Flatpak (to be decided after testing)
* **Dev Environment:** Distrobox (Arch Linux) on SteamOS
* **Optional Integrations:** wireproxy `v1.1.3` (`ISC`, per-profile WireGuard proxy)

### Local Installation

There is no installable build yet. To follow development:

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
```

Build instructions will be added once a runnable prototype exists.

* [LEGAL.md](LEGAL.md) — legal and compliance review (licensing, DRM, trademarks, privacy)
* [DECISIONS.md](DECISIONS.md) — architectural and product decisions log
* [COMPATIBILITY.md](COMPATIBILITY.md) — real service compatibility and VA-API test results
* [LICENSE](LICENSE) — GNU General Public License v3.0 (`GPL-3.0-or-later`)

*TPP Genetta is an independent project and is not affiliated with or endorsed by any third-party streaming platform mentioned in its documentation.*

---

<a name="español"></a>

## Español

Navegador multimedia de código abierto para Linux y Steam Deck: inicio tipo TV, control total con mando, streaming con DRM mediante castLabs Electron, filtros y estadísticas de vídeo.

**Estado:** En desarrollo inicial — aún no usable.

### Qué se espera que haga

TPP Genetta es un navegador para modo escritorio y modo juego pensado para ver vídeo y escuchar música en Linux, sobre todo en Steam Deck. Su objetivo es ofrecer:

- Selector de perfil al abrir (si hay más de uno) y una pantalla de inicio tipo TV con accesos grandes a plataformas de streaming y URLs personalizadas.
- Navegación completa con mando, pantalla táctil, teclado y ratón, incluyendo cursor virtual, integración con Steam Input y un botón «Añadir a Steam» con carátulas propias.
- Aislamiento de cada web en su propia `WebContentsView`, pestañas, favoritos, historial, descargas básicas y pantalla completa real adaptada a `1280x800` y TV.
- Reproducción con DRM mediante castLabs Electron con Widevine, respetando estrictamente los límites de calidad que impone cada servicio en Linux (sin VMP).
- Controles multimedia, filtros de vídeo, estadísticas reales de reproducción, perfiles de imagen por servicio, MPRIS y teclas multimedia, picture-in-picture en escritorio y audio en segundo plano.
- VPN WireGuard por perfil mediante proxy local (configuración aportada por el usuario, sin servidores propios), cero telemetría e interfaz en español, inglés y valenciano.

### Qué hace ahora mismo

- Repositorio configurado bajo licencia `GPL-3.0-or-later` (con excepción adicional GPLv3 §7 para el CDM Widevine cargado en tiempo de ejecución), iconos de la app y recursos de marca organizados.
- Análisis legal y de cumplimiento documentado en [LEGAL.md](LEGAL.md).
- Capacidades de decodificación por hardware verificadas en Steam Deck OLED mediante `libva` (`H.264`, `HEVC`, `VP9` y `AV1`; prueba de AV1 720p24 ejecutada con `ffmpeg` VA-API).
- Prototipo mínimo de diagnóstico sobre castLabs ECS `v45.5.0+wvcus` (Chromium `156.0.8078.109`): `WebContentsView` aislada, User-Agent honesto de Chrome para Linux, Widevine CDM (`4.10.3112.0` verificado), estadísticas en tiempo real, filtros CSS, exportación de log JSON y generador local de vídeos de prueba (`H.264`, `HEVC`, `VP9`, `AV1` + subtítulos VTT).
- Reproducción de Netflix verificada en escritorio a `1920×1080` (~24 fps, 0 fotogramas perdidos); frame generation con MAKO probado en 4 vías Vulkan/Zink y **descartado** (ver [COMPATIBILITY.md](COMPATIBILITY.md) y [DECISIONS.md](DECISIONS.md)).
- **Todavía no hay** interfaz final tipo TV, control con mando ni versión instalable.

### Tech Stack

*(Base prevista — las versiones se fijan a medida que se incorporan.)*

* **Runtime:** castLabs Electron for Content Security `v45.5.0+wvcus` (Widevine)
* **Lenguaje e interfaz:** TypeScript, React
* **Empaquetado:** AppImage / Flatpak (por decidir tras las pruebas)
* **Entorno de desarrollo:** Distrobox (Arch Linux) sobre SteamOS
* **Integraciones opcionales:** wireproxy `v1.1.3` (`ISC`, proxy WireGuard por perfil)

### Instalación local

Todavía no hay una versión instalable. Para seguir el desarrollo:

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
```

Las instrucciones de compilación se añadirán cuando exista un prototipo ejecutable.

* [LEGAL.md](LEGAL.md) — análisis legal y de cumplimiento (licencias, DRM, marcas y privacidad)
* [DECISIONS.md](DECISIONS.md) — registro de decisiones técnicas y de producto
* [COMPATIBILITY.md](COMPATIBILITY.md) — compatibilidad real por servicio y resultados de pruebas VA-API
* [LICENSE](LICENSE) — GNU General Public License v3.0 (`GPL-3.0-or-later`)

*TPP Genetta es un proyecto independiente y no está afiliado ni respaldado por ninguna plataforma de streaming de terceros mencionada en su documentación.*

---

## Author / Autor

* **The Puchades Project** - [thepuchadesproject.com](https://thepuchadesproject.com)

License / Licencia: [GPL-3.0-or-later](LICENSE)
