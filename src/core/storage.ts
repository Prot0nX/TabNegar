import {
  mergeSettings,
  sanitizeCalendarEvents,
  sanitizePomodoroState,
  sanitizeQuickAccessList,
  sanitizeTodoList,
  sanitizeWallpaperDataUrl,
  sanitizeWeatherCache,
} from './sanitize';
import {
  DEFAULT_QUICK_ACCESS,
  DEFAULT_SETTINGS,
  type AccentId,
  type PersonalCalendarEvent,
  type PomodoroState,
  type QuickAccessItem,
  type Settings,
  type SurfaceSkin,
  type ThemeMode,
  type ThemePalette,
  type TodoItem,
  type WeatherCache,
} from './types';

export const SYNC_CHUNK_MAX_BYTES = 6500;

export interface StorageAreaLike {
  get(keys?: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

export interface LoadedStorageData {
  settings: Settings;
  quickAccess: QuickAccessItem[];
  todos: TodoItem[];
  calendarEvents: PersonalCalendarEvent[];
  notes: string;
  wallpaper: string | null;
  weatherCache: WeatherCache | null;
  pomodoro: PomodoroState;
}

export interface StorageService {
  loadAll(): Promise<LoadedStorageData>;
  saveSettings(settings: Settings): Promise<void>;
  saveQuickAccess(items: QuickAccessItem[]): Promise<void>;
  saveTodos(items: TodoItem[]): Promise<void>;
  saveCalendarEvents(events: PersonalCalendarEvent[]): Promise<void>;
  saveNotes(notes: string): Promise<void>;
  saveWallpaper(dataUrl: string | null): Promise<void>;
  saveWeatherCache(cache: WeatherCache | null): Promise<void>;
  savePomodoro(pomodoro: PomodoroState): Promise<void>;
  clearAppearance(): Promise<void>;
  clearAll(): Promise<void>;
  syncThemeMirror(
    theme: ThemeMode,
    accent: AccentId,
    skin?: SurfaceSkin,
    palette?: ThemePalette
  ): void;
  isLocalWriteActive(): boolean;
}

const encoder = new TextEncoder();

function utf8Bytes(str: string): number {
  return encoder.encode(str).length;
}

export function packShardedCollection<T>(
  prefix: string,
  items: T[],
  maxChunkBytes = SYNC_CHUNK_MAX_BYTES
): Record<string, unknown> {
  const chunks: T[][] = [];
  let current: T[] = [];

  for (const item of items) {
    const singleKey = `${prefix}:${chunks.length}`;
    if (utf8Bytes(singleKey + JSON.stringify([item])) > maxChunkBytes) {
      throw new Error(`Item exceeds sync chunk limit for ${prefix}`);
    }
    const candidate = [...current, item];
    const size = utf8Bytes(singleKey + JSON.stringify(candidate));

    if (current.length > 0 && size > maxChunkBytes) {
      chunks.push(current);
      current = [item];
    } else {
      current = candidate;
    }
  }

  if (current.length > 0 || chunks.length === 0) {
    chunks.push(current);
  }

  const out: Record<string, unknown> = {
    [`${prefix}:meta`]: { count: chunks.length },
  };
  for (let i = 0; i < chunks.length; i++) {
    out[`${prefix}:${i}`] = chunks[i];
  }
  return out;
}

export function unpackShardedCollection<T>(
  prefix: string,
  raw: Record<string, unknown>
): T[] | null {
  const meta = raw[`${prefix}:meta`] as { count?: unknown } | undefined;
  if (meta && typeof meta.count === 'number' && Number.isInteger(meta.count) && meta.count >= 0) {
    const out: T[] = [];
    for (let i = 0; i < meta.count; i++) {
      const chunk = raw[`${prefix}:${i}`];
      if (Array.isArray(chunk)) {
        out.push(...(chunk as T[]));
      }
    }
    return out;
  }

  if (Array.isArray(raw[prefix])) {
    return raw[prefix] as T[];
  }
  return null;
}

function createLocalStorageArea(namespace: string): StorageAreaLike {
  const fullPrefix = `tabnegar:dev:${namespace}:`;

  return {
    async get(keys) {
      const result: Record<string, unknown> = {};
      if (typeof localStorage === 'undefined') return result;

      if (keys === null || keys === undefined) {
        for (let i = 0; i < localStorage.length; i++) {
          const fullKey = localStorage.key(i);
          if (fullKey && fullKey.startsWith(fullPrefix)) {
            const shortKey = fullKey.slice(fullPrefix.length);
            const rawVal = localStorage.getItem(fullKey);
            if (rawVal !== null) {
              try {
                result[shortKey] = JSON.parse(rawVal);
              } catch {
                // ignore malformed entry
              }
            }
          }
        }
        return result;
      }

      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        const rawVal = localStorage.getItem(fullPrefix + k);
        if (rawVal !== null) {
          try {
            result[k] = JSON.parse(rawVal);
          } catch {
            // ignore
          }
        }
      }
      return result;
    },
    async set(items) {
      if (typeof localStorage === 'undefined') return;
      for (const [k, v] of Object.entries(items)) {
        localStorage.setItem(fullPrefix + k, JSON.stringify(v));
      }
    },
    async remove(keys) {
      if (typeof localStorage === 'undefined') return;
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        localStorage.removeItem(fullPrefix + k);
      }
    },
  };
}

