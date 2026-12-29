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
