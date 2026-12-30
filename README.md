<div align="center">
  <img src="./public/icons/icon-128.png" width="84" height="84" alt="TabNegar Logo" />
  <h1>تب‌نگار — TabNegar</h1>
  <p>
    <strong>صفحه New Tab مینیمال، فوق‌سریع و تماماً راست‌به‌چپ (RTL) فارسی برای کروم</strong>
    <br />
    Minimal, instant, native Persian RTL Chrome New Tab extension (Manifest V3)
  </p>
  <p>
    <a href="#-فارسی-persian">فارسی</a> ·
    <a href="#-english">English</a> ·
    <a href="./docs/GUIDE.fa.md">راهنمای کامل (فارسی)</a> ·
    <a href="./docs/GUIDE.en.md">Full Guide (English)</a> ·
    <a href="./LICENSE">MIT License</a>
  </p>
</div>

---

<a id="-فارسی-persian"></a>

<div dir="rtl" align="right">

## 🇮🇷 فارسی (Persian)

**تب‌نگار (TabNegar)** یک اکستنشن کروم (`Manifest V3`) برای جایگزینی صفحه **New Tab** است که با تمرکز بر **سرعت لحظه‌ای**، **آرامش بصری**، **تایپوگرافی بومی فارسی (Vazirmatn)** و **حریم خصوصی** طراحی شده است. این پروژه **هیچ وابستگی زمان اجرا (`dependencies: {}`)** ندارد و تمام فونت‌ها و منطق تقویم به‌صورت محلی و آفلاین داخل بیلد قرار می‌گیرند.

> [!NOTE]
> برای آموزش گام‌به‌گام استفاده، تنظیمات پوسته‌های شیشه‌ای، ماشین‌حساب، تبدیل واحدها و رفع اشکال، [راهنمای کامل فارسی (`docs/GUIDE.fa.md`)](./docs/GUIDE.fa.md) را ببینید.

### ✨ امکانات کلیدی

- **تقویم دوگانه شمسی + میلادی و یادآور شخصی:**
  - نمای ماهانه شمسی (با شماره روز میلادی ریز) و جابه‌جایی فوری به نمای میلادی.
  - تعطیلات رسمی مصوب ایران و مناسبت‌های قمری (سال‌های ۱۴۰۴ تا ۱۴۰۶ به‌صورت آفلاین) + مبدل تاریخ شمسی ↔ میلادی با اعتبارسنجی سال کبیسه.
  - ثبت یادآور شخصی روی هر روز تقویم (همگام در `chrome.storage.sync`)، نشانگر روی چیپ بالای صفحه، ناوبری کیبورد ۴۲ روزه و به‌روزرسانی خودکار نیمه‌شب.
- **نوار جستجوی یکپارچه + ماشین‌حساب و مبدل واحد آنی:**
  - جستجوی وب با موتور پیش‌فرض مرورگر (`chrome.search`) و تشخیص مستقیم نشانی‌های `http`/`https`.
  - جستجوی فوری و آفلاین درون سایت‌های **دسترسی سریع** و **بوکمارک‌های کروم** (با نرمال‌سازی حروف عربی/فارسی `ي`/`ك` و نیم‌فاصله).
  - محاسبه‌گر امن بدون `eval` (مثل `250000 * 1.09` یا `200 + 10%`) و تبدیل واحدهای طول، وزن، دما و داده به فارسی/انگلیسی (مثل `۱۰ کیلومتر به متر`) — با انتخاب خودکار نتیجه و کپی فوری با `Enter`.
- **دسترسی سریع (Quick Access) و فضاهای کاری (Spaces):**
  - پشتیبانی از **۴ تا ۱۲ ستون** قابل تنظیم؛ گسترش هوشمند عرض گرید تا `1040px` در حالت ۹ تا ۱۲ ستون با نمایش ۲خطی عناوین فارسی و سازگاری کامل با موبایل.
  - چیدمان دوباره با کشیدن و رها کردن (Drag & Drop) و کیبورد، گروه‌بندی تا **۴ فضای جداگانه** (مثل «عمومی»، «کار»، «شخصی»)، دکمه ویرایش دسترس‌پذیر در نمایشگرهای لمسی، و آیکون محلی کروم (`_favicon`) با فال‌بک مونوگرام رنگی.
