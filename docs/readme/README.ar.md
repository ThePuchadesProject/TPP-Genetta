<div align="center" dir="rtl">
  <img src="../../assets/brand/genetta-wordmark.png" alt="TPP Genetta" width="460" />
  <p><strong>البث المباشر والتلفاز والرياضة والأنمي والبودكاست والملفات المحلية في مركز وسائط واحد بأسلوب التلفاز لـ Steam Deck وLinux.</strong></p>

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
    <strong>العربية</strong> ·
    <a href="./README.ru.md">Русский</a> ·
    <a href="./README.tr.md">Türkçe</a>
  </p>
</div>

---

## جولة مرئية

### 1. شاشة رئيسية مرتبة وسمات مخصصة
شريط علوي بسيط مع ساعة وقائمة ملف شخصي وسمات داكن / OLED / فاتح و7 ألوان وعرض قائمة/شبكة.

<div align="center">
  <img src="../../assets/demos/demo-home.webp" alt="1. شاشة رئيسية مرتبة وسمات مخصصة" width="840" />
</div>

### 2. العرض المتعدد (2–4 شاشات + نافذة عائمة)
حتى 4 بثوث متزامنة عبر 16 تخطيطاً وصوت منفرد ومشاهد محفوظة و4–12 علامة تبويب.

<div align="center">
  <img src="../../assets/demos/demo-multiview.webp" alt="2. العرض المتعدد (2–4 شاشات + نافذة عائمة)" width="840" />
</div>

### 3. فلاتر GPU وتكبير 21:9
6 إعدادات مسبقة (سينما OLED، رياضة، أنمي، ليل…) وغاما ودفء وحدة وتكبير 21:9 وتعزيز صوت 200%.

<div align="center">
  <img src="../../assets/demos/demo-filters.webp" alt="3. فلاتر GPU وتكبير 21:9" width="840" />
</div>

### 4. مشغل محلي وتلفاز مباشر (M3U / HLS)
تشغيل الملفات المحلية بمسارات صوت متعددة واستخراج ترجمات MKV وبحث OpenSubtitles الاختياري.

<div align="center">
  <img src="../../assets/demos/demo-players.webp" alt="4. مشغل محلي وتلفاز مباشر (M3U / HLS)" width="840" />
</div>

---

## لقطات الشاشة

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

## ما هو TPP Genetta؟

مركز وسائط مجاني ومفتوح المصدر لـ Steam Deck وLinux يضم أكثر من 137 خدمة وتلفاز M3U/HLS وملفات محلية وPlex/Jellyfin/Emby.

## التثبيت

[GitHub Releases](https://github.com/ThePuchadesProject/TPP-Genetta/releases/latest) (`TPP-Genetta-x86_64.AppImage`, `TPP-Genetta-amd64.deb`, `TPP-Genetta-x86_64.tar.gz`, `SHA256SUMS.txt`):

```bash
chmod +x TPP-Genetta-x86_64.AppImage
./TPP-Genetta-x86_64.AppImage
sha256sum -c --ignore-missing SHA256SUMS.txt
```

## الخصوصية

صفر قياس عن بُعد، دون خوادم TPP، درع دون اتصال اختياري، وضع خفي بالذاكرة ودون تجاوز DRM.

## البناء من المصدر

```bash
git clone https://github.com/ThePuchadesProject/TPP-Genetta.git
cd TPP-Genetta
npm install
npm run typecheck
npm run package:appimage
```

## المطور

**José Luis Puchades Nova** · [ThePuchadesProject](https://thepuchadesproject.com) · [GitHub](https://github.com/ThePuchadesProject) · [LinkedIn](https://www.linkedin.com/in/joselupuchades/) · [GitHub Issues](https://github.com/ThePuchadesProject/TPP-Genetta/issues/new/choose)

### شفافية التطوير

TPP Genetta مشروع شخصي مفتوح المصدر لمطور ويب وخدمات خلفية. استُخدمت أدوات الذكاء الاصطناعي بشكل مكثف لجزء كبير من شيفرة سطح المكتب وElectron والمواد البصرية، إلى جانب توجيه المنتج وتجربة المستخدم وتحديد متطلبات الخصوصية والأمان والاختبار على جهاز Steam Deck OLED حقيقي. الشيفرة المصدرية مفتوحة بنسبة 100% بموجب رخصة `GPL-3.0-or-later` ليتمكن أي شخص من مراجعتها أو تدقيقها أو بنائها من المصدر.

## الرخصة

`GPL-3.0-or-later` + Widevine CDM exception (§7) — [LICENSE](../../LICENSE).
