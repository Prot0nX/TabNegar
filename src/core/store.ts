import { mergeSettings, validateBackupPayload } from './sanitize';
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

export type StoreListener = (state: Readonly<AppState>) => void;

export interface Store {
  getState(): Readonly<AppState>;
  subscribe(listener: StoreListener): () => void;
  init(): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  setQuickAccess(items: QuickAccessItem[]): Promise<void>;
  setTodos(items: TodoItem[]): Promise<void>;
  setNotes(notes: string): Promise<void>;
  setWallpaper(dataUrl: string | null): Promise<void>;
  setWeatherCache(cache: WeatherCache | null): Promise<void>;
  exportBackup(): BackupPayload;
  importBackup(raw: unknown): Promise<{ ok: true } | { ok: false; error: string }>;
  resetAppearance(): Promise<void>;
  resetAll(): Promise<void>;
}

export function createStore(storage: StorageService): Store {
  let state: AppState = {
    settings: structuredClone(DEFAULT_SETTINGS),
    quickAccess: structuredClone(DEFAULT_QUICK_ACCESS),
    todos: [],
    notes: '',
    wallpaper: null,
    weatherCache: null,
  };

  const listeners = new Set<StoreListener>();

  function emit(): void {
    for (const listener of listeners) {
      listener(state);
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
      emit();
    },

    async updateSettings(patch) {
      const next = mergeSettings({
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
      state = { ...state, settings: next };
      emit();
      await storage.saveSettings(next);
    },

    async setQuickAccess(items) {
      state = { ...state, quickAccess: items };
      emit();
      await storage.saveQuickAccess(items);
    },

    async setTodos(items) {
      state = { ...state, todos: items };
      emit();
      await storage.saveTodos(items);
    },

    async setNotes(notes) {
      state = { ...state, notes };
      emit();
      await storage.saveNotes(notes);
    },

    async setWallpaper(dataUrl) {
      state = { ...state, wallpaper: dataUrl };
      emit();
      await storage.saveWallpaper(dataUrl);
    },

    async setWeatherCache(cache) {
      state = { ...state, weatherCache: cache };
      emit();
      await storage.saveWeatherCache(cache);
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
      state = {
        ...state,
        settings,
        quickAccess,
        todos,
        notes,
      };
      emit();
      await Promise.all([
        storage.saveSettings(settings),
        storage.saveQuickAccess(quickAccess),
        storage.saveTodos(todos),
        storage.saveNotes(notes),
      ]);
      return { ok: true };
    },

    async resetAppearance() {
      const freshSettings = structuredClone(DEFAULT_SETTINGS);
      state = {
        ...state,
        settings: freshSettings,
        wallpaper: null,
        weatherCache: null,
      };
      emit();
      await storage.clearAppearance();
    },

    async resetAll() {
      const freshSettings = structuredClone(DEFAULT_SETTINGS);
      const freshQuickAccess = structuredClone(DEFAULT_QUICK_ACCESS);
      state = {
        settings: freshSettings,
        quickAccess: freshQuickAccess,
        todos: [],
        notes: '',
        wallpaper: null,
        weatherCache: null,
      };
      emit();
      await storage.clearAll();
    },
  };
}
