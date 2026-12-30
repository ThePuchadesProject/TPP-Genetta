<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Yayınlar, canlı TV, spor, anime, podcast ve yerel dosyalar Steam Deck ve Linux için tek bir TV tarzı medya merkezinde.</strong></p>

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
    <a href="./README.ru.md">Русский</a> ·
    <strong>Türkçe</strong>
  </p>
</div>

---

## Görsel tur

### 1. Sade ana ekran, temalar ve kişiselleştirme
Saat, profil menüsü, Koyu / OLED / Açık temalar, 7 vurgu rengi ve Liste/Izgara görünümleri.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Sade ana ekran, temalar ve kişiselleştirme" width="840" />
</div>

### 2. Çoklu ekran (2–4 yayın + PiP kaplaması)
16 düzende aynı anda 4 canlı yayın, Solo ses, kayıtlı sahneler ve 4–12 ayarlanabilir sekme.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Çoklu ekran (2–4 yayın + PiP kaplaması)" width="840" />
</div>

### 3. GPU filtreleri ve 21:9 Zoom
6 GPU ön ayarı (Sinema OLED, Spor, Anime, Gece…), Gama, Sıcaklık, Keskinlik, 21:9 Zoom ve %200 ses artırma.

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPU filtreleri ve 21:9 Zoom" width="840" />
</div>

### 4. Yerel oynatıcı ve Canlı TV (M3U / HLS)
Çoklu ses, gömülü MKV altyazı çıkarma ve isteğe bağlı OpenSubtitles aramalı yerel oynatıcı.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Yerel oynatıcı ve Canlı TV (M3U / HLS)" width="840" />
</div>

---

## Ekran görüntüleri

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

## TPP Genetta nedir?

Steam Deck ve Linux için ücretsiz, açık kaynaklı medya merkezi: 137+ servis, M3U/HLS TV, yerel dosyalar ve Plex/Jellyfin/Emby.

## Kurulum

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Gizlilik

Sıfır telemetri, TPP sunucusu yok, isteğe bağlı çevrimdışı kalkan, RAM gizli mod ve DRM aşımı yok.

## Kaynaktan derleme

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Geliştirici

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Geliştirme şeffaflığı

TPP Genetta, bir web ve backend geliştiricisinin açık kaynaklı kişisel projesidir. Masaüstü/Electron kodunun ve görsel materyallerin büyük bölümünde yapay zekâ araçları yoğun biçimde kullanılmış; ürün ve UX yönlendirmesi, gizlilik/güvenlik gereksinimleri ve gerçek Steam Deck OLED donanımındaki testler ise doğrudan yürütülmüştür. Kaynak kodunun tamamı `GPL-3.0-or-later` lisansı altında açıktır; herkes inceleyebilir, denetleyebilir veya kaynaktan derleyebilir.

## Lisans

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
