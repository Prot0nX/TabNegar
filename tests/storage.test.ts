import { describe, expect, it } from 'vitest';
import {
  MAX_URL_UTF8_BYTES,
  looksLikeUrl,
  mergeSettings,
  sanitizeUrl,
  sanitizeWallpaperDataUrl,
  validateBackupPayload,
} from '../src/core/sanitize';
import {
  SYNC_CHUNK_MAX_BYTES,
  createStorageService,
  packShardedCollection,
  unpackShardedCollection,
  type StorageAreaLike,
} from '../src/core/storage';
import { createStore } from '../src/core/store';
import {
  DEFAULT_QUICK_ACCESS,
  DEFAULT_SETTINGS,
  type QuickAccessItem,
  type TodoItem,
} from '../src/core/types';

function createQuotaMemoryArea(maxBytesPerItem?: number): StorageAreaLike & {
  dump(): Record<string, unknown>;
} {
  const data = new Map<string, unknown>();
  const encoder = new TextEncoder();

  return {
    async get(keys) {
      const result: Record<string, unknown> = {};
      if (keys === null || keys === undefined) {
        for (const [k, v] of data.entries()) result[k] = structuredClone(v);
        return result;
      }
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        if (data.has(k)) result[k] = structuredClone(data.get(k));
      }
      return result;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) {
        if (maxBytesPerItem !== undefined) {
          const size = encoder.encode(k + JSON.stringify(v)).length;
          if (size > maxBytesPerItem) {
            throw new Error(`QUOTA_BYTES_PER_ITEM quota exceeded for key ${k} (${size} bytes)`);
          }
        }
        data.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) data.delete(k);
    },
    dump() {
      return Object.fromEntries(data.entries());
    },
  };
}

describe('URL sanitization and detection (Review Focus #3)', () => {
  it('allows valid http/https URLs and auto-prepends https://', () => {
    expect(sanitizeUrl('github.com')).toBe('https://github.com/');
    expect(sanitizeUrl('https://example.com/path?a=1')).toBe('https://example.com/path?a=1');
    expect(sanitizeUrl('http://localhost:3000/test')).toBe('http://localhost:3000/test');
  });

  it('rejects javascript:, data:, file:, and invalid inputs', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeUrl('JAVASCRIPT:void(0)')).toBeNull();
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeUrl('file:///etc/passwd')).toBeNull();
    expect(sanitizeUrl('   ')).toBeNull();
    expect(sanitizeUrl('not a url with spaces')).toBeNull();
  });

  it('caps URL length at MAX_URL_UTF8_BYTES so a single item cannot breach sync quota', () => {
    const huge = `https://example.com/${'a'.repeat(MAX_URL_UTF8_BYTES + 100)}`;
    expect(sanitizeUrl(huge)).toBeNull();
  });

  it('validates wallpaper data URLs strictly to prevent CSS url() injection', () => {
    expect(sanitizeWallpaperDataUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(
      'data:image/webp;base64,UklGRh4AAABXRUJQ'
    );
    expect(sanitizeWallpaperDataUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(
      'data:image/jpeg;base64,/9j/4AAQ'
    );
    expect(sanitizeWallpaperDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeWallpaperDataUrl('https://evil.example/track.png')).toBeNull();
    expect(
      sanitizeWallpaperDataUrl('data:image/png;base64,AAA");background:url("https://evil.com')
    ).toBeNull();
  });

  it('distinguishes URL-like inputs from search queries', () => {
    expect(looksLikeUrl('github.com')).toBe(true);
    expect(looksLikeUrl('https://fa.wikipedia.org/wiki/ایران')).toBe(true);
    expect(looksLikeUrl('sub.domain.ir/page')).toBe(true);
    expect(looksLikeUrl('تقویم ۱۴۰۵')).toBe(false);
    expect(looksLikeUrl('hello world')).toBe(false);
  });
});

