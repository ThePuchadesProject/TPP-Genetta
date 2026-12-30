<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>配信・ライブTV・スポーツ・アニメ・ポッドキャスト・ローカル動画を1つにまとめた Steam Deck / Linux 向けTV風メディアハブ。</strong></p>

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
    <strong>日本語</strong> ·
    <a href="./README.ko.md">한국어</a> ·
    <a href="./README.zh-CN.md">简体中文</a> ·
    <a href="./README.ar.md">العربية</a> ·
    <a href="./README.ru.md">Русский</a> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## ビジュアルツアー

### 1. すっきりしたホームとテーマ
時計、コンパクトなプロフィールメニュー、ダーク / OLED / ライトテーマ、7アクセントカラー、リスト/グリッド切替。

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. すっきりしたホームとテーマ" width="840" />
</div>

### 2. マルチビュー (2〜4画面 + PiPオーバーレイ)
16種類のレイアウト、ソロ音声、シーン保存、4〜12タブ設定で最大4画面を同時視聴。

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. マルチビュー (2〜4画面 + PiPオーバーレイ)" width="840" />
</div>

### 3. GPUフィルター & 21:9ズーム
6プリセット（シネマOLED・スポーツ・アニメ・ナイト等）、ガンマ、色温度、シャープネス、21:9ズーム、音声ブースト（200%）。

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPUフィルター & 21:9ズーム" width="840" />
</div>

### 4. ローカルプレイヤー & ライブTV (M3U / HLS)
複数音声・MKV内蔵字幕抽出・OpenSubtitles検索対応のローカルプレイヤーとドック式M3U/HLSプレイヤー。

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. ローカルプレイヤー & ライブTV (M3U / HLS)" width="840" />
</div>

---

## スクリーンショット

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

## TPP Genetta とは？

Steam Deck / Linux 向けの無料オープンソース・メディアハブ。137以上の配信サービス、M3U/HLS TV、ローカルファイル、Plex/Jellyfin/Emby を1つのウィンドウに統合します。

## インストール

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## プライバシー

テレメトリゼロ、TPPサーバーなし、任意のオフライン広告/トラッカーシールド、RAMシークレット、DRM回避なし。

## ソースからビルド

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## 作者

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### 開発の透明性

TPP Genetta は、Web・バックエンド開発者による個人オープンソースプロジェクトです。デスクトップ／Electron コードとビジュアル素材の大部分に AI ツールを幅広く活用しつつ、プロダクトと UX の方向性、プライバシー／セキュリティ要件の定義、そして実機の Steam Deck OLED でのテストを直接行っています。ソースコードは 100% `GPL-3.0-or-later` で公開されており、誰でも確認・監査・ソースからのビルドが可能です。

## ライセンス

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
