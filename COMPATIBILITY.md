# Compatibilidad (COMPATIBILITY.md)

Resultados reales de pruebas en **TPP Genetta**. No se da nada por supuesto: cada fila refleja una prueba ejecutada con evidencia.

## Servicios de streaming y música

| Servicio | Modo (escritorio/juego) | Pantalla (Deck/TV/monitor) | Reproduce | Resolución real | Método de medida | Fecha | Notas |
|---|---|---|---|---|---|---|---|
| Netflix | escritorio | Deck OLED | Sí | 1920×1080 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-29-55-592Z.json`) | 2026-12-29 | castLabs ECS 45.5.0 / Chrome 156 / Widevine 4.10.3112.0 (EME ok); ~24 fps (1472 frames en 61,2 s), 0 perdidos, 0 corruptos. **Modo incógnito (RAM)** verificado por el usuario: DRM funciona correctamente y no se guarda nada en disco |
| Prime Video | escritorio | Deck OLED | Sí | 960×400 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T14-00-38-872Z.json`) | 2026-12-29 | Widevine EME ok, 2 perdidos de 923, 0 corruptos (película 2 h 47 min, relación 2.40:1 en SD sin VMP) |
| HBO Max | — | — | no probado (sin cuenta) | — | — | 2026-12-29 | El usuario no dispone de cuenta |
| Disney+ | escritorio | Deck OLED | Sí | 854×480 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-43-01-897Z.json`) | 2026-12-29 | Widevine EME ok, 0 perdidos (clip de 44 s; confirmar si el episodio principal sube a 720p) |
| DAZN | escritorio | Deck OLED | Sí | 1920×1080 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-53-19-825Z.json`) | 2026-12-29 | Widevine EME ok, 0 perdidos, 0 corruptos (emisión de 2 h 20 min) |
| Movistar Plus+ | escritorio | Deck OLED | Sí | 1024×576 – 1920×1080 (ABR) | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T14-26-29-254Z.json`, `diag-2026-12-29T13-51-03-282Z.json`) | 2026-12-29 | Widevine EME ok, 0 perdidos, 0 corruptos (película DRM 1 h 50 min; alcanza 1080p con `sharpness: 1`) |
| Spotify | escritorio | Deck OLED | Sí (audio) | N/A (audio) | `diag-2026-12-29T13-54-05-980Z.json` | 2026-12-29 | Widevine EME ok, sin elemento `<video>`; audio confirmado por el usuario |
| YouTube (web) | escritorio | Deck OLED | Sí | 1920×1080 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T14-28-22-300Z.json`) | 2026-12-29 | 2138 frames, 0 perdidos (`sharpness: 1`); modo `/tv` descartado. Glitch puntual de frames repetidos/desordenados asociado a `AcceleratedVideoDecodeLinuxZeroCopyGL` en AMD Van Gogh (flag desactivado). **Nota de inicio de sesión:** Google bloquea el login de cuentas Google (`accounts.google.com`) en navegadores embebidos Electron; la reproducción web `1080p` funciona sin iniciar sesión y la app incluye **Canales locales** por RSS oficial sin cuenta |

## Decodificación por hardware (VA-API)

Hardware medido el **2026-12-29** en Steam Deck OLED:
- **GPU:** AMD Custom GPU 0932 (`vangogh`, PCI `1002:1435`)
- **Kernel:** `7.2.15-valve-stable3.9-3-1-neptune-72-g113d0e79f3b2`
- **Driver VA-API:** Mesa Gallium driver `26.2.8` (`radeonsi`, `vangogh`, VA-API `1.24.0`, vía `/dev/dri/renderD128`)

| Perfil / Códec | Decodificación (VLD) | Codificación (ENC) | Prueba `ffmpeg` VA-API | En la app (Chromium) | Fecha | Notas |
|---|---|---|---|---|---|---|
| H.264 (Constrained Baseline / Main / High) | Sí | Sí | pendiente | reproduce 720p30 (0 perdidos); falta confirmar `VaapiVideoDecoder` en `chrome://media-internals` | 2026-12-29 | Perfiles `VAProfileH264ConstrainedBaseline`, `Main`, `High`. Clip local `h264-30fps.mp4` (`diag-2026-12-29T13-27-45-551Z.json`) |
| HEVC (Main / Main10) | Sí | Sí | pendiente | pendiente | 2026-12-29 | Perfiles `VAProfileHEVCMain`, `VAProfileHEVCMain10` |
| VP9 (Profile 0 / Profile 2) | Sí | No | pendiente | pendiente | 2026-12-29 | Perfiles `VAProfileVP9Profile0`, `VAProfileVP9Profile2` |
| AV1 (Profile 0) | Sí | No | Sí (clip 720p24, salida `vaapi`, 0 errores) | Sí (`VaapiVideoDecoder`) | 2026-12-29 | Confirmado en `chrome://media-internals` (`kIsPlatformVideoDecoder: true`, `av1 profile main`, `1280×720` en YouTube) |
| MPEG-2 (Simple / Main) | Sí | No | — | — | 2026-12-29 | Reportado por `libva` |
| VC-1 (Simple / Main / Advanced) | Sí | No | — | — | 2026-12-29 | Reportado por `libva` |
| JPEG (Baseline) | Sí | No | — | — | 2026-12-29 | Reportado por `libva` |

