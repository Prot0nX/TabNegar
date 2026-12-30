import { clear, el } from '../core/dom';
import type { WeatherIconName } from '../core/icons';
import type { Store } from '../core/store';
import type { MotionMode, WeatherCache } from '../core/types';
import { mapWmoCode } from './weather';

export type AtmosphereMood = 'none' | WeatherIconName;

export interface AtmosphereResolveInput {
  motion: MotionMode;
  hasWallpaper: boolean;
  weatherVisible: boolean;
  weatherCache: WeatherCache | null;
  previewOverride: AtmosphereMood | null;
}

export interface WeatherPreviewOption {
  id: AtmosphereMood | 'auto';
  label: string;
  icon: WeatherIconName | 'refresh';
}

export const WEATHER_PREVIEW_OPTIONS: readonly WeatherPreviewOption[] = [
  { id: 'auto', label: 'خودکار', icon: 'refresh' },
  { id: 'sun', label: 'آفتابی', icon: 'sun' },
  { id: 'moon', label: 'شب صاف', icon: 'moon' },
  { id: 'cloud', label: 'ابری', icon: 'cloud' },
  { id: 'rain', label: 'بارانی', icon: 'rain' },
  { id: 'snow', label: 'برفی', icon: 'snow' },
  { id: 'storm', label: 'رعدوبرق', icon: 'storm' },
];

export function resolveAtmosphereMood(input: AtmosphereResolveInput): AtmosphereMood {
  if (input.motion !== 'full') return 'none';
  if (input.hasWallpaper) return 'none';
  if (input.previewOverride !== null) return input.previewOverride;
  if (!input.weatherVisible || !input.weatherCache) return 'none';
  return mapWmoCode(input.weatherCache.weatherCode, input.weatherCache.isDay).icon;
}

// Deterministic harmonic positions so particles feel organic with zero Math.random jitter
const RAIN_STREAKS: ReadonlyArray<[number, number, number]> = [
  [6, 1.15, -0.2], [13, 1.42, -0.8], [21, 1.22, -0.5], [29, 1.55, -1.1],
  [36, 1.18, -0.3], [44, 1.48, -0.9], [52, 1.25, -0.6], [59, 1.6, -1.3],
  [66, 1.2, -0.4], [74, 1.45, -1.0], [81, 1.3, -0.7], [88, 1.52, -0.1],
  [94, 1.28, -0.85], [18, 1.36, -1.2],
];

const SNOW_FLAKES: ReadonlyArray<[number, number, number, number]> = [
  [7, 7.2, -1.2, 4], [15, 8.8, -4.1, 3], [23, 6.4, -2.5, 5], [31, 9.2, -5.8, 3],
  [39, 7.6, -0.7, 4], [47, 8.4, -3.4, 5], [55, 6.9, -6.0, 3], [63, 9.5, -2.1, 4],
  [71, 7.4, -4.7, 3], [79, 8.6, -1.6, 5], [86, 6.7, -3.9, 4], [93, 9.0, -5.2, 3],
  [27, 8.1, -6.6, 4], [67, 7.8, -0.4, 3],
];

const NIGHT_STARS: ReadonlyArray<[number, number, number, number]> = [
  [12, 14, 3.8, -0.6], [24, 9, 4.6, -2.1], [38, 18, 3.4, -1.3], [54, 11, 5.1, -3.0],
  [69, 16, 4.2, -0.9], [82, 10, 3.6, -2.5], [91, 21, 4.8, -1.7], [18, 28, 4.4, -3.4],
  [77, 26, 3.9, -1.1],
];

export interface AtmosphereController {
  setPreview(mood: AtmosphereMood | null): void;
  getPreview(): AtmosphereMood | null;
  sync(): void;
}

