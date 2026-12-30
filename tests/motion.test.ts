import { describe, expect, it } from 'vitest';
import {
  resolveAtmosphereMood,
  type AtmosphereMood,
} from '../src/features/weather-atmosphere';
import { mergeSettings, validateBackupPayload } from '../src/core/sanitize';
import { DEFAULT_SETTINGS, type WeatherCache } from '../src/core/types';

const sampleRainCache: WeatherCache = {
  cityName: 'تهران',
  latitude: 35.6892,
  longitude: 51.389,
  temperature: 9,
  apparentTemperature: 7,
  humidity: 72,
  weatherCode: 61,
  isDay: true,
  tempMin: 5,
  tempMax: 12,
  fetchedAt: Date.now(),
};

describe('weather atmosphere resolver', () => {
  it('returns the live weather mood when motion is full on solid/gradient backgrounds', () => {
    expect(
      resolveAtmosphereMood({
        motion: 'full',
        hasWallpaper: false,
        weatherVisible: true,
        weatherCache: sampleRainCache,
        previewOverride: null,
      })
    ).toBe('rain');
  });

  it('disables background atmosphere when motion is interactive or off', () => {
    expect(
      resolveAtmosphereMood({
        motion: 'interactive',
        hasWallpaper: false,
        weatherVisible: true,
        weatherCache: sampleRainCache,
        previewOverride: 'snow',
      })
    ).toBe('none');

    expect(
      resolveAtmosphereMood({
        motion: 'off',
        hasWallpaper: false,
        weatherVisible: true,
        weatherCache: sampleRainCache,
        previewOverride: 'sun',
      })
    ).toBe('none');
  });

  it('disables background atmosphere over custom photo wallpaper', () => {
    expect(
      resolveAtmosphereMood({
        motion: 'full',
        hasWallpaper: true,
        weatherVisible: true,
        weatherCache: sampleRainCache,
        previewOverride: null,
      })
    ).toBe('none');
  });

  it('stays calm (none) when weather is hidden or offline, unless manual preview is active', () => {
    expect(
      resolveAtmosphereMood({
        motion: 'full',
        hasWallpaper: false,
        weatherVisible: false,
        weatherCache: sampleRainCache,
        previewOverride: null,
      })
    ).toBe('none');

    expect(
      resolveAtmosphereMood({
        motion: 'full',
        hasWallpaper: false,
        weatherVisible: true,
        weatherCache: null,
        previewOverride: null,
      })
    ).toBe('none');

    const preview: AtmosphereMood = 'storm';
    expect(
      resolveAtmosphereMood({
        motion: 'full',
        hasWallpaper: false,
        weatherVisible: true,
        weatherCache: null,
        previewOverride: preview,
      })
    ).toBe('storm');
  });
});

describe('motion setting validation and backup compatibility', () => {
  it('defaults motion to full and preserves valid motion modes in mergeSettings and backups', () => {
    expect(DEFAULT_SETTINGS.motion).toBe('full');
    expect(mergeSettings({ motion: 'interactive' }).motion).toBe('interactive');
    expect(mergeSettings({ motion: 'off' }).motion).toBe('off');
    expect(mergeSettings({ motion: 'invalid-value' }).motion).toBe('full');

    const res = validateBackupPayload({
      app: 'tabnegar',
      schemaVersion: 1,
      exportedAt: '2026-12-30T12:00:00Z',
      settings: { ...DEFAULT_SETTINGS, motion: 'interactive' },
      quickAccess: [],
      todos: [],
      notes: '',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.settings.motion).toBe('interactive');
    }
  });
});
