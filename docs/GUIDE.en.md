# TabNegar (تب‌نگار) — Full User Guide

[Back to main README (`README.md`)](../README.md) · [راهنمای فارسی (`GUIDE.fa.md`)](./GUIDE.fa.md)

---

## 1. Installation & Updates in Chrome

1. Clone and build the extension:

```bash
git clone https://github.com/Prot0nX/tabnegar-newtab.git
cd tabnegar-newtab
npm install
npm run build
```

2. Open `chrome://extensions` in Google Chrome or any Chromium-based browser (Edge, Brave, Arc, etc.).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the generated `dist/` folder.

> [!TIP]
> After pulling updates and running `npm run build`, simply click **Reload** on TabNegar's card in `chrome://extensions` to keep all your saved data intact.

---

## 2. Unified Search, Instant Calculator & Unit Converter

Press `/` or `Ctrl+K` (`Cmd+K` on macOS) to use the unified command bar:

- **Web Search:** Type any phrase and hit `Enter` to search via Chrome's default engine (`chrome.search`).
- **Direct URLs:** Enter `github.com` or `https://example.com` to open it directly.
- **Local Quick Access & Bookmarks:** Instant offline filtering across titles, domains, and folder paths (with Persian/Arabic `ي`/`ك` and ZWNJ normalization).
- **Safe Zero-`eval` Math:** Expressions like the ones below are auto-selected so pressing `Enter` copies the result immediately:
  - `250000 * 1.09`
  - `200 + 10%`
  - `(1200 + 300) / 5`
  - `2 ^ 8`
- **Unit Conversions (Persian & English):** Length, weight, temperature, and data units:
  - `10 km to m` or `10 کیلومتر به متر`
  - `5 kg to lb` or `5 کیلو به پوند`
  - `25 c to f` or `25 سانتیگراد به فارنهایت`
  - `2 gb to mb` or `2 گیگ به مگ`

---

## 3. Quick Access Grid (4–12 Columns) & Spaces

- **Add a site:** Click the `+ افزودن` tile, enter a title and `http`/`https` URL, and save.
- **Edit & reorder:**
  - **Desktop:** Right-click any tile or hover to reveal the `⋮` edit button; drag & drop tiles to reorder (keyboard move buttons are inside the modal).
  - **Touch / Mobile:** Edit buttons remain subtly visible on touch devices without requiring hover.
- **Undo deletion:** Deleting a Quick Access tile, Todo, completed Todos, or Calendar reminder shows a 5-second **Undo (`بازگردانی`)** toast.
- **Column density (`4..12`):** Under **Settings → Layout & Widgets**, choose between `4` and `12` columns. At `9–12` columns the stage smoothly expands to `1040px` while labels wrap cleanly to 2 lines; narrow viewports collapse responsively (`8 → 6 → 4 → 3`).
- **Spaces:** Create up to 4 groups (e.g. General, Work, Personal). The switcher pill only appears once you create 2+ spaces, keeping the default canvas uncluttered.

---

## 4. Dual Jalali / Gregorian Calendar & Personal Events

- Click the top date chip (or press `C`) to open the dual calendar popover.
- **Dual views:** Toggle seamlessly between **Jalali (Shamsi)** and **Gregorian**, with corresponding sub-dates shown inside every cell.
- **Offline Iranian Holidays:** Official solar and lunar holidays for **1404–1406 SH** are bundled offline.
- **Keyboard grid navigation:** Move across all 42 calendar cells with `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, and `End`.
- **Synced reminders:** Click any day to add a personal reminder (synced via `chrome.storage.sync`). Days with reminders show an indicator dot, and today's count appears on the top date chip.
- **Date Converter:** Expand **تبدیل تاریخ شمسی ↔ میلادی** to convert dates with strict leap-year validation (Esfand 30 / Feb 29).

---

## 5. Surface Material Skins & Theme Palettes

Open **Settings → Appearance** to customize the look:

| Surface Skin | Description |
| --- | --- |
| **`classic`** | Default opaque, calm, balanced contrast |
| **`frosted`** | Soft frosted glass (`blur(18px–26px)`) with crisp readability |
| **`liquid`** | Apple-HIG inspired Liquid Glass with specular rim highlights & soft blur-materialize popovers |
| **`flat`** | Zero-shadow minimal surfaces with crisp borders |

- **Theme Palettes:** `default` (Warm Alabaster / Deep Obsidian), `midnight`, `nordic`, and `paper` — calibrated for both Light and Dark modes.
- **Accessibility fallbacks:** Automatically respects `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, and `prefers-reduced-motion: reduce`.
- **Zero-FOUC startup:** `public/theme-boot.js` synchronously restores theme, accent, skin, and palette before first paint with zero inline scripts.

---

## 6. Weather Forecast & Fuzzy City Search

- Click the weather chip in the topbar for a **5-day forecast**, apparent temperature, humidity, high, and low.
- Click **Change City (`تغییر شهر`)** to search **inline** inside the Weather popover without leaving it.
- Supports both Persian and English names with **Damerau-Levenshtein typo tolerance** for Iranian cities (e.g. `بندامام خمینی` suggests `بندر امام خمینی`).
- Cached locally for 30 minutes via `chrome.storage.local`; displays the exact failed retry timestamp when offline.

---

## 7. Pomodoro Focus Timer & Zen Mode

- Press `T` (or click the timer icon) to start a focus/break session. Running sessions update in place without losing keyboard focus and show progress in both the topbar chip and tab title.
- Plays a soft offline Web Audio chime at cycle completion (mute toggle included).
- Press `Z` (or click the focus-frame icon) to toggle **Zen Mode**, leaving only the clock and calm canvas.

---

## 8. Backup, Reset & Troubleshooting

- **JSON Export / Import:** Use **Settings → Data & Shortcuts** to export or restore backups (max 2 MB, strict URL validation; local wallpaper photos are excluded from JSON backups).
- **Split Resets:** **Reset Appearance** keeps your Quick Access sites, tasks, and notes; **Full Factory Reset** clears all data back to defaults.
- **Bookmarks or favicons missing?** Ensure TabNegar is loaded unpacked in `chrome://extensions` with `bookmarks` and `favicon` permissions enabled.
- **Inspecting or running tests locally:** Run `npm test` (58 Vitest unit tests) and `npm run typecheck` (`tsc --noEmit`).
