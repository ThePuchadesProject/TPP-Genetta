# Security & Privacy / Seguridad y Privacidad

<p><a href="#english">English</a> | <a href="#español">Español</a></p>

---

<a name="english"></a>

## English

**TPP Genetta** is designed so you can inspect every line of code and know exactly what happens with your accounts and data.

### Privacy Guarantees

- **Zero telemetry:** no analytics, crash reporters, remote configs, or tracking pixels.
- **No TPP servers:** the app never sends anything to ThePuchadesProject.
- **Direct connections only:** network traffic goes only to the websites you open, to Google to download or update the Widevine CDM runtime component, and to GitHub Releases to check for updates (enabled by default, disableable in Settings).
- **Passwords are never read or stored by Genetta:** logins happen directly between the website and Chromium inside each profile's local partition.

### Security Architecture

- **Process & view isolation:** each website runs inside its own `WebContentsView` with `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, and no preload script.
- **Closed IPC & sender verification:** the UI communicates through a fixed allowlist of channels in `src/preload/index.ts`, and every IPC handler checks that `event.senderFrame` is the main window's main frame.
- **Strict Content Security Policy (CSP):** the UI loads with `connect-src 'none'`, `script-src 'self'`, `object-src 'none'`, and `base-uri 'none'`, preventing the interface itself from making outbound network requests.
- **Navigation & webview lock-down:** the UI window blocks `will-navigate` and `will-attach-webview`; `<webview>` attachment is disabled globally across all `WebContents`.
- **Default-deny permissions:** camera, microphone, location, notifications, and other sensitive permissions are denied by default via both `setPermissionRequestHandler` and `setPermissionCheckHandler`. Only `mediaKeySystem` (DRM playback) and `fullscreen` are allowed inside profile browsing tabs.
- **TLS certificate enforcement:** invalid TLS certificates are explicitly rejected (`certificate-error` → `false`). Plain HTTP links are allowed only with an explicit warning (e.g. for local Plex/Jellyfin/Emby servers).
- **Local file permissions:** `genetta-store.json` is written atomically inside a directory with mode `0700` and file permissions `0600` (owner read/write only).
- **Isolated profile partitions & real deletion:**
  - Each profile uses its own Chromium partition (`persist:profile-<id>` under `~/.config/tpp-genetta/Partitions/profile-<id>/`). Cookies, sessions, and `localStorage` never leak between profiles.
  - Switching profiles closes all open tabs from the previous profile.
  - Inactive/locked profiles cannot be modified (locale, shortcuts) or wiped.
  - **Clear browsing data** (in Settings) wipes storage data, cache, and HTTP auth cache for the active profile while keeping its shortcuts.
  - **Deleting a profile** clears its session data and removes its `Partitions/profile-<id>/` folder from disk.
  - **Incognito mode** uses an ephemeral in-memory partition (no `persist:` prefix), sets WebRTC IP handling to `disable_non_proxied_udp`, skips writing filters/favicons/Continue watching to disk, and clears memory storage/cache when exiting or closing the app.
  - **Optional lightweight tracker filter:** disabled by default; when enabled in Settings, blocks known third-party analytics/tracking domains via `webRequest.onBeforeRequest` without modifying video players or DRM requests.
- **Optional per-profile WireGuard VPN (`wireproxy v1.1.3`):**
  - Users may optionally import their own WireGuard `.conf` (max `16 KB`; extra tunnel/proxy sections and shell hook keys such as `PreUp`/`PostUp`/`PreDown`/`PostDown` are stripped).
  - The configuration is encrypted at rest with `AES-256-GCM` using a key derived from the profile PIN via `scrypt` (or a local random 32-byte `.vpn-key` with mode `0600` when the profile has no PIN).
  - At runtime, an ephemeral config (`0600`) is written to `/dev/shm` (fallback `os.tmpdir()`) and deleted immediately once the local SOCKS5 port opens.
  - Profile traffic uses `socks5://127.0.0.1:<port>` (remote DNS via SOCKS5) with `proxyBypassRules: ''` and WebRTC `disable_non_proxied_udp`. If `wireproxy` exits unexpectedly, the proxy stays pointed at the closed localhost port (**fail-closed kill switch**, zero `DIRECT` fallback).

### Honest Threat Model (Profile PIN)

- Profile PINs are hashed using `scrypt` with a random 16-byte salt and verified with `crypto.timingSafeEqual`.
- The PIN protects access **inside the app interface** (e.g. preventing someone holding the Steam Deck from switching into your profile or editing/deleting it without the PIN).
- Because profile files live in your Linux user's home directory (`~/.config/tpp-genetta/`), someone with shell or physical access to your unlocked OS account can read local browser storage. To protect data at rest against physical disk access, use OS-level disk encryption (e.g. LUKS).

### Updates & Verification