- **۴ پوسته سطح (Apple-HIG) و ۴ پالت رنگی تم:**
  - **پوسته‌ها (`data-skin`):** **کلاسیک** (مات و متعادل)، **شیشه‌ای مات** (`Frosted Glass`)، **شیشه مایع** (`Liquid Glass` با لبه نورانی بازتابی و متریالایز شدن نرم پاپ‌اورها) و **تخت مینیمال** (`Flat`).
  - **پالت‌ها (`data-palette`):** **پیش‌فرض** (آلاباستر/ذغالی)، **سرمه‌ای نیمه‌شب** (`midnight`)، **یخی نوردیک** (`nordic`) و **کاغذی گرم** (`paper`) — هرکدام کالیبره‌شده برای حالت روشن و تیره.
  - **رنگ‌های تأکید:** ۵ رنگ کبالتی، ذغالی، زمردی، کهربایی و اناری + پس‌زمینه ساده، گرادیان (۴ حالت) یا تصویر دلخواه فشرده‌شده با تنظیم تاریکی و محوشدگی.
  - احترام خودکار به `prefers-reduced-transparency: reduce`، `prefers-contrast: more` و `prefers-reduced-motion: reduce` و لود اولیه بدون چشمک (Zero-FOUC) از طریق `public/theme-boot.js`.
- **تایمر تمرکز (پومودورو) و حالت تمرکز (Zen):**
  - تایمر سبک تمرکز/استراحت با نمایش زنده روی نوار بالا و عنوان تب، نوار پیشرفت، زنگ ملایم آفلاین (Web Audio API) و به‌روزرسانی درجای DOM بدون پرش فوکوس.
  - حالت **Zen** تک‌کلیکه (`Z`) برای مخفی کردن المان‌های جانبی و نمایش فقط ساعت و پس‌زمینه آرام.
- **کشوی بوکمارک‌ها + پنل کارها و یادداشت آزاد:**
  - نمایش فقط‌خواندنی درخت پوشه‌های بوکمارک کروم با جستجوی زنده و پین تک‌کلیکه به دسترسی سریع.
  - چک‌لیست کارها با انیمیشن رسم تیک SVG، دکمه **«بازگردانی» (Undo)** ۵ ثانیه‌ای روی حذف سایت/کار/یادآور، و یادداشت آزاد با ذخیره خودکار (`pagehide` flush) حتی هنگام تغییر سریع تب‌ها.
- **آب‌وهوای محلی و اتمسفر زنده GPU:**
  - دریافت پیش‌بینی ۵ روزه از `Open-Meteo` با کش ۳۰ دقیقه‌ای محلی، جستجوی شهر **درجا** درون پاپ‌اور آب‌وهوا و **تشخیص هوشمند غلط املایی فارسی** (مثلاً `بندامام خمینی` ← `بندر امام خمینی`).
  - آیکون‌های زنده SVG و اتمسفر لطیف پس‌زمینه هماهنگ با وضعیت هوا (`transform`/`opacity` با `contain: strict` و توقف خودکار در تب‌های غیرفعال) + کنترل سه‌حالته حرکت (`کامل` / `تعاملی` / `خاموش`).
- **تنظیمات ۳تبه و پشتیبان‌گیری امن:**
  - تقسیم مرتب تنظیمات به ۳ تب **ظاهر**، **چیدمان و ویجت‌ها** و **داده و میانبرها**.
  - خروجی و بازیابی فایل `JSON` (با اعتبارسنجی امن نشانی‌ها)، پشتیبانی از بکاپ‌های قدیمی‌تر و تفکیک امن **بازنشانی تنظیمات ظاهری** از **پاک‌سازی کامل همه داده‌ها**.

### ⌨️ میانبرهای کیبورد (مستقل از زبان فارسی/انگلیسی)

این میانبرها بر اساس کد فیزیکی کلید (`event.code`) کار می‌کنند؛ بنابراین حتی وقتی صفحه‌کلید روی **فارسی** است نیازی به تغییر زبان ندارید.

| کلید | عملکرد |
| --- | --- |
| `/` یا `Ctrl+K` (یا `Cmd+K`) | تمرکز روی نوار جستجو و ماشین‌حساب |
| `C` | باز و بسته کردن تقویم دوگانه شمسی و میلادی |
| `B` | باز و بسته کردن کشوی بوکمارک‌ها |
| `N` | باز و بسته کردن پنل کارها و یادداشت |
| `T` | باز و بسته کردن تایمر تمرکز (پومودورو) |
| `Z` | فعال یا غیرفعال کردن حالت تمرکز (Zen) |
| `,` | باز و بسته کردن تنظیمات |
| `?` | نمایش پنجره میانبرها و نکات سریع |
| `Esc` | بستن پنل فعال یا پاک کردن جستجو |

