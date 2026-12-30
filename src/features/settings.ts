import {
  applyInstantMode,
  attachSegmentedPill,
  bindTablistKeyboard,
  clear,
  clearInstantAfterFrame,
  el,
  enableDialogBackdropFallback,
} from '../core/dom';
import { icon } from '../core/icons';
import { formatDigits, pad2 } from '../core/numerals';
import { MAX_SPACES } from '../core/sanitize';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import {
  DEFAULT_SPACE_ID,
  type AccentId,
  type BackgroundKind,
  type CityLocation,
  type GradientPreset,
  type MotionMode,
  type NumeralSystem,
  type SurfaceSkin,
  type ThemeMode,
  type ThemePalette,
} from '../core/types';
import { searchCitiesWithSuggestions } from './weather';
import {
  WEATHER_PREVIEW_OPTIONS,
  type AtmosphereController,
} from './weather-atmosphere';

export interface SettingsController {
  open(instant?: boolean, focusSection?: 'city'): void;
  close(instant?: boolean): void;
  toggle(instant?: boolean): void;
  isOpen(): boolean;
}

const ACCENT_OPTIONS: Array<{ id: AccentId; label: string; color: string }> = [
  { id: 'cobalt', label: 'کبالتی فیروزه‌ای', color: '#0d6e8a' },
  { id: 'slate', label: 'ذغالی خنثی', color: '#3f3f46' },
  { id: 'emerald', label: 'زمردی آرام', color: '#0f766e' },
  { id: 'amber', label: 'کهربایی گرم', color: '#b45309' },
  { id: 'rose', label: 'اناری ملایم', color: '#be123c' },
];

const SKIN_OPTIONS: Array<{ id: SurfaceSkin; label: string; sub: string }> = [
  { id: 'classic', label: 'کلاسیک', sub: 'مات و متعادل' },
  { id: 'frosted', label: 'شیشه‌ای مات', sub: 'شیشه‌ای مات و نرم' },
  { id: 'liquid', label: 'شیشه مایع', sub: 'شفاف با لبه براق' },
  { id: 'flat', label: 'تخت مینیمال', sub: 'ساده و بدون سایه' },
];

const PALETTE_OPTIONS: Array<{
  id: ThemePalette;
  label: string;
  lightSwatch: string;
  darkSwatch: string;
}> = [
  { id: 'default', label: 'پیش‌فرض', lightSwatch: '#f8f7f4', darkSwatch: '#0f1115' },
  { id: 'midnight', label: 'سرمه‌ای نیمه‌شب', lightSwatch: '#eef2f9', darkSwatch: '#0b1220' },
  { id: 'nordic', label: 'یخی نوردیک', lightSwatch: '#f1f6f8', darkSwatch: '#111920' },
  { id: 'paper', label: 'کاغذی گرم', lightSwatch: '#f6f1e6', darkSwatch: '#181411' },
];

const GRADIENT_OPTIONS: Array<{ id: GradientPreset; label: string; preview: string }> = [
  { id: 'mist', label: 'مهتاب', preview: 'linear-gradient(135deg, rgba(13,110,138,.18), rgba(180,155,120,.16))' },
  { id: 'sand', label: 'شن‌زار', preview: 'linear-gradient(135deg, rgba(194,140,80,.22), rgba(13,110,138,.12))' },
  { id: 'dusk', label: 'شفق', preview: 'linear-gradient(135deg, rgba(59,91,152,.2), rgba(190,82,104,.16))' },
  { id: 'pine', label: 'جنگل', preview: 'linear-gradient(135deg, rgba(15,118,110,.2), rgba(120,140,110,.16))' },
];

async function compressWallpaperImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const maxDim = 1920;
    const largest = Math.max(bitmap.width, bitmap.height);
    const scale = largest > maxDim ? maxDim / largest : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(bitmap, 0, 0, width, height);

    const webp = canvas.toDataURL('image/webp', 0.82);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    bitmap.close();
  }
}

function makeSwitchRow(
  key: string,
  label: string,
  checked: boolean,
  onToggle: (next: boolean) => void
): HTMLElement {
  const sw = el('button', {
    className: 'switch',
    type: 'button',
    role: 'switch',
    dataset: { settingKey: key },
    attrs: { 'aria-checked': checked ? 'true' : 'false', 'aria-label': label },
    on: {
      click: () => {
        const isChecked = sw.getAttribute('aria-checked') === 'true';
        onToggle(!isChecked);
      },
    },
  });
  return el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: label }), sw);
}

type SettingsTab = 'appearance' | 'layout' | 'data';

const SETTINGS_TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'appearance', label: 'ظاهر' },
  { id: 'layout', label: 'چیدمان و ویجت‌ها' },
  { id: 'data', label: 'داده و میانبرها' },
];

