# TabNegar (تب‌نگار) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **TabNegar (تب‌نگار)**, an instant, minimal, native Persian RTL Chrome MV3 New Tab extension with a dual Jalali+Gregorian calendar (including offline verified 1404–1406 Iranian official holidays), Chrome bookmarks drawer, drag-and-drop quick access, unified search, tasks/notes panel, cached Open-Meteo weather, and controlled customization.

**Architecture:** Modular zero-runtime TypeScript + Modern CSS compiled by Vite into a single fast Chrome MV3 bundle (`dist/`). All overlays use native top-layer primitives (`popover="auto"` and `<dialog closedby="any">`) with CSS `@starting-style` + `transition-behavior: allow-discrete` and `data-instant` keyboard bypasses; user collections (`quickAccess`, `todos`) transparently shard across `chrome.storage.sync` chunks `<= 6500` UTF-8 bytes while heavy/ephemeral data (`notes`, compressed `wallpaper`, `weatherCache`) live in `chrome.storage.local` with a seamless non-extension preview fallback.

**Tech Stack:** TypeScript 5, Vite 6, Vitest 3, Vanilla DOM + Modern CSS (`light-dark()`, `@starting-style`, CSS logical properties), `@fontsource-variable/vazirmatn` (bundled local woff2), `@types/chrome`, Chrome Manifest V3.

