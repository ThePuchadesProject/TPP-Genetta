# Análisis legal y de cumplimiento (LEGAL.md)

**Fecha:** 2026-12-29

> **Aviso:** Este documento es un análisis técnico-jurídico informativo elaborado para identificar y minimizar riesgos legales y de cumplimiento en **TPP Genetta**. **No constituye asesoramiento legal profesional.**

---

## 1. Licencia del proyecto (`GPL-3.0-or-later`) y excepción para Widevine (GPLv3 §7)

- **Conflicto técnico-jurídico:** la GNU GPL v3 exige entregar el *Código Fuente Correspondiente* de toda obra combinada o enlazada. Sin embargo, el módulo de descifrado de Google (**Widevine CDM**) es propietario y cerrado, y no es posible entregar su código fuente.
- **Solución prevista por la propia GPLv3:** la **Sección 7 (*Additional Terms*) de la GNU GPL v3** permite expresamente a los titulares de los derechos de autor del programa conceder permisos adicionales limitados para cubrir integraciones concretas con módulos cerrados. Quienes reciban o modifiquen el programa pueden optar por retirar esos permisos adicionales si desean distribuir una versión estrictamente copyleft.
- **Condición:** únicamente los titulares del copyright pueden otorgar esta excepción. Conviene incorporarla al proyecto antes de aceptar contribuciones externas.
- **Texto exacto incorporado en `LICENSE` (aprobado el 2026-12-29):**

> *Additional permission under GNU GPL version 3 section 7:*
>
> *If you modify this Program, or any covered work, by linking or combining it with a content decryption module (CDM), such as Google's Widevine CDM, or a modified version of one, that is loaded at run time by Chromium or Electron, the licensors of this Program grant you additional permission to convey the resulting work. Corresponding Source for a non-source form of such a combination does not need to include the source code of the content decryption module. This permission covers the content decryption module only.*

**Fuentes primarias:** texto oficial de [GNU GPL v3 (Sección 7)](LICENSE) (`https://www.gnu.org/licenses/gpl-3.0.txt`).

---

## 2. castLabs Electron (ECS), Widevine CDM y distribución (Flathub vs AppImage)

### castLabs ECS (`castlabs/electron-releases`)
- **Licencia:** `MIT` (Copyright 2017–2025 castLabs GmbH).
- **VMP y servicio EVS en Linux:** según el `README.md` y la wiki oficial (`EVS.md`) de castLabs:
  - Los binarios precompilados incluyen firma VMP de desarrollo, pero **en Linux no existe VMP** (*"Since the Linux Widevine CDM does not support VMP, and thus does not require a VMP signature, EVS does not provide signing of Linux binaries"*).
  - En consecuencia, para distribuir en Linux **no es necesario firmar mediante EVS ni negociar un acuerdo comercial de VMP con Google**.
- **Gestión del CDM Widevine:** TPP Genetta **nunca incluye ni redistribuye** el binario del CDM Widevine en el repositorio ni en sus paquetes. El CDM se descarga en tiempo de ejecución desde los servidores de Google mediante el *Component Updater* (`CUS`) de castLabs ECS, o se carga desde una ruta local (`--widevine-cdm-path`) si el entorno o paquete lo proporciona.
- **Soporte y licencias persistentes:** castLabs ofrece ECS tal cual (*AS IS*) y actualizaciones de seguridad según mejor esfuerzo (*best-effort*). Según la wiki `CDM.md`, Google retiró el soporte de licencias persistentes (descarga offline) en Chromium M140–M148 (ECS v38–v42); solo aplican licencias temporales para streaming.

### Políticas de distribución en Flathub
Según la documentación oficial de Flathub (`docs.flathub.org`) y Flatpak:
- Todo contenido alojado directamente en los servidores de Flathub debe ser **legalmente redistribuible**.
- Para componentes propietarios no redistribuibles, Flathub exige utilizar el mecanismo **`extra-data`**, que descarga el archivo directamente desde su origen oficial durante la instalación del usuario verificando URL fija, `sha256` y `size` exacto en bytes (procesado por un script `apply_extra` en un sandbox sin red).
- Flathub revisa por separado los permisos de red y suele rechazar o cuestionar aplicaciones que descargan binarios ejecutables dinámicamente en tiempo de ejecución.
- **Implicación práctica y decisión (2026-12-29):** dado que el CDM Widevine rota versiones en los servidores de Google, mantener `extra-data` en Flathub resultaría frágil. El 2026-12-29 se ha decidido **descartar Flathub** y distribuir mediante **AppImage** o un **repositorio Flatpak propio** (a elegir tras las pruebas técnicas).

