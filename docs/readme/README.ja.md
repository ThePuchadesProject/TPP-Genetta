<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>動画配信、ライブ TV、スポーツ、アニメ、ポッドキャストを 1 つにまとめた Steam Deck・Linux 向けテレビ風メディアハブ。</strong></p>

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

## スクリーンショット

| ホーム（ダーク） | ホーム（ライト） |
| :---: | :---: |
| ![ダークテーマのホーム画面](../../assets/screenshots/home-dark.png) | ![ライトテーマのホーム画面](../../assets/screenshots/home-light.png) |

| コントローラーとショートカット | 設定 |
| :---: | :---: |
| ![コントローラーのプレビューとリマップ](../../assets/screenshots/controls.png) | ![一般設定](../../assets/screenshots/settings-general.png) |

---

## TPP Genetta とは？

**TPP Genetta** は、**Steam Deck** や **Linux PC**（SteamOS、Bazzite、Ubuntu、Fedora、Arch、その他携帯型 PC）向けの無料・オープンソースのメディアハブです。

多くの動画配信サービスは Linux やコントローラー操作向けの公式アプリを提供していません。TPP Genetta は動画配信、ライブ TV、スポーツ、アニメ、ポッドキャスト、自宅サーバー（**Plex** / **Jellyfin** / **Emby**）を 1 つの見やすい画面にまとめます。

## Chrome や個別ショートカットとの違い

- **コントローラー操作を前提に設計** — Steam Deck / Xbox / PlayStation / Nintendo Switch に対応。2D ナビゲーション、仮想カーソル、適応型 SVG プレビュー、自由なキー・ボタン割り当て。
- **完全に分離されたプロファイル** — ログイン状態、Cookie、言語、ショートカット、任意 `scrypt` PIN、キッズモード（ドメイン許可リスト）。
- **クイックメディアパネル** — サイト別の明るさ・コントラスト・彩度・GPU シャープネス（`<feConvolveMatrix>`）、再生速度、スリープタイマー、OLED リフレッシュレート推奨付きのリアルタイム統計。
- **デスクトップ PiP（ピクチャー・イン・ピクチャー）** — 常に最前面のフローティング再生（SteamOS デスクトップモード向け `kwin_wayland` ヘルパー同梱）。
- **バックグラウンド音声・ポッドキャスト** — Spotify、Audible、Pocket Casts、TuneIn、iVoox 専用セクション、`♪` 表示、ホームからの再生/一時停止/ミュート操作。
- **ローカルの「続きを見る」**、**RAM 限定シークレットモード**（Netflix DRM 動作確認済み）、**任意プロファイル別 WireGuard VPN**（`wireproxy v1.1.3`、`AES-256-GCM`、SOCKS5 DNS、**実キルスイッチ**）、**ワンクリックで Steam に追加**。

## ベース技術

- **エンジン:** [castLabs Electron for Content Security](https://github.com/castlabs/electron-releases)（`v45.5.0+wvcus`）の Chromium + 公式 **Widevine CDM**（`4.10.3112.0`）。
- **UI:** React `19.3.1`、TypeScript `5.9.3`、Vite `8.4.6`。
- **任意 VPN:** [wireproxy `v1.1.3`](https://github.com/windtf/wireproxy)（`ISC`、`SHA-256` 検証済み）。

## インストール

最新リリースを [GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) からダウンロードしてください。

| 形式 | 用途 | 自動更新 |
| :--- | :--- | :---: |
| **`TPP-Genetta-x86_64.AppImage`** | 推奨（SteamOS、Bazzite、多くの Linux）。Steam 追加対応。 | 対応（`SHA-256`） |
| **`TPP-Genetta-x86_64.tar.gz`** | FUSE/AppImage 不要のポータブルアーカイブ。 | 手動 |

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## 動作確認済み環境（Steam Deck OLED）

詳細は [COMPATIBILITY.md](../../COMPATIBILITY.md) を参照：Netflix `1080p`（シークレットモード含む）、DAZN `1080p`、Movistar Plus+ `576p–1080p`、YouTube Web `1080p`（AV1 VA-API）、Prime Video `960×400` SD、Disney+ `854×480`、Spotify（音声 + MPRIS）。

## プライバシーとドキュメント

- **テレメトリなし**、TPP サーバーなし、直接接続のみ。
- **不具合報告・提案:** [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)（脆弱性の非公開報告は [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories)）。
- [SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE)。

---

<div align="center">
  <p>制作：<strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
  <p><sub>TPP Genetta は独立したプロジェクトであり、各動画配信サービスとは提携・承認の関係にありません。</sub></p>
</div>
