import {
  mergeSettings,
  sanitizeWallpaperDataUrl,
  validateBackupPayload,
} from './sanitize';
import type { StorageService } from './storage';
import {
  DEFAULT_QUICK_ACCESS,
  DEFAULT_SETTINGS,
  type BackupPayload,
  type QuickAccessItem,
  type Settings,
  type TodoItem,
  type WeatherCache,
} from './types';

export interface AppState {
  settings: Settings;
  quickAccess: QuickAccessItem[];
  todos: TodoItem[];
  notes: string;
  wallpaper: string | null;
  weatherCache: WeatherCache | null;
}

export type StoreSlice =
  | 'all'
  | 'settings'
  | 'quickAccess'
  | 'todos'
  | 'notes'
  | 'wallpaper'
  | 'weatherCache';

export type StoreListener = (state: Readonly<AppState>, changed: StoreSlice) => void;

export interface StoreOptions {
  onError?: (message: string) => void;
}

export interface Store {
  getState(): Readonly<AppState>;
  subscribe(listener: StoreListener): () => void;
  init(): Promise<void>;
  syncExternal(): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<boolean>;
  setQuickAccess(items: QuickAccessItem[]): Promise<boolean>;
  setTodos(items: TodoItem[]): Promise<boolean>;
  setNotes(notes: string): Promise<boolean>;
  setWallpaper(dataUrl: string | null): Promise<boolean>;
  setWeatherCache(cache: WeatherCache | null): Promise<boolean>;
  exportBackup(): BackupPayload;
  importBackup(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }>;
  resetAppearance(): Promise<boolean>;
  resetAll(): Promise<boolean>;
}

const SAVE_ERROR_MSG = 'ذخیره‌سازی انجام نشد؛ ممکن است ظرفیت همگام‌سازی مرورگر پر شده باشد.';

export function createStore(storage: StorageService, options?: StoreOptions): Store {
  let state: AppState = {
    settings: structuredClone(DEFAULT_SETTINGS),
    quickAccess: structuredClone(DEFAULT_QUICK_ACCESS),
    todos: [],
    notes: '',
    wallpaper: null,
    weatherCache: null,
  };

  const listeners = new Set<StoreListener>();

  function emit(changed: StoreSlice): void {
    for (const listener of listeners) {
      listener(state, changed);
    }
  }

  async function commitWithRollback(
    next: AppState,
    changed: StoreSlice,
    persist: () => Promise<void>
  ): Promise<boolean> {
    const prev = state;
    state = next;
    emit(changed);
    try {
      await persist();
      return true;
    } catch {
      state = prev;
      emit(changed);
      options?.onError?.(SAVE_ERROR_MSG);
      return false;
    }
  }

  return {
    getState() {
      return state;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async init() {
      const loaded = await storage.loadAll();
      state = loaded;
      storage.syncThemeMirror(state.settings.theme, state.settings.accent);
      emit('all');
    },

    async syncExternal() {
      if (storage.isLocalWriteActive()) return;
      const loaded = await storage.loadAll();
      if (JSON.stringify(loaded) === JSON.stringify(state)) return;
      state = loaded;
      storage.syncThemeMirror(state.settings.theme, state.settings.accent);
      emit('all');
    },

    async updateSettings(patch) {
      const nextSettings = mergeSettings({
        ...state.settings,
        ...patch,
        background: {
          ...state.settings.background,
          ...(patch.background ?? {}),
        },
        visibility: {
          ...state.settings.visibility,
          ...(patch.visibility ?? {}),
        },
        weatherCity: patch.weatherCity ?? state.settings.weatherCity,
      });
      return commitWithRollback(
        { ...state, settings: nextSettings },
        'settings',
        () => storage.saveSettings(nextSettings)
      );
    },

    async setQuickAccess(items) {
      return commitWithRollback(
        { ...state, quickAccess: items },
        'quickAccess',
        () => storage.saveQuickAccess(items)
      );
    },

    async setTodos(items) {
      return commitWithRollback(
        { ...state, todos: items },
        'todos',
        () => storage.saveTodos(items)
      );
    },

    async setNotes(notes) {
      return commitWithRollback(
        { ...state, notes },
        'notes',
        () => storage.saveNotes(notes)
      );
    },

    async setWallpaper(dataUrl) {
      const clean = dataUrl === null ? null : sanitizeWallpaperDataUrl(dataUrl);
      if (dataUrl !== null && clean === null) {
        options?.onError?.('فرمت تصویر پس‌زمینه معتبر نیست.');
        return false;
      }
      return commitWithRollback(
        { ...state, wallpaper: clean },
        'wallpaper',
        () => storage.saveWallpaper(clean)
      );
    },

    async setWeatherCache(cache) {
      return commitWithRollback(
        { ...state, weatherCache: cache },
        'weatherCache',
        () => storage.saveWeatherCache(cache)
      );
    },

    exportBackup(): BackupPayload {
      return {
        app: 'tabnegar',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        settings: structuredClone(state.settings),
        quickAccess: structuredClone(state.quickAccess),
        todos: structuredClone(state.todos),
        notes: state.notes,
      };
    },

    async importBackup(raw) {
      const result = validateBackupPayload(raw);
      if (!result.ok) {
        return result;
      }
      const { settings, quickAccess, todos, notes } = result.data;
      const cityChanged =
        state.weatherCache !== null &&
        (state.weatherCache.cityName !== settings.weatherCity.name ||
          Math.abs(state.weatherCache.latitude - settings.weatherCity.latitude) > 0.02 ||
          Math.abs(state.weatherCache.longitude - settings.weatherCity.longitude) > 0.02);

      const nextWeatherCache = cityChanged ? null : state.weatherCache;
      const ok = await commitWithRollback(
        { ...state, settings, quickAccess, todos, notes, weatherCache: nextWeatherCache },
        'all',
        async () => {
          const ops: Array<Promise<void>> = [
            storage.saveSettings(settings),
            storage.saveQuickAccess(quickAccess),
            storage.saveTodos(todos),
            storage.saveNotes(notes),
          ];
          if (cityChanged) ops.push(storage.saveWeatherCache(null));
          await Promise.all(ops);
        }
      );
      return ok ? { ok: true } : { ok: false, error: SAVE_ERROR_MSG };
    },

    async resetAppearance() {
      const freshSettings = structuredClone(DEFAULT_SETTINGS);
      return commitWithRollback(
        { ...state, settings: freshSettings, wallpaper: null, weatherCache: null },
        'all',
        () => storage.clearAppearance()
      );
    },

    async resetAll() {
      const freshSettings = structuredClone(DEFAULT_SETTINGS);
      const freshQuickAccess = structuredClone(DEFAULT_QUICK_ACCESS);
      return commitWithRollback(
        {
          settings: freshSettings,
          quickAccess: freshQuickAccess,
          todos: [],
          notes: '',
          wallpaper: null,
          weatherCache: null,
        },
        'all',
        () => storage.clearAll()
      );
    },
  };
}