**Fuentes primarias:** `README.md`, `LICENSE`, wiki `CDM.md` y wiki `EVS.md` de `castlabs/electron-releases`; documentación oficial de Flathub y Flatpak sobre `extra-data` y requisitos de envío.

---

## 3. Condiciones de uso de las plataformas de streaming

Plataformas contempladas: Netflix, Prime Video, HBO Max / Max, Disney+, DAZN, Movistar Plus+, Spotify y YouTube (web de escritorio).

### Restricciones habituales en sus Términos de Uso
De la revisión de las condiciones públicas de Netflix, Amazon Prime Video, Disney+ (Subscriber Agreement) y Spotify destacan cuatro prohibiciones recurrentes:
1. **Elusión de DRM y extracción de contenido:** prohibido desactivar o eludir sistemas de protección, extraer flujos, hacer scraping o descargar contenido sin autorización.
2. **Bloqueo de anuncios:** prohibido bloquear, ocultar o eliminar publicidad en planes con anuncios (p. ej., Disney+ y Spotify gratuito).
3. **VPN/proxies para alterar la región:** prohibido usar tecnologías que oculten o falseen la ubicación geográfica para saltarse restricciones territoriales de licencia.
4. **Clientes automatizados o no autorizados:** prohibido acceder mediante bots o software modificado no autorizado. En la práctica, un navegador basado en Chromium no listado suele provocar un error de reproducción o una limitación de resolución, no acciones legales contra el autor de un navegador de propósito general.

### Postura de TPP Genetta
Para minimizar cualquier riesgo legal para el autor y de bloqueo de cuenta para el usuario:
- Funciona como un navegador basado en Chromium sin modificar el motor, empleando EME y Widevine estándar.
- **User-Agent honesto:** se identifica como Chrome para Linux de la misma versión de Chromium integrada (omitiendo únicamente el token `Electron/…`). **Nunca** se falsea Windows, macOS ni Smart TV (motivo por el que `youtube.com/tv` quedó descartado).
- **Sin bloqueador de anuncios**, sin scraping, sin descarga de vídeo/audio y sin intentar saltarse límites de calidad impuestos por cada servicio.
- **Aviso al usuario:** cada plataforma decide qué navegadores y sistemas soporta, y puede limitar la resolución o el acceso en Linux.

---

## 4. Marcas registradas y uso nominativo

- **Marco legal:**
  - **España:** artículo 37 de la **Ley 17/2001, de 7 de diciembre, de Marcas** (modificado por el Real Decreto-ley 23/2018).
  - **Unión Europea:** artículo 14 del **Reglamento (UE) 2017/1001** sobre la marca de la Unión Europea.
- **Principio:** el uso nominativo o referencial del nombre de una marca ajena en texto plano es lícito cuando resulta necesario para indicar compatibilidad o destino del producto/servicio y se realiza conforme a las **prácticas leales en materia industrial o comercial** (sin sugerir afiliación, patrocinio, respaldo oficial ni aprovecharse deslealmente del renombre ajeno).
- **Normas del proyecto:**
  - **Cero logotipos ni iconos oficiales** de terceros en el repositorio ni en los paquetes (solo nombres en texto o iconos que el propio usuario aporte localmente).
  - Aviso explícito en `README.md` y en la sección «Acerca de» de que TPP Genetta es un proyecto independiente, sin afiliación ni respaldo de ninguna plataforma mencionada.

---

## 5. Filtros de imagen (CSS) y frame generation (MAKO) sobre vídeo con DRM

- **Marco legal:**
  - **Unión Europea:** artículo 6 de la **Directiva 2001/29/CE (InfoSoc)**.
  - **España:** artículo 196 del **Texto Refundido de la Ley de Propiedad Intelectual (TRLPI, Real Decreto Legislativo 1/1996)**.
- Ambas normas prohíben eludir **medidas tecnológicas eficaces** (cifrado, control de acceso o anticopia) y distribuir herramientas destinadas a neutralizarlas.
- **Análisis técnico-jurídico:**
  - Los filtros CSS (brillo, contraste, saturación) y la interpolación de fotogramas mediante **MAKO** (capa Vulkan externa instalada por el usuario) actúan **únicamente sobre la salida visual ya descifrada legítimamente** por el CDM Widevine para su presentación en pantalla, de forma análoga a los ajustes de imagen o interpolación de movimiento de un televisor.
  - No descifran flujos protegidos, no interceptan claves, no eliminan DRM, no graban ni copian contenido y no eluden mecanismos de protección de salida (HDCP/VMP).
  - En consecuencia, no constituyen elusión de medidas tecnológicas. TPP Genetta nunca incluirá funciones de grabación o captura de contenido protegido ni de elusión de controles de salida.

---

## 6. VPN (`wireproxy`) y restricciones geográficas