function resolveDefaultAreas(): { sync: StorageAreaLike; local: StorageAreaLike } {
  const chromeStorage =
    typeof globalThis !== 'undefined' && 'chrome' in globalThis
      ? (globalThis as { chrome?: typeof chrome }).chrome?.storage
      : undefined;

  if (chromeStorage?.sync && chromeStorage?.local) {
    return {
      sync: chromeStorage.sync,
      local: chromeStorage.local,
    };
  }
  return {
    sync: createLocalStorageArea('sync'),
    local: createLocalStorageArea('local'),
  };
}

export function createStorageService(areas?: {
  sync: StorageAreaLike;
  local: StorageAreaLike;
}): StorageService {
  const { sync, local } = areas ?? resolveDefaultAreas();
  const queues = new Map<string, Promise<unknown>>();
  let inFlightWrites = 0;
  let lastWriteFinishedAt = 0;

  function enqueue<T>(channel: string, task: () => Promise<T>): Promise<T> {
    const prev = queues.get(channel) ?? Promise.resolve();
    const run = async (): Promise<T> => {
      inFlightWrites += 1;
      try {
        return await task();
      } finally {
        inFlightWrites = Math.max(0, inFlightWrites - 1);
        lastWriteFinishedAt = Date.now();
      }
    };
    const next = prev.then(run, run);
    queues.set(channel, next.catch(() => {}));
    return next;
  }

  async function saveSharded<T>(prefix: string, items: T[]): Promise<void> {
    return enqueue(`sync:${prefix}`, async () => {
      const existingAll = await sync.get(null);
      const packed = packShardedCollection(prefix, items);
      const newCount = (packed[`${prefix}:meta`] as { count: number }).count;

      await sync.set(packed);

      const chunkRe = new RegExp(`^${prefix}:(\\d+)$`);
      const staleKeys: string[] = [];
      for (const k of Object.keys(existingAll)) {
        const m = chunkRe.exec(k);
        if (m && Number(m[1]) >= newCount) {
          staleKeys.push(k);
        }
      }
      if (staleKeys.length > 0) {
        await sync.remove(staleKeys);
      }
    });
  }

  function syncThemeMirror(
    theme: ThemeMode,
    accent: AccentId,
    skin: SurfaceSkin = 'classic',
    palette: ThemePalette = 'default'
  ): void {
    try {
      if (typeof localStorage !== 'undefined') {
        if (theme === 'system') {
          localStorage.removeItem('tabnegar:theme');
        } else {
          localStorage.setItem('tabnegar:theme', theme);
        }
        localStorage.setItem('tabnegar:accent', accent);
        localStorage.setItem('tabnegar:skin', skin);
        localStorage.setItem('tabnegar:palette', palette);
      }
    } catch {
      // Ignore storage access failures in restricted contexts
    }
  }

  return {
    async loadAll(): Promise<LoadedStorageData> {
      const [syncAll, localAll] = await Promise.all([
        sync.get(null),
        local.get(['notes', 'wallpaper', 'weatherCache', 'pomodoro']),
      ]);

      const settings = mergeSettings(syncAll.settings);
      const rawQa = unpackShardedCollection<unknown>('quickAccess', syncAll);
      const quickAccess = rawQa
        ? (sanitizeQuickAccessList(rawQa) ?? structuredClone(DEFAULT_QUICK_ACCESS))
        : structuredClone(DEFAULT_QUICK_ACCESS);
      const rawTodos = unpackShardedCollection<unknown>('todos', syncAll);
      const todos = rawTodos ? (sanitizeTodoList(rawTodos) ?? []) : [];
      const rawEvents = unpackShardedCollection<unknown>('calendarEvents', syncAll);
      const calendarEvents = rawEvents ? (sanitizeCalendarEvents(rawEvents) ?? []) : [];
      const notes = typeof localAll.notes === 'string' ? localAll.notes : '';
      const wallpaper = sanitizeWallpaperDataUrl(localAll.wallpaper);
      const weatherCache = sanitizeWeatherCache(localAll.weatherCache);
      const pomodoro = sanitizePomodoroState(localAll.pomodoro);

      return { settings, quickAccess, todos, calendarEvents, notes, wallpaper, weatherCache, pomodoro };
    },

    async saveSettings(settings: Settings): Promise<void> {
      await enqueue('sync:settings', async () => {
        await sync.set({ settings });
        syncThemeMirror(settings.theme, settings.accent, settings.skin, settings.palette);
      });
    },

    async saveQuickAccess(items: QuickAccessItem[]): Promise<void> {
      await saveSharded('quickAccess', items);
    },

    async saveTodos(items: TodoItem[]): Promise<void> {
      await saveSharded('todos', items);
    },

    async saveCalendarEvents(events: PersonalCalendarEvent[]): Promise<void> {
      await saveSharded('calendarEvents', events);
    },

    async saveNotes(notes: string): Promise<void> {
      await enqueue('local:notes', () => local.set({ notes }));
    },

    async saveWallpaper(dataUrl: string | null): Promise<void> {
      const clean = dataUrl === null ? null : sanitizeWallpaperDataUrl(dataUrl);
      if (dataUrl !== null && clean === null) {
        throw new Error('فرمت تصویر پس‌زمینه معتبر نیست.');
      }
      await enqueue('local:wallpaper', () =>
        clean === null ? local.remove('wallpaper') : local.set({ wallpaper: clean })
      );
    },

    async saveWeatherCache(cache: WeatherCache | null): Promise<void> {
      await enqueue('local:weatherCache', () =>
        cache === null ? local.remove('weatherCache') : local.set({ weatherCache: cache })
      );
    },

    async savePomodoro(pomodoro: PomodoroState): Promise<void> {
      await enqueue('local:pomodoro', () => local.set({ pomodoro }));
    },

    async clearAppearance(): Promise<void> {
      const fresh = structuredClone(DEFAULT_SETTINGS);
      await Promise.all([
        enqueue('sync:settings', () => sync.set({ settings: fresh })),
        enqueue('local:wallpaper', () => local.remove(['wallpaper', 'weatherCache'])),
      ]);
      syncThemeMirror(fresh.theme, fresh.accent, fresh.skin, fresh.palette);
    },

    async clearAll(): Promise<void> {
      const freshSettings = structuredClone(DEFAULT_SETTINGS);
      const freshQuickAccess = structuredClone(DEFAULT_QUICK_ACCESS);
      await Promise.all([
        enqueue('sync:settings', () => sync.set({ settings: freshSettings })),
        saveSharded('quickAccess', freshQuickAccess),
        saveSharded('todos', []),
        saveSharded('calendarEvents', []),
        enqueue('local:notes', () => local.remove(['notes', 'wallpaper', 'weatherCache', 'pomodoro'])),
      ]);
      syncThemeMirror(
        freshSettings.theme,
        freshSettings.accent,
        freshSettings.skin,
        freshSettings.palette
      );
    },

    syncThemeMirror,

    isLocalWriteActive(): boolean {
      return inFlightWrites > 0 || Date.now() - lastWriteFinishedAt < 350;
    },
  };
}