describe('sharded sync storage and quota safety (Review Focus #1)', () => {
  it('shards 100 long Persian todos under 6500 UTF-8 bytes per key and cleans orphan chunks on shrink', async () => {
    const syncArea = createQuotaMemoryArea(8192);
    const localArea = createQuotaMemoryArea();
    const storage = createStorageService({ sync: syncArea, local: localArea });
    const encoder = new TextEncoder();

    const persianText = 'یادداشت بسیار طولانی فارسی برای بررسی تقسیم‌بندی خودکار در حافظه همگام‌سازی کروم '.repeat(2).trim();
    const manyTodos: TodoItem[] = Array.from({ length: 100 }, (_, i) => ({
      id: `todo-${i}`,
      text: `${i + 1}: ${persianText}`.slice(0, 195).trim(),
      done: i % 3 === 0,
      createdAt: 1700000000000 + i,
    }));

    const packed = packShardedCollection('todos', manyTodos);
    for (const [key, val] of Object.entries(packed)) {
      const byteLen = encoder.encode(key + JSON.stringify(val)).length;
      expect(byteLen).toBeLessThanOrEqual(SYNC_CHUNK_MAX_BYTES + 200);
      expect(byteLen).toBeLessThan(8192);
    }

    await storage.saveTodos(manyTodos);
    const loaded = await storage.loadAll();
    expect(loaded.todos).toEqual(manyTodos);

    const chunkCountBefore = Object.keys(syncArea.dump()).filter((k) =>
      k.startsWith('todos:')
    ).length;
    expect(chunkCountBefore).toBeGreaterThan(3);

    // Shrink to 2 items and verify stale tail keys are deleted
    const twoTodos = manyTodos.slice(0, 2);
    await storage.saveTodos(twoTodos);
    const keysAfter = Object.keys(syncArea.dump()).filter((k) => k.startsWith('todos:'));
    expect(keysAfter).toEqual(['todos:meta', 'todos:0']);

    const loadedShrunk = await storage.loadAll();
    expect(loadedShrunk.todos).toEqual(twoTodos);
  });

  it('shards 60 quick-access items with long percent-encoded URLs safely', async () => {
    const syncArea = createQuotaMemoryArea(8192);
    const localArea = createQuotaMemoryArea();
    const storage = createStorageService({ sync: syncArea, local: localArea });

    const manySites: QuickAccessItem[] = Array.from({ length: 60 }, (_, i) => ({
      id: `qa-${i}`,
      title: `سایت پرکاربرد فارسی شماره ${i + 1}`,
      url: `https://example.com/${encodeURIComponent('مسیر-طولانی-فارسی-برای-تست-سقف-بایت')}/${i}?ref=tabnegar`,
    }));

    await storage.saveQuickAccess(manySites);
    const loaded = await storage.loadAll();
    expect(loaded.quickAccess).toEqual(manySites);
    expect(unpackShardedCollection('quickAccess', syncArea.dump())).toEqual(manySites);
  });
});

