# Registro de decisiones (DECISIONS.md)

Registro cronológico de decisiones técnicas y de producto de **TPP Genetta**.

---

## 2026-12-29

### Base técnica: castLabs Electron for Content Security (ECS) `v45.5.0+wvcus`
- **Decisión:** Usar castLabs ECS fijado en la versión estable `v45.5.0+wvcus` junto con TypeScript y React, aislando cada web en su propia `WebContentsView`. No compilar ni modificar Chromium.
- **Motivo:** Es la única vía práctica y mantenida para contar con Widevine en Linux dentro de una app propia. La rama `v46` sigue en alpha (`v46.0.0-alpha.15+wvcus`) y cambia la inicialización del CDM (`components.whenReady()`). Alternativas descartadas: Tauri/WebKitGTK no tienen Widevine en Linux; Qt WebEngine requiere extraer el CDM de una instalación externa de Chrome (frágil); CEF implica mucho más mantenimiento por el mismo resultado.
- **Estado:** Aprobada (pendiente de prueba en prototipo de fase 0).

### Licencia: GPL-3.0-or-later
- **Decisión:** Publicar el proyecto bajo GNU GPL v3 o posterior (`GPL-3.0-or-later`).
- **Motivo:** Proyecto de código abierto compatible con MAKO (`GPL-3.0-or-later`), castLabs Electron (`MIT`) y wireproxy (`ISC`).
- **Estado:** Aprobada. Excepción adicional GPLv3 §7 para Widevine incorporada en `LICENSE` (2026-12-29).

### User-Agent honesto: Chrome para Linux
- **Decisión:** Identificar el navegador como Chrome para Linux de la misma versión de Chromium integrada, sin el token `Electron/…`. Nunca falsear el sistema operativo (no fingir Windows ni macOS).
- **Motivo:** Algunos servicios bloquean navegadores con el token `Electron` aunque funcionen en Chrome para Linux (p. ej., el usuario confirma que Movistar Plus+ funciona en su Chrome de Linux). Falsear el SO para eludir límites de calidad de cada plataforma queda explícitamente descartado.
- **Estado:** Aprobada (por validar con cada servicio en fase 0).

### YouTube modo TV (`youtube.com/tv`) descartado
- **Decisión:** Descartar la integración del modo Leanback/TV de YouTube y no estudiar ni incorporar código de VacuumTube. YouTube solo estará disponible en su versión web de escritorio.
- **Motivo:** Acceder a `youtube.com/tv` requiere falsear el User-Agent como si fuera una Smart TV, lo que choca con las condiciones de uso de YouTube. El usuario prefiere evitar cualquier riesgo legal o de cuenta.
- **Estado:** Aprobada (definitiva).

### Sin logotipos oficiales de plataformas
- **Decisión:** No incluir logotipos ni marcas gráficas oficiales de plataformas de streaming en el repositorio ni en el paquete. Los accesos usarán nombres en texto o iconos que aporte el propio usuario.
- **Motivo:** Evitar infracciones de normas de marca registrada de terceros.
- **Estado:** Aprobada.

### Entorno de desarrollo: Distrobox con Arch (`genetta-dev`)
- **Decisión:** Realizar el desarrollo y las compilaciones dentro de un contenedor Distrobox basado en Arch Linux (`genetta-dev`), sin modificar el sistema de archivos de solo lectura de SteamOS.
- **Motivo:** SteamOS sobrescribe `/` en cada actualización. Distrobox vive en el directorio del usuario, comparte pantalla/GPU/audio y permite disponer de paquetes recientes de Mesa, Node, pnpm, `vainfo` y herramientas de empaquetado sin afectar al sistema anfitrión.
- **Estado:** Aprobada (pendiente de creación en fase 0).

### Empaquetado: AppImage vs repositorio Flatpak propio (Flathub descartado)
- **Decisión:** Descartar **Flathub** y elegir entre **AppImage** y un **repositorio Flatpak propio** tras comprobar cómo se comportan Widevine y las extensiones Vulkan de MAKO en ambos formatos. Usar AppImage para las pruebas iniciales de fase 0.
- **Motivo:** Flathub exige `extra-data` con URL fija y checksum para componentes propietarios no redistribuibles y cuestiona descargas dinámicas en tiempo de ejecución, lo que choca con la rotación de versiones del CDM Widevine. AppImage evita el aislamiento de capas Vulkan del host, mientras que un repositorio Flatpak propio permitiría conservar integración y actualizaciones sin las restricciones de Flathub.
- **Estado:** Flathub descartado (2026-12-29); elección final entre AppImage y repo Flatpak propio pendiente de los experimentos de fase 0.

### Integración con Steam: botón "Añadir a Steam"
- **Decisión:** Incluir un botón en la app (y en la bienvenida) para añadir TPP Genetta como juego ajeno a Steam mediante `/usr/bin/steamos-add-to-steam` (verificado presente en la Deck) y copiar las carátulas a `userdata/<id>/config/grid/`.
- **Motivo:** Cumplir el criterio de terminado: el usuario no debe tocar la terminal para usar la app en modo juego.
- **Estado:** Aprobada (implementación en fase 1).

### Suspensión y apagado de pantalla
- **Decisión:** Solicitar únicamente la inhibición estándar de suspensión/apagado de pantalla mientras haya reproducción activa, con una opción para desactivarla. No forzar políticas de energía del sistema.
- **Motivo:** La gestión de suspensión corresponde al usuario. Queda por verificar si el modo juego de SteamOS respeta la inhibición estándar de Electron (`powerSaveBlocker`).
- **Estado:** Aprobada.

### Alcance fuera de la primera versión (v1)
- **Decisión:** Dejar fuera de la v1 extensiones de navegador, sincronización en la nube y bloqueador de anuncios.
- **Motivo:** Mantener el proyecto manejable, seguro y alineado con el objetivo de reproducción multimedia limpia.
- **Estado:** Aprobada.

