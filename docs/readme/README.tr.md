<div align="center">
  <img src="../../assets/brand/genetta-2048.png" alt="TPP Genetta" width="96" />
  <h1>TPP Genetta</h1>
  <p><strong>Steam Deck ve Linux için tek bir TV tarzı medya merkezinde yayın, canlı TV, spor, anime ve podcastleriniz.</strong></p>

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

## Ekran görüntüleri

| Ana Sayfa (Koyu) | Ana Sayfa (Açık) |
| :---: | :---: |
| ![Koyu tema](../../assets/screenshots/home-dark.png) | ![Açık tema](../../assets/screenshots/home-light.png) |

| Kontroller | Ayarlar |
| :---: | :---: |
| ![Kontroller](../../assets/screenshots/controls.png) | ![Ayarlar](../../assets/screenshots/settings-general.png) |

## TPP Genetta nedir?

**TPP Genetta**, **Steam Deck** ve **Linux PC'ler** (SteamOS, Bazzite, Ubuntu, Fedora, Arch ve diğer el bilgisayarları) için ücretsiz ve açık kaynaklı bir medya merkezidir. Yayın hizmetlerini, canlı TV'yi (M3U/HLS), sporu, animeyi, podcastleri ve **Plex / Jellyfin / Emby** sunucularınızı kumanda dostu tek bir pencerede toplar.

- İsteğe bağlı PIN (`scrypt`) ve çocuk moduna sahip yalıtılmış profiller.
- Uyarlanabilir SVG tuş şeması ve tuş atama ile tam Steam Deck, Xbox, PlayStation ve Nintendo Switch kumanda desteği.
- **Çoklu Görünüm (16 düzen)** — 2–4 ekran bölme (16:9 70/30 ve 3 ortalanmış dahil) ile köşe ve boyut ayarlı **yerel 1+1 ve 1+2 bindirme (PiP)**.
- `hls.js` tabanlı, önceden yüklenmiş liste içermeyen **Canlı TV (M3U / HLS)** — GPU filtreleri, altyazı senkronizasyonu ve PiP desteğiyle.
- Görüntü filtreleri, GPU keskinlik (`<feConvolveMatrix>`), uyku zamanlayıcısı ve istatistikler içeren hızlı medya paneli.
- Yüzer PiP, arka plan sesi, yerel İzlemeye devam et, RAM tabanlı Gizli mod ve isteğe bağlı WireGuard VPN (`wireproxy v1.1.3`, kill switch).
- İptal/onay çubuklu sürükle-bırak sıralama, JSON yedekleme, yalnızca önbelleği temizleme düğmesi, **20 dil** (Arapça RTL dahil) ve **sıfır telemetri**.

## Kurulum

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) — `TPP-Genetta-x86_64.AppImage` / `TPP-Genetta-x86_64.tar.gz` / `SHA256SUMS.txt`

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Geri bildirim ve belgeler

[GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose) · [Security Advisories](https://github.com/ThePuchadesProject/TPP-Genetta/security/advisories)

[SECURITY.md](../../SECURITY.md) · [COMPATIBILITY.md](../../COMPATIBILITY.md) · [DECISIONS.md](../../DECISIONS.md) · [LEGAL.md](../../LEGAL.md) · [CHANGELOG.md](../../CHANGELOG.md) · [steam-input.md](../steam-input.md) · [LICENSE](../../LICENSE)

---

<div align="center">
  <p><strong>The Puchades Project</strong> · <a href="https://thepuchadesproject.com">thepuchadesproject.com</a></p>
</div>