### 🔒 دسترسی‌ها و حریم خصوصی

اکستنشن فقط حداقل دسترسی‌های ضروری `Manifest V3` را درخواست می‌کند:

| دسترسی | کاربرد |
| --- | --- |
| `bookmarks` | خواندن فقط‌خواندنی بوکمارک‌ها برای جستجو و کشوی بوکمارک |
| `storage` | ذخیره محلی/همگام تنظیمات، دسترسی سریع، کارها و یادداشت |
| `search` | ارسال جستجوی وب به موتور پیش‌فرض مرورگر کاربر |
| `favicon` | دریافت محلی آیکون سایت‌ها از کش `_favicon` کروم بدون ارسال درخواست به سرویس ثالث |

- بدون ردیاب، بدون آنالیتیکس، بدون تبلیغات و بدون CDN خارجی (فونت `Vazirmatn` کاملاً داخل بیلد قرار دارد).
- تنها ارتباط شبکه‌ای اختیاری برای نمایش وضعیت آب‌وهوا با API عمومی `Open-Meteo` است (با خاموش کردن آب‌وهوا از تنظیمات، هیچ درخواست شبکه‌ای ارسال نمی‌شود).

### 🚀 نصب در کروم (Load Unpacked)

۱. مخزن را کلون کنید و پروژه را بسازید:

</div>

<div dir="ltr" align="left">

```bash
git clone https://github.com/Prot0nX/tabnegar-newtab.git
cd tabnegar-newtab
npm install
npm run build
```

</div>

<div dir="rtl" align="right">

۲. در مرورگر کروم به نشانی `chrome://extensions` بروید.
۳. کلید **Developer mode** (حالت توسعه‌دهنده) را در گوشه بالا فعال کنید.
۴. روی **Load unpacked** کلیک کرده و پوشه `dist/` ساخته شده در ریشه پروژه را انتخاب کنید.
۵. یک تب جدید باز کنید! (پس از هر `npm run build` بعدی، روی دکمه **Reload** اکستنشن در `chrome://extensions` بزنید.)

### 🛠️ دستورات توسعه و تست

</div>

<div dir="ltr" align="left">

```bash
npm run dev       # Start local Vite dev server
npm test          # Run Vitest unit test suite (58 tests)
npm run typecheck # Run strict TypeScript type check
npm run build     # Build Chrome-ready extension into dist/
npm run preview   # Preview dist/ locally on port 4173
```

</div>

---

<a id="-english"></a>

<div dir="ltr" align="left">

## 🇬🇧 English

**TabNegar (تب‌نگار)** is a minimal, instant, native **Persian RTL** Chrome **New Tab** extension (`Manifest V3`) built with **zero runtime dependencies (`dependencies: {}`)**, bundled offline **Vazirmatn** typography, and strict CSP safety (no inline scripts).

> [!NOTE]
> Looking for step-by-step setup, skin/palette tuning, calculator/unit examples, or troubleshooting? Read the [Full English Guide (`docs/GUIDE.en.md`)](./docs/GUIDE.en.md).

### ✨ Key Features

- **Dual Jalali (Shamsi) & Gregorian Calendar + Personal Reminders:** Monthly Jalali grid with subtle Gregorian dates, instant toggle to Gregorian view, offline verified Iranian official/lunar holidays (1404–1406 SH), leap-year-validated date converter, synced personal reminders (`chrome.storage.sync`), 42-cell arrow-key grid navigation, and midnight rollover refresh.
- **Unified Search + Safe Zero-`eval` Calculator & Unit Converter:** Searches Chrome's default engine (`chrome.search`), local Quick Access tiles, and Chrome Bookmarks (with Persian/Arabic character normalization), detects direct URLs, evaluates math/percentages (`250000 * 1.09`, `200 + 10%`), and converts Persian/English units (length, weight, temperature, data) with auto-selected `Enter`-to-copy.
- **Quick Access Grid (4–12 Columns) & Spaces:** Configurable `4..12` columns (expanding cleanly up to `1040px` with 2-line Persian label wrapping at 9–12 columns), drag-and-drop + keyboard reordering, up to **4 Spaces**, touch-accessible edit controls, and local `_favicon` icons with monogram fallbacks.
- **Apple-HIG Surface Skins & Theme Palettes:**
  - **4 Surface Skins (`data-skin`):** `classic`, `frosted` (`Frosted Glass`), `liquid` (`Liquid Glass` with specular rim & blur-materialize popovers), and `flat` (shadow-free minimal).
  - **4 Theme Palettes (`data-palette`):** `default` (Alabaster / Obsidian), `midnight`, `nordic`, and `paper` — each calibrated for Light & Dark modes.
  - **Extras:** 5 accent hues, solid/gradient/local compressed wallpaper with dim & blur controls, automatic `prefers-reduced-transparency` / `prefers-contrast` / `prefers-reduced-motion` fallbacks, and zero-FOUC boot via `public/theme-boot.js`.
