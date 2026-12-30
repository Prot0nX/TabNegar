# TabNegar (تب‌نگار) — Product Context

- **Product:** Minimal, instant, native Persian RTL Chrome New Tab Extension (Manifest V3).
- **Platform:** Web (Chromium / Google Chrome 130+ extension `chrome_url_overrides.newtab`).
- **Primary Mode:** Operate — opened 50–100+ times daily; speed, clarity, scanability, and restraint outrank decoration.
- **Core Capabilities:**
  - Dual Jalali (Shamsi) + Gregorian calendar popover with verified 1404–1406 Iranian official holidays, fixed solar holidays, cultural occasions, and Jalali ↔ Gregorian date converter.
  - Unified search bar (Chrome default search via `chrome.search.query` + instant local Quick Access and Chrome Bookmarks matching + direct URL detection).
  - Drag-and-drop Quick Access grid with Chrome local `_favicon` + colored monogram fallback and keyboard-accessible Add/Edit/Reorder modal.
  - Read-only Chrome Bookmarks slide-over drawer (`chrome.bookmarks`) with collapsible folders, live search, and Pin to Quick Access.
  - Dual-tab Tasks checklist and auto-saving freeform Notes drawer.
  - Local Weather chip and details popover via Open-Meteo (manual city selection, 30-minute `storage.local` cache, offline fallback).
  - Controlled customization (System/Light/Dark, 5 accents, solid/gradient/local compressed wallpaper with dim & blur, display toggles, 12h/24h clock, Persian/Latin numerals, JSON Export/Import, split Appearance Reset vs Factory Reset).
- **Hard Constraints:** Zero runtime dependencies, local offline Vazirmatn font, minimal MV3 permissions (`bookmarks`, `storage`, `search`, `favicon`), strict CSP without inline scripts, never steal initial Chrome Omnibox focus, `0ms` keyboard-triggered overlays.
