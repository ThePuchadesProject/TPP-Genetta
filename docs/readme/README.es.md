<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Tu streaming, TV en directo, deportes, anime y pódcasts en un centro tipo TV creado para Steam Deck y Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/Licencia-GPL--3.0--or--later-E14C79?style=flat-square" alt="Licencia: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Plataforma-Linux%20x86__64-1B202B?style=flat-square" alt="Plataforma: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetr%C3%ADa-Cero-872E48?style=flat-square" alt="Telemetría: Cero" />
    <img src="https://img.shields.io/badge/Idiomas-18-1B202B?style=flat-square" alt="Idiomas: 18" />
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

## Capturas

| Inicio (Oscuro) | Inicio (Claro) |
| :---: | :---: |
| ![Pantalla de inicio en tema oscuro](../../assets/screenshots/home-dark.png) | ![Pantalla de inicio en tema claro](../../assets/screenshots/home-light.png) |

| Mando y atajos | Ajustes |
| :---: | :---: |
| ![Vista previa y remapeo del mando](../../assets/screenshots/controls.png) | ![Ajustes generales](../../assets/screenshots/settings-general.png) |

---

## ¿Qué es TPP Genetta?

**TPP Genetta** es un centro multimedia gratuito y de código abierto para **Steam Deck** y **PC con Linux** (SteamOS, Bazzite, Ubuntu, Fedora, Arch y otras portátiles PC).

La mayoría de plataformas de streaming no tienen aplicación oficial para Linux ni pensada para sofá y mando. En lugar de pelear con pestañas de navegador o mantener decenas de accesos directos sueltos de Chrome, TPP Genetta reúne tus plataformas favoritas de streaming, TV en directo, deportes, anime, pódcasts y servidores domésticos (**Plex**, **Jellyfin**, **Emby**) en una sola ventana limpia y pensada para mando.

## ¿Qué aporta nuevo frente a Chrome o accesos sueltos?

- **Pensado para mando y sofá** — Funciona desde el primer momento con mandos de Steam Deck, Xbox, PlayStation y Nintendo Switch, con navegación 2D, cursor virtual, vista previa SVG interactiva y atajos de teclado/mando personalizables.
- **Perfiles realmente aislados** — Cada persona tiene sus propias sesiones, cookies, idioma, accesos, PIN opcional (`scrypt`) y modo infantil con lista blanca estricta de dominios.
- **Controles multimedia útiles de verdad** — Un **Panel rápido multimedia** acoplado permite ajustar brillo, contraste, saturación y nitidez por GPU (`<feConvolveMatrix>`) guardados por web, velocidad, temporizador de apagado y estadísticas reales de FPS/resolución con recomendación de Hz para OLED.
- **Picture-in-Picture (PiP) en escritorio** — Mantén un vídeo flotando siempre encima mientras trabajas o navegas (con soporte `kwin_wayland` para el modo escritorio de SteamOS).
- **Audio y pódcasts en segundo plano** — Sección propia para Spotify, Audible, Pocket Casts, TuneIn e iVoox, con indicador `♪` en la barra y botones de Reproducir/Pausa/Silenciar desde Inicio.
- **«Seguir viendo» local** — Recuerda por dónde ibas en vídeos largos (`>= 2 min`) solo en tu equipo, sin cuentas en la nube.
- **Modo incógnito en RAM** — Con un clic abres una sesión 100 % en memoria con protección WebRTC frente a fugas de IP (probado con Netflix DRM).
- **VPN WireGuard opcional por perfil** — Usa tu propio archivo `.conf` (100 % opcional, sin servidores propios). Se cifra con `AES-256-GCM`, usa `wireproxy v1.1.3` integrado con DNS remoto por SOCKS5, protección WebRTC y **kill switch real** (sin caída a `DIRECT`).
- **Integración con Steam en un clic** — Añade TPP Genetta como juego ajeno a Steam con carátulas propias desde Ajustes (evita duplicados).

## ¿En qué está basado?

