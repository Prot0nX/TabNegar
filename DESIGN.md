# TabNegar (تب‌نگار) — Design System (`DESIGN.md`)

## Visual Direction
- **Surface Mode:** Operate (precision, restraint, earned familiarity).
- **Aesthetic World:** Warm Alabaster Light (`#F8F7F4`) / Deep Obsidian Dark (`#0F1115`), following OS color scheme by default (`<meta name="color-scheme" content="light dark">` + CSS `light-dark()`).
- **Writing System & Direction:** Native Persian (`lang="fa"`, `dir="rtl"`), built strictly with CSS logical properties (`inline-start`, `inline-end`, `margin-inline`, `padding-block`).

## Color Tokens (`src/styles/tokens.css`)
- **Canvas:** `--bg-canvas: light-dark(#f8f7f4, #0f1115)`
- **Surface:** `--bg-surface: light-dark(#ffffff, #171a21)`
- **Elevated:** `--bg-elevated: light-dark(#ffffff, #1b1f28)`
- **Subtle:** `--bg-subtle: light-dark(#f0eee9, #1f242e)`
- **Borders:** `--border-subtle` (8% ink), `--border-strong` (16% ink)
- **Ink:** `--ink-primary: light-dark(#18181b, #f4f4f5)`, `--ink-secondary: light-dark(#52525b, #a1a1aa)`, `--ink-muted: light-dark(#6b6b76, #878e9c)`, `--ink-holiday: light-dark(#c81e3a, #f87171)`
- **Curated Accents (`data-accent`):**
  - `cobalt` (Default): `#0d6e8a` / `#4cc3e0`
  - `slate`: `#27272a` / `#e4e4e7`
  - `emerald`: `#0f766e` / `#2dd4bf`
  - `amber`: `#b45309` / `#f59e0b`
  - `rose`: `#be123c` / `#fb7185`
- **Theme Color Palettes (`data-palette`):** `default` (Alabaster / Obsidian), `midnight` (Cool Indigo Light / Deep Navy Dark), `nordic` (Glacial Light / Fjord Dark), `paper` (Warm Parchment / Warm Espresso) — mirrored in `public/theme-boot.js` for zero-FOUC first paint.
- **Apple-HIG Surface Material Skins (`data-skin`):**
  - `classic` (default opaque), `frosted` (`blur(18px) saturate(160%)` stage / `blur(26px) saturate(175%)` overlays), `liquid` (`blur(24px) saturate(195%)` specular rim + blur-materialize popovers), `flat` (zero-shadow crisp borders).
  - Automatic ambient depth mesh on solid backgrounds for glass skins, opaque inner panel controls (no glass-on-glass), and mandatory `@media (prefers-reduced-transparency: reduce)` & `@media (prefers-contrast: more)` fallbacks.
- **Quick Access Grid (`4..12` columns):** Expands `.stage` smoothly up to `min(1140px, 94vw)` with `44px` compact icon wells when `quickAccessColumns >= 9` (`data-qa-wide="true"`), while `.search-wrap` remains centered at `560px` and narrow viewports collapse cleanly (`8 → 6 → 4 → 3` columns).

## Typography & Iconography
- **Font Family:** Local bundled `@fontsource-variable/vazirmatn` (`Vazirmatn Variable`, zero CDN requests).
- **Fixed `rem` Scale:** `0.75rem` (caption/micro cell), `0.8125rem` (meta), `0.875rem` (body/controls), `1rem` (search/headings), `1.125rem` (drawer titles), `clamp(3rem, 5.8vw, 4.25rem)` clock (`font-variant-numeric: tabular-nums`, `dir="ltr"` isolated).
- **Icons:** Inline Lucide-style SVGs (`1.75px` stroke, `currentColor`, `aria-hidden="true"`), zero emoji UI icons.

## Motion Grammar
- **Zero initial page-load choreography** (instant first paint).
- **Zero transition (`data-instant`)** on keyboard-triggered shortcuts (`C`, `B`, `N`, `,`, `Esc`).
- **Curves:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
- **Durations:** Press `:active` `scale(0.97)` in `120ms`; Popovers `160ms` in / `120ms` out from `scale(0.96)` (origin-aware); RTL `<dialog>` Drawers slide from `inline-end` (left edge in RTL) in `220ms` in / `160ms` out via `@starting-style`, `transition-behavior: allow-discrete`, and `overlay`.
- **Accessibility:** Hover effects gated by `@media (hover: hover) and (pointer: fine)`; `prefers-reduced-motion: reduce` removes transforms/slides and falls back to `100ms` fade.
- **Bespoke Micro-Animations (`src/styles/motion.css`, `src/features/weather-atmosphere.ts`):**
  - 3-state user control (`settings.motion`: `full` | `interactive` | `off`, default `full`) + automatic `animation-play-state: paused` on `document.hidden`.
  - Pure CSS GPU weather-synced layer (`#weather-atmosphere`, `contain: strict`, `transform`/`opacity` only, auto-disabled over photo wallpapers) + animated SVG weather icons (`sun`, `moon`, `cloud`, `fog`, `rain`, `snow`, `storm`) + temporary preview strip in Settings.
  - Clock changed-digit vertical blur shift (`190ms`) + soft colon breath, equal-column `translateX` sliding segmented pills (`180ms`), tactile SVG checkmark draw (`stroke-dashoffset`) + pin/copy morphs + refresh spin, Quick Access stationary-tile child-lift (`translateY(-2px)`), and pointer-only panel stagger (0ms on keyboard).
