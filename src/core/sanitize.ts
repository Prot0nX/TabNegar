import {
  DEFAULT_CITY,
  DEFAULT_POMODORO,
  DEFAULT_SETTINGS,
  DEFAULT_SPACES,
  DEFAULT_SPACE_ID,
  VALID_ACCENTS,
  VALID_BG_KINDS,
  VALID_GRADIENTS,
  VALID_MOTIONS,
  VALID_NUMERALS,
  VALID_PALETTES,
  VALID_SKINS,
  VALID_THEMES,
  type BackupPayload,
  type CityLocation,
  type DailyForecastItem,
  type PersonalCalendarEvent,
  type PomodoroState,
  type QuickAccessItem,
  type QuickAccessSpace,
  type Settings,
  type TodoItem,
  type WeatherCache,
} from './types';

export const MAX_QUICK_ACCESS = 60;
export const MAX_TODOS = 100;
export const MAX_TODO_LENGTH = 200;
export const MAX_NOTES_LENGTH = 100_000;
export const MAX_URL_UTF8_BYTES = 2048;
export const MAX_CALENDAR_EVENTS = 120;
export const MAX_CALENDAR_EVENT_LENGTH = 80;
export const MAX_SPACES = 4;

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const encoder = new TextEncoder();
const EXPLICIT_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const BARE_HOST_RE = /^(localhost(:\d+)?|([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?)(\/[^\s]*)?$/;
const WALLPAPER_DATA_URL_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeWallpaperDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length > 2_500_000) return null;
  return WALLPAPER_DATA_URL_RE.test(raw) ? raw : null;
}

export function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  let candidate = trimmed;
  if (EXPLICIT_SCHEME_RE.test(trimmed)) {
    const lower = trimmed.toLowerCase();
    if (!lower.startsWith('http://') && !lower.startsWith('https://')) {
      return null;
    }
  } else {
    if (!BARE_HOST_RE.test(trimmed)) return null;
    candidate = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    if (encoder.encode(parsed.href).length > MAX_URL_UTF8_BYTES) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function looksLikeUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) {
    return sanitizeUrl(trimmed) !== null;
  }
  return BARE_HOST_RE.test(trimmed);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sanitizeCity(raw: unknown): CityLocation {
  if (!isRecord(raw)) return { ...DEFAULT_CITY };
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 60) : DEFAULT_CITY.name;
  const lat = typeof raw.latitude === 'number' && Number.isFinite(raw.latitude) && raw.latitude >= -90 && raw.latitude <= 90
    ? raw.latitude
    : DEFAULT_CITY.latitude;
  const lon = typeof raw.longitude === 'number' && Number.isFinite(raw.longitude) && raw.longitude >= -180 && raw.longitude <= 180
    ? raw.longitude
    : DEFAULT_CITY.longitude;
  const region = typeof raw.region === 'string' && raw.region.trim() ? raw.region.trim().slice(0, 80) : undefined;
  return region ? { name, region, latitude: lat, longitude: lon } : { name, latitude: lat, longitude: lon };
}

function sanitizeSpaces(raw: unknown): QuickAccessSpace[] {
  if (!Array.isArray(raw)) return structuredClone(DEFAULT_SPACES);
  const out: QuickAccessSpace[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, MAX_SPACES)) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue;
    const id = item.id.trim().slice(0, 24);
    const name = item.name.trim().slice(0, 24);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name });
  }
  return out.length > 0 ? out : structuredClone(DEFAULT_SPACES);
}

