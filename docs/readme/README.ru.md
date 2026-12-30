<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Стриминг, прямой эфир, спорт, аниме и подкасты в одном ТВ-медиацентре для Steam Deck и Linux.</strong></p>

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
    <a href="./README.pt.md">Português (PT)</a> ·
    <a href="./README.pt-BR.md">Português (BR)</a> ·
    <a href="./README.nl.md">Nederlands</a> ·
    <a href="./README.pl.md">Polski</a> ·
    <a href="./README.ja.md">日本語</a> ·
    <a href="./README.ko.md">한국어</a> ·
    <a href="./README.zh-CN.md">简体中文</a> ·
    <a href="./README.ar.md">العربية</a> ·
    <strong>Русский</strong> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## Скриншоты

| Главная (тёмная) | Главная (светлая) |
| :---: | :---: |
| ![Тёмная тема](../../assets/screenshots/home-dark.png) | ![Светлая тема](../../assets/screenshots/home-light.png) |

| Управление | Настройки |
| :---: | :---: |
| ![Управление](../../assets/screenshots/controls.png) | ![Настройки](../../assets/screenshots/settings-general.png) |

## Что такое TPP Genetta?

**TPP Genetta** — бесплатный медиацентр с открытым исходным кодом для **Steam Deck** и **Linux** (SteamOS, Bazzite, Ubuntu, Fedora, Arch и других портативных ПК). Он объединяет стриминговые платформы, ТВ в эфире (M3U/HLS), спорт, аниме, подкасты и домашние серверы **Plex / Jellyfin / Emby** в одном удобном для геймпада окне.

- Изолированные профили с необязательным PIN (`scrypt`) и детским режимом.
- Полная поддержка геймпадов Steam Deck, Xbox, PlayStation и Nintendo Switch с адаптивной схемой SVG и переназначением.
- **Мультиэкран (16 макетов)** — от разделения 2–4 экранов (включая 16:9 70/30 и 3 по центру) до **нативного наложения 1+1 и 1+2 (PiP)** с выбором угла и размера.
- **ТВ в эфире (M3U / HLS)** на базе `hls.js` без предзагруженных списков — с фильтрами GPU, синхронизацией субтитров и PiP.
- Быстрая медиапанель с фильтрами изображения, резкостью GPU (`<feConvolveMatrix>`), таймером сна и статистикой.
- Плавающий PiP, фоновое аудио, локальное «Продолжить просмотр», режим инкогнито в ОЗУ и необязательный WireGuard VPN (`wireproxy v1.1.3`, kill switch).
- Сортировка перетаскиванием с отменой/подтверждением, резервные копии JSON, кнопка «Очистить только кэш», **20 языков** (включая RTL для арабского) и **ноль телеметрии**.

## Установка

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) — `TPP-Genetta-x86_64.AppImage` / `TPP-Genetta-x86_64.tar.gz` / `SHA256SUMS.txt`

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Обратная связь и документация

[GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) · [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories)

[SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE)

---

<div align="center">
  <p><strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
</div>
