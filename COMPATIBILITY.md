# Compatibilidad (COMPATIBILITY.md)

Resultados reales de pruebas en **TPP Genetta**. No se da nada por supuesto: cada fila refleja una prueba ejecutada con evidencia.

## Servicios de streaming y música

| Servicio | Modo (escritorio/juego) | Pantalla (Deck/TV/monitor) | Reproduce | Resolución real | Método de medida | Fecha | Notas |
|---|---|---|---|---|---|---|---|
| Netflix | escritorio | Deck OLED | Sí | 1920×1080 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-29-55-592Z.json`) | 2026-12-29 | castLabs ECS 45.5.0 / Chrome 156 / Widevine 4.10.3112.0 (EME ok); ~24 fps (1472 frames en 61,2 s), 0 perdidos, 0 corruptos |
| Prime Video | — | — | sin probar | — | — | — | — |
| HBO Max | — | — | sin probar | — | — | — | — |
| Disney+ | escritorio | Deck OLED | Sí | 854×480 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-43-01-897Z.json`) | 2026-12-29 | Widevine EME ok, 0 perdidos (clip de 44 s; confirmar si el episodio principal sube a 720p) |
| DAZN | — | — | sin probar | — | — | — | — |
| Movistar Plus+ | escritorio | Deck OLED | parcial (anuncio) | 1920×1080 (pre-roll) | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-45-22-904Z.json`) | 2026-12-29 | JSON capturado durante un anuncio pre-roll (32,4 s, `cloudfront.net/creatives/`); falta exportar tras el anuncio durante reproducción DRM |
| Spotify | — | — | sin probar | — | — | — | — |
| YouTube (web) | escritorio | Deck OLED | Sí | 1280×720 | `<video>` + `getVideoPlaybackQuality` (`diag-2026-12-29T13-45-56-864Z.json`) | 2026-12-29 | 0 perdidos (clip de 15 s); modo `/tv` descartado |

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
| AV1 (Profile 0) | Sí | No | Sí (clip 720p24, salida `vaapi`, 0 errores) | pendiente | 2026-12-29 | Perfil `VAProfileAV1Profile0` confirmado |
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
