import { mergeSettings } from './sanitize';
import {
  DEFAULT_QUICK_ACCESS,
  DEFAULT_SETTINGS,
  type AccentId,
  type QuickAccessItem,
  type Settings,
  type ThemeMode,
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
  notes: string;
  wallpaper: string | null;
  weatherCache: WeatherCache | null;
}

export interface StorageService {
  loadAll(): Promise<LoadedStorageData>;
  saveSettings(settings: Settings): Promise<void>;
  saveQuickAccess(items: QuickAccessItem[]): Promise<void>;
  saveTodos(items: TodoItem[]): Promise<void>;
  saveNotes(notes: string): Promise<void>;
  saveWallpaper(dataUrl: string | null): Promise<void>;
  saveWeatherCache(cache: WeatherCache | null): Promise<void>;
  clearAppearance(): Promise<void>;
  clearAll(): Promise<void>;
  syncThemeMirror(theme: ThemeMode, accent: AccentId): void;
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
    const candidate = [...current, item];
    const key = `${prefix}:${chunks.length}`;
    const size = utf8Bytes(key + JSON.stringify(candidate));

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

  // Fallback for legacy non-sharded array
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

async function saveSharded<T>(area: StorageAreaLike, prefix: string, items: T[]): Promise<void> {
  const existing = await area.get(`${prefix}:meta`);
  const prevMeta = existing[`${prefix}:meta`] as { count?: unknown } | undefined;
  const prevCount =
    prevMeta && typeof prevMeta.count === 'number' && Number.isInteger(prevMeta.count)
      ? prevMeta.count
      : 0;

  const packed = packShardedCollection(prefix, items);
  const newCount = (packed[`${prefix}:meta`] as { count: number }).count;

  await area.set(packed);

  if (prevCount > newCount) {
    const staleKeys: string[] = [];
    for (let i = newCount; i < prevCount; i++) {
      staleKeys.push(`${prefix}:${i}`);
    }
    await area.remove(staleKeys);
  }
}

export function createStorageService(areas?: {
  sync: StorageAreaLike;
  local: StorageAreaLike;
}): StorageService {
  const { sync, local } = areas ?? resolveDefaultAreas();

  function syncThemeMirror(theme: ThemeMode, accent: AccentId): void {
    try {
      if (typeof localStorage !== 'undefined') {
        if (theme === 'system') {
          localStorage.removeItem('tabnegar:theme');
        } else {
          localStorage.setItem('tabnegar:theme', theme);
        }
        localStorage.setItem('tabnegar:accent', accent);
      }
    } catch {
      // Ignore storage access failures in restricted contexts
    }
  }

  return {
    async loadAll(): Promise<LoadedStorageData> {
      const [syncAll, localAll] = await Promise.all([sync.get(null), local.get(['notes', 'wallpaper', 'weatherCache'])]);

      const settings = mergeSettings(syncAll.settings);
      const quickAccess =
        unpackShardedCollection<QuickAccessItem>('quickAccess', syncAll) ??
        structuredClone(DEFAULT_QUICK_ACCESS);
      const todos = unpackShardedCollection<TodoItem>('todos', syncAll) ?? [];
      const notes = typeof localAll.notes === 'string' ? localAll.notes : '';
      const wallpaper = typeof localAll.wallpaper === 'string' ? localAll.wallpaper : null;
      const weatherCache =
        localAll.weatherCache && typeof localAll.weatherCache === 'object'
          ? (localAll.weatherCache as WeatherCache)
          : null;

      return { settings, quickAccess, todos, notes, wallpaper, weatherCache };
    },

    async saveSettings(settings: Settings): Promise<void> {
      await sync.set({ settings });
      syncThemeMirror(settings.theme, settings.accent);
    },

    async saveQuickAccess(items: QuickAccessItem[]): Promise<void> {
      await saveSharded(sync, 'quickAccess', items);
    },

    async saveTodos(items: TodoItem[]): Promise<void> {
      await saveSharded(sync, 'todos', items);
    },

    async saveNotes(notes: string): Promise<void> {
      await local.set({ notes });
    },

    async saveWallpaper(dataUrl: string | null): Promise<void> {
      if (dataUrl === null) {
        await local.remove('wallpaper');
      } else {
        await local.set({ wallpaper: dataUrl });
      }
    },

    async saveWeatherCache(cache: WeatherCache | null): Promise<void> {
      if (cache === null) {
        await local.remove('weatherCache');
      } else {
        await local.set({ weatherCache: cache });
      }
    },

    async clearAppearance(): Promise<void> {
      const fresh = structuredClone(DEFAULT_SETTINGS);
      await Promise.all([
        sync.set({ settings: fresh }),
        local.remove(['wallpaper', 'weatherCache']),
      ]);
      syncThemeMirror(fresh.theme, fresh.accent);
    },

    async clearAll(): Promise<void> {
      const freshSettings = structuredClone(DEFAULT_SETTINGS);
      const freshQuickAccess = structuredClone(DEFAULT_QUICK_ACCESS);
      await Promise.all([
        sync.set({ settings: freshSettings }),
        saveSharded(sync, 'quickAccess', freshQuickAccess),
        saveSharded(sync, 'todos', []),
        local.remove(['notes', 'wallpaper', 'weatherCache']),
      ]);
      syncThemeMirror(freshSettings.theme, freshSettings.accent);
    },

    syncThemeMirror,
  };
}