### Frame generation: `lsfg-vk` descartado
- **Decisión:** No incluir `lsfg-vk` ni ningún soporte de frame generation en TPP Genetta.
- **Motivo:** `PancakeTAS/lsfg-vk` no tiene licencia declarada en GitHub y requiere una copia comercial de Lossless Scaling. Además, las pruebas de fase 0 confirmaron que la presentación Vulkan en Chromium no convive de forma funcional con aceleración GPU/VA-API (ver entrada siguiente).
- **Estado:** Definitiva (2026-12-29).

### Frame generation (MAKO) descartado tras pruebas de fase 0
- **Decisión:** No incluir soporte de frame generation ni shaders de MAKO en TPP Genetta.
- **Motivo:** Probado el 2026-12-29 en Steam Deck OLED con castLabs ECS `45.5.0` (Chromium `156.0.8078.109`) y MAKO Renderer `v5.9.0` en las 4 combinaciones viables (`default`/Wayland, `angle-vulkan --x11`, `zink`/Wayland y `zink --x11` con `LIBVA_DRIVER_NAME=radeonsi`). Ninguna consigue presentación Vulkan funcional junto con aceleración GPU/VA-API: Wayland rechaza Vulkan, X11+ANGLE Vulkan falla al crear la superficie Vulkan y cae a software, y Zink rompe VA-API y provoca 3 fallos `SIGSEGV` (`exit_code=139`) del proceso GPU hasta caer a software. Ver evidencia completa en [COMPATIBILITY.md](COMPATIBILITY.md).
- **Estado:** Definitiva (2026-12-29).

### Enfoque de producto v1: centro multimedia web para mando y TV
- **Decisión:** Posicionar TPP Genetta como un **centro multimedia web tipo TV para mando en Steam Deck y Linux HTPC**, no como un navegador general de oficina. Al crear un perfil, el usuario elige qué plataformas quiere desde un catálogo por categorías (series/cine, vídeo/directos, deportes, anime, música y servidor propio Plex/Jellyfin/Emby) y puede añadir cualquier URL personalizada.
- **Motivo:** En Linux no hay apps oficiales de streaming para TV/mando y los atajos sueltos de Chrome/NonSteamLaunchers/EmuDeck carecen de interfaz unificada, perfiles, filtros y controles comunes. Recortar funciones de navegador de oficina (gestor de descargas, historial complejo, multitab pesado) y posponer la VPN `wireproxy` tras consolidar interfaz y multimedia permite entregar una v1 sólida y cuidada.
- **Estado:** Aprobada (2026-12-29).

### Empaquetado v1: AppImage
- **Decisión:** Distribuir la primera versión en **AppImage** (Flathub descartado). Dejar un repositorio Flatpak propio como formato opcional posterior cuando v1 sea estable.
- **Motivo:** Un único archivo descargable que funciona en cualquier distro Linux `x86_64` y simplifica la integración con `steamos-add-to-steam`, las carátulas de Steam y el acceso a mandos sin peleas con permisos de sandbox.
- **Estado:** Aprobada (2026-12-29).

### Nitidez por GPU (SVG `<feConvolveMatrix>`) incluida y `ZeroCopyGL` desactivado
- **Decisión:** Incluir el filtro de nitidez SVG (`<feConvolveMatrix>`) junto con brillo, contraste y saturación (actualización serializada). Quitar `AcceleratedVideoDecodeLinuxZeroCopyGL` de los flags por defecto (manteniendo `AcceleratedVideoDecodeLinuxGL` y `VaapiIgnoreDriverChecks`), y ofrecer un selector Hardware/Software en Ajustes.
- **Motivo:** En las pruebas de fase 0, la nitidez SVG funcionó correctamente tanto en vídeo sin DRM (YouTube 1080p) como con DRM (Movistar+ 1080p/576p) con 0 frames perdidos. Desactivar `ZeroCopyGL` evita el glitch conocido de frames desordenados/parpadeantes y fallos GBM en AMD Van Gogh (Steam Deck) conservando `VaapiVideoDecoder`.
- **Estado:** Aprobada (2026-12-29).

### Internacionalización (9 idiomas) y catálogo regional
- **Decisión:** Soportar 9 idiomas desde el inicio en archivos JSON separados (`es`, `ca-valencia`, `ca`, `en`, `fr`, `de`, `it`, `pt`, `ja`), con **Valencià (`ca-valencia`, AVL)** y **Català (`ca`, IEC)** diferenciados. El catálogo del asistente de perfil muestra plataformas globales (incluyendo **Twitch** y servidores propios Plex/Jellyfin/Emby) más las recomendadas para el idioma/región (incluyendo **À Punt** y **3Cat**), permitiendo explorar otras regiones o añadir cualquier URL.
- **Motivo:** Evitar confusiones entre variedades lingüísticas, cubrir a la mayor parte de la comunidad Linux/Steam Deck y dejar traducciones fáciles de ampliar por colaboradores.
- **Estado:** Aprobada (2026-12-29).

### Endurecimiento de seguridad y borrado real de particiones (`SECURITY.md`)
- **Decisión:** Reforzar la seguridad del proceso principal, preload y renderer (verificación de `event.senderFrame` en todo IPC, `setPermissionCheckHandler` junto a `setPermissionRequestHandler`, CSP estricta con `connect-src 'none'`, bloqueo de `will-navigate`/`will-attach-webview`, rechazo explícito de `certificate-error`, permisos `0700`/`0600` en `genetta-store.json`, restricción de edición/limpieza al perfil activo desbloqueado), añadir borrado real de `Partitions/profile-<id>` al eliminar perfiles y botón de **Borrar datos de navegación** en Ajustes. Documentar el modelo de amenaza honesto en `SECURITY.md`.
- **Motivo:** Garantizar aislamiento real de cuentas entre perfiles, evitar datos residuales en disco tras borrar un perfil y ofrecer transparencia verificable a los usuarios.
- **Estado:** Aprobada (2026-12-29).