**Spec:** [tabnegar-design.md](file:///C:/Users/MAZESTA/.gemini/antigravity/brain/d0cba19b-b2b5-479a-9e06-4ec41eb6e9bd/tabnegar-design.md)

## Global Constraints

- Project root: `C:\Users\MAZESTA\.gemini\antigravity\scratch\tabnegar-newtab` (`dist/` directly loadable as Chrome Unpacked Extension).
- Manifest V3 permissions strictly limited to `["bookmarks", "storage", "search", "favicon"]`; zero inline `<script>` tags (FOUC prevention via synchronous external `public/theme-boot.js`).
- Zero runtime dependencies (`dependencies: {}`); total JS bundle target `< 20 KB` gzipped / `< 50 KB` uncompressed as a single synchronous entry so first-press keyboard shortcuts run in `0ms`.
- Primary UI language `fa` with `dir="rtl"` and CSS logical properties (`inline-start`, `inline-end`, `margin-inline`, `padding-block`); bundled local `Vazirmatn` font with `tabular-nums` on clocks.
- Zero `innerHTML` with untrusted/user/bookmark/API strings; strict `http:`/`https:` URL validation everywhere.
- Motion discipline: zero page-load choreography, `0ms` (`data-instant`) on keyboard-triggered toggles, `150–220ms` `ease-out`/`--ease-drawer` on pointer triggers, `:active` press scale `0.97`, no `scale(0)`, hover effects gated by `@media (hover: hover) and (pointer: fine)`, full `prefers-reduced-motion` support, SVG icons only (no emoji UI icons).
- Never steal initial Chrome Omnibox focus on New Tab load.

## Review Focus

1. **Persian UTF-8 `chrome.storage.sync` quota overflow:** Saving 100 Persian todos (up to 200 chars each, ~46 KB UTF-8) or 60 quick-access items with long percent-encoded URLs must transparently shard across chunks `<= 6500` UTF-8 bytes, round-trip identically, and delete orphan tail chunks when the list shrinks. *(Pinned in Task 3)*
2. **Non-leap 30 Esfand & leap-year boundary dates:** Converting `1405/12/30` (non-leap) must return a clean validation error, while `1403/12/30` and `1408/12/30` (leap) must map accurately to `2025-03-20` and `2030-03-20`. *(Pinned in Task 2)*
3. **Malicious URLs & malformed backup JSON imports:** Submitting `javascript:alert(1)`, `data:text/html,...`, missing fields, or mismatched `schemaVersion` must be rejected with a clear Persian error without mutating existing data. *(Pinned in Task 3)*
4. **Persian keyboard layout active during global shortcuts:** Pressing physical `KeyC` (`ز`), `KeyB` (`ذ`), `KeyN` (`د`), `Comma` (`و`) while Persian IME is active outside form controls must trigger panels instantly (`0ms`), while typing inside `<input>`/`<textarea>` or holding `Ctrl`/`Alt`/`Meta` (except `Ctrl/Cmd+K`) must never hijack input. *(Pinned in Task 7)*
5. **Offline, timed-out, or malformed Open-Meteo responses:** Network failure, 6s timeout, HTTP 5xx, or bad JSON must never reject unhandled or blank the UI — stale cached readings stay visible or degrade cleanly to an offline state. *(Pinned in Task 6)*

---

## File Structure

```text
tabnegar-newtab/
├── docs/superpowers/specs/2026-12-30-tabnegar-design.md
├── docs/superpowers/plans/2026-12-30-tabnegar-plan.md
├── public/
│   ├── manifest.json             # Chrome MV3 manifest (newtab override, minimal perms)
│   ├── theme-boot.js             # <300B sync FOUC-prevention script (CSP-safe)
│   └── icons/                    # icon-16.png, icon-48.png, icon-128.png
├── index.html                    # RTL fa document shell, meta color-scheme, static landmarks
├── package.json                  # scripts: dev, build, typecheck, test
├── tsconfig.json                 # strict ES2022 + DOM + chrome types
├── vite.config.ts                # single-entry build -> dist/, Vitest config
├── src/
│   ├── main.ts                   # App composition & initialization
│   ├── core/
│   │   ├── types.ts              # All shared interfaces, defaults, starter quickAccess
│   │   ├── numerals.ts           # Persian/Latin numeral conversion & formatting
│   │   ├── sanitize.ts           # URL sanitizer & strict BackupPayload validator
│   │   ├── storage.ts            # Sharded sync + local storage engine + dev fallback
│   │   ├── chrome.ts             # Chrome bookmarks/search/favicon adapter + dev mocks
│   │   ├── store.ts              # Reactive pub/sub state manager syncing theme-boot mirror
│   │   ├── dom.ts                # Safe createElement / textContent / focus helpers
│   │   ├── icons.ts              # Crisp inline SVG icon factories (UI + weather)
│   │   └── toast.ts              # Accessible polite single-slot toast notification
│   ├── calendar/
│   │   ├── jalali.ts             # Pure algorithmic Jalali <-> Gregorian engine + month grid
│   │   ├── iran-events.ts        # Fixed solar events + verified 1404–1406 lunar holidays
│   │   └── calendar-ui.ts        # Origin-aware dual calendar popover + date converter
│   ├── features/
│   │   ├── clock.ts              # Precision clock (12h/24h, seconds) + time greeting
│   │   ├── search.ts             # Unified search (local quickAccess + bookmarks + web)
│   │   ├── quick-access.ts       # Grid, _favicon + monogram, DnD + Add/Edit modal
│   │   ├── weather.ts            # Open-Meteo client, 30m cache, chip + detail popover
│   │   ├── bookmarks.ts          # Read-only Chrome bookmarks <dialog> drawer + Pin
│   │   ├── notes.ts              # Dual-tab Tasks checklist + auto-save Scratchpad drawer
│   │   ├── settings.ts           # Live Settings drawer, wallpaper compression, backup/reset
│   │   └── shortcuts.ts          # Keyboard-layout-independent global shortcuts (0ms)
│   └── styles/
│       ├── tokens.css            # light-dark() palette, 5 accents, gradients, easing, type scale
│       ├── base.css              # Reset, Vazirmatn import, focus rings, reduced motion
│       ├── layout.css            # Resting 100dvh grid, top bar, center stage, wallpaper scrim
│       ├── components.css        # Chips, clock, search dropdown, quick-access tiles, forms
│       └── overlays.css          # Popovers, RTL slide-over <dialog> drawers, calendar, toast
└── tests/
    ├── numerals.test.ts
    ├── calendar.test.ts
    ├── storage.test.ts
    ├── search.test.ts
    ├── weather.test.ts
    └── shortcuts.test.ts
```

---

### Task 1: Project Scaffolding, Chrome MV3 Manifest, Theme Boot & Numerals

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `public/manifest.json`, `public/theme-boot.js`, `public/icons/icon-16.png`, `public/icons/icon-48.png`, `public/icons/icon-128.png`
- Create: `docs/superpowers/specs/2026-12-30-tabnegar-design.md`, `docs/superpowers/plans/2026-12-30-tabnegar-plan.md`
- Create: `src/core/types.ts`, `src/core/numerals.ts`
- Test: `tests/numerals.test.ts`

**Interfaces:**
- Produces (`src/core/types.ts`): `ThemeMode`, `AccentId`, `BackgroundKind`, `GradientPreset`, `NumeralSystem`, `CalendarViewMode`, `CityLocation`, `Settings`, `QuickAccessItem`, `TodoItem`, `WeatherCache`, `BackupPayload`, `DEFAULT_SETTINGS`, `DEFAULT_QUICK_ACCESS`, `DEFAULT_CITY`.
- Produces (`src/core/numerals.ts`): `formatDigits(value: string | number, system: NumeralSystem): string`, `toLatinDigits(value: string): string`, `pad2(n: number): string`.

- [ ] **Step 1: Initialize project workspace and install devDependencies**
  Create `C:\Users\MAZESTA\.gemini\antigravity\scratch\tabnegar-newtab`, initialize git repo, write `package.json` (`dependencies: {}`, `devDependencies`: `typescript`, `vite`, `vitest`, `@types/chrome`, `@fontsource-variable/vazirmatn`), `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`), and `vite.config.ts` (single-bundle output, `base: './'`, Vitest node/jsdom setup). Run `npm install`.
