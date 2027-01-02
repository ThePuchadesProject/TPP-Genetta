# Changelog

All notable changes to **TPP Genetta** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project uses [Semantic Versioning](https://semver.org/).

## [0.6.0] - 2027-01-02

### Added
- **My YouTube v2 (no Google login, no API key):** local RSS channel feeds, custom first-class Groups with member management modal (`ChannelGroupsModal`), real channel avatars (`yt3.googleusercontent.com`/`yt3.ggpht.com` allowlisted), automatic watch & search history (even for videos opened outside Mi YouTube, with `+ Follow` and click-to-open channel), **Unwatched only** filter, native `youtube.com` Subscribe & Save interception with live visual sync (`Suscrito ✓` / `Guardado ✓`) and confirmation toasts, `← My YouTube` back navigation, and smooth hover/focus-within full-title overlay on video cards without layout jumps.
- **QR Companion improvements:** fixed ISO/IEC 18004 MSB-first format bits so phone cameras scan reliably, shortened session token to 8 hex chars, and auto-closing My YouTube on **Play now**.
- **Local Media Player upgrades:** live FFmpeg streaming transcoding for AC-3 / E-AC-3 / DTS audio tracks, Web Audio Boost CORS fix (`genetta-media://`), automatic sidecar `.srt`/`.vtt` subtitle detection (preferring exact match and profile language), and per-profile playback position resume (cleared at >95%, disabled in Incognito).
- **New GPU & audio filters + presets:** **Shadow lift (OLED)** (`blackLift`), **Voice / dialogue boost** (`2500 Hz` peaking EQ), plus **Vivid** and **Documentary** presets (8 presets total).
- **Compact fixed-icon top bar:** `20×20` fixed-width icon buttons across Web, Live TV, and Local Player with a smooth animated active-option pill (mouse + gamepad, zero layout shift; PiP bar unchanged).
- **Redesigned zero-scroll Welcome Flow:** 4-step sequence (text-only intro → 4 sequential demo clips → "How it works in 30 seconds" 2×2 grid → Terms on first run only) with freshly re-recorded `WebM`/`WebP` clips and screenshots (including `my-youtube.png` and `filters.png`).

### Fixed
- YouTube `cover` ("Fill") and `fill` ("Stretch") fit modes now expand `.html5-video-container` properly.
- Exact optical ink-box centering (`getBBox()`) for letter avatars in `ProfileAvatar`.
- Prevented stale channel/title metadata leaking across YouTube SPA video navigations.
- Fixed Tour header step-dot overflow so the Skip button always fits inside `.tour-card`.
- Wider responsive "Add website" modal (`HomeAddSiteModal`) and wider My YouTube modals.
- Fixed Electron 45 `console-message` deprecation warning and migrated `vite.config.ts` → `vite.config.mts` for native ESM in Vite 8.

### Changed
- Consolidated repository READMEs to `README.md` (EN) and `docs/readme/README.es.md` (ES) while keeping all 20 in-app UI locales at 100% parity (650 keys each).
- Modularized IPC handlers into 9 domain modules under `src/main/ipc/` (113/113 handlers guarded with `assertTrustedIpcSender(event)`), extracted shared components/helpers, and unified codebase style (`type`, `export default function`, `@/assets` alias).

## [0.3.1] - 2026-12-30

### Fixed
- **Top `WebBar` staying visible in Multi-View:** elevated `.web-bar`/`.pip-bar` (`z-index: 25`) and anchored `.multiview-backdrop` at `top: 40px` below the bar so PiP, Multi-View, Panel, and tabs never disappear behind the backdrop.
- **Slot-confined HTML5 video fullscreen in Multi-View:** locks `setFullScreenable(false)` while in Multi-View and skips `WebContentsView` expansion on `enter-html-full-screen`, so clicking fullscreen inside a video player fills strictly its own slot without hiding `WebBar` or covering other streams (`F11` / `Fullscreen` still expands the entire grid).

### Added
- **4 asymmetric Multi-View layouts (10 total):** `70/30` (left focus), `30/70` (right focus), `70/30 stacked` (top focus), and `Top + row` (68% top main with 1–3 side-by-side underneath).
- **In-app gamepad-friendly background colour picker:** 12 curated cinema swatches (6×2 grid) + collapsible custom HSL sliders (**Hue**, **Saturation**, **Lightness**) with live gradient tracks replacing the OS colour dialog.
- **Multi-View-aware `MediaPanel` & filters:** numbered slot switcher (`1–4`), **Pause all** / **Solo** shortcuts, automatic filter sync across all open tabs sharing the same domain, and **Apply to all** (`media:apply-filter-all`).
- **18-locale parity:** added 10 new `multiview.*` keys (`380` keys each).

## [0.3.0] - 2026-12-30

### Added
- **Multi-View / Split-Screen (2 to 4 tabs simultaneously):** watch up to 4 real DRM-capable `WebContentsView` streams side-by-side at once (e.g. F1 on DAZN + football on Movistar+ + live streams/YouTube):
  - **6 layouts:** `Single`, `2 side by side (50/50)`, `2 centred 16:9`, `2 stacked (top/bottom)`, `Focus + side` (68% main + stacked column for 2–4 tabs), and `2×2 grid` (4 tabs).
  - **Custom background & spacing:** 6 preset colour swatches (including OLED `#000000`), native colour picker for any custom hex, and `0 / 6 / 12 px` gap options (persisted in settings).
  - **Audio & slot controls:** one-click **Solo audio** (unmutes active tab, mutes all others), **Unmute all**, per-slot mute toggle, dropdown slot assignment, and zero-reload **Swap with main** (`⇄`).
  - **Focused border & empty slots:** active pane displays an accent border when `gap > 0`; empty slots inside `2×2` show a clickable `+ New tab of this site` button. Clicking HTML5 fullscreen inside any stream expands it temporarily and restores the grid cleanly on exit.
  - **Full 18-language parity:** added 20 `multiview.*` keys across all 18 locales (`370` keys each).

### Docs
- Updated `DECISIONS.md` and `README.md`.

## [0.2.4] - 2026-12-30

### Added
- **Multiple tabs of the same website (up to 4/4):** open 2, 3, or 4 tabs of the same platform simultaneously (e.g. multiple YouTube videos side-by-side ready for `v0.3.0` Multi-View):
  - Clicking a platform on Home now opens a new tab while below `4/4` tabs (resuming from **Continue watching** still reuses the matching URL tab, and clicking at `4/4` switches cleanly to an existing tab of that site).
  - Added a **`+`** button in `WebBar` (`web:duplicate-site-tab` IPC + `tabs.newTab` across all 18 locales) to open another tab of the active site's home page.
  - Middle-click / `Ctrl+Click` / `target="_blank"` links inside web pages now open in new background/foreground tabs while below `4/4`.

## [0.2.3] - 2026-12-30

### Added
- **Picture-in-Picture (PiP) in Live TV (M3U / HLS):** enter floating always-on-top PiP (with `kwin_wayland` keep-above helper on SteamOS Desktop Mode) from the Live TV top bar, the TV Panel header, or the `Alt+I` shortcut, matching the compact `.pip-bar` controls (`Play/Pause`, `Exit PiP`, `Fullscreen`) and preserving full round-trip back to PiP when exiting fullscreen.

## [0.2.2] - 2026-12-30

### Improved
- **Unified app-styled `<select>` dropdowns:** styled all `<select>` elements and popups across TPP Genetta using Chromium's native `appearance: base-select` and `::picker(select)` to match dark/light themes, hairline borders, accent tinting, rotating chevron, and clean fallback.
- **Highlighted subtitle sync readout:** the active offset value (`0.0s` / `+1.5s` / `-1.0s`) now sits in a distinct pill between `-0.5s` and `+0.5s` with an accent highlight whenever non-zero (click to reset).

### Added
- **Edit existing M3U playlists:** added an Edit (`✎`) button inside **Channels → Playlists** to rename any playlist or update (and re-fetch) the URL of URL-based playlists (`m3u:update-playlist` IPC + `m3u.editPlaylist` across all 18 locales).

## [0.2.1] - 2026-12-30

### Improved
- **Redesigned menu-driven Live TV (M3U / HLS) UI:** minimal top bar with a prominent **`← Back to Home`** button, compact auto-hiding bottom playback OSD (`⏮`, Play/Pause, `⏭`, Mute), slide-over **Channels** drawer (with collapsible **Playlists** management), and a docked `310 px` **TV Panel** matching `MediaPanel`.
- **Controller-first navigation inside Live TV:** `B` unwinds cleanly (close drawer/panel → exit fullscreen → return to Home), `Menu`/`Start` toggles the TV Panel, `LB`/`RB` zaps previous/next channel, and D-pad/stick focus stays trapped inside open menus with automatic initial focus.

### Added
- **Synced custom TV subtitles + manual sync offset:** disables `lowLatencyMode` (`liveSyncDurationCount: 3`), suppresses native Chromium cues to prevent overlap, renders clean sanitized VTT cues above the OSD, and adds `-0.5s` / `+0.5s` offset controls (`-10s` to `+10s`, click to reset).
- **Image filters & sleep timer in Live TV Panel:** GPU brightness, contrast, saturation, and `<feConvolveMatrix>` sharpness persisted per profile (RAM-only in Incognito), plus Sleep Timer integration that pauses Live TV automatically.
- **18-locale parity:** added 5 new `m3u.*` keys across all 18 locales (`348` keys each).

## [0.2.0] - 2026-12-29

### Added
- **Empty M3U / HLS Live TV player (`hls.js v1.7.5`, `Apache-2.0`):** accessible from Home via **Live TV (M3U)** (hidden in Kids profiles). Zero preloaded playlists or third-party links — bring your own local `.m3u` / `.m3u8` files or `http(s)` playlist / direct stream URLs.
- **Playlist & channel tools:** multiple playlists per profile (up to 12, stored separately in `userData/m3u/<profileId>.json`, RAM-only in Incognito), refresh for URL playlists, live search, `All` / `★ Favorites` toggle, `group-title` filter, chunked rendering (`200` at a time) for up to `5,000` channels per list, and strict `http:`/`https:` URL validation.
- **Full HLS controls:** quality selector (`Auto` + levels with live resolution/bitrate), audio track selector, subtitle track selector, volume/mute, previous/next channel (`[`/`]`, `PageUp`/`PageDown`), reload (`R`), fullscreen (`Esc`), `Space` play/pause, `M` mute, automatic retry on transient network/media errors, and `powerSaveBlocker` integration during playback.
- **Secure main-process fetch proxy:** routes HLS manifests and segments through `contentSession.fetch()` so streams inherit Incognito RAM mode and optional per-profile WireGuard VPN, avoid CORS blocks on public broadcasts, and keep `connect-src 'none'` locked down (`media-src 'self' blob:`).
- **Full 18-language parity:** added 35 `m3u.*` UI strings across all 18 locales.

### Docs
- Updated `LEGAL.md` (`hls.js` `Apache-2.0` + Section 9 neutral M3U policy), `DECISIONS.md`, and `README.md`.

## [0.1.7] - 2026-12-29

### Added
- **Live playback progress on Home:** while on Home with an active video or audio tab, TPP Genetta polls `<video>` / `<audio>` progress every second in memory (without extra disk writes) so the **Now Playing** strip and matching **Continue watching** cards update their progress bar and elapsed/total time live (plus a live stream indicator when `duration` is infinite).

### Fixed
- **SteamOS Gaming Mode keyboard duplication & auto-OSK popup:** automatically maps `GTK_IM_MODULE=Steam` / `steam` to `GTK_IM_MODULE=simple` in the AppImage (`AppRun`) and portable (`tpp-genetta.sh`) launchers to stop duplicated physical keystrokes and unsolicited Steam virtual keyboard popups in Gamescope. Desktop Linux input methods (`ibus`, `fcitx`, etc.) are left untouched and `STEAM + X` remains available in Game Mode.

## [0.1.6] - 2026-12-29

### Fixed
- **Intro replay polish:** replaying the introduction from **Settings → About** skips the legal terms step (already accepted), uses a dedicated `"Continue to TPP Genetta"` / `"Volver a TPP Genetta"` CTA (`welcome.finishReplay` across all 18 locales), and replays the 5-step interactive Home tour on return to Home.
- **Strict focus & click lock inside HomeTour:** full-screen click-blocking backdrop, `Tab` / `Shift+Tab` trap, gamepad/arrow spatial navigation scoping inside `.tour-card`, and blocking of gamepad `back`/`menu` and Settings shortcut while the tour is active so only **Skip tour**, **Back**, and **Next / Done** can be used.
- **Gamepad-friendly default focus:** automatically focuses **Next** / primary CTA on every step of `HomeTour` and `WelcomeFlow` (when enabled).

## [0.1.5] - 2026-12-29

### Added
- **Dutch (`nl` — Nederlands)** as the 18th language, with full UI translation, `Accept-Language: nl-NL,nl,en`, regional platforms (`NPO Start`, `Videoland`, `KIJK`, `SkyShowtime`, `DAZN`), and `docs/readme/README.nl.md`.
- **Drag-and-drop reordering** in Home while reordering (with `⋮⋮` drag handle and drop highlight), keeping the `↑`/`↓`/`✕` buttons for gamepad and keyboard.
- **Interactive 5-step post-profile tour** introducing Home sections (`Platforms`, `Add & reorder`, `Profiles & Incognito`, `Settings`, and `Quick Media Panel / PiP / Fullscreen`) with **Skip**, **Back**, and **Next**. Existing users with completed onboarding are not interrupted.

## [0.1.4] - 2026-12-29

### Fixed
- **Proven AppImage auto-relaunch `SIGTRAP` fix:** spawn the updated AppImage via `systemd-run --user --collect` (transient user service without `--scope`, falling back to `app.relaunch()` on non-systemd Linux) so the child zygote starts with clean signal dispositions, file descriptors, and cgroup instead of inheriting Electron process state (`zygote_host_impl_linux.cc:251`).

### Added
- **Optional lightweight tracker filter** in **Settings → General** (off by default): blocks common third-party analytics/tracking domains without touching video players, CDNs, or DRM.
- **Remember window size & maximised state:** restores your last window dimensions or maximised state across launches (ideal for `1080p`, `1440p`, and TV displays).
- **View introduction again** button in **Settings → About** so anyone can replay the intro video and overview without resetting profiles.

## [0.1.3] - 2026-12-29

### Fixed
- **Welcome intro layout at `1280×800`:** redesigned Step 1 into a balanced 2-column layout (`intro-grid`) with no vertical clipping (`.centered-screen` uses `justify-content: flex-start` + `margin: auto` on column containers). Language and text size selectors sit once in the top bar; removed the duplicate language step (back to 3 clean steps).
- **Update banner during onboarding:** available/downloading updates now appear even before completing the welcome tutorial.
- **Hardened AppImage relaunch on SteamOS/KDE:** spawns the relaunched AppImage inside its own `systemd-run --user --scope` unit (with non-systemd `/bin/sh` fallback) so cgroup teardown cannot terminate the newly launched instance.

### Changed
- **Real interactive intro demo video (`assets/brand/intro-demo.webm`, `427 KB` VP9 `1280×800`):** replaced the static screenshot slideshow with a real live-recorded walkthrough of TPP Genetta in action (Home hover states, Add website live search, Light/Dark theme switch, Settings, Steam Deck SVG controller highlights, and Incognito mode).

## [0.1.2] - 2026-12-29

### Fixed
- **AppImage auto-relaunch crash (`SIGTRAP`)** after downloading and replacing an update: clear inherited AppImage environment variables (`APPDIR`, `APPIMAGE`, `ARGV0`, `OWD`, `APPIMAGE_EXTRACT_AND_RUN`), delay relaunch by `1.2s`, and call `app.quit()` with a `700ms` exit fallback so Chromium releases `SingletonLock` and FUSE unmounts cleanly.

### Added
- **4-step welcome intro with looping demo video:** Step 1 now introduces what TPP Genetta is, what it is based on, and its key benefits alongside a lightweight, language-agnostic `VP9` WebM loop (`intro-demo.webm`, respects `prefers-reduced-motion`, Play/Pause toggle) and a quick language selector before language/text-size setup.
- **Import JSON backup before creating a profile:** Step 1 of **Create profile** now lets returning users restore a `.json` backup directly without creating a temporary profile first.

### Changed
- Default application language switched to **English (UK)** (`en-GB`), with legacy `'en'` migrated to `'en-GB'`.

## [0.1.1] - 2026-12-29

### Added
- **17 languages** (added `pt-BR`, `ko`, `zh-CN`, `pl`, `eu`, `gl`, and `ar` with full RTL `dir="rtl"` interface support and CSS logical properties) plus new regional platforms (`Primeran`, `AGalega`, `Globoplay`, `TVP VOD`, `Player`, `Polsat Box Go`, `Wavve`, `TVING`, `CHZZK`, `Bilibili`, `iQIYI`, `Youku`, `Shahid`, `OSN+`).
- **Per-profile `Accept-Language` sync** so websites receive each profile's chosen language independently.
- **Safe local JSON backup & restore** in Settings → General (exports/imports profiles, shortcuts, filters, and controls without passwords, cookies, PINs, or VPN keys).
- **Local data summary** in Settings → General showing shortcuts, saved filters, Continue watching items, VPN encryption mode, and profile cache size.
- **In-app feedback actions** in Settings → About (**Report bug / suggestion** + **Copy system info**) and structured GitHub Issue templates (`.github/ISSUE_TEMPLATE/`).
- **English (UK)** is now the primary root `README.md`, with 16 translated READMEs under `docs/readme/` (including `en-US` and RTL `ar`).

## [0.1.0] - 2026-12-29

First public release of **TPP Genetta** — an open-source TV-style web media hub for Steam Deck and Linux (`x86_64`).

### Added
- **castLabs ECS runtime (`v45.5.0+wvcus`)** with Chromium `156.0.8078.109` and official Widevine CDM (`4.10.3112.0`) for DRM streaming.
- **Boxless TV-style interface** in React 19 + TypeScript + Vite 8 with dark (default) and optional light theme, dynamic `clamp()` scaling, and 4 text size presets.
- **Isolated profiles** (`persist:profile-<id>` partitions), optional `scrypt`-hashed PIN lock, kids mode with domain allowlist, real data wipe / partition deletion, and first-launch welcome flow.
- **Region-aware platform catalog** with separate Global and regional sections (including self-hosted Plex, Jellyfin, and Emby), accent-insensitive cross-region live search, custom URLs, and privacy-preserving local favicon caching.
- **10 UI languages** with dedicated locale files and multilingual READMEs: `en-US`, `en-GB`, `es`, `ca-valencia` (AVL), `ca` (IEC), `fr`, `de`, `it`, `pt`, and `ja`.
- **Gamepad & keyboard control** reading `/dev/input/js0`–`js3` with zero native dependencies: 2D spatial navigation, virtual cursor and scrolling inside web tabs, **Settings → Controls** with adaptive SVG silhouettes (`steamdeck`, `xbox`, `playstation`, `nintendo`), live highlight, physical button capture, and customizable keyboard shortcuts.
- **Quick Media Panel & GPU image filters**: docked `310 px` panel (windowed & fullscreen) with playback/volume/speed controls, sleep timer, live stats (`resolution`, `fps` + OLED Hz recommendation, dropped frames, decode mode), and serialized CSS + SVG `<feConvolveMatrix>` sharpness saved per domain.
- **Floating desktop Picture-in-Picture (PiP)** with `40 px` controls bar, `kwin_wayland` scripting helper for keep-above and geometry restore on KDE Plasma Wayland (SteamOS desktop), and smooth PiP ↔ fullscreen transitions.
- **Audio & podcasts** section (`Audible`, `Pocket Casts`, `TuneIn`, `iVoox`), background tab media detection (`♪`/`🔇` in `WebBar`), Home strip controls (Play/Pause/Mute with MPRIS fallback), and optional `powerSaveBlocker` toggle during playback.
- **Local Continue watching** per profile (videos `>= 2 min` between `2%` and `95%`, max 8 items, non-intrusive resume including native YouTube `?t=`).
- **In-memory Incognito mode** (`incognito-<uuid>` RAM partition) with WebRTC `disable_non_proxied_udp` and zero disk writes. Verified working with Netflix DRM.
- **Optional per-profile WireGuard VPN (`wireproxy v1.1.3`)**: user-supplied `.conf` (validated & sanitized), `AES-256-GCM` encryption at rest, ephemeral `/dev/shm` config deleted on connect, remote SOCKS5 DNS, WebRTC `disable_non_proxied_udp`, and fail-closed kill switch without `DIRECT` fallback.
- **Packaging & updates**: `TPP-Genetta-x86_64.AppImage`, portable `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`, duplicate-safe **Add to Steam** button with matte editorial Swiss-grid artwork, and non-blocking GitHub Releases updater with mandatory `SHA-256` verification.
- **Documentation**: `SECURITY.md`, `COMPATIBILITY.md`, `DECISIONS.md`, `LEGAL.md`, `docs/steam-input.md`, and Flow-Desktop-inspired READMEs in all 10 languages.