### Rediseño de interfaz «Sin cajas», barra de 40 px y tema claro opcional
- **Decisión:** Rehacer la interfaz siguiendo el principio de separación por espacio, alineación, peso tipográfico (`400`/`600`), fondo sólido y líneas `1 px` (sin cajas anidadas, tarjetas en rejilla, degradados ni efectos cristal), conservando la paleta TPP como tema oscuro por defecto y añadiendo un tema claro opcional (`settings.theme`). Eliminar el botón «Ocultar barra» y la tira superior de `24 px`: en modo ventana queda una barra compacta de `40 px`, y para ver de borde a borde se usa pantalla completa real (`Esc` / `F11`).
- **Motivo:** Dar protagonismo total al contenido web, eliminar ruido visual y evitar sustituir una barra por otra más pequeña.
- **Estado:** Aprobada (2026-12-29).

### Escalado dinámico, tamaño de letra y favicons locales al visitar
- **Decisión:** Sustituir las 3 escalas fijas (`deck`/`tv-1080`/`tv-4k`) por un tamaño base dinámico con CSS `clamp()` más un selector de **tamaño de letra** (`small`/`normal`/`large`/`xlarge`) disponible en el primer paso de la bienvenida (con vista previa en vivo) y en Ajustes. Mostrar iconos grandes adaptativos (`36–48 px`) capturando automáticamente el favicon oficial de cada web **al abrirla** (`page-favicon-updated`), recodificado a PNG `64×64` en el perfil local (sin redistribuir logotipos de terceros ni hacer peticiones en segundo plano).
- **Motivo:** Adaptar la legibilidad automáticamente a cualquier dispositivo (Steam Deck, monitor, TV 4K) sin infringir normas de marca registrada ni romper la privacidad.
- **Estado:** Aprobada (2026-12-29).

### Control con mando sin dependencias nativas (`/dev/input/js0`)
- **Decisión:** Leer eventos de mando Linux directamente desde `/dev/input/js0` en el proceso principal (`src/main/gamepad.ts`) con reconexión automática, combinando navegación espacial 2D en la UI (`src/renderer/input/spatialNav.ts`), cursor virtual con indicador `#E14C79` y scroll dentro de `WebContentsView`, e invocación del teclado en pantalla de Steam (`steam://open/keyboard`). Documentar la plantilla recomendada en `docs/steam-input.md`.
- **Motivo:** Evitar módulos nativos frágiles (SDL/evdev) y conseguir que el mando funcione tanto en la interfaz como en las pestañas web aisladas (donde la Gamepad API del renderer pierde el foco).
- **Estado:** Aprobada (2026-12-29).

### Empaquetado AppImage propio y botón «Añadir a Steam»
- **Decisión:** Construir `TPP-Genetta-x86_64.AppImage` (`zstd`, `113 MB`) + `SHA256SUMS.txt` con `scripts/build-appimage.sh` usando `appimagetool` oficial sobre el runtime de castLabs ECS `v45.5.0+wvcus`, incluyendo iconos `hicolor` `16–512` y las 5 carátulas Steam en `assets/steam/`. Implementar `src/main/steam.ts` para instalar `.desktop`/iconos locales, lanzar `/usr/bin/steamos-add-to-steam` y copiar las 5 carátulas a `userdata/<id>/config/grid/`.
- **Motivo:** Verificado en el host SteamOS real (`isSteamOS: true`, Widevine `4.10.3112.0`, 0 librerías faltantes) y habilita el reemplazo atómico de AppImage para el actualizador de **1.2D**.
- **Estado:** Aprobada (2026-12-29).

### Actualizador por GitHub Releases (no bloqueante) y retirada de `steam://open/keyboard`
- **Decisión:** Quitar `steam://open/keyboard` y el botón `⌨` de `WebBar` para evitar comportamientos inconsistentes entre SteamOS y otros Linux/handhelds (en SteamOS/Bazzite se usa `Steam + X` nativo). Implementar `src/main/updater.ts` consultando únicamente `releases/latest` de GitHub (nunca commits), con aviso no bloqueante al iniciar, aviso destacado para actualizaciones de seguridad, cooldown de `60 s` en Ajustes, verificación obligatoria de `SHA-256` contra `SHA256SUMS.txt`, reemplazo atómico del AppImage y reinicio automático.
- **Motivo:** Mantener la app usable offline y libre de *kill switch*, facilitar parches de seguridad en cualquier distro Linux `x86_64` y garantizar integridad antes de sustituir el ejecutable.
- **Estado:** Aprobada (2026-12-29).

### Fase 2A: panel rápido multimedia, filtros por servicio y estadísticas en vivo
- **Decisión:** Añadir un panel lateral derecho acoplado de `310 px` (estilo «Sin cajas», sin tapar el vídeo) accesible desde `WebBar` o con `Y`/`△`/`X` en el mando. Incluye controles comunes (`-10s`, pausa/reproducir, `+10s`, volumen/silenciar, velocidad), temporizador de apagado (`15/30/60 min`), filtros CSS + nitidez SVG `<feConvolveMatrix>` en cola serializada guardados por dominio en cada perfil, y estadísticas reales (`resolución`, `fps` + sugerencia de Hz OLED, perdidos, VA-API/CPU).
- **Motivo:** Consolidar los hallazgos validados en la Fase 0 en una herramienta práctica durante la reproducción.
- **Estado:** Aprobada (2026-12-29).

### Controles configurables en la app con vista previa SVG adaptativa
- **Decisión:** Añadir la pestaña **Ajustes → Controles** (`src/renderer/components/ControllerSettings.tsx`) con siluetas SVG diferenciadas para **Steam Deck**, **Xbox**, **PlayStation** y **Nintendo Switch** (auto-detectadas + selector manual), iluminación en vivo al pulsar botones, remapeo por captura física o desplegable (guardado en `genetta-store.json` usando botones lógicos) y velocidad del cursor virtual. Indicar explícitamente que `L4/L5/R4/R5` en Steam Deck solo se exponen en Steam Input.
- **Motivo:** Permitir personalizar controles con independencia de Steam Input en cualquier Linux/mando sin simular botones traseros inaccesibles.
- **Estado:** Aprobada (2026-12-29).