describe('backup validation and store reset separation (Review Focus #3)', () => {
  it('rejects malformed payloads and dangerous URLs without mutating existing store state', async () => {
    const badSchema = validateBackupPayload({ app: 'other', schemaVersion: 1 });
    expect(badSchema.ok).toBe(false);

    const badUrl = validateBackupPayload({
      app: 'tabnegar',
      schemaVersion: 1,
      exportedAt: '2026-12-30T10:00:00Z',
      settings: DEFAULT_SETTINGS,
      quickAccess: [{ id: 'x', title: 'XSS', url: 'javascript:alert(1)' }],
      todos: [],
      notes: '',
    });
    expect(badUrl.ok).toBe(false);

    const storage = createStorageService({
      sync: createQuotaMemoryArea(8192),
      local: createQuotaMemoryArea(),
    });
    const store = createStore(storage);
    await store.init();
    await store.setNotes('یادداشت مهم من');

    const res = await store.importBackup({ app: 'wrong' });
    expect(res.ok).toBe(false);
    expect(store.getState().notes).toBe('یادداشت مهم من');
  });

  it('resetAppearance preserves user data while resetAll performs a clean factory reset', async () => {
    const storage = createStorageService({
      sync: createQuotaMemoryArea(8192),
      local: createQuotaMemoryArea(),
    });
    const store = createStore(storage);
    await store.init();

    await store.updateSettings({ theme: 'dark', accent: 'rose', userName: 'مهدی' });
    await store.setWallpaper('data:image/webp;base64,AAAA');
    await store.setQuickAccess([{ id: 'custom-1', title: 'سایت من', url: 'https://my.site/' }]);
    await store.setTodos([{ id: 't1', text: 'کار مهم', done: false, createdAt: 1 }]);
    await store.setNotes('یادداشت ماندگار');

    await store.resetAppearance();
    expect(store.getState().settings.theme).toBe('system');
    expect(store.getState().settings.accent).toBe('cobalt');
    expect(store.getState().wallpaper).toBeNull();
    // Preserved!
    expect(store.getState().quickAccess).toHaveLength(1);
    expect(store.getState().todos).toHaveLength(1);
    expect(store.getState().notes).toBe('یادداشت ماندگار');

    await store.resetAll();
    expect(store.getState().quickAccess).toEqual(DEFAULT_QUICK_ACCESS);
    expect(store.getState().todos).toEqual([]);
    expect(store.getState().notes).toBe('');
  });

  it('sanitizes tampered persisted storage data on loadAll', async () => {
    const syncArea = createQuotaMemoryArea(8192);
    const localArea = createQuotaMemoryArea();
    await syncArea.set({
      'quickAccess:meta': { count: 1 },
      'quickAccess:0': [
        { id: 'good', title: 'گیت‌هاب', url: 'https://github.com/' },
        { id: 'xss', title: 'بدافزار', url: 'javascript:alert(1)' },
      ],
    });
    await localArea.set({
      wallpaper: 'data:image/svg+xml;base64,PHN2Zz4=',
      weatherCache: { broken: true },
    });

    const storage = createStorageService({ sync: syncArea, local: localArea });
    const loaded = await storage.loadAll();
    expect(loaded.quickAccess).toEqual([{ id: 'good', title: 'گیت‌هاب', url: 'https://github.com/' }]);
    expect(loaded.wallpaper).toBeNull();
    expect(loaded.weatherCache).toBeNull();
  });

  it('serializes concurrent sharded writes and cleans leaked orphan keys', async () => {
    const syncArea = createQuotaMemoryArea(8192);
    const localArea = createQuotaMemoryArea();
    // Seed a leaked orphan chunk beyond meta count
    await syncArea.set({ 'todos:9': [{ id: 'orphan', text: 'stale', done: false, createdAt: 0 }] });

    const storage = createStorageService({ sync: syncArea, local: localArea });
    const text = 'متن فارسی نسبتاً طولانی برای تولید چند قطعه در حافظه همگام‌سازی '.repeat(2).trim();
    const batch25: TodoItem[] = Array.from({ length: 25 }, (_, i) => ({
      id: `t-${i}`,
      text: `${i}-${text}`.slice(0, 180).trim(),
      done: false,
      createdAt: i,
    }));
    const batch2 = batch25.slice(0, 2);
    const batch20 = batch25.slice(0, 20);

    await storage.saveTodos(batch25);
    // Fire shrink and immediate grow concurrently — final state must keep all 20 items cleanly
    await Promise.all([storage.saveTodos(batch2), storage.saveTodos(batch20)]);
    const loaded = await storage.loadAll();
    expect(loaded.todos).toEqual(batch20);
    expect(Object.keys(syncArea.dump())).not.toContain('todos:9');
  });

  it('rolls back store state and invokes onError when storage persistence fails', async () => {
    const baseSync = createQuotaMemoryArea(8192);
    let failWrites = false;
    const failingSync: StorageAreaLike = {
      get: (k) => baseSync.get(k),
      remove: (k) => baseSync.remove(k),
      async set(items) {
        if (failWrites) throw new Error('QUOTA_BYTES quota exceeded');
        return baseSync.set(items);
      },
    };
    const errors: string[] = [];
    const storage = createStorageService({ sync: failingSync, local: createQuotaMemoryArea() });
    const store = createStore(storage, { onError: (msg) => errors.push(msg) });
    await store.init();
    const before = store.getState().todos;

    failWrites = true;
    const ok = await store.setTodos([{ id: 'x', text: 'fail me', done: false, createdAt: 1 }]);
    expect(ok).toBe(false);
    expect(store.getState().todos).toEqual(before);
    expect(errors.length).toBe(1);
  });

  it('clears stale weatherCache when importBackup switches weatherCity', async () => {
    const storage = createStorageService({
      sync: createQuotaMemoryArea(8192),
      local: createQuotaMemoryArea(),
    });
    const store = createStore(storage);
    await store.init();
    await store.setWeatherCache({
      cityName: 'تهران',
      latitude: 35.6892,
      longitude: 51.389,
      temperature: 10,
      apparentTemperature: 9,
      humidity: 40,
      weatherCode: 0,
      isDay: true,
      tempMin: 4,
      tempMax: 14,
      fetchedAt: Date.now(),
    });

    const backup = store.exportBackup();
    backup.settings.weatherCity = { name: 'شیراز', latitude: 29.5926, longitude: 52.5836 };
    const res = await store.importBackup(backup);
    expect(res.ok).toBe(true);
    expect(store.getState().weatherCache).toBeNull();
  });

  it('shards personal calendar events safely and keeps v1 backups backward-compatible', async () => {
    const syncArea = createQuotaMemoryArea(8192);
    const localArea = createQuotaMemoryArea();
    const storage = createStorageService({ sync: syncArea, local: localArea });
    const store = createStore(storage);
    await store.init();

    const ok = await store.setCalendarEvents([
      { id: 'ev-1', dateKey: '1405-10-09', title: 'جلسه برنامه‌ریزی محصول' },
      { id: 'ev-2', dateKey: '1405-10-15', title: 'تولد دوست قدیمی' },
    ]);
    expect(ok).toBe(true);

    const reloaded = await storage.loadAll();
    expect(reloaded.calendarEvents).toHaveLength(2);
    expect(reloaded.calendarEvents[0]?.title).toBe('جلسه برنامه‌ریزی محصول');

    // Legacy v1 backup without calendarEvents or quickAccessSpaces still imports cleanly
    const legacyBackup = {
      app: 'tabnegar',
      schemaVersion: 1,
      exportedAt: '2026-12-30T10:00:00Z',
      settings: { theme: 'dark', accent: 'emerald' },
      quickAccess: [{ id: 'q1', title: 'گیت‌هاب', url: 'https://github.com/' }],
      todos: [],
      notes: 'یادداشت قدیمی',
    };
    const res = await store.importBackup(legacyBackup);
    expect(res.ok).toBe(true);
    expect(store.getState().settings.quickAccessSpaces.length).toBeGreaterThanOrEqual(1);
    expect(store.getState().settings.skin).toBe('classic');
    expect(store.getState().settings.palette).toBe('default');
  });

  it('supports up to 12 quick-access columns and validates surface skins and palettes', async () => {
    expect(mergeSettings({ quickAccessColumns: 12 }).quickAccessColumns).toBe(12);
    expect(mergeSettings({ quickAccessColumns: 9 }).quickAccessColumns).toBe(9);
    expect(mergeSettings({ quickAccessColumns: 15 }).quickAccessColumns).toBe(12);
    expect(mergeSettings({ quickAccessColumns: 2 }).quickAccessColumns).toBe(4);

    const parsed = mergeSettings({ skin: 'liquid', palette: 'midnight' });
    expect(parsed.skin).toBe('liquid');
    expect(parsed.palette).toBe('midnight');

    const fallback = mergeSettings({ skin: 'neon-invalid', palette: 'unknown-palette' });
    expect(fallback.skin).toBe('classic');
    expect(fallback.palette).toBe('default');

    const storage = createStorageService({
      sync: createQuotaMemoryArea(8192),
      local: createQuotaMemoryArea(),
    });
    const store = createStore(storage);
    await store.init();

    await store.updateSettings({ skin: 'frosted', palette: 'nordic', quickAccessColumns: 12 });
    expect(store.getState().settings.skin).toBe('frosted');
    expect(store.getState().settings.palette).toBe('nordic');
    expect(store.getState().settings.quickAccessColumns).toBe(12);

    await store.resetAppearance();
    expect(store.getState().settings.skin).toBe('classic');
    expect(store.getState().settings.palette).toBe('default');
    expect(store.getState().settings.quickAccessColumns).toBe(6);
  });
});