- **Pomodoro Focus Timer & Zen Mode:** Minimal synced focus/break timer with live topbar progress bar, tab title countdown, soft offline Web Audio chime, in-place tick updates (no focus loss), and one-click Zen Focus Mode (`Z`).
- **Read-only Bookmarks Drawer + Tasks & Auto-Saving Notes:** Collapsible folder tree with live search and quick-pin; tactile SVG-checked Tasks list; 5-second **Undo** toast for Quick Access, Todo, and Calendar deletions; freeform Notes with instant flush on tab switch and `pagehide`.
- **Weather Forecast & GPU Atmosphere:** 5-day Open-Meteo forecast cached locally for 30 minutes, inline city search inside the Weather popover with Persian fuzzy typo correction, animated SVG weather icons, subtle compositor-only atmosphere (`transform`/`opacity`, paused when tab is hidden), and 3-state motion control (`full` / `interactive` / `off`).
- **3-Tab Settings & Safe Backups:** Cleanly organized into **Appearance**, **Layout & Widgets**, and **Data & Shortcuts**, with validated JSON export/import, legacy backup compatibility, and separate **Reset Appearance** vs **Full Factory Reset**.

### ⌨️ Keyboard Shortcuts (Layout-Independent)

Shortcuts bind to physical key codes (`event.code`), so they work seamlessly on both **Persian** and **English** keyboard layouts.

| Key | Action |
| --- | --- |
| `/` or `Ctrl+K` (`Cmd+K`) | Focus unified search & calculator |
| `C` | Toggle dual Jalali/Gregorian calendar |
| `B` | Toggle Bookmarks drawer |
| `N` | Toggle Tasks & Notes drawer |
| `T` | Toggle Pomodoro focus timer |
| `Z` | Toggle Zen focus mode |
| `,` | Toggle Settings drawer |
| `?` | Open Shortcuts & Quick Tips modal |
| `Esc` | Close active overlay or clear search |

### 🔒 Permissions & Privacy

| Permission | Purpose |
| --- | --- |
| `bookmarks` | Read-only access for local search and the Bookmarks drawer |
| `storage` | Local/synced persistence for settings, shortcuts, tasks, notes, and events |
| `search` | Forward web queries to Chrome's default search engine |
| `favicon` | Load site icons locally via Chrome's `_favicon` endpoint |

Zero analytics, zero trackers, zero external font/CSS CDNs. The only optional network call is to **Open-Meteo** when the Weather widget is enabled.

### 🚀 Installation (Chrome — Load Unpacked)

```bash
git clone https://github.com/Prot0nX/tabnegar-newtab.git
cd tabnegar-newtab
npm install
npm run build
```

1. Open `chrome://extensions` in Google Chrome / Chromium.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the generated `dist/` folder.
4. Open a new tab! (After rebuilding with `npm run build`, click **Reload** on the extension card.)

### 🛠️ Development & Verification

```bash
npm run dev       # Start local Vite dev server
npm test          # Run Vitest unit tests (58 passing)
npm run typecheck # Run strict TypeScript checking
npm run build     # Build production extension into dist/
npm run preview   # Preview dist/ at http://127.0.0.1:4173
```

### 📄 Project Docs & License

- [راهنمای کامل فارسی (`docs/GUIDE.fa.md`)](./docs/GUIDE.fa.md)
- [Full English Guide (`docs/GUIDE.en.md`)](./docs/GUIDE.en.md)
- [Design System (`DESIGN.md`)](./DESIGN.md)
- [Product Context (`PRODUCT.md`)](./PRODUCT.md)
- Licensed under the [MIT License](./LICENSE).

</div>
