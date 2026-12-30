import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/overlays.css';
import './styles/motion.css';

import { mountCalendar } from './calendar/calendar-ui';
import { el } from './core/dom';
import { icon, type WeatherIconName } from './core/icons';
import { sanitizeWallpaperDataUrl } from './core/sanitize';
import { createStorageService } from './core/storage';
import { createStore, type AppState } from './core/store';
import { showToast } from './core/toast';
import { mountBookmarksDrawer } from './features/bookmarks';
import { mountClock } from './features/clock';
import { mountNotesDrawer } from './features/notes';
import { mountQuickAccess } from './features/quick-access';
import { mountSearch } from './features/search';
import { mountSettingsDrawer } from './features/settings';
import { bindGlobalShortcuts } from './features/shortcuts';
import { mountWeather } from './features/weather';
import { mountWeatherAtmosphere } from './features/weather-atmosphere';

function applyVisualTheme(state: Readonly<AppState>): void {
  const { settings, wallpaper } = state;
  const root = document.documentElement;

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content =
      settings.theme === 'light' || settings.theme === 'dark'
        ? settings.theme
        : 'light dark';
  }

  root.dataset.accent = settings.accent;
  root.dataset.bgKind = settings.background.kind;
  root.dataset.bgGradient = settings.background.gradient;
  root.dataset.motion = settings.motion;
  root.style.setProperty('--qa-cols', String(settings.quickAccessColumns));
  root.style.setProperty('--wp-blur', `${settings.background.imageBlur}px`);
  root.style.setProperty('--wp-dim', String(settings.background.imageDim));

  const wpLayer = document.getElementById('wallpaper-layer');
  const safeWallpaper = sanitizeWallpaperDataUrl(wallpaper);
  const hasPhoto = settings.background.kind === 'image' && Boolean(safeWallpaper);
  root.dataset.hasWallpaper = hasPhoto ? 'true' : 'false';
  if (wpLayer) {
    wpLayer.style.backgroundImage = hasPhoto && safeWallpaper ? `url("${safeWallpaper}")` : '';
  }
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;

  const storage = createStorageService();
  const store = createStore(storage, {
    onError: (msg) => showToast(msg, 'error'),
  });

  // Top bar landmarks
  const dateChipBtn = el('button', {
    className: 'chip-btn',
    type: 'button',
    attrs: {
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false',
      'aria-controls': 'calendar-popover',
      'aria-label': 'تقویم شمسی و میلادی (میانبر C)',
    },
  });

  const weatherChipBtn = el('button', {
    className: 'chip-btn',
    type: 'button',
    attrs: {
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false',
      'aria-controls': 'weather-popover',
      'aria-label': 'وضعیت آب‌وهوا',
    },
  });

  const bookmarksBtn = el(
    'button',
    {
      className: 'chip-btn',
      type: 'button',
      attrs: {
        'aria-expanded': 'false',
        'aria-controls': 'bookmarks-drawer',
        'aria-label': 'بوکمارک‌ها (میانبر B)',
      },
    },
    icon('bookmark', 16),
    el('span', { className: 'chip-label-hide-sm', text: 'بوکمارک' })
  );

  const tasksBadge = el('span', { className: 'chip-badge', hidden: true });
  const notesBtn = el(
    'button',
    {
      className: 'chip-btn',
      type: 'button',
      attrs: {
        'aria-expanded': 'false',
        'aria-controls': 'notes-drawer',
        'aria-label': 'کارها و یادداشت (میانبر N)',
      },
    },
    icon('check-square', 16),
    el('span', { className: 'chip-label-hide-sm', text: 'کارها' }),
    tasksBadge
  );

  const settingsBtn = el(
    'button',
    {
      className: 'chip-btn chip-btn-icon',
      type: 'button',
      title: 'تنظیمات (,)',
      attrs: {
        'aria-expanded': 'false',
        'aria-controls': 'settings-drawer',
        'aria-label': 'تنظیمات و شخصی‌سازی',
      },
    },
    icon('sliders', 17)
  );

  const header = el(
    'header',
    { className: 'topbar' },
    el('div', { className: 'topbar-group' }, dateChipBtn, weatherChipBtn),
    el('div', { className: 'topbar-group' }, bookmarksBtn, notesBtn, settingsBtn)
  );

  const stage = el('main', { className: 'stage' });

  // Top-layer popovers & slide-over drawers
  const calendarPopover = el('div', {
    id: 'calendar-popover',
    className: 'tn-popover cal-popover',
    popover: 'auto',
    role: 'dialog',
    attrs: { 'aria-label': 'تقویم دوگانه شمسی و میلادی' },
  });

  const weatherPopover = el('div', {
    id: 'weather-popover',
    className: 'tn-popover weather-popover',
    popover: 'auto',
    role: 'dialog',
    attrs: { 'aria-label': 'جزئیات آب‌وهوا' },
  });

  const bookmarksDialog = el('dialog', {
    id: 'bookmarks-drawer',
    className: 'tn-drawer',
    closedby: 'any',
    attrs: { 'aria-label': 'بوکمارک‌ها' },
  });

  const notesDialog = el('dialog', {
    id: 'notes-drawer',
    className: 'tn-drawer',
    closedby: 'any',
    attrs: { 'aria-label': 'کارها و یادداشت' },
  });

  const settingsDialog = el('dialog', {
    id: 'settings-drawer',
    className: 'tn-drawer',
    closedby: 'any',
    attrs: { 'aria-label': 'تنظیمات و شخصی‌سازی' },
  });

  app.append(header, stage);
  document.body.append(
    calendarPopover,
    weatherPopover,
    bookmarksDialog,
    notesDialog,
    settingsDialog
  );

  store.subscribe(applyVisualTheme);
  await store.init();
  applyVisualTheme(store.getState());

  // Mount center stage
  mountClock(stage, store);

  let getBookmarksRef = () => [] as ReturnType<typeof bookmarks.getFlatBookmarks>;
  const search = mountSearch(stage, store, () => getBookmarksRef());
  const quickAccess = mountQuickAccess(stage, store);

  // Mount popovers & drawers
  const calendar = mountCalendar(dateChipBtn, calendarPopover, store);
  const bookmarks = mountBookmarksDrawer(
    bookmarksDialog,
    bookmarksBtn,
    store,
    (title, url) => {
      void quickAccess.pinBookmark(title, url);
      return true;
    }
  );
  getBookmarksRef = () => bookmarks.getFlatBookmarks();

  const notes = mountNotesDrawer(notesDialog, notesBtn, tasksBadge, store);

  const atmoLayer = document.getElementById('weather-atmosphere');
  let weatherSyncRef = () => {};
  const atmosphere = atmoLayer
    ? mountWeatherAtmosphere(atmoLayer, store, () => weatherSyncRef())
    : undefined;

  let weatherRefreshRef = () => Promise.resolve();
  const settings = mountSettingsDrawer(
    settingsDialog,
    settingsBtn,
    store,
    () => {
      void weatherRefreshRef();
    },
    atmosphere
  );

  const weather = mountWeather(
    weatherChipBtn,
    weatherPopover,
    store,
    () => {
      settings.open(false, 'city');
    },
    () => {
      const p = atmosphere?.getPreview();
      return p && p !== 'none' ? (p as WeatherIconName) : null;
    }
  );
  weatherRefreshRef = () => weather.refresh(true);
  weatherSyncRef = () => weather.syncView();

  // Pause 100% of background GPU animations whenever tab is hidden
  const syncPageHidden = () => {
    document.documentElement.dataset.pageHidden = document.hidden ? 'true' : 'false';
  };
  document.addEventListener('visibilitychange', syncPageHidden);
  syncPageHidden();

  function closeAllOverlays(instant: boolean): void {
    calendar.close(instant);
    weather.close(instant);
    bookmarks.close(instant);
    notes.close(instant);
    settings.close(instant);
    quickAccess.closeModal(instant);
  }

  bindGlobalShortcuts({
    onSearch: () => {
      closeAllOverlays(true);
      search.focus();
    },
    onCalendar: () => {
      if (quickAccess.isModalOpen()) return;
      const wasOpen = calendar.isOpen();
      closeAllOverlays(true);
      if (!wasOpen) calendar.toggle(true);
    },
    onBookmarks: () => {
      if (quickAccess.isModalOpen()) return;
      const wasOpen = bookmarks.isOpen();
      closeAllOverlays(true);
      if (!wasOpen) bookmarks.open(true);
    },
    onNotes: () => {
      if (quickAccess.isModalOpen()) return;
      const wasOpen = notes.isOpen();
      closeAllOverlays(true);
      if (!wasOpen) notes.open(true);
    },
    onSettings: () => {
      if (quickAccess.isModalOpen()) return;
      const wasOpen = settings.isOpen();
      closeAllOverlays(true);
      if (!wasOpen) settings.open(true);
    },
    onEscape: () => {
      if (
        quickAccess.isModalOpen() ||
        calendar.isOpen() ||
        bookmarks.isOpen() ||
        notes.isOpen() ||
        settings.isOpen()
      ) {
        closeAllOverlays(true);
        return;
      }
      weather.close(true);
      search.clearOrClose();
    },
  });

  // Non-blocking background weather update
  void weather.refresh(false);

  // Sync changes from other open New Tab instances (skipping self-echoes)
  window.addEventListener('storage', (ev) => {
    if (ev.key === 'tabnegar:theme' || ev.key === 'tabnegar:accent') {
      void store.syncExternal();
    }
  });

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener(() => {
      void store.syncExternal();
    });
  }
}

void bootstrap();