export function mountWeatherAtmosphere(
  layerEl: HTMLElement,
  store: Store,
  onPreviewChange?: (preview: AtmosphereMood | null) => void
): AtmosphereController {
  let previewOverride: AtmosphereMood | null = null;
  let currentMood: AtmosphereMood = 'none';

  function renderMood(mood: AtmosphereMood): void {
    if (mood === currentMood) return;
    currentMood = mood;
    layerEl.dataset.mood = mood;
    clear(layerEl);

    if (mood === 'none') return;

    if (mood === 'sun') {
      layerEl.append(
        el('div', { className: 'atmo-sun-glow' }),
        el('div', { className: 'atmo-sun-halo' })
      );
      return;
    }

    if (mood === 'moon') {
      layerEl.appendChild(el('div', { className: 'atmo-moon-glow' }));
      for (const [x, y, dur, delay] of NIGHT_STARS) {
        const star = el('span', { className: 'atmo-star' });
        star.style.left = `${x}%`;
        star.style.top = `${y}%`;
        star.style.animationDuration = `${dur}s`;
        star.style.animationDelay = `${delay}s`;
        layerEl.appendChild(star);
      }
      return;
    }

    if (mood === 'cloud' || mood === 'cloud-sun' || mood === 'cloud-moon') {
      if (mood === 'cloud-sun') {
        layerEl.appendChild(el('div', { className: 'atmo-sun-glow is-soft' }));
      } else if (mood === 'cloud-moon') {
        layerEl.appendChild(el('div', { className: 'atmo-moon-glow' }));
        for (const [x, y, dur, delay] of NIGHT_STARS.slice(0, 5)) {
          const star = el('span', { className: 'atmo-star' });
          star.style.left = `${x}%`;
          star.style.top = `${y}%`;
          star.style.animationDuration = `${dur}s`;
          star.style.animationDelay = `${delay}s`;
          layerEl.appendChild(star);
        }
      }
      layerEl.append(
        el('div', { className: 'atmo-cloud atmo-cloud-1' }),
        el('div', { className: 'atmo-cloud atmo-cloud-2' })
      );
      return;
    }

    if (mood === 'fog') {
      layerEl.append(
        el('div', { className: 'atmo-fog atmo-fog-1' }),
        el('div', { className: 'atmo-fog atmo-fog-2' })
      );
      return;
    }

    if (mood === 'rain' || mood === 'storm') {
      for (const [x, dur, delay] of RAIN_STREAKS) {
        const drop = el('span', {
          className: mood === 'storm' ? 'atmo-rain-drop is-storm' : 'atmo-rain-drop',
        });
        drop.style.left = `${x}%`;
        drop.style.animationDuration = `${mood === 'storm' ? (dur * 0.78).toFixed(2) : dur}s`;
        drop.style.animationDelay = `${delay}s`;
        layerEl.appendChild(drop);
      }
      if (mood === 'storm') {
        layerEl.appendChild(el('div', { className: 'atmo-lightning' }));
      }
      return;
    }

    if (mood === 'snow') {
      for (const [x, dur, delay, size] of SNOW_FLAKES) {
        const flake = el('span', { className: 'atmo-snow-flake' });
        flake.style.left = `${x}%`;
        flake.style.width = `${size}px`;
        flake.style.height = `${size}px`;
        flake.style.animationDuration = `${dur}s`;
        flake.style.animationDelay = `${delay}s`;
        layerEl.appendChild(flake);
      }
    }
  }

  function sync(): void {
    const state = store.getState();
    const hasWallpaper = state.settings.background.kind === 'image' && Boolean(state.wallpaper);
    const mood = resolveAtmosphereMood({
      motion: state.settings.motion,
      hasWallpaper,
      weatherVisible: state.settings.visibility.weather,
      weatherCache: state.weatherCache,
      previewOverride,
    });
    renderMood(mood);
  }

  store.subscribe((_, changed) => {
    if (
      changed === 'settings' ||
      changed === 'weatherCache' ||
      changed === 'wallpaper' ||
      changed === 'all'
    ) {
      sync();
    }
  });

  sync();

  return {
    setPreview(mood) {
      previewOverride = mood;
      sync();
      onPreviewChange?.(mood);
    },
    getPreview() {
      return previewOverride;
    },
    sync,
  };
}