export function mergeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return structuredClone(DEFAULT_SETTINGS);

  const bgRaw = isRecord(raw.background) ? raw.background : {};
  const visRaw = isRecord(raw.visibility) ? raw.visibility : {};
  const spaces = sanitizeSpaces(raw.quickAccessSpaces);
  const rawActiveSpace = typeof raw.activeSpaceId === 'string' ? raw.activeSpaceId.trim() : DEFAULT_SPACE_ID;
  const activeSpaceId = spaces.some((s) => s.id === rawActiveSpace)
    ? rawActiveSpace
    : (spaces[0]?.id ?? DEFAULT_SPACE_ID);

  return {
    schemaVersion: 1,
    theme: VALID_THEMES.includes(raw.theme as Settings['theme'])
      ? (raw.theme as Settings['theme'])
      : DEFAULT_SETTINGS.theme,
    skin: VALID_SKINS.includes(raw.skin as Settings['skin'])
      ? (raw.skin as Settings['skin'])
      : DEFAULT_SETTINGS.skin,
    palette: VALID_PALETTES.includes(raw.palette as Settings['palette'])
      ? (raw.palette as Settings['palette'])
      : DEFAULT_SETTINGS.palette,
    accent: VALID_ACCENTS.includes(raw.accent as Settings['accent'])
      ? (raw.accent as Settings['accent'])
      : DEFAULT_SETTINGS.accent,
    background: {
      kind: VALID_BG_KINDS.includes(bgRaw.kind as Settings['background']['kind'])
        ? (bgRaw.kind as Settings['background']['kind'])
        : DEFAULT_SETTINGS.background.kind,
      gradient: VALID_GRADIENTS.includes(bgRaw.gradient as Settings['background']['gradient'])
        ? (bgRaw.gradient as Settings['background']['gradient'])
        : DEFAULT_SETTINGS.background.gradient,
      imageDim: clamp(bgRaw.imageDim as number, 0, 75, DEFAULT_SETTINGS.background.imageDim),
      imageBlur: clamp(bgRaw.imageBlur as number, 0, 20, DEFAULT_SETTINGS.background.imageBlur),
    },
    visibility: {
      clock: typeof visRaw.clock === 'boolean' ? visRaw.clock : DEFAULT_SETTINGS.visibility.clock,
      greeting: typeof visRaw.greeting === 'boolean' ? visRaw.greeting : DEFAULT_SETTINGS.visibility.greeting,
      search: typeof visRaw.search === 'boolean' ? visRaw.search : DEFAULT_SETTINGS.visibility.search,
      quickAccess: typeof visRaw.quickAccess === 'boolean' ? visRaw.quickAccess : DEFAULT_SETTINGS.visibility.quickAccess,
      weather: typeof visRaw.weather === 'boolean' ? visRaw.weather : DEFAULT_SETTINGS.visibility.weather,
      timer: typeof visRaw.timer === 'boolean' ? visRaw.timer : DEFAULT_SETTINGS.visibility.timer,
    },
    userName: typeof raw.userName === 'string' ? raw.userName.trim().slice(0, 40) : DEFAULT_SETTINGS.userName,
    clock24h: typeof raw.clock24h === 'boolean' ? raw.clock24h : DEFAULT_SETTINGS.clock24h,
    showSeconds: typeof raw.showSeconds === 'boolean' ? raw.showSeconds : DEFAULT_SETTINGS.showSeconds,
    numerals: VALID_NUMERALS.includes(raw.numerals as Settings['numerals'])
      ? (raw.numerals as Settings['numerals'])
      : DEFAULT_SETTINGS.numerals,
    quickAccessColumns: clamp(raw.quickAccessColumns as number, 4, 12, DEFAULT_SETTINGS.quickAccessColumns),
    quickAccessSpaces: spaces,
    activeSpaceId,
    motion: VALID_MOTIONS.includes(raw.motion as Settings['motion'])
      ? (raw.motion as Settings['motion'])
      : DEFAULT_SETTINGS.motion,
    weatherCity: sanitizeCity(raw.weatherCity),
  };
}

export function sanitizeQuickAccessList(raw: unknown): QuickAccessItem[] | null {
  if (!Array.isArray(raw)) return null;
  const out: QuickAccessItem[] = [];
  const seenIds = new Set<string>();
  for (const item of raw.slice(0, MAX_QUICK_ACCESS)) {
    if (!isRecord(item) || typeof item.title !== 'string' || typeof item.url !== 'string') continue;
    const cleanUrl = sanitizeUrl(item.url);
    const title = item.title.trim().slice(0, 60);
    if (!cleanUrl || !title) continue;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 48) : `qa-${out.length}`;
    if (seenIds.has(id)) id = `${id}-${out.length}`;
    seenIds.add(id);
    const spaceId = typeof item.spaceId === 'string' && item.spaceId.trim() ? item.spaceId.trim().slice(0, 24) : undefined;
    out.push(spaceId ? { id, title, url: cleanUrl, spaceId } : { id, title, url: cleanUrl });
  }
  return out;
}