### Picture-in-Picture flotante en escritorio y atajos de teclado configurables
- **Decisión:** Implementar un modo Picture-in-Picture propio en escritorio redimensionando la ventana principal (`480×270`, mínimo `320×180`, barra compacta `.pip-bar` de `32 px` con reproducción, Expandir y Pantalla completa real) con `setAlwaysOnTop(true, 'floating')`, `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })` y `setFullScreenable(false)` para que pulsar pantalla completa dentro del reproductor web llene el recuadro PiP sin expandir la ventana al monitor. En KDE Plasma Wayland (`kwin_wayland`, como el escritorio de SteamOS), donde `xdg-shell` no expone `keep-above` para clientes, aplicar `w.keepAbove` y `w.onAllDesktops` mediante un script temporal de KWin (`src/main/kwin.ts` vía `qdbus6`/`qdbus`, sin shell y borrado al instante); en GNOME Wayland el compositor bloquea `keep-above` por diseño. Recordar el tamaño PiP y restaurarlo automáticamente al salir de pantalla completa (`Esc`/`F11`) si se entró desde PiP. Unificar en **Ajustes → Controles** los atajos de teclado (`fullscreen`, `togglePanel`, `togglePip`, `playPause`, `home`, `prevTab`, `nextTab`, `settings`) y añadir `togglePip` (`R3` por defecto) a los botones de mando.
- **Motivo:** El PiP nativo de Chromium está bloqueado en varias plataformas DRM (`disablePictureInPicture`); una ventana flotante propia funciona en todas en modo escritorio (en modo juego/gamescope no se puede superponer sobre juegos). No se reincorpora `steam://open/keyboard` porque solo abre el teclado y no puede cerrarlo ni funciona fuera de SteamOS (`Steam + X` sigue siendo el atajo nativo).
- **Estado:** Aprobada (2026-12-29).

### Fase 2B: sección Audio y pódcasts, audio en segundo plano y pantalla activa opcional
- **Decisión:** Ampliar el catálogo con **Audible**, **Pocket Casts**, **TuneIn** e **iVoox** (`es`/`pt`) renombrando `category.music` a **Audio y pódcasts** en los 10 idiomas. Separar visualmente **Vídeo y directo** de **Audio y pódcasts** en Inicio cuando el perfil tiene ambos (sin cajas ni secciones vacías). Detectar reproducción por pestaña con `audio-state-changed` / `isCurrentlyAudible()` para mostrar indicador `♪` en `WebBar` y una franja compacta de control en Inicio (saltar a la pestaña, Reproducir/Pausa y Silenciar). Añadir la opción desactivada por defecto `preventSleepDuringPlayback` (`powerSaveBlocker.start('prevent-display-sleep')`) en Ajustes.
- **Motivo:** Facilitar escuchar música, audiolibros o pódcasts en segundo plano sin perder control de la pestaña y respetar la preferencia del usuario sobre la suspensión de pantalla.
- **Estado:** Aprobada (2026-12-29).

### Fase 2C: memoria local «Seguir viendo»
- **Decisión:** Guardar localmente por perfil en `genetta-store.json` (máximo 8 elementos, cero telemetría) el progreso de vídeos `>= 2 min` entre el `2 %` y el `95 %` (muestreo cada `15 s`, al volver a Inicio y al cerrar pestaña), eliminándose al superar el `95 %`, pulsar `✕` o usar **Borrar datos de navegación**. Al reabrir desde Inicio, `seekVideoIfNearStart()` solo adelanta si el reproductor sigue en `< 5 s` para no interferir con servicios que ya recuerdan la posición.
- **Motivo:** Añadir memoria de posición útil para webs sin historial propio (p. ej. canales autonómicos o sin cuenta) sin romper las plataformas que gestionan su propio progreso.
- **Estado:** Aprobada (2026-12-29).

### Fase 3A: modo incógnito en memoria con protección WebRTC
- **Decisión:** Implementar un modo incógnito accesible desde el selector de perfiles y desde Inicio usando una partición efímera sin prefijo `persist:` (`incognito-<uuid>`, 100 % en RAM). Bloquear fugas de IP local por WebRTC (`disable_non_proxied_udp`), omitir guardado de progreso («Seguir viendo»), filtros y favicons en disco, permitir abrir cualquier URL al vuelo sin añadirla al perfil y vaciar almacenamiento/caché al salir o cerrar la app. Permitir `mediaKeySystem` en memoria para poder verificar compatibilidad real de Widevine DRM en incógnito.
- **Motivo:** Permitir ver contenido sin dejar rastro en disco ni tocar sesiones del perfil, y preparar la política WebRTC que también exigirá la VPN WireGuard (`wireproxy`).
- **Estado:** Aprobada (2026-12-29).

