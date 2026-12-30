<div align="center">
  <img src="./public/icons/icon-128.png" width="76" height="76" alt="TabNegar logo" />
  <h1>TabNegar · تب‌نگار</h1>
  <p>صفحه New Tab مینیمال، سریع و راست‌به‌چپ فارسی برای کروم</p>
  <p>Minimal, instant, native Persian RTL New Tab extension for Chrome</p>
  <p>
    <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-111827?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome Manifest V3" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
    <img src="https://img.shields.io/badge/Dependencies-0-0F766E?style=flat-square" alt="Zero runtime dependencies" />
    <img src="https://img.shields.io/badge/Tests-58%20passing-15803D?style=flat-square" alt="58 passing tests" />
    <img src="https://img.shields.io/badge/License-MIT-52525B?style=flat-square" alt="MIT License" />
  </p>
  <p>
    <a href="#persian">فارسی</a>
    &nbsp;·&nbsp;
    <a href="#english">English</a>
    &nbsp;·&nbsp;
    <a href="./docs/GUIDE.fa.md">راهنمای کامل</a>
    &nbsp;·&nbsp;
    <a href="./docs/GUIDE.en.md">User Guide</a>
  </p>
</div>

---

<a id="persian"></a>

<div dir="rtl" align="right">

## فارسی

**تب‌نگار** یک اکستنشن کروم (`Manifest V3`) برای جایگزینی صفحه `New Tab` است. تمام منطق تقویم و فونت `Vazirmatn` به‌صورت آفلاین داخل بیلد قرار می‌گیرند، هیچ وابستگی زمان اجرایی (`dependencies: {}`) وجود ندارد و کد بدون اسکریپت درون‌خطی (`Zero-FOUC`) اجرا می‌شود.

### امکانات

| بخش | توضیح |
| --- | --- |
| **تقویم دوگانه و یادآور** | تقویم ماهانه شمسی و میلادی، تعطیلات رسمی ۱۴۰۴ تا ۱۴۰۶ به‌صورت آفلاین، مبدل تاریخ با بررسی کبیسه، یادآور شخصی همگام با مرورگر و ناوبری کیبورد ۴۲ روزه |
| **جستجوی یکپارچه** | جستجوی وب (`chrome.search`)، دسترسی سریع، بوکمارک‌ها (با نرمال‌سازی `ي`/`ك` و نیم‌فاصله)، تشخیص نشانی مستقیم، ماشین‌حساب امن بدون `eval` و تبدیل واحد فارسی/انگلیسی |
| **دسترسی سریع و فضاها** | چیدمان `4` تا `12` ستون (گسترش هوشمند تا `1040px` با نمایش ۲خطی عناوین)، جابه‌جایی Drag & Drop و کیبورد، تا ۴ فضای مجزا و آیکون محلی `_favicon` |
| **پوسته و پالت رنگی** | ۴ پوسته (`classic`، `frosted`، `liquid`، `flat`)، ۴ پالت روشن/تیره (`default`، `midnight`، `nordic`، `paper`)، ۵ رنگ تأکید، تصویر پس‌زمینه محلی و فال‌بک‌های دسترسی‌پذیری |
| **تمرکز و مدیریت کار** | تایمر پومودورو آفلاین با زنگ Web Audio، حالت `Zen` (`Z`)، بوکمارک فقط‌خواندنی با پین سریع، کارها با دکمه `بازگردانی` (Undo ۵ثانیه‌ای) و یادداشت خودکار |
| **آب‌وهوای محلی** | پیش‌بینی ۵روزه `Open-Meteo` با کش ۳۰دقیقه‌ای، جستجوی شهر درجا، تشخیص خطای تایپی فارسی، آیکون SVG زنده و اتمسفر قابل کنترل پس‌زمینه |
| **تنظیمات و پشتیبان** | پنل ۳تبه (ظاهر، چیدمان و ویجت‌ها، داده و میانبرها)، خروجی و بازیابی `JSON` معتبرسازی‌شده و بازنشانی تفکیک‌شده ظاهر از داده‌ها |

### نصب سریع در کروم

</div>

<div dir="ltr" align="left">

```bash
git clone https://github.com/Prot0nX/TabNegar.git
cd TabNegar
npm install
npm run build
```

</div>

<div dir="rtl" align="right">

۱. در کروم نشانی `chrome://extensions` را باز کنید.
۲. گزینه **Developer mode** را فعال کنید.
۳. روی **Load unpacked** بزنید و پوشه `dist/` را انتخاب کنید.

برای آموزش جزئیات، مثال‌های ماشین‌حساب، تبدیل واحد و رفع اشکال به [راهنمای کامل فارسی (`docs/GUIDE.fa.md`)](./docs/GUIDE.fa.md) مراجعه کنید.

### میانبرها

میانبرها بر اساس کد فیزیکی کلید (`event.code`) عمل می‌کنند و در هر دو چیدمان کیبورد فارسی و انگلیسی یکسان هستند.