export function sanitizeCalendarEvents(raw: unknown): PersonalCalendarEvent[] | null {
  if (!Array.isArray(raw)) return null;
  const out: PersonalCalendarEvent[] = [];
  const seenIds = new Set<string>();
  for (const item of raw.slice(0, MAX_CALENDAR_EVENTS)) {
    if (!isRecord(item) || typeof item.dateKey !== 'string' || typeof item.title !== 'string') continue;
    const dateKey = item.dateKey.trim();
    const title = item.title.trim().slice(0, MAX_CALENDAR_EVENT_LENGTH);
    if (!DATE_KEY_RE.test(dateKey) || !title) continue;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 48) : `ev-${out.length}`;
    if (seenIds.has(id)) id = `${id}-${out.length}`;
    seenIds.add(id);
    out.push({ id, dateKey, title });
  }
  return out;
}

export function sanitizePomodoroState(raw: unknown): PomodoroState {
  if (!isRecord(raw)) return structuredClone(DEFAULT_POMODORO);
  const mode = raw.mode === 'break' ? 'break' : 'focus';
  const focusMinutes = clamp(raw.focusMinutes as number, 5, 90, DEFAULT_POMODORO.focusMinutes);
  const breakMinutes = clamp(raw.breakMinutes as number, 1, 30, DEFAULT_POMODORO.breakMinutes);
  const running = typeof raw.running === 'boolean' ? raw.running : false;
  const endAt = typeof raw.endAt === 'number' && Number.isFinite(raw.endAt) ? raw.endAt : null;
  const defaultMs = (mode === 'focus' ? focusMinutes : breakMinutes) * 60 * 1000;
  const remainingMs =
    typeof raw.remainingMs === 'number' && Number.isFinite(raw.remainingMs) && raw.remainingMs >= 0
      ? Math.min(raw.remainingMs, 120 * 60 * 1000)
      : defaultMs;
  const muted = typeof raw.muted === 'boolean' ? raw.muted : false;
  return { mode, running: running && endAt !== null, endAt: running ? endAt : null, remainingMs, focusMinutes, breakMinutes, muted };
}

export function sanitizeTodoList(raw: unknown): TodoItem[] | null {
  if (!Array.isArray(raw)) return null;
  const out: TodoItem[] = [];
  const seenIds = new Set<string>();
  for (const item of raw.slice(0, MAX_TODOS)) {
    if (!isRecord(item) || typeof item.text !== 'string' || typeof item.done !== 'boolean') continue;
    const text = item.text.trim().slice(0, MAX_TODO_LENGTH);
    if (!text) continue;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 48) : `td-${out.length}`;
    if (seenIds.has(id)) id = `${id}-${out.length}`;
    seenIds.add(id);
    const createdAt = typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now();
    out.push({ id, text, done: item.done, createdAt });
  }
  return out;
}

export function sanitizeWeatherCache(raw: unknown): WeatherCache | null {
  if (!isRecord(raw)) return null;
  const numFields = [
    raw.latitude,
    raw.longitude,
    raw.temperature,
    raw.apparentTemperature,
    raw.humidity,
    raw.weatherCode,
    raw.tempMin,
    raw.tempMax,
    raw.fetchedAt,
  ];
  if (
    typeof raw.cityName !== 'string' ||
    !raw.cityName.trim() ||
    typeof raw.isDay !== 'boolean' ||
    numFields.some((n) => typeof n !== 'number' || !Number.isFinite(n))
  ) {
    return null;
  }
  let daily: DailyForecastItem[] | undefined;
  if (Array.isArray(raw.daily)) {
    const validDays: DailyForecastItem[] = [];
    for (const d of raw.daily.slice(0, 7)) {
      if (
        isRecord(d) &&
        typeof d.date === 'string' &&
        DATE_KEY_RE.test(d.date) &&
        typeof d.weatherCode === 'number' &&
        Number.isFinite(d.weatherCode) &&
        typeof d.tempMin === 'number' &&
        Number.isFinite(d.tempMin) &&
        typeof d.tempMax === 'number' &&
        Number.isFinite(d.tempMax)
      ) {
        validDays.push({
          date: d.date,
          weatherCode: d.weatherCode,
          tempMin: d.tempMin,
          tempMax: d.tempMax,
        });
      }
    }
    if (validDays.length > 0) daily = validDays;
  }

  return {
    cityName: raw.cityName.trim().slice(0, 60),
    latitude: raw.latitude as number,
    longitude: raw.longitude as number,
    temperature: raw.temperature as number,
    apparentTemperature: raw.apparentTemperature as number,
    humidity: raw.humidity as number,
    weatherCode: raw.weatherCode as number,
    isDay: raw.isDay,
    tempMin: raw.tempMin as number,
    tempMax: raw.tempMax as number,
    fetchedAt: raw.fetchedAt as number,
    ...(daily ? { daily } : {}),
  };
}

