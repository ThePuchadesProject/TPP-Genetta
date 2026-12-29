<div align="center">
  <img src="./assets/brand/genetta-2048.png" alt="TPP Genetta Logo" width="80" />
  <h1>TPP Genetta</h1>
  <p><a href="#english">English</a> | <a href="#español">Español</a></p>
</div>

---

<a name="english"></a>

## English

Open-source TV-style web media hub for Steam Deck and Linux: controller-first UI, profiles, DRM streaming via castLabs Electron, video filters and stats.

**Status:** Early development — not usable yet.

### What it is expected to do

TPP Genetta is a controller-first web media hub designed for watching video and listening to music on Steam Deck and Linux HTPCs. It aims to provide:

- Profile selection on launch (with optional PIN and kids profile), onboarding platform picker (streaming, live video, sports, anime, music, and self-hosted Plex/Jellyfin/Emby), and custom URL shortcuts.
- Full navigation with controller, touch screen, keyboard, and mouse, including a virtual cursor, Steam Input integration, on-screen keyboard support, and an "Add to Steam" button with custom artwork.
- Isolated `WebContentsView` per website, minimal collapsible navigation bar (back, forward, reload, URL), and real fullscreen scaling for `1280x800` and TV displays.
- DRM playback via castLabs Electron with Widevine, strictly respecting the quality limits each service enforces on Linux (without VMP).
- Video color filters (brightness, contrast, saturation) and GPU sharpening via SVG `<feConvolveMatrix>`, saved per service, plus real playback statistics (with OLED refresh-rate recommendations), sleep timer, MPRIS/media keys, picture-in-picture on desktop, and background audio.
- Hardware/software video decoding toggle, optional per-profile WireGuard VPN via local proxy (planned after core UI and media features, user-supplied config, no built-in servers), zero telemetry, and UI localization in 9 languages (`es`, `ca-valencia`, `ca`, `en`, `fr`, `de`, `it`, `pt`, `ja`).

### What it does right now

- Repository configured under `GPL-3.0-or-later` (with GPLv3 §7 additional permission for runtime-loaded Widevine CDM), app icons and brand assets organized, and legal review documented in [LEGAL.md](LEGAL.md).
- React 19 + TypeScript + Vite 8 TV-style interface running on castLabs ECS `v45.5.0+wvcus` (Chromium `156.0.8078.109`, Widevine `4.10.3112.0`):
  - Profile selector and creation wizard with optional `scrypt`-hashed PIN, kids profile domain allowlist, and region-aware platform catalog (global incl. Twitch/Plex/Jellyfin/Emby + regional picks incl. À Punt and 3Cat) plus custom URLs.
  - TV-style home screen with large text/monogram cards (no official third-party logos), card reordering and deletion, and isolated `WebContentsView` per profile with a collapsible navigation bar and HTTP warning.
  - 9 separate i18n locale files (including distinct Valencian and Catalan), UI scale (`1280×800` / `TV 1080p` / `TV 4K`), animation toggle, hardware/software decode setting, and About screen.
- Playback validated on Steam Deck OLED: Netflix (`1080p`), DAZN (`1080p`), Movistar Plus+ (`576p–1080p` ABR), YouTube web (`1080p`), Prime Video (`960×400` SD), Disney+ (`480p` clip), and Spotify (audio); VA-API AV1 (`VaapiVideoDecoder`) and SVG sharpening confirmed; MAKO frame generation **dropped** (see [COMPATIBILITY.md](COMPATIBILITY.md) and [DECISIONS.md](DECISIONS.md)).
- There is **no** full gamepad navigation, virtual cursor, Steam artwork/"Add to Steam" button, multimedia quick panel, or installable AppImage yet.

### Tech Stack

*(Active & planned stack — versions pinned.)*

* **Runtime:** castLabs Electron for Content Security `v45.5.0+wvcus` (Widevine)
* **Language & UI:** TypeScript `5.9.3`, React `19.3.1`, Vite `8.4.6`
* **Packaging:** AppImage (v1); optional self-hosted Flatpak repo later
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

