<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Стриминг, ТВ, спорт, аниме, подкасты и локальные файлы в едином ТВ-медиацентре для Steam Deck и Linux.</strong></p>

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

## Визуальный обзор

### 1. Чистая главная, темы и настройка
Компактная верхняя панель с часами, меню профиля, темами Тёмная / OLED / Светлая, 7 акцентами и режимами Список/Сетка.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Чистая главная, темы и настройка" width="840" />
</div>

### 2. Мультиэкран (2–4 трансляции + PiP-оверлей)
До 4 потоков одновременно в 16 раскладках, Соло звук, сохранённые сцены и 4–12 вкладок.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Мультиэкран (2–4 трансляции + PiP-оверлей)" width="840" />
</div>

### 3. Фильтры GPU и Зум 21:9
6 пресетов GPU (Кино OLED, Спорт, Аниме, Ночь…), Гамма, Теплота, Резкость, Зум 21:9 и усиление звука до 200%.

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. Фильтры GPU и Зум 21:9" width="840" />
</div>

### 4. Локальный плеер и ТВ (M3U / HLS)
Мультиаудио, извлечение встроенных субтитров MKV и опциональный поиск OpenSubtitles.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Локальный плеер и ТВ (M3U / HLS)" width="840" />
</div>

---

## Скриншоты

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

## Что такое TPP Genetta?

Свободный open-source медиацентр для Steam Deck и Linux: 137+ сервисов, ТВ M3U/HLS, локальные файлы и Plex/Jellyfin/Emby.

## Установка

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Приватность

Ноль телеметрии, без серверов TPP, опциональный офлайн-щит, инкогнито в ОЗУ и без обхода DRM.

## Сборка из исходников

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Автор

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Прозрачность разработки

TPP Genetta — это личный проект с открытым исходным кодом веб- и бэкенд-разработчика. Инструменты ИИ широко использовались для большей части кода десктоп-приложения/Electron и визуальных материалов, наряду с непосредственным определением продукта и UX, требований к приватности и безопасности и тестированием на реальном Steam Deck OLED. 100% исходного кода открыты под лицензией `GPL-3.0-or-later` — любой может изучить его, провести аудит или собрать из исходников.

## Лицензия

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
