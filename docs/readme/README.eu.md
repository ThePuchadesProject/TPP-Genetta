<div align="center">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>Zure streaming, zuzeneko TB, kirolak, animea, podcastak eta fitxategi lokalak Steam Deck eta Linuxerako zentro bakarrean.</strong></p>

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
    <strong>Euskara</strong> ·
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
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## Ikuspegi orokorra

### 1. Hasiera garbia, gaiak eta pertsonalizazioa
Goiko barra erlojuarekin, profil menu trinkoarekin, Iluna/OLED/Argia gaiekin, 7 azenturekin eta Zerrenda/Sareta ikuspegiekin.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. Hasiera garbia, gaiak eta pertsonalizazioa" width="840" />
</div>

### 2. Pantaila anitz (2–4 emankizun + PiP gainjarria)
Ikusi 4 emankizun batera 16 diseinutan, Audio soilik, gordetako eszenak eta 4–12 fitxa konfiguragarri.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. Pantaila anitz (2–4 emankizun + PiP gainjarria)" width="840" />
</div>

### 3. GPU iragazkiak eta Zoom 21:9
6 GPU aurrezarpen (Zinema OLED, Kirolak, Anime, Gaua...), Gamma, Berotasuna, Zorrostasuna, Zoom 21:9 eta Audio indartzea (%200).

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. GPU iragazkiak eta Zoom 21:9" width="840" />
</div>

### 4. Erreproduzitzaile lokala eta M3U/HLS TB
Bideo eta audio lokalak audio pista anitzekin, MKV azpitituluekin eta OpenSubtitles bilaketarekin.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. Erreproduzitzaile lokala eta M3U/HLS TB" width="840" />
</div>

---

## Pantaila-argazkiak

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

## Zer da TPP Genetta?

Steam Deck eta Linuxerako kode irekiko multimedia zentro librea: 137+ zerbitzu, M3U/HLS TB, fitxategi lokalak eta Plex/Jellyfin/Emby.

## Instalazioa

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## Pribatutasuna

Zero telemetria, zerbitzaririk gabe, lineaz kanpoko Ezkutua, RAM Inkognito eta DRM/eskualde saihesbiderik gabe.

## Iturburutik eraiki

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## Egilea

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### Garapenaren gardentasuna

TPP Genetta web eta backend garatzaile baten kode irekiko proiektu pertsonala da. IA tresnak modu trinkoan erabili dira mahaigaineko/Electron kodearen eta baliabide bisualen zati handi baterako, produktuaren eta UX-aren zuzendaritzarekin, pribatutasun- eta segurtasun-eskakizunekin eta Steam Deck OLED hardware errealeko probekin batera. Iturburu-kodearen % 100 irekita dago `GPL-3.0-or-later` lizentziapean, edonork berrikusi, auditatu edo eraiki dezan.

## Lizentzia

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