Centro multimedia web tipo TV de código abierto para Steam Deck y Linux: interfaz pensada para mando, perfiles, streaming con DRM mediante castLabs Electron, filtros de vídeo y estadísticas.

**Estado:** En desarrollo inicial — aún no usable.

### Qué se espera que haga

TPP Genetta es un centro multimedia web pensado para mando, portátil y TV en Steam Deck y Linux HTPC. Su objetivo es ofrecer:

- Selector de perfil al abrir (con PIN opcional y perfil infantil), catálogo inicial para elegir las plataformas que usas (streaming, directos, deportes, anime, música y servidor propio Plex/Jellyfin/Emby) y URLs personalizadas.
- Navegación completa con mando, pantalla táctil, teclado y ratón, incluyendo cursor virtual, integración con Steam Input, teclado en pantalla y botón «Añadir a Steam» con carátulas propias.
- Aislamiento de cada web en su propia `WebContentsView`, barra de navegación mínima ocultable (atrás, adelante, recargar, URL) y pantalla completa real adaptada a `1280x800` y TV.
- Reproducción con DRM mediante castLabs Electron con Widevine, respetando estrictamente los límites de calidad que impone cada servicio en Linux (sin VMP).
- Filtros de color (brillo, contraste, saturación) y nitidez por GPU mediante SVG `<feConvolveMatrix>` guardados por servicio, estadísticas reales (con recomendación de Hz en OLED), temporizador de apagado, MPRIS y teclas multimedia, picture-in-picture en escritorio y audio en segundo plano.
- Selector de decodificación hardware/software, VPN WireGuard opcional por perfil mediante proxy local (prevista tras consolidar la interfaz y multimedia; configuración aportada por el usuario, sin servidores propios), cero telemetría e interfaz en 9 idiomas (`es`, `ca-valencia`, `ca`, `en`, `fr`, `de`, `it`, `pt`, `ja`).

### Qué hace ahora mismo

- Repositorio configurado bajo licencia `GPL-3.0-or-later` (con excepción adicional GPLv3 §7 para el CDM Widevine cargado en tiempo de ejecución), iconos de la app y recursos de marca organizados, y análisis legal documentado en [LEGAL.md](LEGAL.md).
- Interfaz tipo TV en React 19 + TypeScript + Vite 8 sobre castLabs ECS `v45.5.0+wvcus` (Chromium `156.0.8078.109`, Widevine `4.10.3112.0`):
  - Selector y asistente de perfiles con PIN opcional (`scrypt`), perfil infantil con lista blanca de dominios y catálogo regional de plataformas (globales incl. Twitch/Plex/Jellyfin/Emby + recomendadas por idioma incl. À Punt y 3Cat) más URLs personalizadas.
  - Pantalla de inicio con tarjetas grandes en texto/monograma (sin logotipos oficiales), reordenar/eliminar y `WebContentsView` aislada por perfil con barra superior ocultable y aviso HTTP.
  - 9 idiomas separados (con valenciano y catalán diferenciados), escala (`1280×800` / `TV 1080p` / `TV 4K`), animaciones desactivables, ajuste hardware/software y pantalla «Acerca de».
- Reproducción validada en Steam Deck OLED: Netflix (`1080p`), DAZN (`1080p`), Movistar Plus+ (`576p–1080p` ABR), YouTube web (`1080p`), Prime Video (`960×400` SD), Disney+ (`480p` en clip) y Spotify (audio); AV1 VA-API (`VaapiVideoDecoder`) y nitidez SVG confirmados; frame generation con MAKO **descartado** (ver [COMPATIBILITY.md](COMPATIBILITY.md) y [DECISIONS.md](DECISIONS.md)).
- **Todavía no hay** navegación completa con mando, cursor virtual, carátulas/botón «Añadir a Steam», panel rápido multimedia ni AppImage instalable.

### Tech Stack

*(Base activa y prevista — versiones fijadas.)*

* **Runtime:** castLabs Electron for Content Security `v45.5.0+wvcus` (Widevine)
* **Lenguaje e interfaz:** TypeScript `5.9.3`, React `19.3.1`, Vite `8.4.6`
* **Empaquetado:** AppImage (v1); repositorio Flatpak propio opcional más adelante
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