- [ ] **Step 2: Create Chrome MV3 manifest, CSP-safe `theme-boot.js`, PNG extension icons, and RTL `index.html`**
  - `public/manifest.json`: `manifest_version: 3`, `name: "تب‌نگار — TabNegar"`, `chrome_url_overrides: { newtab: "index.html" }`, `permissions: ["bookmarks", "storage", "search", "favicon"]`, icons `16/48/128`.
  - `public/theme-boot.js`: synchronous IIFE wrapped in `try/catch` reading `localStorage.getItem('tabnegar:theme')` and `localStorage.getItem('tabnegar:accent')`, updating `<meta name="color-scheme">` (`light` / `dark` / `light dark`) and `document.documentElement.dataset.accent`.
  - Generate crisp minimal geometric brand PNG icons (`16`, `48`, `128`px) into `public/icons/`.
  - `index.html`: `<html lang="fa" dir="rtl">`, `<meta name="color-scheme" content="light dark">`, `<script src="./theme-boot.js"></script>`, `<div id="app"></div>`, `<script type="module" src="/src/main.ts"></script>`.
  - Copy approved spec and plan into `docs/superpowers/`.
- [ ] **Step 3: Write failing test `tests/numerals.test.ts`**
  Assert `formatDigits('19:24', 'fa') === '۱۹:۲۴'`, `formatDigits(1405, 'fa') === '۱۴۰۵'`, `formatDigits('۱۹:۲۴', 'en') === '19:24'`, `toLatinDigits('۱۴۰۵/۱۰/۰۹') === '1405/10/09'` (handling both Persian `۰-۹` and Arabic-Indic `٠-٩`), and `pad2(5) === '05'`.
- [ ] **Step 4: Run test to verify failure**
  Run: `npx vitest run tests/numerals.test.ts` → Expected: FAIL (module not found).
- [ ] **Step 5: Implement `src/core/types.ts` and `src/core/numerals.ts`**
  Define exact spec schemas, defaults (Tehran `35.6892, 51.3890`, `cobalt`, `system`, 6 starter sites), and numeral converters.
- [ ] **Step 6: Verify tests, typecheck & commit**
  Run: `npx vitest run tests/numerals.test.ts && npx tsc --noEmit` → Expected: PASS. Commit scaffold + core types/numerals.

---

### Task 2: Jalali Calendar Engine & Verified 1404–1406 Iranian Official Events

**Files:**
- Create: `src/calendar/jalali.ts`
- Create: `src/calendar/iran-events.ts`
- Test: `tests/calendar.test.ts`

**Interfaces:**
- Consumes: `NumeralSystem`, `formatDigits` from Task 1.
- Produces (`src/calendar/jalali.ts`):
  - `JalaliDate` (`{ jy, jm, jd }`), `GregorianDate` (`{ gy, gm, gd }`)
  - `toJalali(gy: number, gm: number, gd: number): JalaliDate`
  - `toGregorian(jy: number, jm: number, jd: number): GregorianDate`
  - `isJalaliLeapYear(jy: number): boolean`, `jalaliMonthLength(jy: number, jm: number): number`, `isValidJalaliDate(jy: number, jm: number, jd: number): boolean`, `isValidGregorianDate(gy: number, gm: number, gd: number): boolean`
  - `getPersianWeekdayIndex(date: Date): number` (`0 = شنبه` .. `6 = جمعه`)
  - `PERSIAN_MONTHS`, `PERSIAN_WEEKDAYS_LONG`, `PERSIAN_WEEKDAYS_SHORT`, `GREGORIAN_MONTHS_SHORT`, `GREGORIAN_MONTHS_LONG`
  - `buildJalaliMonthGrid(jy: number, jm: number): CalendarCell[]` (42-cell 6×7 Saturday-start grid)
  - `buildGregorianMonthGrid(gy: number, gm: number): CalendarCell[]` (42-cell 6×7 Monday-start grid)
