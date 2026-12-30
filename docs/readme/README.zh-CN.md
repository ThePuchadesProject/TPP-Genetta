<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>专为 Steam Deck 和 Linux 打造的电视风格媒体中心：流媒体、直播电视、体育、动漫、播客与本地文件一站汇聚。</strong></p>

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
    <strong>简体中文</strong> ·
    <a href="./README.ar.md">العربية</a> ·
    <a href="./README.ru.md">Русский</a> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## 功能预览

### 1. 清爽主页、主题与个性化
单行顶栏配时钟、精简配置菜单、深色 / OLED 纯黑 / 浅色主题、7 种强调色与列表/网格布局。

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. 清爽主页、主题与个性化" width="840" />
</div>

### 2. 多视图 (2–4 画面 + 画中画叠加)
16 种布局、单路音频、场景保存以及 4–12 个可调标签页，同时观看最多 4 路直播。

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. 多视图 (2–4 画面 + 画中画叠加)" width="840" />
</div>

### 3. GPU 滤镜与 21:9 缩放
6 种预设（影院 OLED、体育、动漫、夜间…）、伽马、色温、锐化、21:9 缩放与 200% 音量增强。

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPU 滤镜与 21:9 缩放" width="840" />
</div>

### 4. 本地播放器与直播电视 (M3U / HLS)
支持多音轨、MKV 内嵌字幕提取与 OpenSubtitles 搜索的本地播放器，以及侧边停靠面板 M3U/HLS 直播。

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. 本地播放器与直播电视 (M3U / HLS)" width="840" />
</div>

---

## 界面截图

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

## 什么是 TPP Genetta？

面向 Steam Deck 和 Linux 的免费开源媒体中心，集 137+ 平台目录、M3U/HLS 直播、本地文件与 Plex/Jellyfin/Emby 于一体。

## 安装

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## 隐私承诺

零遥测、无 TPP 服务器、可选离线广告/追踪拦截盾、纯内存无痕模式，不绕过 DRM 或地区限制。

## 从源码构建

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## 作者与反馈

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### 开发透明度

TPP Genetta 是由一名 Web 与后端开发者发起的开源个人项目。项目中的大部分桌面端/Electron 代码和视觉素材广泛使用了 AI 工具，同时由开发者亲自把控产品与 UX 方向、隐私与安全要求，并在 Steam Deck OLED 实机上进行测试。100% 源代码均以 `GPL-3.0-or-later` 协议开源，欢迎任何人查阅、审计或自行构建。

## 许可证

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
