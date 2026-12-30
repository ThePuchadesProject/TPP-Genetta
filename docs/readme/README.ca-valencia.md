<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>El teu streaming, TV en directe, esports, anime, pòdcasts i fitxers locals en un sol centre estil TV per a Steam Deck i Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-E14C79?style=flat-square" alt="License: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Platform-Linux%20x86__64-1B202B?style=flat-square" alt="Platform: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetry-Zero-872E48?style=flat-square" alt="Telemetry: Zero" />
    <img src="https://img.shields.io/badge/Languages-20-1B202B?style=flat-square" alt="Languages: 20" />
  </p>

  <p>
    <a href="../../README.md">English (UK)</a> ·
    <a href="./README.en-US.md">English (US)</a> ·
    <a href="./README.es.md">Español</a> ·
    <strong>Valencià</strong> ·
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

## Recorregut visual

### 1. Inici aclarit, temes i personalització
Barra superior en una sola fila amb rellotge, menú de perfil compacte, temes Fosc, OLED pur i Clar, 7 accents, vistes Llista/Graella i favorits fixats.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Inici aclarit, temes i personalització" width="840" />
</div>

### 2. Multipantalla (2–4 emissions + PiP superposat)
Mira fins a 4 emissions simultànies en 16 distribucions (50/50, 70/30, 16:9 centrat, 2×2 i PiP superposat 1+1 / 1+2), Només àudio, escenes guardades i 4–12 pestanyes configurables.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multipantalla (2–4 emissions + PiP superposat)" width="840" />
</div>

### 3. Panel multimèdia acoblat, filtres GPU i Zoom 21:9
Filtres GPU en temps real per web amb 6 preajusts (Estàndard, Cinema OLED, Esports, Anime, Nit, Alçar ombres), Gamma, Calidesa, Nitidesa, Zoom 21:9 i Reforç d'àudio (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Panel multimèdia acoblat, filtres GPU i Zoom 21:9" width="840" />
</div>

### 4. Reproductor local i TV en directe (M3U / HLS)
Reproduïx vídeos i àudios locals amb selecció de pista d'àudio, extracció de subtítols MKV incrustats i busca opcional en OpenSubtitles. Importa llistes M3U/HLS legals amb panels acoblats.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Reproductor local i TV en directe (M3U / HLS)" width="840" />
</div>

---

## Captures

| Dark | OLED |
| :---: | :---: |
| ![Home dark](../../assets/screenshots/home-dark.png) | ![Home OLED](../../assets/screenshots/home-oled.png) |

| Light | Controls |
| :---: | :---: |
| ![Home light](../../assets/screenshots/home-light.png) | ![Controls](../../assets/screenshots/controls.png) |

| Multi-View | Local Player |
| :---: | :---: |
| ![Multi-View](../../assets/screenshots/multiview.png) | ![Local Player](../../assets/screenshots/local-player.png) |

---

## Què és TPP Genetta?

TPP Genetta és un centre multimèdia lliure i de codi obert per a Steam Deck i Linux. Reunix més de 137 plataformes, TV M3U/HLS, esports, anime, pòdcasts, fitxers locals i Plex/Jellyfin/Emby en una sola finestra per a comandament.

## Instal·lació

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacitat i límits honestos

Zero telemetria, sense servidors propis, Escut fora de línia, Incògnit en RAM, sense eludir DRM ni regions, sense llistes M3U precarregades ni servidors VPN integrats.

## Compilar des del codi font

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autor i comentaris

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparència sobre el desenvolupament

TPP Genetta és un projecte personal de codi obert d'un desenvolupador web i backend. S'han utilitzat eines d'IA de manera intensiva per a gran part del codi d'escriptori/Electron i dels recursos visuals, juntament amb direcció de producte i UX, requisits de privacitat i seguretat, i proves en maquinari real amb una Steam Deck OLED. El 100 % del codi font està obert sota `GPL-3.0-or-later` perquè qualsevol persona puga revisar-lo, auditar-lo o compilar-lo.

## Llicència

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