| کلید | عملکرد | کلید | عملکرد |
| --- | --- | --- | --- |
| `/` یا `Ctrl+K` | جستجو و ماشین‌حساب | `T` | تایمر تمرکز |
| `C` | تقویم شمسی و میلادی | `Z` | حالت تمرکز (`Zen`) |
| `B` | کشوی بوکمارک‌ها | `,` | تنظیمات |
| `N` | کارها و یادداشت | `?` | راهنمای میانبرها |
| `Esc` | بستن پنل یا پاک‌کردن جستجو | | |

### دسترسی‌ها و حریم خصوصی

| دسترسی | کاربرد |
| --- | --- |
| `bookmarks` | خواندن فقط‌خواندنی بوکمارک‌ها برای جستجو و کشوی بوکمارک |
| `storage` | ذخیره محلی و همگام تنظیمات، دسترسی سریع، کارها، یادآور و یادداشت |
| `search` | ارسال عبارت جستجو به موتور پیش‌فرض مرورگر |
| `favicon` | بارگذاری محلی آیکون سایت‌ها از `_favicon` کروم |

هیچ ردیاب، تبلیغ یا CDN خارجی وجود ندارد. تنها ارتباط شبکه، درخواست اختیاری به `Open-Meteo` برای دریافت آب‌وهوا است که با غیرفعال‌کردن آن در تنظیمات کاملاً متوقف می‌شود.

### توسعه و تست

</div>

<div dir="ltr" align="left">

```bash
npm run dev       # Local dev server
npm test          # Vitest unit tests (58 passing)
npm run typecheck # Strict TypeScript check
npm run build     # Build Chrome extension into dist/
npm run preview   # Preview dist/ on http://127.0.0.1:4173
```

</div>

---

<a id="english"></a>

<div dir="ltr" align="left">

## English

**TabNegar** is a Chrome `Manifest V3` New Tab extension built for instant load times, native Persian RTL typography (`Vazirmatn` bundled offline), zero runtime dependencies (`dependencies: {}`), and strict CSP compliance without inline scripts.

### Features

| Area | Details |
| --- | --- |
| **Dual Calendar & Reminders** | Jalali (Shamsi) and Gregorian monthly views, offline Iranian holidays (`1404–1406 SH`), leap-year-checked date converter, synced personal reminders, and 42-cell arrow-key navigation |
| **Unified Search** | Chrome default search (`chrome.search`), Quick Access and Bookmarks filtering (Persian/Arabic normalization), direct URL detection, safe zero-`eval` math, and bilingual unit conversion |
| **Quick Access & Spaces** | `4–12` configurable columns (smoothly expanding to `1040px` with 2-line label wrapping), drag-and-drop and keyboard reordering, up to 4 Spaces, and local `_favicon` icons |
| **Skins & Palettes** | 4 surface skins (`classic`, `frosted`, `liquid`, `flat`), 4 light/dark palettes (`default`, `midnight`, `nordic`, `paper`), 5 accents, local wallpaper controls, and reduced-transparency/motion fallbacks |
| **Focus & Tasks** | Offline Pomodoro timer with Web Audio chime and in-place tick updates, `Zen` mode (`Z`), read-only Bookmarks drawer, Tasks with 5-second Undo toast, and auto-flushed Notes |
| **Weather** | 5-day `Open-Meteo` forecast (30-minute local cache), inline city search with Persian typo correction, animated SVG weather icons, and configurable GPU backdrop motion |
| **Settings & Backup** | 3-tab drawer (Appearance, Layout & Widgets, Data & Shortcuts), validated JSON export/import, and separate appearance vs. factory resets |

### Install in Chrome

```bash
git clone https://github.com/Prot0nX/TabNegar.git
cd TabNegar
npm install
npm run build
```

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `dist/`.

See the [Full English Guide (`docs/GUIDE.en.md`)](./docs/GUIDE.en.md) for usage examples, skins, backups, and troubleshooting.

### Keyboard Shortcuts

Bound to physical key codes (`event.code`) so every shortcut works identically on Persian and English keyboard layouts.

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `/` or `Ctrl+K` | Search & calculator | `T` | Pomodoro timer |
| `C` | Dual calendar | `Z` | Zen focus mode |
| `B` | Bookmarks drawer | `,` | Settings |
| `N` | Tasks & Notes | `?` | Shortcuts modal |
| `Esc` | Close overlay / clear search | | |

### Permissions & Privacy

| Permission | Purpose |
| --- | --- |
| `bookmarks` | Read-only access for local search and the Bookmarks drawer |
| `storage` | Local/synced storage for settings, tiles, tasks, reminders, and notes |
| `search` | Send web queries to Chrome's default search engine |
| `favicon` | Read site icons locally via Chrome's `_favicon` endpoint |

No trackers, ads, analytics, or external font CDNs. The only optional network request is to `Open-Meteo` when the Weather widget is enabled.

### Development

```bash
npm run dev       # Local dev server
npm test          # Vitest unit tests (58 passing)
npm run typecheck # Strict TypeScript check
npm run build     # Build Chrome extension into dist/
npm run preview   # Preview dist/ on http://127.0.0.1:4173
```

### License

[MIT](./LICENSE)

</div>
