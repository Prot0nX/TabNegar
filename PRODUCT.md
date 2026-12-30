# TabNegar (تب‌نگار) — Product Context

- **Product:** Minimal, instant, native Persian RTL Chrome New Tab Extension (Manifest V3).
- **Platform:** Web (Chromium / Google Chrome 130+ extension `chrome_url_overrides.newtab`).
- **Primary Mode:** Operate — opened 50–100+ times daily; speed, clarity, scanability, and restraint outrank decoration.
- **Core Capabilities:**
  - Dual Jalali (Shamsi) + Gregorian calendar popover with verified 1404–1406 Iranian official holidays, fixed solar holidays, cultural occasions, Jalali ↔ Gregorian date converter, midnight auto-refresh, and synced personal calendar events.
  - Unified search bar (Chrome default search via `chrome.search.query` + instant local Quick Access and Chrome Bookmarks matching + direct URL detection + safe zero-`eval` Spotlight calculator & Persian/English unit converter).
  - Drag-and-drop Quick Access grid with optional Spaces grouping (up to 4 spaces), Chrome local `_favicon` + colored monogram fallback, and keyboard-accessible Add/Edit/Reorder modal.
  - Minimal Pomodoro Focus Timer popover (`T`) synced across tabs with live topbar progress bar, tab title countdown, and Web Audio chime, plus one-click Zen Focus Mode (`Z`).
  - Read-only Chrome Bookmarks slide-over drawer (`chrome.bookmarks`) with collapsible folders, live search, and Pin to Quick Access.
  - Dual-tab Tasks checklist and auto-saving freeform Notes drawer (`pagehide` flush).
  - Local 5-day Weather forecast chip and anchored details popover via Open-Meteo (lazy-loaded Persian fuzzy city search, 30-minute `storage.local` cache, GPU weather-synced atmosphere & live SVG icons).
  - Controlled customization (System/Light/Dark, 5 accents, solid/gradient/local compressed wallpaper with dim & blur, display toggles, 12h/24h clock, Persian/Latin numerals, JSON Export/Import, split Appearance Reset vs Factory Reset).
- **Hard Constraints:** Zero runtime dependencies, local offline Vazirmatn font, minimal MV3 permissions (`bookmarks`, `storage`, `search`, `favicon`), strict CSP without inline scripts, never steal initial Chrome Omnibox focus, `0ms` keyboard-triggered overlays.
