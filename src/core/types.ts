export type ThemeMode = 'system' | 'light' | 'dark';
export type AccentId = 'cobalt' | 'slate' | 'emerald' | 'amber' | 'rose';
export type BackgroundKind = 'solid' | 'gradient' | 'image';
export type GradientPreset = 'mist' | 'sand' | 'dusk' | 'pine';
export type NumeralSystem = 'fa' | 'en';
export type CalendarViewMode = 'jalali' | 'gregorian';
export type MotionMode = 'full' | 'interactive' | 'off';

export interface CityLocation {
  name: string;
  region?: string;
  latitude: number;
  longitude: number;
}

export interface Settings {
  schemaVersion: 1;
  theme: ThemeMode;
  accent: AccentId;
  background: {
    kind: BackgroundKind;
    gradient: GradientPreset;
    imageDim: number;
    imageBlur: number;
  };
  visibility: {
    clock: boolean;
    greeting: boolean;
    search: boolean;
    quickAccess: boolean;
    weather: boolean;
  };
  userName: string;
  clock24h: boolean;
  showSeconds: boolean;
  numerals: NumeralSystem;
  quickAccessColumns: number;
  motion: MotionMode;
  weatherCity: CityLocation;
}

export interface QuickAccessItem {
  id: string;
  title: string;
  url: string;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}

export interface WeatherCache {
  cityName: string;
  latitude: number;
  longitude: number;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  weatherCode: number;
  isDay: boolean;
  tempMin: number;
  tempMax: number;
  fetchedAt: number;
}

export interface BackupPayload {
  app: 'tabnegar';
  schemaVersion: 1;
  exportedAt: string;
  settings: Settings;
  quickAccess: QuickAccessItem[];
  todos: TodoItem[];
  notes: string;
}

export const DEFAULT_CITY: CityLocation = {
  name: 'تهران',
  region: 'تهران، ایران',
  latitude: 35.6892,
  longitude: 51.389,
};

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: 1,
  theme: 'system',
  accent: 'cobalt',
  background: {
    kind: 'solid',
    gradient: 'mist',
    imageDim: 35,
    imageBlur: 4,
  },
  visibility: {
    clock: true,
    greeting: true,
    search: true,
    quickAccess: true,
    weather: true,
  },
  userName: '',
  clock24h: true,
  showSeconds: false,
  numerals: 'fa',
  quickAccessColumns: 6,
  motion: 'full',
  weatherCity: { ...DEFAULT_CITY },
};

export const DEFAULT_QUICK_ACCESS: QuickAccessItem[] = [
  { id: 'qa-google', title: 'گوگل', url: 'https://www.google.com/' },
  { id: 'qa-github', title: 'گیت‌هاب', url: 'https://github.com/' },
  { id: 'qa-youtube', title: 'یوتیوب', url: 'https://www.youtube.com/' },
  { id: 'qa-wikipedia', title: 'ویکی‌پدیا', url: 'https://fa.wikipedia.org/' },
  { id: 'qa-gmail', title: 'جیمیل', url: 'https://mail.google.com/' },
];

export const VALID_THEMES: readonly ThemeMode[] = ['system', 'light', 'dark'];
export const VALID_ACCENTS: readonly AccentId[] = ['cobalt', 'slate', 'emerald', 'amber', 'rose'];
export const VALID_BG_KINDS: readonly BackgroundKind[] = ['solid', 'gradient', 'image'];
export const VALID_GRADIENTS: readonly GradientPreset[] = ['mist', 'sand', 'dusk', 'pine'];
export const VALID_NUMERALS: readonly NumeralSystem[] = ['fa', 'en'];
export const VALID_MOTIONS: readonly MotionMode[] = ['full', 'interactive', 'off'];