export function validateBackupPayload(
  raw: unknown
): { ok: true; data: BackupPayload } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: 'فرمت فایل پشتیبان نامعتبر است (باید یک فایل JSON معتبر باشد).' };
  }
  if (raw.app !== 'tabnegar') {
    return { ok: false, error: 'این فایل متعلق به اکستنشن تب‌نگار نیست.' };
  }
  if (raw.schemaVersion !== 1) {
    return { ok: false, error: 'نسخه فایل پشتیبان پشتیبانی نمی‌شود.' };
  }
  if (!isRecord(raw.settings) || !Array.isArray(raw.quickAccess) || !Array.isArray(raw.todos) || typeof raw.notes !== 'string') {
    return { ok: false, error: 'ساختار فایل پشتیبان ناقص است و قابل بازیابی نیست.' };
  }

  const quickAccess: QuickAccessItem[] = [];
  for (const item of raw.quickAccess.slice(0, MAX_QUICK_ACCESS)) {
    if (!isRecord(item) || typeof item.title !== 'string' || typeof item.url !== 'string') {
      return { ok: false, error: 'یکی از آیتم‌های دسترسی سریع در فایل پشتیبان نامعتبر است.' };
    }
    const cleanUrl = sanitizeUrl(item.url);
    if (!cleanUrl) {
      return { ok: false, error: `نشانی نامعتبر یا ناامن در دسترسی سریع یافت شد: ${item.url.slice(0, 40)}` };
    }
    const title = item.title.trim().slice(0, 60);
    if (!title) {
      return { ok: false, error: 'عنوان یکی از سایت‌های دسترسی سریع خالی است.' };
    }
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 48) : `qa-${quickAccess.length}`;
    const spaceId = typeof item.spaceId === 'string' && item.spaceId.trim() ? item.spaceId.trim().slice(0, 24) : undefined;
    quickAccess.push(spaceId ? { id, title, url: cleanUrl, spaceId } : { id, title, url: cleanUrl });
  }

  const todos: TodoItem[] = [];
  for (const item of raw.todos.slice(0, MAX_TODOS)) {
    if (!isRecord(item) || typeof item.text !== 'string' || typeof item.done !== 'boolean') {
      return { ok: false, error: 'یکی از آیتم‌های لیست کارها در فایل پشتیبان نامعتبر است.' };
    }
    const text = item.text.trim().slice(0, MAX_TODO_LENGTH);
    if (!text) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 48) : `todo-${todos.length}`;
    const createdAt = typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now();
    todos.push({ id, text, done: item.done, createdAt });
  }

  const settings = mergeSettings(raw.settings);
  // Wallpapers are local-only; avoid activating image mode when no local image is included in backup
  if (settings.background.kind === 'image') {
    settings.background.kind = 'solid';
  }

  const calendarEvents =
    raw.calendarEvents !== undefined ? (sanitizeCalendarEvents(raw.calendarEvents) ?? []) : [];

  return {
    ok: true,
    data: {
      app: 'tabnegar',
      schemaVersion: 1,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      settings,
      quickAccess,
      todos,
      notes: raw.notes.slice(0, MAX_NOTES_LENGTH),
      calendarEvents,
    },
  };
}
