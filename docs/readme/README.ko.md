<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>스트리밍, 라이브 TV, 스포츠, 애니, 팟캐스트, 로컬 미디어를 하나로 모은 Steam Deck 및 Linux용 TV 스타일 미디어 허브.</strong></p>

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
    <strong>한국어</strong> ·
    <a href="./README.zh-CN.md">简体中文</a> ·
    <a href="./README.ar.md">العربية</a> ·
    <a href="./README.ru.md">Русский</a> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## 비주얼 투어

### 1. 깔끔한 홈, 테마 및 개인화
시계, 프로필 메뉴, 다크 / OLED / 라이트 테마, 7가지 강조색, 목록/그리드 보기.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. 깔끔한 홈, 테마 및 개인화" width="840" />
</div>

### 2. 멀티뷰 (2~4화면 + PiP 오버레이)
16개 레이아웃, 솔로 오디오, 장면 저장 및 4~12개 탭 설정으로 최대 4화면 동시 시청.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. 멀티뷰 (2~4화면 + PiP 오버레이)" width="840" />
</div>

### 3. GPU 필터 및 21:9 줌
6가지 프리셋(시네마 OLED, 스포츠, 애니, 야간…), 감마, 색온도, 선명도, 21:9 줌 및 200% 오디오 부스트.

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPU 필터 및 21:9 줌" width="840" />
</div>

### 4. 로컬 플레이어 및 라이브 TV (M3U / HLS)
다중 오디오, MKV 내장 자막 추출, OpenSubtitles 검색 지원 로컬 플레이어 및 도킹 패널형 M3U/HLS TV.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. 로컬 플레이어 및 라이브 TV (M3U / HLS)" width="840" />
</div>

---

## 스크린샷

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

## TPP Genetta란?

Steam Deck 및 Linux용 무료 오픈소스 미디어 허브. 137개 이상의 서비스, M3U/HLS TV, 로컬 파일, Plex/Jellyfin/Emby를 하나의 창으로 통합합니다.

## 설치

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## 개인정보 보호

텔레메트리 제로, TPP 서버 없음, 선택형 오프라인 쉴드, RAM 시크릿 및 DRM 우회 없음.

## 소스에서 빌드

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## 제작자

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### 개발 투명성

TPP Genetta는 웹·백엔드 개발자의 개인 오픈 소스 프로젝트입니다. 데스크톱/Electron 코드와 시각 자료의 상당 부분에 AI 도구를 적극적으로 활용했으며, 제품과 UX 방향 설정, 개인정보/보안 요구사항 정의, 실제 Steam Deck OLED 기기 테스트를 직접 진행했습니다. 모든 소스 코드는 `GPL-3.0-or-later`로 100% 공개되어 있어 누구나 직접 확인, 감사 및 빌드할 수 있습니다.

## 라이선스

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
