<div align="center">
  <img src="./assets/brand/genetta-2048.png" alt="TPP Genetta Logo" width="80" />
  <h1>TPP Genetta</h1>
  <p><a href="#english">English</a> | <a href="#español">Español</a></p>
</div>

---

<a name="english"></a>

## English

Open-source media browser for Linux and Steam Deck: TV-style home, full gamepad control, DRM streaming via castLabs Electron, video filters and stats.

**Status:** Phase 0 (experiments) — not usable yet.

### What the project does

TPP Genetta is a desktop and gaming-mode browser designed for watching video and listening to music on Linux, especially on Steam Deck. Opening the app lets you pick a profile (if you have more than one) and takes you straight to a TV-style home screen with large shortcuts to your streaming services and favorites. Everything is built for full controller, touch, keyboard, and mouse navigation, with each website isolated in its own `WebContentsView`. DRM playback relies on castLabs Electron with Widevine, strictly respecting the quality limits each service enforces on Linux (without VMP). It also aims to offer video filters, real playback statistics, and optional support for user-installed MAKO frame generation only if Phase 0 testing confirms measurable benefit—all with zero telemetry.

### Tech Stack

*(Planned stack — versions pinned as they are adopted.)*

* **Runtime:** castLabs Electron for Content Security `v45.5.0+wvcus` (Widevine)
* **Language & UI:** TypeScript, React
* **Packaging:** AppImage / Flatpak (to be decided after Phase 0 tests)
* **Dev Environment:** Distrobox (Arch Linux) on SteamOS
* **Optional Integrations:** MAKO (user-installed, `GPL-3.0-or-later`), wireproxy `v1.1.3` (`ISC`, per-profile WireGuard proxy, Phase 4)

### Roadmap

- [x] Repository setup, license (`GPL-3.0-or-later`), icons, and project docs
- [x] Hardware video decode capabilities verified on Steam Deck OLED (H.264, HEVC, VP9, AV1)
- [ ] Legal review (`LEGAL.md`)
- [ ] Phase 0: experiments — frame generation (MAKO), DRM services, VA-API in the app, video filters
- [ ] Phase 1: TV-style home, full controller navigation, Steam integration, and "Add to Steam" button
- [ ] Phase 2: multimedia controls, MPRIS, playback stats, image profiles
- [ ] Phase 3: YouTube (desktop web)
- [ ] Phase 4: profiles, privacy, and per-profile VPN

### Local Installation

There is no installable build yet. To follow development:

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
```

Build instructions will be added once the Phase 0 prototype exists.

* [DECISIONS.md](DECISIONS.md) — architectural and product decisions log
* [COMPATIBILITY.md](COMPATIBILITY.md) — real service compatibility and VA-API test results
* [LICENSE](LICENSE) — GNU General Public License v3.0 (`GPL-3.0-or-later`)

---

<a name="español"></a>

## Español

Navegador multimedia de código abierto para Linux y Steam Deck: inicio tipo TV, control total con mando, streaming con DRM mediante castLabs Electron, filtros y estadísticas de vídeo.

**Estado:** Fase 0 (experimentos) — aún no usable.

### Qué hace el proyecto

TPP Genetta es un navegador para modo escritorio y modo juego pensado para ver vídeo y escuchar música en Linux, sobre todo en Steam Deck. Al abrir la app eliges perfil (si tienes más de uno) y accedes directamente a una pantalla de inicio tipo TV con accesos grandes a tus plataformas y favoritos. Todo está pensado para manejarse con mando, pantalla táctil, teclado y ratón, aislando cada web en su propia `WebContentsView`. La reproducción con DRM se apoya en castLabs Electron con Widevine, respetando estrictamente los límites de calidad que impone cada servicio en Linux (sin VMP). También busca ofrecer filtros de vídeo, estadísticas reales de reproducción y soporte opcional para frame generation con MAKO instalado por el usuario solo si las pruebas de la fase 0 confirman una mejora medible; todo sin telemetría.

### Tech Stack

*(Base prevista — las versiones se fijan a medida que se incorporan.)*

* **Runtime:** castLabs Electron for Content Security `v45.5.0+wvcus` (Widevine)
* **Lenguaje e interfaz:** TypeScript, React
* **Empaquetado:** AppImage / Flatpak (por decidir tras las pruebas de la fase 0)
* **Entorno de desarrollo:** Distrobox (Arch Linux) sobre SteamOS
* **Integraciones opcionales:** MAKO (instalado por el usuario, `GPL-3.0-or-later`), wireproxy `v1.1.3` (`ISC`, proxy WireGuard por perfil, fase 4)

### Roadmap

- [x] Configuración del repositorio, licencia (`GPL-3.0-or-later`), iconos y documentación inicial
- [x] Capacidades de decodificación por hardware verificadas en Steam Deck OLED (H.264, HEVC, VP9, AV1)
- [ ] Revisión legal (`LEGAL.md`)
- [ ] Fase 0: experimentos — frame generation (MAKO), servicios con DRM, VA-API en la app y filtros de vídeo
- [ ] Fase 1: inicio tipo TV, navegación completa con mando, integración con Steam y botón «Añadir a Steam»
- [ ] Fase 2: controles multimedia, MPRIS, estadísticas de reproducción y perfiles de imagen
- [ ] Fase 3: YouTube (web de escritorio)
- [ ] Fase 4: perfiles, privacidad y VPN por perfil

### Instalación local

Todavía no hay una versión instalable. Para seguir el desarrollo:

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
```

Las instrucciones de compilación se añadirán cuando exista el prototipo de la fase 0.

* [DECISIONS.md](DECISIONS.md) — registro de decisiones técnicas y de producto
* [COMPATIBILITY.md](COMPATIBILITY.md) — compatibilidad real por servicio y resultados de pruebas VA-API
* [LICENSE](LICENSE) — GNU General Public License v3.0 (`GPL-3.0-or-later`)

---

## Author / Autor

* **The Puchades Project** - [thepuchadesproject.com](https://thepuchadesproject.com)

License / Licencia: [GPL-3.0-or-later](LICENSE)