export function mountSettingsDrawer(
  dialog: HTMLDialogElement,
  triggerBtn: HTMLButtonElement,
  store: Store,
  onWeatherCityChanged: () => void,
  atmosphere?: AtmosphereController
): SettingsController {
  enableDialogBackdropFallback(dialog);

  let activeTab: SettingsTab = 'appearance';
  let previewDisclosureOpen = false;
  let renderedStructureKey = '';
  let citySearchResults: CityLocation[] = [];
  let citySuggestedFromTypo = false;
  let citySearching = false;
  let cityError = '';
  let cityQueryText = '';
  let confirmResetMode: 'none' | 'appearance' | 'all' = 'none';
  let nameDebounce: number | undefined;
  let cityInputRef: HTMLInputElement | null = null;

  const body = el('div', { className: 'drawer-body' });
  const closeBtn = el(
    'button',
    {
      className: 'btn-icon',
      type: 'button',
      attrs: { 'aria-label': 'بستن تنظیمات' },
      on: { click: () => close(false) },
    },
    icon('x', 18)
  );

  const tabBtns = SETTINGS_TABS.map((t) =>
    el('button', {
      className: 'segmented-btn',
      type: 'button',
      role: 'tab',
      text: t.label,
      dataset: { settingsTab: t.id },
      attrs: { 'aria-selected': activeTab === t.id ? 'true' : 'false' },
      on: {
        click: () => {
          if (activeTab === t.id) return;
          activeTab = t.id;
          render(true);
        },
      },
    })
  );

  const tabsSeg = el(
    'div',
    { className: 'segmented', role: 'tablist', attrs: { 'aria-label': 'بخش‌های تنظیمات' } },
    ...tabBtns
  );
  bindTablistKeyboard(tabsSeg, (idx) => {
    const next = SETTINGS_TABS[idx];
    if (!next || next.id === activeTab) return;
    activeTab = next.id;
    render(true);
  });

  const tabsBar = el('div', { className: 'drawer-tabs' }, tabsSeg);

  dialog.append(
    el(
      'div',
      { className: 'drawer-header' },
      el('h2', { className: 'drawer-title', text: 'تنظیمات و شخصی‌سازی' }),
      closeBtn
    ),
    tabsBar,
    body
  );

  function syncTabBar(): void {
    const idx = Math.max(0, SETTINGS_TABS.findIndex((t) => t.id === activeTab));
    tabBtns.forEach((btn, i) => {
      btn.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    tabsSeg.querySelector('.segmented-pill')?.remove();
    attachSegmentedPill(tabsSeg, 'settings-main-tabs', SETTINGS_TABS.length, idx);
  }

  function computeStructureKey(): string {
    const { settings, wallpaper } = store.getState();
    return [
      activeTab,
      settings.background.kind,
      Boolean(wallpaper),
      settings.motion,
      settings.quickAccessSpaces.map((s) => `${s.id}:${s.name}`).join(','),
      settings.numerals,
      confirmResetMode,
      citySearchResults.length,
      citySearching,
      cityError,
      settings.weatherCity.name,
      settings.weatherCity.region ?? '',
    ].join('|');
  }

  function syncInPlace(): void {
    const { settings } = store.getState();
    const setPressed = (prefix: string, activeVal: string) => {
      body.querySelectorAll<HTMLElement>(`[data-setting-key^="${prefix}"]`).forEach((btn) => {
        btn.setAttribute(
          'aria-pressed',
          btn.dataset.settingKey === `${prefix}${activeVal}` ? 'true' : 'false'
        );
      });
    };
    const setSwitch = (key: string, val: boolean) => {
      const sw = body.querySelector<HTMLElement>(`[data-setting-key="${key}"]`);
      if (sw) sw.setAttribute('aria-checked', val ? 'true' : 'false');
    };

    setPressed('theme-', settings.theme);
    setPressed('skin-', settings.skin);
    setPressed('palette-', settings.palette);
    setPressed('accent-', settings.accent);
    setPressed('grad-', settings.background.gradient);
    setPressed('clock-', settings.clock24h ? '24' : '12');

    const themeSeg = body.querySelector<HTMLElement>('[data-seg="settings-theme"]');
    if (themeSeg) {
      const idx = ['system', 'light', 'dark'].indexOf(settings.theme);
      themeSeg.querySelector('.segmented-pill')?.remove();
      attachSegmentedPill(themeSeg, 'settings-theme', 3, Math.max(0, idx));
    }
    const clockSeg = body.querySelector<HTMLElement>('[data-seg="settings-clock"]');
    if (clockSeg) {
      clockSeg.querySelector('.segmented-pill')?.remove();
      attachSegmentedPill(clockSeg, 'settings-clock', 2, settings.clock24h ? 0 : 1);
    }

    setSwitch('sw-clock', settings.visibility.clock);
    setSwitch('sw-greeting', settings.visibility.greeting);
    setSwitch('sw-search', settings.visibility.search);
    setSwitch('sw-qa', settings.visibility.quickAccess);
    setSwitch('sw-weather', settings.visibility.weather);
    setSwitch('sw-timer', settings.visibility.timer);
    setSwitch('sw-seconds', settings.showSeconds);

    const colsInput = body.querySelector<HTMLInputElement>('[data-setting-key="slider-cols"]');
    if (colsInput) colsInput.value = String(settings.quickAccessColumns);
    const colsText = body.querySelector<HTMLElement>('[data-role="cols-val"]');
    if (colsText) {
      colsText.textContent = `${formatDigits(settings.quickAccessColumns, settings.numerals)} ستون`;
    }
  }

  function render(force = false): void {
    const nextStructure = computeStructureKey();
    syncTabBar();
    if (!force && renderedStructureKey === nextStructure && body.childElementCount > 0) {
      syncInPlace();
      return;
    }
    renderedStructureKey = nextStructure;

    const { settings, wallpaper } = store.getState();
    const { numerals } = settings;
    const activeEl = dialog.contains(document.activeElement)
      ? (document.activeElement as HTMLElement | null)
      : null;
    const activeSettingKey = activeEl?.dataset.settingKey;
    const activeId = activeEl?.id;
    const selStart =
      activeEl instanceof HTMLInputElement && (activeEl.type === 'text' || activeEl.type === 'search')
        ? activeEl.selectionStart
        : null;
    const selEnd =
      activeEl instanceof HTMLInputElement && (activeEl.type === 'text' || activeEl.type === 'search')
        ? activeEl.selectionEnd
        : null;

    clear(body);
    cityInputRef = null;

    // 1. Appearance section
    const themeOptions: Array<{ id: ThemeMode; label: string }> = [
      { id: 'system', label: 'سیستم' },
      { id: 'light', label: 'روشن' },
      { id: 'dark', label: 'تیره' },
    ];
    const themeSeg = el(
      'div',
      {
        className: 'segmented',
        role: 'group',
        dataset: { seg: 'settings-theme' },
        attrs: { 'aria-label': 'انتخاب تم' },
      },
      ...themeOptions.map((opt) =>
        el('button', {
          className: 'segmented-btn',
          type: 'button',
          text: opt.label,
          dataset: { settingKey: `theme-${opt.id}` },
          attrs: { 'aria-pressed': settings.theme === opt.id ? 'true' : 'false' },
          on: { click: () => void store.updateSettings({ theme: opt.id }) },
        })
      )
    );
    attachSegmentedPill(
      themeSeg,
      'settings-theme',
      themeOptions.length,
      Math.max(0, themeOptions.findIndex((o) => o.id === settings.theme))
    );

    const swatchRow = el(
      'div',
      { className: 'swatch-row', role: 'group', attrs: { 'aria-label': 'رنگ تأکید' } },
      ...ACCENT_OPTIONS.map((acc) => {
        const btn = el('button', {
          className: 'swatch-btn',
          type: 'button',
          title: acc.label,
          dataset: { settingKey: `accent-${acc.id}` },
          attrs: {
            'aria-label': acc.label,
            'aria-pressed': settings.accent === acc.id ? 'true' : 'false',
          },
          on: { click: () => void store.updateSettings({ accent: acc.id }) },
        });
        btn.style.background = acc.color;
        return btn;
      })
    );

    const bgKinds: Array<{ id: BackgroundKind; label: string }> = [
      { id: 'solid', label: 'ساده' },
      { id: 'gradient', label: 'گرادیان' },
      { id: 'image', label: 'تصویر' },
    ];
    const bgSeg = el(
      'div',
      { className: 'segmented', role: 'group', attrs: { 'aria-label': 'نوع پس‌زمینه' } },
      ...bgKinds.map((opt) =>
        el('button', {
          className: 'segmented-btn',
          type: 'button',
          text: opt.label,
          dataset: { settingKey: `bg-${opt.id}` },
          attrs: { 'aria-pressed': settings.background.kind === opt.id ? 'true' : 'false' },
          on: {
            click: () =>
              void store.updateSettings({
                background: { ...settings.background, kind: opt.id },
              }),
          },
        })
      )
    );
    attachSegmentedPill(
      bgSeg,
      'settings-bg',
      bgKinds.length,
      Math.max(0, bgKinds.findIndex((o) => o.id === settings.background.kind))
    );

    const motionOptions: Array<{ id: MotionMode; label: string }> = [
      { id: 'full', label: 'کامل' },
      { id: 'interactive', label: 'تعاملی' },
      { id: 'off', label: 'خاموش' },
    ];
    const motionSeg = el(
      'div',
      { className: 'segmented', role: 'group', attrs: { 'aria-label': 'سطح میکروانیمیشن‌ها' } },
      ...motionOptions.map((opt) =>
        el('button', {
          className: 'segmented-btn',
          type: 'button',
          text: opt.label,
          dataset: { settingKey: `motion-${opt.id}` },
          attrs: { 'aria-pressed': settings.motion === opt.id ? 'true' : 'false' },
          on: { click: () => void store.updateSettings({ motion: opt.id }) },
        })
      )
    );
    attachSegmentedPill(
      motionSeg,
      'settings-motion',
      motionOptions.length,
      Math.max(0, motionOptions.findIndex((o) => o.id === settings.motion))
    );

    const skinGrid = el(
      'div',
      { className: 'skin-grid', role: 'group', attrs: { 'aria-label': 'انتخاب پوسته سطح' } },
      ...SKIN_OPTIONS.map((sk) =>
        el(
          'button',
          {
            className: 'skin-card',
            type: 'button',
            dataset: { settingKey: `skin-${sk.id}`, previewSkin: sk.id },
            attrs: { 'aria-pressed': settings.skin === sk.id ? 'true' : 'false' },
            on: { click: () => void store.updateSettings({ skin: sk.id }) },
          },
          el(
            'span',
            { className: 'skin-preview', attrs: { 'aria-hidden': 'true' } },
            el('span', { className: 'skin-preview-pane' })
          ),
          el(
            'span',
            { className: 'skin-card-text' },
            el('span', { className: 'skin-card-title', text: sk.label }),
            el('span', { className: 'skin-card-sub', text: sk.sub })
          )
        )
      )
    );

    const paletteGrid = el(
      'div',
      { className: 'palette-grid', role: 'group', attrs: { 'aria-label': 'انتخاب پالت رنگی تم' } },
      ...PALETTE_OPTIONS.map((pal) => {
        const swatch = el('span', { className: 'palette-swatch', attrs: { 'aria-hidden': 'true' } });
        swatch.style.background = `linear-gradient(135deg, ${pal.lightSwatch} 50%, ${pal.darkSwatch} 50%)`;
        return el(
          'button',
          {
            className: 'palette-card',
            type: 'button',
            dataset: { settingKey: `palette-${pal.id}` },
            attrs: { 'aria-pressed': settings.palette === pal.id ? 'true' : 'false' },
            on: { click: () => void store.updateSettings({ palette: pal.id }) },
          },
          swatch,
          el('span', { className: 'palette-card-label', text: pal.label })
        );
      })
    );

    const appearanceSection = el(
      'section',
      { className: 'settings-section' },
      el('h3', { className: 'settings-heading', text: 'ظاهر و پس‌زمینه' }),
      el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'تم صفحه' }), themeSeg),
      el('div', { className: 'setting-row-col' }, el('span', { className: 'setting-label', text: 'پوسته سطح' }), skinGrid),
      el('div', { className: 'setting-row-col' }, el('span', { className: 'setting-label', text: 'پالت رنگی تم' }), paletteGrid),
      el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'رنگ تأکید' }), swatchRow),
      el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'پس‌زمینه' }), bgSeg),
      el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'میکروانیمیشن‌ها' }), motionSeg)
    );

    if (settings.motion === 'full' && atmosphere) {
      const currentPreview = atmosphere.getPreview();
      const hasPhoto = settings.background.kind === 'image' && Boolean(wallpaper);
      const previewGrid = el(
        'div',
        { className: 'weather-preview-grid', role: 'group', attrs: { 'aria-label': 'پیش‌نمایش موقت اتمسفر آب‌وهوا' } },
        ...WEATHER_PREVIEW_OPTIONS.map((opt) => {
          const isActive =
            opt.id === 'auto' ? currentPreview === null : currentPreview === opt.id;
          return el(
            'button',
            {
              className: 'weather-preview-btn',
              type: 'button',
              dataset: { settingKey: `preview-${opt.id}` },
              attrs: { 'aria-pressed': isActive ? 'true' : 'false' },
              on: {
                click: () => {
                  atmosphere.setPreview(opt.id === 'auto' ? null : opt.id);
                  render(true);
                },
              },
            },
            icon(opt.icon, 16),
            el('span', { text: opt.label })
          );
        })
      );

      const previewDetails = el(
        'details',
        {
          className: 'settings-disclosure',
          attrs: previewDisclosureOpen ? { open: true } : undefined,
          on: {
            toggle: () => {
              previewDisclosureOpen = previewDetails.open;
            },
          },
        },
        el('summary', {
          className: 'settings-disclosure-summary',
          text: hasPhoto
            ? 'پیش‌نمایش اتمسفر هوا (روی تصویر خاموش است)'
            : 'پیش‌نمایش موقت اتمسفر و آیکون هوا',
        }),
        previewGrid
      );
      appearanceSection.appendChild(previewDetails);
    }

    if (settings.background.kind === 'gradient') {
      const gradGrid = el(
        'div',
        { className: 'gradient-grid' },
        ...GRADIENT_OPTIONS.map((g) => {
          const btn = el('button', {
            className: 'gradient-btn',
            type: 'button',
            text: g.label,
            dataset: { settingKey: `grad-${g.id}` },
            attrs: { 'aria-pressed': settings.background.gradient === g.id ? 'true' : 'false' },
            on: {
              click: () =>
                void store.updateSettings({
                  background: { ...settings.background, kind: 'gradient', gradient: g.id },
                }),
            },
          });
          btn.style.background = g.preview;
          return btn;
        })
      );
      appearanceSection.appendChild(gradGrid);
    }

    if (settings.background.kind === 'image') {
      const fileInput = el('input', {
        type: 'file',
        hidden: true,
        attrs: { accept: 'image/*' },
        on: {
          change: async () => {
            const file = fileInput.files?.[0];
            if (!file) return;
            try {
              const compressed = await compressWallpaperImage(file);
              await store.setWallpaper(compressed);
              await store.updateSettings({
                background: { ...store.getState().settings.background, kind: 'image' },
              });
              showToast('تصویر پس‌زمینه ذخیره شد');
            } catch {
              showToast('خواندن یا فشرده‌سازی تصویر ممکن نشد.', 'error');
            }
          },
        },
      });

      const uploadRow = el(
        'div',
        { className: 'setting-row' },
        el(
          'button',
          {
            className: 'btn',
            type: 'button',
            on: { click: () => fileInput.click() },
          },
          icon('upload', 15),
          el('span', { text: wallpaper ? 'تغییر تصویر' : 'انتخاب تصویر از سیستم' })
        ),
        wallpaper
          ? el('button', {
              className: 'btn btn-danger',
              type: 'button',
              text: 'حذف تصویر',
              on: {
                click: async () => {
                  await store.setWallpaper(null);
                  await store.updateSettings({
                    background: { ...store.getState().settings.background, kind: 'solid' },
                  });
                  showToast('تصویر پس‌زمینه حذف شد');
                },
              },
            })
          : null,
        fileInput
      );

      const dimVal = el('span', {
        className: 'chip-meta',
        text: `${formatDigits(settings.background.imageDim, numerals)}٪`,
      });
      const dimSlider = el('input', {
        className: 'range-slider',
        type: 'range',
        value: String(settings.background.imageDim),
        dataset: { settingKey: 'slider-dim' },
        attrs: { min: 0, max: 75, step: 5, 'aria-label': 'تاریکی روی تصویر پس‌زمینه' },
        on: {
          input: () => {
            const v = Number(dimSlider.value);
            dimVal.textContent = `${formatDigits(v, numerals)}٪`;
            document.documentElement.style.setProperty('--wp-dim', String(v));
          },
          change: () => {
            void store.updateSettings({
              background: { ...store.getState().settings.background, imageDim: Number(dimSlider.value) },
            });
          },
        },
      });

      const blurVal = el('span', {
        className: 'chip-meta',
        text: `${formatDigits(settings.background.imageBlur, numerals)}px`,
      });
      const blurSlider = el('input', {
        className: 'range-slider',
        type: 'range',
        value: String(settings.background.imageBlur),
        dataset: { settingKey: 'slider-blur' },
        attrs: { min: 0, max: 20, step: 1, 'aria-label': 'میزان محوشدگی تصویر پس‌زمینه' },
        on: {
          input: () => {
            const v = Number(blurSlider.value);
            blurVal.textContent = `${formatDigits(v, numerals)}px`;
            document.documentElement.style.setProperty('--wp-blur', `${v}px`);
          },
          change: () => {
            void store.updateSettings({
              background: { ...store.getState().settings.background, imageBlur: Number(blurSlider.value) },
            });
          },
        },
      });

      appearanceSection.append(
        uploadRow,
        el(
          'div',
          { className: 'setting-row-col' },
          el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'تاریکی روی تصویر' }), dimVal),
          dimSlider
        ),
        el(
          'div',
          { className: 'setting-row-col' },
          el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'محوشدگی تصویر' }), blurVal),
          blurSlider
        )
      );
    }

    // 2. Display & Layout section
    const nameInput = el('input', {
      id: 'settings-user-name',
      className: 'field-input',
      type: 'text',
      placeholder: 'اختیاری (برای سلام کوتاه)',
      value: settings.userName,
      attrs: { maxlength: 40, 'aria-label': 'نام شما برای سلام کوتاه' },
      on: {
        input: () => {
          if (nameDebounce !== undefined) window.clearTimeout(nameDebounce);
          nameDebounce = window.setTimeout(() => {
            void store.updateSettings({ userName: nameInput.value });
          }, 220);
        },
      },
    });

    const colsVal = el('span', {
      className: 'chip-meta',
      dataset: { role: 'cols-val' },
      text: `${formatDigits(settings.quickAccessColumns, numerals)} ستون`,
    });
    const colsSlider = el('input', {
      className: 'range-slider',
      type: 'range',
      value: String(settings.quickAccessColumns),
      dataset: { settingKey: 'slider-cols' },
      attrs: { min: 4, max: 12, step: 1, 'aria-label': 'تعداد ستون‌های دسترسی سریع' },
      on: {
        input: () => {
          const v = Number(colsSlider.value);
          colsVal.textContent = `${formatDigits(v, numerals)} ستون`;
          document.documentElement.style.setProperty('--qa-cols', String(v));
          document.documentElement.dataset.qaWide = v >= 9 ? 'true' : 'false';
        },
        change: () => {
          void store.updateSettings({ quickAccessColumns: Number(colsSlider.value) });
        },
      },
    });

    const clockFormatSeg = el(
      'div',
      {
        className: 'segmented',
        role: 'group',
        dataset: { seg: 'settings-clock' },
        attrs: { 'aria-label': 'فرمت ساعت' },
      },
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: '۲۴ ساعته',
        dataset: { settingKey: 'clock-24' },
        attrs: { 'aria-pressed': settings.clock24h ? 'true' : 'false' },
        on: { click: () => void store.updateSettings({ clock24h: true }) },
      }),
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: '۱۲ ساعته',
        dataset: { settingKey: 'clock-12' },
        attrs: { 'aria-pressed': !settings.clock24h ? 'true' : 'false' },
        on: { click: () => void store.updateSettings({ clock24h: false }) },
      })
    );

    attachSegmentedPill(clockFormatSeg, 'settings-clock', 2, settings.clock24h ? 0 : 1);

    const numSeg = el(
      'div',
      { className: 'segmented', role: 'group', attrs: { 'aria-label': 'نوع ارقام' } },
      ...([
        { id: 'fa', label: 'فارسی (۰-۹)' },
        { id: 'en', label: 'انگلیسی (0-9)' },
      ] as Array<{ id: NumeralSystem; label: string }>).map((opt) =>
        el('button', {
          className: 'segmented-btn',
          type: 'button',
          text: opt.label,
          dataset: { settingKey: `num-${opt.id}` },
          attrs: { 'aria-pressed': settings.numerals === opt.id ? 'true' : 'false' },
          on: { click: () => void store.updateSettings({ numerals: opt.id }) },
        })
      )
    );
    attachSegmentedPill(numSeg, 'settings-numerals', 2, settings.numerals === 'fa' ? 0 : 1);

    const displaySection = el(
      'section',
      { className: 'settings-section' },
      el('h3', { className: 'settings-heading', text: 'چیدمان و نمایش' }),
      makeSwitchRow('sw-clock', 'نمایش ساعت', settings.visibility.clock, (v) =>
        void store.updateSettings({ visibility: { ...settings.visibility, clock: v } })
      ),
      makeSwitchRow('sw-greeting', 'نمایش سلام کوتاه', settings.visibility.greeting, (v) =>
        void store.updateSettings({ visibility: { ...settings.visibility, greeting: v } })
      ),
      makeSwitchRow('sw-search', 'نمایش نوار جستجو', settings.visibility.search, (v) =>
        void store.updateSettings({ visibility: { ...settings.visibility, search: v } })
      ),
      makeSwitchRow('sw-qa', 'نمایش دسترسی سریع', settings.visibility.quickAccess, (v) =>
        void store.updateSettings({ visibility: { ...settings.visibility, quickAccess: v } })
      ),
      makeSwitchRow('sw-weather', 'نمایش آب‌وهوا', settings.visibility.weather, (v) => {
        void store.updateSettings({ visibility: { ...settings.visibility, weather: v } });
        if (v) onWeatherCityChanged();
      }),
      makeSwitchRow('sw-timer', 'نمایش تایمر تمرکز', settings.visibility.timer, (v) =>
        void store.updateSettings({ visibility: { ...settings.visibility, timer: v } })
      ),
      el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'فرمت ساعت' }), clockFormatSeg),
      makeSwitchRow('sw-seconds', 'نمایش ثانیه در ساعت', settings.showSeconds, (v) =>
        void store.updateSettings({ showSeconds: v })
      ),
      el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'ارقام صفحه' }), numSeg),
      el(
        'div',
        { className: 'setting-row-col' },
        el('div', { className: 'setting-row' }, el('span', { className: 'setting-label', text: 'ستون‌های دسترسی سریع' }), colsVal),
        el(
          'div',
          { className: 'slider-bounds' },
          el('span', { className: 'chip-meta', text: formatDigits(4, numerals) }),
          colsSlider,
          el('span', { className: 'chip-meta', text: formatDigits(12, numerals) })
        )
      ),
      el(
        'div',
        { className: 'field-group' },
        el('label', { className: 'field-label', text: 'نام شما (برای سلام کوتاه)', attrs: { for: 'settings-user-name' } }),
        nameInput
      )
    );

    // Quick Access Spaces manager inside Display section
    const spacesRow = el('div', { className: 'spaces-tags-row' });
    for (const sp of settings.quickAccessSpaces) {
      const canRemove = settings.quickAccessSpaces.length > 1 && sp.id !== DEFAULT_SPACE_ID;
      spacesRow.appendChild(
        el(
          'span',
          { className: 'space-tag' },
          el('span', { text: sp.name }),
          canRemove
            ? el(
                'button',
                {
                  className: 'space-tag-del',
                  type: 'button',
                  attrs: { 'aria-label': `حذف فضای ${sp.name}` },
                  on: {
                    click: async () => {
                      const remainingSpaces = store
                        .getState()
                        .settings.quickAccessSpaces.filter((s) => s.id !== sp.id);
                      const fallbackId = remainingSpaces[0]?.id ?? DEFAULT_SPACE_ID;
                      const reassignedQa = store.getState().quickAccess.map((item) =>
                        item.spaceId === sp.id ? { ...item, spaceId: fallbackId } : item
                      );
                      await store.setQuickAccess(reassignedQa);
                      await store.updateSettings({
                        quickAccessSpaces: remainingSpaces,
                        activeSpaceId:
                          store.getState().settings.activeSpaceId === sp.id
                            ? fallbackId
                            : store.getState().settings.activeSpaceId,
                      });
                      showToast(`فضای «${sp.name}» حذف و سایت‌هایش به عمومی منتقل شد`);
                    },
                  },
                },
                icon('x', 12)
              )
            : null
        )
      );
    }

    const spaceManagerWrap = el(
      'div',
      { className: 'setting-row-col' },
      el('span', {
        className: 'field-label',
        text: `فضاهای دسترسی سریع (تا ${formatDigits(MAX_SPACES, numerals)} گروه)`,
      }),
      spacesRow
    );

    if (settings.quickAccessSpaces.length < MAX_SPACES) {
      const newSpaceInput = el('input', {
        id: 'settings-new-space',
        className: 'field-input',
        type: 'text',
        placeholder: 'نام فضای جدید (مثلاً کار، شخصی)…',
        attrs: { maxlength: 24, 'aria-label': 'نام فضای جدید دسترسی سریع' },
      });
      spaceManagerWrap.appendChild(
        el(
          'form',
          {
            className: 'todo-form',
            on: {
              submit: async (ev) => {
                ev.preventDefault();
                const name = newSpaceInput.value.trim().slice(0, 24);
                if (!name) return;
                const currentSpaces = store.getState().settings.quickAccessSpaces;
                if (currentSpaces.length >= MAX_SPACES) return;
                const newSpace = {
                  id: `sp-${Date.now().toString(36)}`,
                  name,
                };
                newSpaceInput.value = '';
                await store.updateSettings({
                  quickAccessSpaces: [...currentSpaces, newSpace],
                  activeSpaceId: newSpace.id,
                });
                showToast(`فضای «${name}» ساخته شد`);
              },
            },
          },
          newSpaceInput,
          el('button', { className: 'btn', type: 'submit', text: 'افزودن' })
        )
      );
    }
    displaySection.appendChild(spaceManagerWrap);

    // 3. Weather city picker
    const cityInput = el('input', {
      id: 'settings-city-search',
      className: 'field-input',
      type: 'search',
      placeholder: 'نام شهر (مثلاً شیراز، تهران)…',
      value: cityQueryText,
      attrs: { 'aria-label': 'جستجوی شهر برای آب‌وهوا' },
      on: {
        input: () => {
          cityQueryText = cityInput.value;
        },
      },
    });
    cityInputRef = cityInput;

    const cityForm = el(
      'form',
      {
        className: 'todo-form',
        on: {
          submit: async (ev) => {
            ev.preventDefault();
            const q = cityInput.value.trim();
            cityQueryText = q;
            if (q.length < 2) {
              cityError = 'حداقل ۲ حرف از نام شهر را وارد کنید.';
              citySearchResults = [];
              citySuggestedFromTypo = false;
              render();
              return;
            }
            citySearching = true;
            cityError = '';
            citySuggestedFromTypo = false;
            render();
            try {
              const res = await searchCitiesWithSuggestions(q);
              citySearchResults = res.cities;
              citySuggestedFromTypo = res.suggestedFromTypo;
              if (citySearchResults.length === 0) {
                cityError = 'شهری با این نام پیدا نشد. املای فارسی یا انگلیسی شهر را بررسی کنید.';
              }
            } catch {
              cityError = 'جستجوی شهر ممکن نشد. اتصال اینترنت را بررسی کنید.';
              citySearchResults = [];
              citySuggestedFromTypo = false;
            } finally {
              citySearching = false;
              render();
            }
          },
        },
      },
      cityInput,
      el('button', {
        className: 'btn',
        type: 'submit',
        disabled: citySearching,
        text: citySearching ? '…' : 'جستجو',
      })
    );

    const weatherSection = el(
      'section',
      { className: 'settings-section' },
      el('h3', { className: 'settings-heading', text: 'شهر آب‌وهوا' }),
      el(
        'div',
        { className: 'setting-row' },
        el('span', { className: 'setting-label', text: 'شهر فعلی' }),
        el('strong', {
          text: settings.weatherCity.region
            ? `${settings.weatherCity.name} (${settings.weatherCity.region})`
            : settings.weatherCity.name,
          attrs: { style: 'font-size: var(--text-sm); font-weight: 500;' },
        })
      ),
      cityForm
    );

    if (cityError) {
      weatherSection.appendChild(el('p', { className: 'field-error', text: cityError }));
    }

    if (citySearchResults.length > 0) {
      const resultsBox = el('div', { className: 'city-results' });
      if (citySuggestedFromTypo) {
        resultsBox.appendChild(
          el('span', {
            className: 'field-label',
            text: 'نتیجه دقیقی پیدا نشد — منظورتان یکی از این شهرها بود؟',
          })
        );
      }
      for (const city of citySearchResults) {
        resultsBox.appendChild(
          el(
            'button',
            {
              className: 'city-result-btn',
              type: 'button',
              on: {
                click: async () => {
                  citySearchResults = [];
                  citySuggestedFromTypo = false;
                  cityQueryText = '';
                  cityError = '';
                  await store.updateSettings({ weatherCity: city });
                  await store.setWeatherCache(null);
                  onWeatherCityChanged();
                  showToast(`شهر آب‌وهوا روی «${city.name}» تنظیم شد`);
                },
              },
            },
            el('span', { text: city.name }),
            city.region ? el('span', { className: 'chip-meta', text: city.region }) : null
          )
        );
      }
      weatherSection.appendChild(resultsBox);
    }

    // 4. Backup & Reset section (split appearance reset vs full wipe!)
    const importInput = el('input', {
      type: 'file',
      hidden: true,
      attrs: { accept: 'application/json,.json' },
      on: {
        change: async () => {
          const file = importInput.files?.[0];
          if (!file) return;
          if (file.size > 2 * 1024 * 1024) {
            showToast(
              `حجم فایل پشتیبان نباید بیش از ${formatDigits(2, numerals)} مگابایت باشد.`,
              'error'
            );
            importInput.value = '';
            return;
          }
          try {
            const text = await file.text();
            const parsed = JSON.parse(text) as unknown;
            const res = await store.importBackup(parsed);
            if (res.ok) {
              onWeatherCityChanged();
              showToast('پشتیبان با موفقیت بازیابی شد');
            } else {
              showToast(res.error, 'error');
            }
          } catch {
            showToast('فایل JSON معتبر نیست.', 'error');
          } finally {
            importInput.value = '';
          }
        },
      },
    });

    const backupRow = el(
      'div',
      { className: 'setting-row' },
      el(
        'button',
        {
          className: 'btn',
          type: 'button',
          on: {
            click: () => {
              const payload = store.exportBackup();
              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: 'application/json',
              });
              const now = new Date();
              const filename = `tabnegar-backup-${now.getFullYear()}-${pad2(
                now.getMonth() + 1
              )}-${pad2(now.getDate())}.json`;
              const url = URL.createObjectURL(blob);
              const a = el('a', { href: url, attrs: { download: filename } });
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              showToast('فایل پشتیبان دانلود شد');
            },
          },
        },
        icon('download', 15),
        el('span', { text: 'خروجی JSON' })
      ),
      el(
        'button',
        {
          className: 'btn',
          type: 'button',
          on: { click: () => importInput.click() },
        },
        icon('upload', 15),
        el('span', { text: 'بازیابی فایل' })
      ),
      importInput
    );

    const resetAppearanceRow =
      confirmResetMode === 'appearance'
        ? el(
            'div',
            { className: 'setting-row-col' },
            el('span', { className: 'field-error', text: 'تنظیمات ظاهر و پس‌زمینه ریست شود؟' }),
            el(
              'div',
              { className: 'modal-actions-end' },
              el('button', {
                className: 'btn btn-ghost',
                type: 'button',
                text: 'انصراف',
                on: {
                  click: () => {
                    confirmResetMode = 'none';
                    render(true);
                  },
                },
              }),
              el('button', {
                className: 'btn btn-danger',
                type: 'button',
                text: 'تأیید بازنشانی',
                on: {
                  click: async () => {
                    confirmResetMode = 'none';
                    await store.resetAppearance();
                    onWeatherCityChanged();
                    showToast('تنظیمات ظاهری بازنشانی شد');
                  },
                },
              })
            )
          )
        : el(
            'div',
            { className: 'setting-row-col' },
            el('span', { className: 'setting-label', text: 'حفظ دسترسی سریع، کارها و یادداشت' }),
            el('button', {
              className: 'btn',
              type: 'button',
              text: 'بازنشانی تنظیمات ظاهری',
              on: {
                click: () => {
                  confirmResetMode = 'appearance';
                  render(true);
                },
              },
            })
          );

    const resetAllRow =
      confirmResetMode === 'all'
        ? el(
            'div',
            { className: 'setting-row-col' },
            el('span', { className: 'field-error', text: 'همه سایت‌ها، کارها و یادداشت پاک شود؟' }),
            el(
              'div',
              { className: 'modal-actions-end' },
              el('button', {
                className: 'btn btn-ghost',
                type: 'button',
                text: 'انصراف',
                on: {
                  click: () => {
                    confirmResetMode = 'none';
                    render(true);
                  },
                },
              }),
              el('button', {
                className: 'btn btn-danger',
                type: 'button',
                text: 'پاک‌سازی کامل',
                on: {
                  click: async () => {
                    confirmResetMode = 'none';
                    await store.resetAll();
                    onWeatherCityChanged();
                    showToast('همه داده‌ها به حالت پیش‌فرض بازگشت');
                  },
                },
              })
            )
          )
        : el(
            'div',
            { className: 'setting-row-col' },
            el('span', { className: 'setting-label', text: 'بازگشت کامل به روز اول' }),
            el('button', {
              className: 'btn btn-danger',
              type: 'button',
              text: 'پاک‌سازی کامل همه داده‌ها',
              on: {
                click: () => {
                  confirmResetMode = 'all';
                  render(true);
                },
              },
            })
          );

    const dataSection = el(
      'section',
      { className: 'settings-section' },
      el('h3', { className: 'settings-heading', text: 'پشتیبان‌گیری و بازنشانی' }),
      backupRow,
      resetAppearanceRow,
      resetAllRow
    );

    // 5. Keyboard Shortcuts reference & contextual tips
    const shortcuts: Array<[string, string[]]> = [
      ['جستجو و ماشین‌حساب', ['/', 'Ctrl+K']],
      ['تقویم دوگانه', ['C']],
      ['بوکمارک‌ها', ['B']],
      ['کارها و یادداشت', ['N']],
      ['تایمر تمرکز', ['T']],
      ['حالت تمرکز (Zen)', ['Z']],
      ['تنظیمات', [',']],
      ['راهنمای میانبرها', ['?']],
      ['بستن پنل', ['Esc']],
    ];

    const shortcutSection = el(
      'section',
      { className: 'settings-section' },
      el('h3', { className: 'settings-heading', text: 'میانبرهای کیبورد (مستقل از زبان)' }),
      el(
        'div',
        { className: 'shortcut-grid' },
        ...shortcuts.map(([label, keys]) =>
          el(
            'div',
            { className: 'shortcut-row' },
            el('span', { text: label }),
            el(
              'span',
              { className: 'shortcut-keys' },
              ...keys.map((k) => el('kbd', { className: 'kbd-hint', text: k }))
            )
          )
        )
      ),
      el(
        'div',
        { className: 'tips-box' },
        el('div', {
          text: 'نکته جستجو: معادله یا تبدیل واحد بنویسید (مثل «200+10%» یا «۱۰ کیلومتر به متر») و با Enter کپی کنید.',
        }),
        el('div', {
          text: 'نکته دسترسی سریع: با کلیک‌راست روی هر سایت می‌توانید آن را سریع ویرایش یا جابه‌جا کنید.',
        })
      )
    );

    if (activeTab === 'appearance') {
      body.append(appearanceSection);
    } else if (activeTab === 'layout') {
      body.append(displaySection, weatherSection);
    } else {
      body.append(dataSection, shortcutSection);
    }

    if (activeId === 'settings-user-name' || activeId === 'settings-city-search') {
      const restored = document.getElementById(activeId) as HTMLInputElement | null;
      if (restored) {
        restored.focus();
        const posStart = selStart ?? restored.value.length;
        const posEnd = selEnd ?? posStart;
        restored.setSelectionRange(posStart, posEnd);
      }
    } else if (activeSettingKey) {
      body.querySelector<HTMLElement>(`[data-setting-key="${activeSettingKey}"]`)?.focus();
    }
  }

  function open(instant = false, focusSection?: 'city'): void {
    confirmResetMode = 'none';
    if (focusSection === 'city') {
      activeTab = 'layout';
    }
    applyInstantMode(dialog, instant);
    if (!dialog.open) {
      dialog.showModal();
      triggerBtn.setAttribute('aria-expanded', 'true');
      render(true);
      clearInstantAfterFrame(dialog);
    } else if (focusSection === 'city') {
      render(true);
    }
    if (focusSection === 'city') {
      cityInputRef?.focus();
    }
  }

  function close(instant = false): void {
    if (!dialog.open) return;
    confirmResetMode = 'none';
    applyInstantMode(dialog, instant);
    dialog.close();
  }

  function toggle(instant = false): void {
    if (dialog.open) close(instant);
    else open(instant);
  }

  dialog.addEventListener('close', () => {
    confirmResetMode = 'none';
    triggerBtn.setAttribute('aria-expanded', 'false');
  });

  triggerBtn.addEventListener('click', () => toggle(false));
  store.subscribe((_, changed) => {
    if (dialog.open && (changed === 'settings' || changed === 'wallpaper' || changed === 'all')) {
      render();
    }
  });

  return {
    open,
    close,
    toggle,
    isOpen: () => dialog.open,
  };
}