### Fase 3B: VPN WireGuard por perfil con `wireproxy v1.1.3`
- **Decisión:** Integrar `wireproxy v1.1.3` (`windtf/wireproxy`, licencia `ISC`) dentro del AppImage en `resources/bin/wireproxy` descargado y verificado por `SHA-256` en `scripts/build-appimage.sh` (`e88c1d090740373fc606c1bafd81d9a5eadc642cce5667616e20e9d7a444f51c`). La VPN es **100 % opcional**: el usuario aporta su propio `.conf` WireGuard desde Ajustes (no se ofrecen servidores ni se promete desbloqueo regional). Se validan `[Interface]` (`PrivateKey`, `Address`) y `[Peer]` (`PublicKey`, `Endpoint`) hasta `16 KB`, se eliminan secciones extra y hooks (`PreUp`/`PostUp`/`PreDown`/`PostDown`/`SaveConfig`/`Table`/`FwMark`), se cifra el `.conf` en disco con `AES-256-GCM` (clave derivada con `scrypt` del PIN del perfil o clave local `.vpn-key` `0600`), se escribe la configuración temporal en `/dev/shm` (`0600`) y se borra en cuanto abre el puerto SOCKS5 local (`127.0.0.1:<puerto>`). El tráfico de la partición se enruta por `socks5://127.0.0.1:<puerto>` con DNS remoto y `disable_non_proxied_udp` en WebRTC; si `wireproxy` cae, el proxy permanece apuntando al puerto cerrado (**kill switch real**, sin caída a `DIRECT`).
- **Motivo:** Permitir enrutamiento WireGuard por perfil sin privilegios de administrador (`root`), sin interfaces TUN del sistema y sin fugas DNS/WebRTC/IP.
- **Estado:** Aprobada (2026-12-29).

### v0.1.1: 17 idiomas (con soporte RTL árabe), `Accept-Language` por perfil, copia JSON y README principal en `en-GB`
- **Decisión:** Ampliar de 10 a **17 idiomas** añadiendo `pt-BR`, `ko`, `zh-CN`, `pl`, `eu`, `gl` y `ar` (árabe con soporte `dir="rtl"` real mediante propiedades lógicas CSS en `global.css` y sincronización en `App.tsx`/`WelcomeFlow.tsx`). Enviar `Accept-Language` acorde al idioma de cada perfil en `contentSession.setUserAgent(ua, acceptLang)`. Añadir copia de seguridad local segura en JSON (sin contraseñas, cookies, PIN ni claves VPN) y resumen de datos locales por perfil en Ajustes. Establecer **English (UK)** (`en-GB`) como `README.md` principal y mover `en-US` a `docs/readme/README.en-US.md` junto a los otros 15 READMEs traducidos.
- **Motivo:** Cubrir las principales comunidades Steam Deck/Linux, idiomas cooficiales e internacionalización RTL real, mejorar la transparencia de datos locales y validar en vivo el actualizador `v0.1.0` → `v0.1.1`.
- **Estado:** Aprobada (2026-12-29).

### v0.1.5: Nederlands (`nl`), arrastrar para ordenar y tour guiado tras crear perfil
- **Decisión:** Añadir **Nederlands (`nl`)** como idioma n.º 18 (con `NPO Start`, `Videoland`, `KIJK`, `SkyShowtime`, `DAZN`, `Accept-Language: nl-NL,nl,en` y `README.nl.md`). Incorporar reordenado por **arrastrar y soltar** (`drag & drop`) en `HomeScreen` manteniendo `↑`/`↓`/`✕` para mando y teclado. Añadir un **tour guiado de 5 pasos** tras crear el primer perfil (`homeTourCompleted`, respetando usuarios existentes). Dejar el futuro reproductor **M3U vacío** (`hls.js`, sin listas precargadas) como bloque dedicado de `v0.2.0`.
- **Motivo:** Mejorar el uso táctil/ratón, facilitar el primer contacto tras crear perfil y cubrir la comunidad neerlandesa de Steam Deck/Linux.
- **Estado:** Aprobada (2026-12-29).

### v0.1.7: progreso en vivo en Inicio, arreglo de teclado en Modo Juego y hoja de ruta Multipantalla
- **Decisión:**
  - En Inicio, leer el progreso en memoria de `<video>` y `<audio>` cada `1 s` mientras haya pestañas abiertas para actualizar en vivo la barra y el tiempo (`mm:ss / mm:ss` o indicador `● mm:ss` para directos) tanto en la tira de reproducción como en la tarjeta equivalente de **Seguir viendo** (sin escrituras extra a disco).
  - En `scripts/build-appimage.sh` (`AppRun` y `tpp-genetta.sh`), mapear `GTK_IM_MODULE=Steam`/`steam` a `GTK_IM_MODULE=simple` para evitar letras duplicadas y la aparición automática del teclado virtual de Steam Deck al usar teclado físico en Modo Juego (Gamescope), sin afectar a `ibus`/`fcitx` en escritorio y manteniendo `STEAM + X`.
  - Confirmar el orden de la hoja de ruta: **`v0.2.0`** reproductor **M3U/HLS** vacío (`hls.js`, sin listas precargadas) y **`v0.3.0`** modo **Multipantalla (2–4 pestañas)** con todos los layouts acordados (50/50, 2 centrados 16:9, arriba/abajo, foco+lateral, 2×2), color de fondo personalizable, «Solo audio de esta» e intercambio de huecos.
- **Motivo:** Mejorar el feedback visual al controlar medios desde Inicio, corregir el conflicto `im-steam`/Chromium en Gamescope y dejar documentado el orden de versiones siguientes.
- **Estado:** Aprobada (2026-12-29).

### v0.2.0: reproductor M3U/HLS vacío con `hls.js`
- **Decisión:** Integrar un reproductor **M3U / M3U8 / HLS vacío** (`src/main/m3u.ts`, `src/renderer/media/genettaHlsLoader.ts`, `src/renderer/components/LiveTvView.tsx`) usando `hls.js v1.7.5` (`Apache-2.0`, compatible con `GPL-3.0-or-later`). **Cero listas precargadas** ni enlaces a terceros. Todas las descargas de listas, manifiestos y segmentos se enrutan por el proceso principal mediante `contentSession.fetch()` (heredando modo Incógnito en RAM y VPN WireGuard opcional, evitando problemas de CORS y manteniendo `connect-src 'none'`; solo se añade `blob:` a `media-src`). Almacenamiento aislado por perfil en `userData/m3u/<profileId>.json` (límite `8 MB`, `5000` canales/lista, `12` listas/perfil; solo memoria en Incógnito; desactivado en perfiles infantiles).
- **Motivo:** Permitir ver emisiones públicas/en abierto o listas propias sin salir de TPP Genetta ni asumir riesgos legales de redistribuir listas ajenas.
- **Estado:** Aprobada (2026-12-29).