- Produces (`src/calendar/iran-events.ts`):
  - `IranEvent` (`{ title: string; holiday: boolean; kind: 'solar' | 'lunar' | 'cultural' }`)
  - `LUNAR_COVERAGE_YEARS = { min: 1404, max: 1406 }`
  - `isLunarYearCovered(jy: number): boolean`
  - `getIranEvents(jy: number, jm: number, jd: number): IranEvent[]`
  - `isOfficialHoliday(jy: number, jm: number, jd: number, weekdayIndex: number): boolean`

- [ ] **Step 1: Write failing tests in `tests/calendar.test.ts`**
  Include assertions for:
  - Known conversions: `2026-12-30 <-> 1405/10/09` (Wednesday? Check exact weekday of 2026-12-30: `new Date(2026, 11, 30).getDay() === 3` = Wednesday `چهارشنبه`), `2025-03-20 <-> 1403/12/30` (leap), `2025-03-21 <-> 1404/01/01`, `2026-03-20 <-> 1404/12/29`, `2026-03-21 <-> 1405/01/01`, `2030-03-20 <-> 1408/12/30` (leap).
  - **Review Focus #2:** `isValidJalaliDate(1405, 12, 30) === false`, `isValidJalaliDate(1403, 12, 30) === true`, `isValidJalaliDate(1408, 12, 30) === true`, `isValidGregorianDate(2026, 2, 29) === false`, `isValidGregorianDate(2028, 2, 29) === true`.
  - Full 50-year daily round-trip (`1995-01-01` to `2045-12-31`: `toGregorian(toJalali(d)) === d` for every single day!).
  - Month grid length = 42, Saturday start in Jalali grid, Monday start in Gregorian grid.
  - Verified official Iranian holidays for 1404 (e.g., `1404/01/11` Eid Fitr, `1404/04/15` Ashura, `1404/10/13` Imam Ali), 1405 (`1405/03/06` Eid Adha, `1405/04/04` Ashura, `1405/10/02` Imam Ali, `1405/10/16` Mab'ath, `1405/12/19` Eid Fitr), 1406 (`1406/01/14` Imam Sadegh, `1406/03/25` Ashura, `1406/09/21` Imam Ali, `1406/12/08` Eid Fitr), fixed solar holidays in 1409 (`1409/01/01`, `1409/11/22`), and `isLunarYearCovered(1406) === true`, `isLunarYearCovered(1407) === false`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/calendar.test.ts` → Expected: FAIL.
- [ ] **Step 3: Implement `src/calendar/jalali.ts` and `src/calendar/iran-events.ts`**
  Use the verified Jalaali/Borkowski astronomical break-year algorithm (`jalaali-js` mathematical equations, zero dependency, ~55 lines) and verified 1404–1406 Iranian official lunar holiday tables + fixed solar official holidays & major Persian cultural occasions (Nowruz, Yalda, Mehregan, Tirgan, Sepandarmazgan, Chaharshanbe Suri note).
- [ ] **Step 4: Run tests and commit**
  Run: `npx vitest run tests/calendar.test.ts && npx tsc --noEmit` → Expected: PASS. Commit.

---

### Task 3: Sanitization, Chunked Dual Storage, Chrome Adapter & State Store

**Files:**
- Create: `src/core/sanitize.ts`
- Create: `src/core/storage.ts`
- Create: `src/core/chrome.ts`
- Create: `src/core/store.ts`
- Test: `tests/storage.test.ts`

**Interfaces:**
- Consumes: `src/core/types.ts` (Task 1).
- Produces (`src/core/sanitize.ts`):
  - `sanitizeUrl(raw: string): string | null` (auto-prepends `https://` if no scheme; allows only `http:` and `https:`; returns `null` for `javascript:`, `data:`, `file:`, empty/invalid).
  - `looksLikeUrl(input: string): boolean` (detects explicit `http(s)://...` or bare domain like `github.com/user` without spaces).
  - `validateBackupPayload(raw: unknown): { ok: true; data: BackupPayload } | { ok: false; error: string }`.
- Produces (`src/core/storage.ts`):
  - `SYNC_CHUNK_MAX_BYTES = 6500`
  - `packShardedCollection<T>(prefix: string, items: T[], maxChunkBytes?: number): Record<string, unknown>`
  - `unpackShardedCollection<T>(prefix: string, raw: Record<string, unknown>): T[] | null`
  - `StorageService`: `loadAll()`, `saveSettings(s)`, `saveQuickAccess(items)`, `saveTodos(items)`, `saveNotes(text)`, `saveWallpaper(dataUrl | null)`, `saveWeatherCache(cache | null)`, `clearAppearance()`, `clearAll()`, `syncThemeMirror(theme, accent)`.
- Produces (`src/core/chrome.ts`):
  - `BookmarkNode` (`{ id, title, url?, children?, folderPath? }`)
  - `isExtensionEnv(): boolean`
  - `getBookmarksTree(): Promise<BookmarkNode[]>`
  - `flattenBookmarks(nodes: BookmarkNode[]): Array<{ id: string; title: string; url: string; folderPath: string }>`
  - `searchWeb(query: string, newTab?: boolean): void`
  - `getFaviconUrl(pageUrl: string, size?: number): string | null`
- Produces (`src/core/store.ts`):
  - `AppState` (`settings`, `quickAccess`, `todos`, `notes`, `wallpaper`, `weatherCache`)
  - `createStore(storage: StorageService)` returning `{ getState, subscribe, init, updateSettings, setQuickAccess, setTodos, setNotes, setWallpaper, setWeatherCache, exportBackup, importBackup, resetAppearance, resetAll }`.

- [ ] **Step 1: Write failing tests in `tests/storage.test.ts`**
  Include assertions for:
  - **Review Focus #1:** Sharding 100 Persian `TodoItem`s (each 200 Persian chars = ~400 UTF-8 bytes) and 60 `QuickAccessItem`s with long percent-encoded URLs produces chunks strictly `<= 6500` UTF-8 bytes per key (measured via `TextEncoder`), round-trips identically, and shrinking from 100 items to 2 removes orphan `todos:1..N` keys from the underlying storage mock!
  - **Review Focus #3:** `sanitizeUrl('javascript:alert(1)') === null`, `sanitizeUrl('data:text/html,<h1>x</h1>') === null`, `sanitizeUrl('github.com') === 'https://github.com/'`, `sanitizeUrl('https://example.com/path?a=1') === 'https://example.com/path?a=1'`.
  - **Review Focus #3:** `validateBackupPayload` rejects invalid JSON shapes, wrong `app`/`schemaVersion`, out-of-range `quickAccessColumns`, and strips/rejects `javascript:` URLs in `quickAccess`, returning Persian error strings without mutating store state.
  - `resetAppearance` restores `settings` + clears `wallpaper` & `weatherCache` while preserving `quickAccess`, `todos`, and `notes`; `resetAll` clears everything and restores `DEFAULT_QUICK_ACCESS`.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/storage.test.ts` → Expected: FAIL.
- [ ] **Step 3: Implement `sanitize.ts`, `storage.ts`, `chrome.ts`, and `store.ts`**
  Keep storage adapters injectable (`StorageAreaLike`) so Vitest tests run directly against an in-memory mock enforcing the real Chrome 8,192-byte per-item quota!
- [ ] **Step 4: Run tests and commit**
  Run: `npx vitest run tests/storage.test.ts && npx tsc --noEmit` → Expected: PASS. Commit.

---

### Task 4: Visual Tokens, RTL CSS Architecture, Safe DOM, Icons & Toast

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/layout.css`, `src/styles/components.css`, `src/styles/overlays.css`
- Create: `src/core/dom.ts`, `src/core/icons.ts`, `src/core/toast.ts`

**Interfaces:**
- Produces (`src/core/dom.ts`): `el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: ElAttrs, ...children: DomChild[]): HTMLElementTagNameMap[K]`, `clear(node: Element): void`, `enableDialogBackdropFallback(dialog: HTMLDialogElement): void`, `applyInstantMode(el: HTMLElement, instant: boolean): void`.
- Produces (`src/core/icons.ts`): `icon(name: IconName, size?: number): SVGSVGElement` (crisp 1.75px stroke Lucide-style SVGs with `aria-hidden="true"`, including weather WMO icons).
- Produces (`src/core/toast.ts`): `showToast(message: string, variant?: 'default' | 'error'): void`.

- [ ] **Step 1: Read `impeccable/reference/craft-floor.md` before authoring any UI/CSS code**
  Follow `impeccable` skill Step 3 (mandatory before first UI edit!).
- [ ] **Step 2: Implement `src/styles/tokens.css` and `src/styles/base.css`**
  - Import `@fontsource-variable/vazirmatn`.
  - Define `:root { color-scheme: light dark; }` + `:root:has(> head > meta[name="color-scheme"][content="dark"])` and `light` mapping per Modern Web Guidance.
  - Define Warm Alabaster (`#F8F7F4`) / Deep Obsidian (`#0F1115`) tokens via `light-dark()`, all 5 accent palettes (`cobalt`, `slate`, `emerald`, `amber`, `rose`), 4 quiet gradient presets (`mist`, `sand`, `dusk`, `pine`), `--ease-out`, `--ease-drawer`, fixed `rem` scale, `:focus-visible` ring, and `@media (prefers-reduced-motion: reduce)`.
- [ ] **Step 3: Implement `layout.css`, `components.css`, and `overlays.css`**
  - 100% CSS logical properties (`inset-inline-start`, `inset-inline-end`, `padding-inline`, `margin-block`).
  - Adaptive wallpaper layer (`#wallpaper-layer` + `#wallpaper-scrim` + `[data-has-wallpaper="true"]` contrast-safe surfaces).
  - Top-layer `@starting-style` + `transition-behavior: allow-discrete` + `overlay` transitions for `[popover]` (calendar & weather) and slide-over `<dialog>` drawers (sliding from `inline-end` = left edge in RTL, `220ms` enter / `160ms` exit), bypassed cleanly when `[data-instant]` is set.
  - Press state `:active { transform: scale(0.97); }`, hover states wrapped in `@media (hover: hover) and (pointer: fine)`.
- [ ] **Step 4: Implement `dom.ts`, `icons.ts`, and `toast.ts`**
  Ensure zero `innerHTML` for untrusted data (SVG icons built strictly from static constant path arrays via `document.createElementNS`), accessible `role="status"` live toast.
- [ ] **Step 5: Verify TypeScript compiles cleanly & commit**
  Run: `npx tsc --noEmit` → Expected: PASS. Commit.

---

### Task 5: Resting Screen — Clock/Greeting, Unified Search & Quick Access Grid

**Files:**
- Create: `src/features/clock.ts`
- Create: `src/features/search.ts`
- Create: `src/features/quick-access.ts`
- Test: `tests/search.test.ts`

**Interfaces:**
- Consumes: `store` (Task 3), `numerals` (Task 1), `chrome` & `sanitize` (Task 3), `dom`, `icons`, `toast` (Task 4).
- Produces:
  - `src/features/clock.ts`: `getPersianGreeting(hour: number, userName: string): string`, `mountClock(container: HTMLElement, store: Store): { destroy(): void }`.
  - `src/features/search.ts`: `SearchMatch`, `filterLocalMatches(query: string, quickAccess: QuickAccessItem[], bookmarks: FlatBookmark[], limit?: number): SearchMatch[]`, `mountSearch(container: HTMLElement, store: Store, getBookmarks: () => FlatBookmark[]): { focus(): void; clearOrClose(): boolean }`.
  - `src/features/quick-access.ts`: `mountQuickAccess(container: HTMLElement, store: Store): { openAddModal(): void; pinBookmark(title: string, url: string): boolean }`.

- [ ] **Step 1: Write failing tests in `tests/search.test.ts`**
  Assert:
  - `filterLocalMatches` prioritizes Quick Access matches over bookmarks, matches case-insensitively on title and hostname, normalizes Arabic/Persian `ي`/`ك` to `ی`/`ک` so Persian search never misses characters, deduplicates identical URLs, and caps at `limit` (default 6).
  - `looksLikeUrl('github.com') === true`, `looksLikeUrl('https://example.com') === true`, `looksLikeUrl('تقویم ۱۴۰۵') === false`, `looksLikeUrl('hello world') === false`.
  - `getPersianGreeting` maps hours `5..11` → `صبح بخیر`, `12..15` → `ظهر بخیر`, `16..19` → `عصر بخیر`, `20..4` → `شب بخیر`, appending `، <userName>` only when trimmed name is non-empty.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/search.test.ts` → Expected: FAIL.
- [ ] **Step 3: Implement `clock.ts`, `search.ts`, and `quick-access.ts`**
  - `clock.ts`: isolated `dir="ltr"` clock display, aligned minute/second timer, pauses when `document.hidden` and refreshes immediately on `visibilitychange`.
  - `search.ts`: combobox accessibility (`role="combobox"`, `aria-expanded`, `aria-activedescendant`), keyboard `ArrowDown`/`ArrowUp`/`Enter`/`Ctrl+Enter`/`Esc`, web search via `searchWeb()`, direct URL navigation when `looksLikeUrl`.
  - `quick-access.ts`: responsive grid honoring `settings.quickAccessColumns`, `_favicon` `<img>` with clean hashed pastel monogram fallback on `onerror`, HTML5 drag-and-drop reorder with visual drop indicator, hover/focus `⋮` trigger + right-click context trigger opening `<dialog closedby="any">` Edit/Add modal (including keyboard move-right / move-left buttons for WCAG Dragging Movements compliance!).
- [ ] **Step 4: Run tests and commit**
  Run: `npx vitest run tests/search.test.ts && npx tsc --noEmit` → Expected: PASS. Commit.

---

### Task 6: Dual Calendar Popover & Open-Meteo Weather Widget

**Files:**
- Create: `src/calendar/calendar-ui.ts`
- Create: `src/features/weather.ts`
- Test: `tests/weather.test.ts`

**Interfaces:**
- Consumes: `jalali.ts`, `iran-events.ts` (Task 2), `store` (Task 3), `dom`, `icons`, `toast` (Task 4), `numerals` (Task 1).
- Produces:
  - `src/calendar/calendar-ui.ts`: `mountCalendar(triggerBtn: HTMLButtonElement, popoverEl: HTMLElement, store: Store): { toggle(instant?: boolean): void; close(instant?: boolean): void; isOpen(): boolean }`.
  - `src/features/weather.ts`: `WEATHER_TTL_MS = 30 * 60 * 1000`, `mapWmoCode(code: number, isDay: boolean): { label: string; icon: WeatherIconName }`, `fetchWeather(city: CityLocation, fetchImpl?: typeof fetch): Promise<WeatherCache>`, `searchCities(query: string, fetchImpl?: typeof fetch): Promise<CityLocation[]>`, `mountWeather(triggerBtn: HTMLButtonElement, popoverEl: HTMLElement, store: Store, onOpenSettingsCity: () => void): { refresh(): Promise<void> }`.

- [ ] **Step 1: Write failing tests in `tests/weather.test.ts`**
  Include assertions for:
  - `mapWmoCode(0, true)` → `{ label: 'آفتابی', icon: 'sun' }`, `mapWmoCode(0, false)` → `{ label: 'صاف', icon: 'moon' }`, rain/snow/fog/storm codes.
  - `fetchWeather` parses valid Open-Meteo payload into `WeatherCache`.
  - **Review Focus #5:** `fetchWeather` rejects cleanly on HTTP 500, malformed JSON, or network error without throwing unhandled exceptions, and respects `AbortController` timeout; `searchCities` returns empty array on short query (`< 2` chars) and normalizes Open-Meteo geocoding results cleanly.
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/weather.test.ts` → Expected: FAIL.
- [ ] **Step 3: Implement `src/calendar/calendar-ui.ts` and `src/features/weather.ts`**
  - `calendar-ui.ts`: renders dual date chip (`سه‌شنبه ۹ دی ۱۴۰۵ · Dec 30`), `popover="auto"` dual calendar with `شمسی | میلادی` toggle, month prev/next, Today button, dual-number day buttons, holiday crimson + event dots, selected-day details + Copy Date button, collapsible Jalali ↔ Gregorian Date Converter (validating leap/non-leap dates via `isValidJalaliDate`/`isValidGregorianDate`), and honest coverage note when viewing years outside 1404–1406.
  - `weather.ts`: instant render from `store.getState().weatherCache`, silent background refresh only if cache missing, city changed, or older than 30 min; compact details popover (feels-like, min/max, humidity, last updated time, Refresh button, "تغییر شهر" link to Settings).
- [ ] **Step 4: Run tests and commit**
  Run: `npx vitest run tests/weather.test.ts && npx tsc --noEmit` → Expected: PASS. Commit.

---

### Task 7: Drawers (Bookmarks, Tasks/Notes, Settings), Global Shortcuts & App Wiring

**Files:**
- Create: `src/features/bookmarks.ts`
- Create: `src/features/notes.ts`
- Create: `src/features/settings.ts`
- Create: `src/features/shortcuts.ts`
- Create: `src/main.ts`
- Test: `tests/shortcuts.test.ts`

**Interfaces:**
- Consumes: all core/calendar/feature modules from Tasks 1–6.
- Produces:
  - `src/features/bookmarks.ts`: `mountBookmarksDrawer(dialog: HTMLDialogElement, trigger: HTMLButtonElement, store: Store, onPin: (title: string, url: string) => boolean): { open(instant?: boolean): void; close(instant?: boolean): void; getFlatBookmarks(): FlatBookmark[] }`.
  - `src/features/notes.ts`: `mountNotesDrawer(dialog: HTMLDialogElement, trigger: HTMLButtonElement, store: Store): { open(instant?: boolean): void; close(instant?: boolean): void }`.
  - `src/features/settings.ts`: `mountSettingsDrawer(dialog: HTMLDialogElement, trigger: HTMLButtonElement, store: Store, onWeatherCityChanged: () => void): { open(instant?: boolean, focusSection?: 'city'): void; close(instant?: boolean): void }`.
  - `src/features/shortcuts.ts`: `resolveShortcutAction(event: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>): ShortcutAction | null`, `bindGlobalShortcuts(handlers: ShortcutHandlers): () => void`.

- [ ] **Step 1: Write failing tests in `tests/shortcuts.test.ts`**
  Include assertions for **Review Focus #4**:
  - Physical codes with Persian IME characters: `{ code: 'KeyC', key: 'ز' }` → `'calendar'`, `{ code: 'KeyB', key: 'ذ' }` → `'bookmarks'`, `{ code: 'KeyN', key: 'د' }` → `'notes'`, `{ code: 'Comma', key: 'و' }` → `'settings'`, `{ code: 'Slash', key: '/' }` → `'search'`, `{ code: 'KeyK', key: 'ن', ctrlKey: true }` → `'search'`, `{ code: 'KeyK', key: 'k', metaKey: true }` → `'search'`, `{ code: 'Escape', key: 'Escape' }` → `'escape'`.
  - Ignored inside `<input>`, `<textarea>`, `<select>`, or `contentEditable` (except `Escape` and `Ctrl/Cmd+K`).
  - Ignored when `ctrlKey`/`metaKey`/`altKey` is held on single-key shortcuts (`Ctrl+C` must NEVER open calendar!).
- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/shortcuts.test.ts` → Expected: FAIL.
- [ ] **Step 3: Implement `bookmarks.ts`, `notes.ts`, `settings.ts`, `shortcuts.ts`, and `src/main.ts`**
  - `bookmarks.ts`: read-only collapsible folder tree, live search with folder breadcrumbs, Pin button showing pinned checkmark when URL is already in Quick Access, clear empty states.
  - `notes.ts`: segmented tabs («کارها» + active badge count | «یادداشت»), accessible checklist + clear completed, debounced (250ms) auto-saving scratchpad with word/char counter & saved indicator.
  - `settings.ts`: live appearance controls (theme 3-state segmented control, 5 accent swatches, background solid / 4 gradient presets / local image upload with `<canvas>` max-1920px WebP/JPEG compression + dim & blur sliders), display toggles & clock/numeral/columns/name inputs, Open-Meteo city search picker, Export/Import JSON with strict validation & toast feedback, separate «بازنشانی تنظیمات ظاهری» and two-step «پاک‌سازی کامل همه داده‌ها», plus compact shortcut cheat-sheet.
  - `src/main.ts`: initialize store, apply theme/accent/background/visibility classes synchronously, mount all features, wire cross-module hooks (bookmarks → unified search, pin → quickAccess, city change → weather refresh, global shortcuts → instant `0ms` toggle), and ensure zero unhandled errors.
- [ ] **Step 4: Run full test suite, typecheck & production build**
  Run: `npx vitest run && npx tsc --noEmit && npm run build` → Expected: ALL PASS, `dist/` built cleanly with `manifest.json`, `theme-boot.js`, `index.html`, local `Vazirmatn` woff2, and total JS `< 20 KB` gzipped / `< 50 KB` uncompressed. Commit.

---

### Task 8: Visual, Interactive & Craft Verification + Impeccable Documentation

**Files:**
- Create: `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` (via `impeccable` documentation pass)
- Modify: any visual/interaction fixes surfaced by live inspection

- [ ] **Step 1: Verify bundle metrics & MV3 manifest integrity**
  Inspect `dist/` files, verify JS gzip & uncompressed size, verify zero inline scripts in `dist/index.html`, verify local font assets exist in `dist/assets/`.
- [ ] **Step 2: Live rendered browser verification (Desktop `1440×900` + Mobile `390×844`)**
  Serve `dist/` locally via Vite preview and inspect rendered states:
  - Light mode (Warm Alabaster) & Dark mode (Deep Obsidian) resting viewport (zero vertical overflow on desktop, clean RTL alignment, tabular clock digits, crisp SVG icons).
  - Calendar popover open (Jalali view + Gregorian view + Date Converter + holiday highlight).
  - Bookmarks drawer open (folder tree + search + Pin to Quick Access).
  - Tasks & Notes drawer open (add/check todo + scratchpad).
  - Settings drawer open (accent switch, gradient preset, wallpaper dim/blur preview, Export/Reset controls).
  - Unified search dropdown with keyboard navigation & Quick Access Add/Edit modal.
- [ ] **Step 3: Fix any surfaced visual/a11y/RTL defects in one clean batch & re-verify**
  Re-run `npx vitest run && npx tsc --noEmit && npm run build` after any edits.
- [ ] **Step 4: Complete Impeccable review & write `PRODUCT.md` + `DESIGN.md`**
  Ensure every shipping file meets the craft floor, document the resolved design system cleanly, and commit the final verified build.
