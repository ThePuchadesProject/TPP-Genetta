<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Streaming, TV em direto, desporto, anime, podcasts e ficheiros locais num só centro TV para Steam Deck e Linux.</strong></p>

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
    <a href="./README.ca-valencia.md">Valencià</a> ·
    <a href="./README.ca.md">Català</a> ·
    <a href="./README.eu.md">Euskara</a> ·
    <a href="./README.gl.md">Galego</a> ·
    <a href="./README.fr.md">Français</a> ·
    <a href="./README.de.md">Deutsch</a> ·
    <a href="./README.it.md">Italiano</a> ·
    <strong>Português (PT)</strong> ·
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

## Visita visual

### 1. Início limpo, temas e personalização
Barra superior com relógio, menu de perfil, temas Escuro / OLED / Claro, 7 destaques e vista Lista/Grelha.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Início limpo, temas e personalização" width="840" />
</div>

### 2. Multivista (2–4 emissões + PiP sobreposto)
Até 4 emissões em simultâneo em 16 esquemas, Só áudio, cenas guardadas e 4–12 separadores configuráveis.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Multivista (2–4 emissões + PiP sobreposto)" width="840" />
</div>

### 3. Filtros GPU e Zoom 21:9
6 predefinições GPU (Cinema OLED, Desporto, Anime, Noite…), Gama, Calor, Nitidez, Zoom 21:9 e Reforço de áudio (200%).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Filtros GPU e Zoom 21:9" width="840" />
</div>

### 4. Leitor local e TV em direto (M3U / HLS)
Ficheiros locais multiáudio com extração de legendas MKV e pesquisa OpenSubtitles. Listas M3U/HLS com painel lateral.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Leitor local e TV em direto (M3U / HLS)" width="840" />
</div>

---

## Capturas de ecrã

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

## O que é o TPP Genetta?

Um centro multimédia livre e open source para Steam Deck e Linux com 137+ plataformas, TV M3U/HLS, ficheiros locais e Plex/Jellyfin/Emby.

## Instalação

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Privacidade

Zero telemetria, sem servidores TPP, Escudo offline opcional, Incógnito em RAM e sem contornar DRM.

## Compilar a partir do código-fonte

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Autor

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Transparência sobre o desenvolvimento

O TPP Genetta é um projeto pessoal de código aberto de um programador web e backend. Foram utilizadas ferramentas de IA de forma intensiva para grande parte do código desktop/Electron e dos recursos visuais, em conjunto com direção de produto e UX, requisitos de privacidade e segurança e testes em hardware real numa Steam Deck OLED. 100% do código-fonte está aberto sob `GPL-3.0-or-later` para que qualquer pessoa possa inspecioná-lo, auditá-lo ou compilá-lo.

## Licença

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