### v0.2.1: rediseño por menús de TV en directo, subtítulos sincronizados y filtros GPU
- **Decisión:** Rediseñar `LiveTvView` con barra superior mínima y botón **`← Inicio`** destacado, OSD inferior compacto auto-ocultable, cajón lateral de **Canales** (con gestión de **Listas** desplegable) y **Panel TV** de `310 px` con controles, calidad/audio/subtítulos, **filtros GPU** (brillo, contraste, saturación y nitidez `<feConvolveMatrix>` guardados bajo `__genetta_m3u__` por perfil o en RAM en Incógnito) y **temporizador de apagado**. Desactivar `lowLatencyMode` (`liveSyncDurationCount: 3`), ocultar cues nativos (`hls.subtitleDisplay = false` + `::cue` transparente) y renderizar subtítulos propios sincronizados a `video.currentTime - offset` (ajuste manual `-10 s` a `+10 s` en pasos de `0,5 s`). Añadir navegación por mando completa (`B` cierra menú → pantalla completa → Inicio, `Menu` abre Panel, `LB`/`RB` cambian de canal, foco encerrado en cajón/panel).
- **Motivo:** Reducir la saturación visual, mejorar la usabilidad con mando, corregir la sincronía de subtítulos HLS y unificar los filtros de imagen con el resto de TPP Genetta.
- **Estado:** Aprobada (2026-12-30).

### v0.3.0: Multipantalla / Multi-View (2–4 pestañas simultáneas)
- **Decisión:** Implementar **Multipantalla** nativa posicionando de 2 a 4 `WebContentsView` reales e independientes (`src/main/multiview.ts`, `src/renderer/components/MultiViewPanel.tsx`, `src/main/index.ts`, `src/renderer/App.tsx`), con 6 layouts (`single`, `split-h`, `split-h-16x9`, `split-v`, `focus-side`, `quad`), color de fondo personalizable (`multiViewBgColor`, 6 presets + selector libre), margen configurable (`multiViewGap`: `0/6/12 px`), **Solo audio** / **Activar todos**, silencio por hueco, intercambio y reasignación de huecos sin recargar pestañas, y pantalla completa HTML5 individual con vuelta automática a la cuadrícula.
- **Motivo:** Permitir ver varios directos/eventos (incluidos servicios DRM con Widevine) simultáneamente dentro de la misma ventana, aprovechando la base multipestaña de hasta 4 `WebContentsView` de TPP Genetta.
- **Estado:** Aprobada (2026-12-30).

### v0.3.2: 14 distribuciones Multipantalla, bloqueo de PiP, vaciar solo caché y modo UI de mando con `L1/R1`
- **Decisión:**
  - Ampliar Multipantalla de 10 a **14 distribuciones** (cuadrícula 2×7 par) añadiendo `split-h-16x9-70-30`, `split-h-16x9-30-70`, `triple-cols` y `triple-16x9` (1 arriba + 2 abajo, todas en proporción exacta 16:9).
  - Desvanecer suavemente el borde rosa del hueco activo tras ~3 s de inactividad (reactivado por ratón, teclado, mando o actividad en `WebContentsView`) y truncar títulos largos en los `<select>` de *Audio y huecos*.
  - Bloquear **PiP** mientras Multipantalla está activa (`layout !== 'single'`) en proceso principal, atajos, mando y botones de UI; exponer **Activar todas** junto a **Solo audio** tanto en `WebBar` como en `MediaPanel`.
  - Añadir el botón **Vaciar solo caché** (`clearCache()` + `clearCodeCaches({})`) en Ajustes para liberar cientos de MB sin cerrar sesiones ni borrar cookies; mantener la gestión automática de caché de Chromium **sin `--disk-cache-size` artificial** por decisión del usuario.
  - Corregir la accesibilidad con mando: `isWebActive()` devuelve `false` cuando `MediaPanel`, `MultiViewPanel` o `WebBar` tienen el foco de mando, `spatialNav` ajusta sliders `<input type="range">` con izq/der, `getActiveTabBounds()` respeta los límites reales del hueco activo en Multipantalla, y **`L1/R1`** alterna entre `Panel` ↔ `Multipantalla` ↔ `Barra superior` (y pestañas de `SettingsModal`).
- **Motivo:** Pulir la experiencia de Multipantalla en modo escritorio y consola, evitar desbordamientos y estados inconsistentes, y garantizar que el 100 % de los paneles y controles sean accesibles con mando sin añadir nuevos botones físicos.
- **Estado:** Aprobada (2026-12-30).

### v0.3.3: silencio de pestaña en Panel y PiP superpuesto nativo en Multipantalla (16 layouts)
- **Decisión:**
  - Añadir un botón de **silenciar/activar pestaña** a nivel de Chromium directamente en `MediaPanel` (igual que en `MultiViewPanel`, siempre disponible mientras haya pestaña activa) y marcar los huecos silenciados con `🔇` en los selectores `1–4`.
  - Añadir 2 distribuciones de **PiP superpuesto dentro de Multipantalla** (`pip-overlay` 1+1 y `pip-overlay-2` 1+2, pasando de 14 a **16 layouts** en cuadrícula 8×2) mediante apilamiento nativo `contentView.addChildView` (DRM Widevine intacto, compatible con Modo Juego y cualquier Linux, intercambio instantáneo `⇄` sin recargas).
  - Permitir elegir **esquina** (`top-left`, `top-right`, `bottom-left`, `bottom-right`) y **tamaño flotante** (`small` 24 %, `medium` 32 %, `large` 42 %) persistidos en `settings.json`, y dibujar un borde discreto dentro de cada `WebContentsView` flotante (rosa cuando está activo, auto-ocultado a gris tras 3 s de inactividad).
  - Si se cierra una pestaña en `pip-overlay-2` y quedan `< 3` pestañas, degradar automáticamente a `pip-overlay` (o `single` si queda `≤ 1`).
- **Motivo:** Permitir ver una pestaña principal a tamaño completo con 1 o 2 emisiones secundarias encima (carrera + onboard, partido + directo, etc.) y silenciar cualquier pestaña cómodamente desde `Panel`.
- **Estado:** Aprobada (2026-12-30).

### v0.3.6: tarjeta del creador en Acerca de y 2 nuevos idiomas (`ru` y `tr`, total 20)
- **Decisión:**
  - Añadir una tarjeta dedicada **Sobre el creador** en `Acerca de` con **José Luis Puchades Nova** (`ThePuchadesProject`), Full-Stack Developer & Solutions Architect (Valencia, España), una breve bio profesional y enlaces externos seguros por lista blanca (`system:open-external`: `github`, `linkedin`, `website`).
  - Ampliar de 18 a **20 idiomas** incorporando **Русский (`ru`)** y **Türkçe (`tr`)** con traducciones completas (404 claves), cabeceras `Accept-Language` por perfil, catálogos regionales (`Kinopoisk`, `Okko`, `Ivi`, `VK Video`, `Yandex Music` / `BluTV`, `Exxen`, `GAİN`, `TOD`, `tabii`) y `README.ru.md` / `README.tr.md` enlazados desde todos los README.
- **Motivo:** Dar visibilidad al autor del proyecto en la propia app y cubrir dos de las comunidades más grandes de Steam/Steam Deck y Linux aún pendientes.
- **Estado:** Aprobada (2026-12-30).

### v0.3.7: logos separados en Acerca de, editor de accesos y revisión exhaustiva de mando
- **Decisión:**
  - Usar el icono de la app (`genetta-2048.png`) en la cabecera de *Acerca de* y `logotpp.png` dentro de la tarjeta *Sobre el creador*, añadiendo también acceso directo a las **Releases** en GitHub (`system:open-external` `'releases'`).
  - En modo **Ordenar**, añadir botón **`✎` Editar** (renombrar, cambiar categoría Vídeo/Audio y URL en accesos personalizados), desactivar **Hecho** si no hay cambios reales y pedir confirmación en la barra flotante al cancelar con cambios sin guardar.
  - Quitar el botón redundante de **PiP** en la cabecera de `Panel` (se mantiene en `WebBar`, barra de `LiveTvView`, `Alt+I` y `R3`) y mostrar una etiqueta discreta **`L1 / R1`** en las cabeceras cuando hay mando conectado.
  - Rehacer la navegación por mando: **`GamepadSelectPicker`** global para los 17 `<select>` de la app (incluido *Todos los grupos* en TV en directo), **`L1/R1`** para recorrer `WebBar` / barra de `LiveTvView` / OSD (revelando la barra temporalmente en pantalla completa) y alternar entre paneles, y acción `'toggle-panel'` (`Y`) para abrir y cerrar `Panel` en cualquier vista.
- **Motivo:** Corregir los bloqueos reales detectados al usar mando (grupos M3U, `L1/R1` en web/TV, `Y` en paneles), eliminar redundancias y redondear el flujo de edición de accesos.
- **Estado:** Aprobada (2026-12-30).

### v0.3.8: botón Salir de la app y desactivación de PiP de escritorio en Modo Juego
- **Decisión:**
  - Añadir el botón **Salir** (`system:quit-app`) en `HomeScreen` (icono de encendido en la barra superior) y en `ProfileSelector`, que guarda progreso, detiene temporizadores/mando/VPN, destruye pestañas, limpia incógnito/KWin y cierra limpiamente (`app.quit()` con respaldo `app.exit(0)` tras 600 ms) para evitar que Steam se quede en «En ejecución».
  - Detectar **Modo Juego (Gamescope)** en `src/main/steam.ts` (`isGamingMode()`) mediante variables de sesión de Gamescope (y `SteamGamepadUI` únicamente cuando no hay compositor de escritorio), exponiendo `isGamingMode` en `AppStatePayload` y `WebStatePayload`.
  - En Modo Juego, ocultar el botón de **PiP de escritorio** en `WebBar` y `LiveTvView` y bloquear `setPipMode(true)`, `Alt+I` y el atajo del mando para evitar la ventana flotante sobreescalada; en **Modo Escritorio** el PiP funciona sin ningún cambio, y los modos **Superpuesto 1+1 / 1+2** de Multipantalla siguen funcionando dentro de la propia ventana en Modo Juego.
- **Motivo:** Evitar dejar bloqueado al usuario en Gamescope con un PiP pensado para escritorio y ofrecer una salida limpia e inmediata desde la propia interfaz.
- **Estado:** Aprobada (2026-12-30).

### v0.3.9: selector `<select>` unificado universal y centrado vertical de perfiles
- **Decisión:**
  - Unificar los **18 `<select>`** de toda la app (Bienvenida, Crear perfil, Añadir/Editar acceso, TV en directo, Multipantalla, Ajustes y Controles) en `GamepadSelectPicker` interceptando `mousedown`, `keydown` (`Enter`/`Space`/`↑`/`↓`) y botón `A` del mando en fase de captura, y montando el componente en **todas** las ramas de `App.tsx` (incluida `WelcomeFlow`). Cuando se abre desde `.media-panel` (Multipantalla), se acopla en la franja derecha de `310 px` para no quedar oculto bajo `WebContentsView`.
  - Retirar el bloque `@supports (appearance: base-select)` (que causaba popovers nativos de ancho desajustado en Chromium) y dejar un chevron SVG propio compatible con RTL.
  - Centrar vertical y horizontalmente `ProfileSelector` mediante `.profile-selector-inner` (`margin: auto 0`) y `justify-content: safe center` en `.centered-screen`.
- **Motivo:** Garantizar que todos los desplegables funcionen exactamente igual con ratón, táctil, teclado y mando tanto en Modo Escritorio como en Gamescope, y mejorar la presentación de la pantalla de selección de perfil.
- **Estado:** Aprobada (2026-12-30).