- La función de VPN (planificada) permitirá únicamente importar una configuración **WireGuard** propia del usuario con fines de privacidad y seguridad en redes públicas o personales.
- **Obligaciones de comunicación:**
  - No ofrecer servidores VPN propios ni anunciar, sugerir o prometer desbloqueo de catálogos por país.
  - Mostrar un aviso claro en la pantalla de configuración VPN recordando que el usuario es responsable de respetar las condiciones de uso (incluidas las restricciones territoriales) de cada servicio al que acceda.

---

## 7. Licencias de dependencias de terceros

| Dependencia | Repositorio | Licencia | Compatibilidad con `GPL-3.0-or-later` | Notas |
|---|---|---|---|---|
| castLabs Electron (ECS) | `castlabs/electron-releases` | `MIT` | Compatible | El CDM Widevine es externo/propietario (cubierto por la excepción §7 propuesta). |
| MAKO | `eugeniosegala/MAKO` | `GPL-3.0-or-later` | Compatible | **No se empaqueta**; lo instala el usuario por separado. |
| `wireproxy` | `windtf/wireproxy` (`v1.1.3`) | `ISC` | Compatible | Previsto para proxy local por perfil. |
| `hls.js` | `video-dev/hls.js` (`v1.7.5`) | `Apache-2.0` | Compatible | Reproductor HLS en cliente para listas M3U/M3U8 aportadas por el usuario (sin listas precargadas). |
| `lsfg-vk` | `PancakeTAS/lsfg-vk` | **Sin licencia declarada** | **No compatible / prohibido empaquetar** | Requiere además Lossless Scaling propietario; solo comparación puntual local fuera del repo. |
| Dependencias npm (futuras) | Varios | Por verificar | Revisar caso por caso | Solo licencias compatibles con GPLv3 (`MIT`, `BSD-2/3-Clause`, `ISC`, `Apache-2.0`). Prohibido incluir código `GPL-2.0-only` o propietario incompatible. |

Al empaquetar cualquier versión distribuible se incluirá un inventario con los avisos y licencias de terceros.

---

## 8. Privacidad y protección de datos (RGPD / LOPDGDD)

- **Marco legal:** Reglamento (UE) 2016/679 (**RGPD**) y Ley Orgánica 3/2018 (**LOPDGDD**).
- **Principio de diseño:** **cero telemetría**, cero analítica y cero envío automático de informes de error a servidores de TPP. Los perfiles, favoritos, historial y claves VPN cifradas residen exclusivamente en local en el dispositivo del usuario.
- **Consecuencia jurídica:** ThePuchadesProject no recopila ni trata datos personales de navegación de los usuarios, por lo que no actúa como responsable del tratamiento respecto al uso local de la aplicación.
- **Transparencia obligatoria:** documentar en «Acerca de» y en la documentación pública que la aplicación realiza conexiones directas de red hacia:
  1. Los sitios web y plataformas que el usuario decida abrir.
  2. Los servidores de Google para descargar o actualizar el CDM Widevine (si está activado).

---

## 9. Reproductor M3U / HLS vacío (`hls.js`)

- Desde `v0.2.0`, TPP Genetta incluye un reproductor **M3U / M3U8 / HLS vacío** basado en `hls.js` (`Apache-2.0`).
- **Neutralidad y cumplimiento:** no se incluyen, precargan, enlazan ni recomiendan listas IPTV ni canales de terceros. El usuario importa únicamente sus propios archivos `.m3u` / `.m3u8` locales o URLs `http(s)` públicas/propias (por ejemplo, emisiones legales en abierto o su servidor personal).
- **Seguridad:** solo se admiten esquemas `http://` y `https://` (se rechazan `file://`, `javascript:`, `rtmp://`, `udp://`, etc.) y las peticiones pasan por la sesión aislada del perfil activo en el proceso principal (heredando modo Incógnito en RAM y VPN WireGuard opcional si está activa).
  3. Los servidores de GitHub para comprobar y descargar lanzamientos publicados (activado por defecto, desactivable en Ajustes).

  Cada tercero aplica su propia política de privacidad.

---

## Checklist antes de publicar una versión

- [x] Aprobar e incorporar la excepción adicional **GPLv3 §7** para Widevine en `LICENSE` (y en las cabeceras de licencia si procede).
- [ ] Mantener el aviso explícito de independencia / no afiliación en `README.md` y en la pantalla «Acerca de».
- [ ] Verificar que no se incluye ningún logotipo ni icono oficial de plataformas de terceros en el repositorio ni en los paquetes.
- [ ] Incluir el aviso de responsabilidad de uso (restricciones territoriales y condiciones de cada servicio) en la interfaz de configuración VPN.
- [ ] Generar y adjuntar el archivo de avisos/licencias de terceros para todas las dependencias npm empaquetadas.