> **Nota sobre la prueba AV1 con `ffmpeg`:** un clip sintetizado `testsrc` 1280×720 a 24 fps codificado con `libsvtav1` (`av1.mkv`) y `libaom-av1` (`av1b.mkv`) se decodificó mediante `-hwaccel vaapi -hwaccel_device /dev/dri/renderD128 -hwaccel_output_format vaapi` devolviendo superficies `vaapi` y código de salida 0 (sin errores de decodificación).

## Frame generation (MAKO Renderer `v5.9.0`)

Pruebas ejecutadas el **2026-12-29** en Steam Deck OLED (`castLabs ECS 45.5.0`, Chromium `156.0.8078.109`, Mesa `26.3.3-arch1.1`, MAKO Renderer `v5.9.0` con perfil `Genetta`):

| Combinación probada | MAKO se engancha | Resultado / evidencia real |
|---|---|---|
| `default` (Wayland) | No (Vulkan desactivado) | Chromium avisa: `'--ozone-platform=wayland' is not compatible with Vulkan. Consider switching to '--ozone-platform=x11' or disabling Vulkan` |
| `angle-vulkan --x11 --mako` | Sí (`VK_LAYER_MAKO_render`) | Chromium falla al crear la superficie Vulkan (`skia_output_device_vulkan.cc:301 Failed to create vulkan surface`, `GetGeometry failed for window 1`) y cae a software (`x11_software_bitmap_presenter`) |
| `zink --mako` (Wayland) | Sí (`VK_LAYER_MAKO_render`) | Zink rompe VA-API (`radeonsi_drv_video.so init failed`, `vaInitialize failed: resource allocation failed`) y falla la asignación GBM de vídeo (`Cannot create bo with format=(Y_UV, 420, 8unorm, ExtSamplerOn)`) |
| `zink --x11 --mako` + `LIBVA_DRIVER_NAME=radeonsi` | Sí (`VK_LAYER_MAKO_render`) | VA-API sigue fallando (`vaInitialize failed: resource allocation failed`) y el proceso GPU de Chromium crashea 3 veces seguidas con `SIGSEGV` (`exit_code=139`), cayendo a software |

**Veredicto (Experimento A): NO FUNCIONA.** Ninguna de las 4 combinaciones consigue presentación Vulkan funcional junto con aceleración GPU/VA-API en Chromium. No se incluirá frame generation ni shaders de MAKO en TPP Genetta.

## Filtros de vídeo (CSS y nitidez SVG — Experimento D)

Pruebas ejecutadas el **2026-12-29** en modo `default`:

- **Primera pasada (sin serializar):** los filtros CSS (brillo, contraste, saturación) actuaban sobre vídeo sin DRM y con DRM, pero resultaban incoherentes al arrastrar rápido los sliders por una carrera asíncrona (`removeInsertedCSS`/`insertCSS` sin cola) y el alcance limitado al frame principal.
- **Segunda pasada (serializado + nitidez SVG `<feConvolveMatrix>`):** probado con cola serializada (`pendingFilters`) y filtro SVG `0.00–1.00` (`color-interpolation-filters="sRGB"`) sobre vídeo **sin DRM** (YouTube `1920×1080`, 2138 frames, `sharpness: 1`, 0 perdidos — `diag-2026-12-29T14-28-22-300Z.json`) y **con DRM** (Movistar Plus+ `1920×1080` y `1024×576`, `sharpness: 0.55–1`, 0 perdidos — `diag-2026-12-29T14-26-29-254Z.json`). Sin pantalla negra ni pérdida de fotogramas.
- **Veredicto (Experimento D): FUNCIONA.** Se incluirán brillo, contraste, saturación y nitidez SVG (con cola serializada y perfiles por servicio).