### v0.4.0: selector `<select>` pulido, escenas Multipantalla, modo TV/Hz, avatares, restaurar pestañas y escudo local mejorado
- **Decisión:**
  - **Pulido de `GamepadSelectPicker`:** añadir relleno interior (`padding: 6px 8px`) en `.select-picker-list` y anillo de foco contenido (`box-shadow` en lugar de `outline-offset` sobresaliente) para eliminar el recorte de bordes laterales, más buscador automático con filtrado sin acentos cuando hay `> 10` opciones (manteniendo el foco inicial en la opción seleccionada para no abrir el teclado virtual con mando).
  - **Escenas Multipantalla (1 clic):** guardar/eliminar escenas por perfil (`multiViewPresets`, hasta 12, incluidas en el backup JSON) desde `MultiViewPanel` y lanzarlas desde `HomeScreen` (ocultas en perfiles infantiles).
  - **Modo TV / monitor externo + asesor de Hz:** incorporar `uiScale` (`auto` | `deck` | `tv-1080` | `tv-4k`) en `AppSettings` con detección automática por resolución y multiplicador CSS `--ui-scale`, y ampliar las sugerencias de refresco en `MediaPanel` (`24 fps → 48 / 72 Hz`, `25 fps → 50 / 75 Hz`, `30 fps → 60 / 90 Hz`, `50/60 fps`).
  - **Personalización de perfil y restauración de pestañas:** añadir `avatarColor` (8 colores) y `avatarIcon` (8 iconos SVG) editables en `OnboardingWizard` y `SettingsModal` (`profile:update-appearance`), mostrados en `ProfileSelector` y `HomeScreen`; añadir `restoreTabsOnStartup` con `lastSessionUrls` por perfil (nunca guardado en Incógnito) restauradas en segundo plano.
  - **Escudo local de anuncios, rastreadores y popups (100 % offline y seguro para DRM):** sustituir la lista lineal por búsqueda `O(1)` por sufijos (`Set`) con más de 160 dominios, lista blanca estricta para Widevine/streaming/LAN, bloqueo de popups publicitarios cross-origin en `setWindowOpenHandler` y contador en vivo mostrado en `MediaPanel` y `SettingsModal`.
  - **Nota de alcance:** quedan explícitamente excluidos la regeneración de capturas/vídeo del README, el paquete `.deb` y cualquier límite `--disk-cache-size`.
- **Motivo:** Resolver los detalles visuales pendientes del desplegable y elevar la experiencia de consola/TV y privacidad sin comprometer Widevine, Modo Juego ni la filosofía sin telemetría.
- **Estado:** Aprobada (2026-12-30).

### v0.4.1: editor de perfil, gestión/reordenación bloqueada, personalización completa y catálogo ampliado (con tenis)
- **Decisión:**
  - **Editor de perfil (`ProfileEditModal`)** accesible desde *Gestionar* en `ProfileSelector` y desde *Ajustes → General*: nombre, idioma, color/icono o foto local (`PNG`/`JPG`/`WebP` recortada a `128×128`), gestión de PIN (añadir, cambiar o quitar con verificación y re-cifrado automático de la configuración VPN WireGuard si existía), alternancia de modo Infantil con dominios extra permitidos y acción de inicio por perfil (Inicio, TV en directo M3U o una Escena Multipantalla).
  - **Modo Gestionar bloqueado en `ProfileSelector`:** replica el patrón de Ordenar de Inicio — oculta `Gestionar`, bloquea el resto de controles (`+ Nuevo perfil`, Incógnito, Ajustes, tema, Salir y lanzamiento de perfiles), permite arrastrar o mover con flechas `←`/`→`, editar (`✎`), eliminar (`✕`) y muestra la barra flotante inferior centrada con **Cancelar / Listo** y confirmación al descartar cambios.
  - **Personalización adicional:** tema **OLED negro puro (`#000000`)**, **7 colores de acento** (`raspberry`, `blue`, `emerald`, `amber`, `violet`, `cyan`, `cinema`) con variantes para tema claro y oscuro/OLED, vista de Inicio **Lista / Cuadrícula**, **Favoritos fijados (`★`)**, reloj opcional en Inicio, **perfil de arranque automático** (solo perfiles sin PIN; se desactiva si luego se añade PIN) y **4 presets de imagen** en `Panel` (*Estándar*, *Cine OLED*, *Deportes*, *Noche*).
  - **Catálogo ampliado (`src/shared/catalog.ts`):** nuevas plataformas globales (incluidas **Tennis TV**, **WTA TV**, **F1 TV**, **NBA League Pass**, **MUBI**, **Rakuten Viki**, **Vimeo**, **Bandcamp**, **Mixcloud**, **Radio Garden**, **Navidrome**, **Audiobookshelf**) y regionales (**Tennis Channel**, **Eurosport**, **Tivify**, **EITB Nahieran**, **RTVE Audio**, **Podimo**, **BBC Sounds**, **Channel 5**, **ESPN+**, **PBS Video**, **The Roku Channel**, **NPR**, **OPTO SIC**, **TVI Player**, **Filmin PT**, **Mercado Play**, **PlayPlus**, **SBT+**, **TF1+**, **Radio France**, **MagentaTV**, **ARD Audiothek**, **RaiPlay Sound**, **discovery+**, **Viaplay**, **NPO Luister**, **Canal+ Online**, **Watch It**, **STARZPLAY**, **Anghami**, **DMM TV**, **radiko**, **Coupang Play**, **SOOP**, **Tencent Video**, **Mango TV**).
  - Los vídeos editados y el rediseño visual del README quedan planificados para **`v0.4.2`**.
- **Motivo:** Completar el ciclo de gestión y personalización de perfiles para cada usuario del dispositivo y reforzar la cobertura global de plataformas (incluido tenis).
- **Estado:** Aprobada (2026-12-30).