- When packaged releases (AppImage) are published on GitHub Releases, `SHA-256` checksums will be provided alongside each artifact so anyone can verify integrity before running it.
- **Chromium / Electron security updates:** we track stable releases of [castLabs Electron for Content Security (ECS)](https://github.com/castlabs/electron-releases) and update the pinned version in `package.json` when security fixes land.

### Reporting a Vulnerability

Please report security issues privately through GitHub Security Advisories on the repository:  
https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories

---

<a name="español"></a>

## Español

**TPP Genetta** está diseñado para que puedas inspeccionar todo el código y saber exactamente qué ocurre con tus cuentas y tus datos.

### Garantías de privacidad

- **Cero telemetría:** sin analíticas, reportes automáticos de fallos, configuración remota ni rastreadores.
- **Sin servidores de TPP:** la aplicación nunca envía datos a ThePuchadesProject.
- **Solo conexiones directas:** el tráfico de red va únicamente a las webs que abres, a Google para descargar o actualizar Widevine CDM y a GitHub Releases para comprobar actualizaciones (activado por defecto, desactivable en Ajustes).
- **Genetta nunca lee ni guarda tus contraseñas:** el inicio de sesión ocurre directamente entre la web y Chromium dentro de la partición local de cada perfil.

### Arquitectura de seguridad

- **Aislamiento de procesos y vistas:** cada web se ejecuta en su propia `WebContentsView` con `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` y sin `preload`.
- **IPC cerrado y validación del remitente:** la interfaz usa una lista fija de canales en `src/preload/index.ts`, y cada handler IPC comprueba que `event.senderFrame` sea el frame principal de la ventana principal.
- **Content Security Policy (CSP) estricta:** la interfaz se carga con `connect-src 'none'`, `script-src 'self'`, `object-src 'none'` y `base-uri 'none'`, impidiendo que la propia UI realice peticiones de red salientes.
- **Bloqueo de navegación y webviews:** la ventana principal bloquea `will-navigate` y `will-attach-webview`; el uso de `<webview>` está deshabilitado globalmente en todos los `WebContents`.
- **Permisos denegados por defecto:** cámara, micrófono, ubicación, notificaciones y el resto de permisos sensibles se rechazan por defecto tanto en `setPermissionRequestHandler` como en `setPermissionCheckHandler`. En las pestañas de perfil solo se permiten `mediaKeySystem` (reproducción DRM) y `fullscreen`.
- **Validación estricta de certificados TLS:** los certificados inválidos se rechazan explícitamente (`certificate-error` → `false`). Los enlaces HTTP sin cifrar solo se permiten con aviso explícito (p. ej. servidores locales Plex/Jellyfin/Emby).
- **Permisos de archivos locales:** `genetta-store.json` se escribe de forma atómica en un directorio con permisos `0700` y con permisos de archivo `0600` (lectura y escritura solo para el propietario).
- **Particiones de perfil aisladas y borrado real:**
  - Cada perfil usa su propia partición de Chromium (`persist:profile-<id>` en `~/.config/tpp-genetta/Partitions/profile-<id>/`). Cookies, sesiones y `localStorage` nunca se mezclan entre perfiles.
  - Al cambiar de perfil se cierran todas las pestañas abiertas del perfil anterior.
  - Los perfiles inactivos o bloqueados no pueden modificarse (idioma, accesos) ni vaciarse.
  - **Borrar datos de navegación** (en Ajustes) limpia almacenamiento, caché y caché de autenticación HTTP del perfil activo manteniendo sus accesos.
  - **Eliminar un perfil** limpia sus datos de sesión y elimina su carpeta `Partitions/profile-<id>/` del disco.
  - **Modo incógnito** usa una partición efímera en memoria (sin prefijo `persist:`), aplica la política WebRTC `disable_non_proxied_udp`, no escribe filtros/favicons/«Seguir viendo» en disco y limpia almacenamiento/caché en RAM al salir o cerrar la app.
  - **Filtro ligero opcional de rastreadores:** desactivado por defecto; si se activa en Ajustes, bloquea dominios conocidos de analítica/rastreo de terceros mediante `webRequest.onBeforeRequest` sin tocar reproductores ni DRM.
- **VPN WireGuard opcional por perfil (`wireproxy v1.1.3`):**
  - El usuario puede importar opcionalmente su propio archivo WireGuard `.conf` (máx. `16 KB`; se eliminan secciones extra de túnel/proxy y claves hook como `PreUp`/`PostUp`/`PreDown`/`PostDown`).
  - La configuración se guarda cifrada con `AES-256-GCM` usando una clave derivada del PIN del perfil con `scrypt` (o una clave local aleatoria de 32 bytes `.vpn-key` con permisos `0600` si el perfil no tiene PIN).
  - Al conectar, se genera un archivo efímero (`0600`) en `/dev/shm` (alternativa `os.tmpdir()`) y se borra en cuanto se abre el puerto SOCKS5 local.
  - El tráfico del perfil usa `socks5://127.0.0.1:<puerto>` (DNS remoto vía SOCKS5) con `proxyBypassRules: ''` y WebRTC `disable_non_proxied_udp`. Si `wireproxy` se cierra de forma inesperada, el proxy permanece apuntando al puerto local cerrado (**kill switch real**, sin caída a `DIRECT`).

### Modelo de amenaza honesto (PIN de perfil)

- El PIN de perfil se almacena con `scrypt` y salt aleatorio de 16 bytes, y se verifica con `crypto.timingSafeEqual`.
- El PIN protege el acceso **dentro de la interfaz de la app** (por ejemplo, evita que alguien que coja la Steam Deck entre en tu perfil, lo edite o lo borre sin el PIN).
- Como los archivos viven en el directorio personal del usuario de Linux (`~/.config/tpp-genetta/`), alguien con acceso a tu sesión del sistema o al disco sin cifrar podría leer el almacenamiento local de Chromium. Para proteger datos frente a acceso físico al disco, usa cifrado de disco del sistema operativo (p. ej. LUKS).

### Actualizaciones y verificación

- Cuando se publiquen lanzamientos empaquetados (AppImage) en GitHub Releases, cada artefacto incluirá su checksum `SHA-256` para que cualquiera verifique su integridad antes de ejecutarlo.
- **Actualizaciones de seguridad de Chromium/Electron:** seguimos las versiones estables de [castLabs Electron for Content Security (ECS)](https://github.com/castlabs/electron-releases) y actualizamos la versión fijada en `package.json` cuando salen parches de seguridad.

### Cómo reportar una vulnerabilidad

Reporta problemas de seguridad de forma privada mediante GitHub Security Advisories en el repositorio:  
https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories
