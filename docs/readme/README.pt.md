<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Streaming, TV em direto, desporto, anime e podcasts num centro estilo TV para Steam Deck e Linux.</strong></p>

  <p>
    <a href="https://github.com/ThePuchadesProject/TPP-Genetta/blob/main/LICENSE"><img src="https://img.shields.io/badge/Licen%C3%A7a-GPL--3.0--or--later-E14C79?style=flat-square" alt="Licença: GPL-3.0-or-later" /></a>
    <img src="https://img.shields.io/badge/Plataforma-Linux%20x86__64-1B202B?style=flat-square" alt="Plataforma: Linux x86_64" />
    <img src="https://img.shields.io/badge/DRM-Widevine%20CDM-1B202B?style=flat-square" alt="DRM: Widevine CDM" />
    <img src="https://img.shields.io/badge/Telemetria-Zero-872E48?style=flat-square" alt="Telemetria: Zero" />
    <img src="https://img.shields.io/badge/Idiomas-18-1B202B?style=flat-square" alt="Idiomas: 18" />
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

## Capturas de ecrã

| Início (Escuro) | Início (Claro) |
| :---: | :---: |
| ![Ecrã inicial tema escuro](../../assets/screenshots/home-dark.png) | ![Ecrã inicial tema claro](../../assets/screenshots/home-light.png) |

| Comando e atalhos | Definições |
| :---: | :---: |
| ![Pré-visualização e remapeamento do comando](../../assets/screenshots/controls.png) | ![Definições gerais](../../assets/screenshots/settings-general.png) |

---

## O que é o TPP Genetta?

O **TPP Genetta** é um centro multimédia gratuito e de código aberto para **Steam Deck** e **PCs Linux** (SteamOS, Bazzite, Ubuntu, Fedora, Arch e portáteis PC).

A maioria das plataformas de streaming não oferece aplicações Linux pensadas para sofá e comando. O TPP Genetta reúne streaming, TV em direto, desporto, anime, podcasts e servidores próprios (**Plex**, **Jellyfin**, **Emby**) numa única janela limpa.

## O que traz de novo face ao Chrome

- **Feito para comando** — Compatível com Steam Deck, Xbox, PlayStation e Nintendo Switch, com navegação 2D, cursor virtual, pré-visualização SVG interativa e atalhos personalizáveis.
- **Perfis isolados** — Sessões, cookies, idioma, atalhos, PIN opcional (`scrypt`) e modo infantil com lista branca estrita.
- **Painel rápido multimédia** — Brilho, contraste, saturação e nitidez GPU (`<feConvolveMatrix>`) por site, velocidade, temporizador e estatísticas FPS/resolução (com sugestão de Hz OLED).
- **Picture-in-Picture (PiP) no ambiente de trabalho** — Janela flutuante sempre por cima (com auxiliar `kwin_wayland` para SteamOS).
- **Áudio e podcasts em segundo plano** — Secção dedicada (Spotify, Audible, Pocket Casts, TuneIn, iVoox) com indicador `♪` e controlos no Início.
- **«Continuar a ver» local**, **modo anónimo em RAM** (verificado com Netflix DRM), **VPN WireGuard opcional** (`wireproxy v1.1.3`, `AES-256-GCM`, DNS SOCKS5, **kill switch real**) e **adição ao Steam num clique**.

## Em que se baseia

- **Motor:** Chromium via [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases) (`v45.5.0+wvcus`) com **Widevine CDM** oficial (`4.10.3112.0`).
- **Interface:** React `19.3.1`, TypeScript `5.9.3`, Vite `8.4.6`.
- **VPN opcional:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy) (`ISC`), verificado com `SHA-256`.

## Instalação

Descarrega a última versão em [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest):

| Formato | Recomendado para | Atualizações |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | SteamOS, Bazzite e maioria das distros Linux. | Sim (`SHA-256`) |
| **`TPP-Genetta-x86_64.tar.gz`** | Arquivo portátil sem FUSE/AppImage. | Manuais |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Compatibilidade verificada (Steam Deck OLED)

Resultados completos em [COMPATIBILITY.md](../../COMPATIBILITY.md): Netflix `1080p` (incluindo em modo anónimo), DAZN `1080p`, Movistar Plus+ `576p–1080p`, YouTube web `1080p` (AV1 VA-API), Prime Video `960×400` SD, Disney+ `854×480`, Spotify (áudio + MPRIS).

## Privacidade e documentação

- **Zero telemetria**, sem servidores TPP, apenas ligações diretas.
- **Erros e sugestões:** [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) (e [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories) para segurança em privado).
- [SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE).

---

<div align="center">
  <p>Feito por <strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>O TPP Genetta é um projeto independente sem afiliação com qualquer plataforma de streaming de terceiros.</sub></p>
</div>