- **Motor:** Chromium mediante [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) con **Widevine CDM** oficial (`4.10.3112.0`).
- **Interfaz:** React `19.3.1`, TypeScript `5.9.3` y Vite `8.4.6` con diseño «Sin cajas» en tema oscuro (por defecto) y claro opcional.
- **VPN opcional:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (licencia `ISC`), integrado y verificado con `SHA-256`.
- **User-Agent honesto:** Se identifica como Chrome estándar para Linux; nunca finge ser Windows, macOS ni una Smart TV para saltarse reglas de las plataformas.

## Instalación

Descarga la última versión en [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest):

| Formato | Recomendado para | Actualizaciones |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | Steam Deck (SteamOS), Bazzite y la mayoría de distros Linux. Compatible con **Añadir a Steam**. | Sí (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Archivo portable para equipos Linux sin soporte FUSE/AppImage. | Manual |

### Ejecutar el AppImage

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
```

### Verificar la descarga (`SHA-256`)

Descarga `SHA256SUMS.txt` junto al archivo y ejecuta:

```bash
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Compatibilidad verificada (Steam Deck OLED)

Medido en hardware real — consulta [COMPATIBILITY.md](../../COMPATIBILITY.md) para ver los registros completos y la tabla VA-API.

| Servicio | Reproduce | Resolución real | Notas |
| :--- | :---: | :--- | :--- |
| Netflix | Sí | `1920×1080` | Widevine ok; también verificado en incógnito (RAM) |
| DAZN | Sí | `1920×1080` | Widevine ok, 0 fotogramas perdidos |
| Movistar Plus+ | Sí | `1024×576` – `1920×1080` | Widevine ok con nitidez GPU |
| YouTube (web) | Sí | `1920×1080` | `VaapiVideoDecoder` AV1 confirmado |
| Prime Video | Sí | `960×400` | SD sin VMP (límite del servicio en Linux) |
| Disney+ | Sí | `854×480` | Widevine ok (clip corto de prueba) |
| Spotify | Sí | Audio | Reproductor web + teclas multimedia MPRIS |

## Privacidad y lo que NO hace a propósito

- **Cero telemetría:** sin analíticas, reportes de fallos, configuración remota ni rastreo.
- **Sin servidores de TPP:** no se envía nada a ThePuchadesProject.
- **Solo conexiones directas:** el tráfico va únicamente a las webs que abres, Google para Widevine CDM y GitHub Releases para comprobar actualizaciones (desactivable en Ajustes).
- **Sin saltarse DRM ni bloqueos regionales:** respeta los límites de calidad y condiciones de cada plataforma en Linux.
- **Sin servidores VPN propios, sin bloqueador de anuncios, sin sincronización en la nube ni extensiones** en v1.
- **Sin generación de fotogramas (MAKO / `lsfg-vk`):** probado en Steam Deck OLED y descartado porque Vulkan en Chromium no convive de forma fiable con GPU/VA-API.

## Compilar desde el código fuente

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
pnpm install
pnpm run typecheck
pnpm run package:appimage
```

Los archivos generados quedan en `release/` (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-x86_64.tar.gz` y `SHA256SUMS.txt`).

## Errores, sugerencias y compatibilidad

¿Has encontrado un fallo, quieres proponer una plataforma/mejora o has probado un servicio?  
Abre un formulario en [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (puedes pegar el resumen anónimo desde **Ajustes → Acerca de → Copiar info del sistema**).  
Para reportes de seguridad privados, usa [GitHub Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories).

## Documentación

- [SECURITY.md](../../SECURITY.md) — arquitectura de seguridad, modelo de amenaza honesto y privacidad
- [COMPATIBILITY.md](../../COMPATIBILITY.md) — resultados reales de streaming y VA-API
- [DECISIONS.md](../../DECISIONS.md) — registro cronológico de decisiones
- [LEGAL.md](../../LEGAL.md) — licencias, DRM, marcas y cumplimiento
- [CHANGELOG.md](../../CHANGELOG.md) — historial de versiones
- [docs/steam-input.md](../steam-input.md) — plantilla recomendada de Steam Input
- [LICENSE](../../LICENSE) — GNU GPL v3.0 (`GPL-3.0-or-later` con excepción GPLv3 §7 para Widevine)

---

<div align="center">
  <p>Hecho por <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta es un proyecto independiente y no está afiliado ni respaldado por ninguna plataforma de streaming de terceros.</sub></p>
</div>
