import {
  PERSIAN_WEEKDAYS_LONG,
  getPersianWeekdayIndex,
} from '../calendar/jalali';
import {
  anchorPopoverToTrigger,
  applyInstantMode,
  clear,
  clearInstantAfterFrame,
  el,
} from '../core/dom';
import { icon, type WeatherIconName } from '../core/icons';
import { formatDigits, pad2 } from '../core/numerals';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { CityLocation, DailyForecastItem, WeatherCache } from '../core/types';

export const WEATHER_TTL_MS = 30 * 60 * 1000;
const WEATHER_TIMEOUT_MS = 6000;

export function mapWmoCode(
  code: number,
  isDay: boolean
): { label: string; icon: WeatherIconName } {
  if (code === 0) {
    return isDay ? { label: 'آفتابی', icon: 'sun' } : { label: 'صاف', icon: 'moon' };
  }
  if (code === 1 || code === 2) {
    return isDay
      ? { label: 'نیمه‌ابری', icon: 'cloud-sun' }
      : { label: 'نیمه‌ابری', icon: 'cloud-moon' };
  }
  if (code === 3) {
    return { label: 'ابری', icon: 'cloud' };
  }
  if (code === 45 || code === 48) {
    return { label: 'مه‌آلود', icon: 'fog' };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'بارانی', icon: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'برفی', icon: 'snow' };
  }
  if (code >= 95 && code <= 99) {
    return { label: 'رعدوبرق', icon: 'storm' };
  }
  return { label: 'ملایم', icon: 'cloud' };
}

export function isWeatherStale(
  cache: WeatherCache | null,
  city: CityLocation,
  nowMs = Date.now()
): boolean {
  if (!cache) return true;
  if (!cache.daily || cache.daily.length < 2) return true;
  if (
    Math.abs(cache.latitude - city.latitude) > 0.02 ||
    Math.abs(cache.longitude - city.longitude) > 0.02 ||
    cache.cityName !== city.name
  ) {
    return true;
  }
  return nowMs - cache.fetchedAt > WEATHER_TTL_MS;
}

async function fetchWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = WEATHER_TIMEOUT_MS,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchWeather(
  city: CityLocation,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<WeatherCache> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(city.latitude)}` +
    `&longitude=${encodeURIComponent(city.longitude)}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5`;

  const response = await fetchWithTimeout(url, fetchImpl, WEATHER_TIMEOUT_MS, signal);
  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    current?: {
      temperature_2m?: unknown;
      apparent_temperature?: unknown;
      relative_humidity_2m?: unknown;
      weather_code?: unknown;
      is_day?: unknown;
    };
    daily?: {
      time?: unknown[];
      weather_code?: unknown[];
      temperature_2m_min?: unknown[];
      temperature_2m_max?: unknown[];
    };
  };

  const cur = data?.current;
  const minArr = data?.daily?.temperature_2m_min;
  const maxArr = data?.daily?.temperature_2m_max;
  const timeArr = data?.daily?.time;
  const codeArr = data?.daily?.weather_code;

  if (
    !cur ||
    typeof cur.temperature_2m !== 'number' ||
    typeof cur.apparent_temperature !== 'number' ||
    typeof cur.relative_humidity_2m !== 'number' ||
    typeof cur.weather_code !== 'number' ||
    !Array.isArray(minArr) ||
    !Array.isArray(maxArr) ||
    typeof minArr[0] !== 'number' ||
    typeof maxArr[0] !== 'number'
  ) {
    throw new Error('Malformed Open-Meteo payload');
  }

  const daily: DailyForecastItem[] = [];
  if (Array.isArray(timeArr) && Array.isArray(codeArr)) {
    const count = Math.min(5, timeArr.length, codeArr.length, minArr.length, maxArr.length);
    for (let i = 0; i < count; i++) {
      const date = timeArr[i];
      const wCode = codeArr[i];
      const tMin = minArr[i];
      const tMax = maxArr[i];
      if (
        typeof date === 'string' &&
        typeof wCode === 'number' &&
        typeof tMin === 'number' &&
        typeof tMax === 'number'
      ) {
        daily.push({
          date,
          weatherCode: wCode,
          tempMin: Math.round(tMin),
          tempMax: Math.round(tMax),
        });
      }
    }
  }

  return {
    cityName: city.name,
    latitude: city.latitude,
    longitude: city.longitude,
    temperature: Math.round(cur.temperature_2m),
    apparentTemperature: Math.round(cur.apparent_temperature),
    humidity: Math.round(cur.relative_humidity_2m),
    weatherCode: cur.weather_code,
    isDay: cur.is_day === 1,
    tempMin: Math.round(minArr[0]),
    tempMax: Math.round(maxArr[0]),
    fetchedAt: Date.now(),
    ...(daily.length > 0 ? { daily } : {}),
  };
}

export interface CitySearchResult {
  cities: CityLocation[];
  suggestedFromTypo: boolean;
}

async function fetchOpenMeteoCities(
  query: string,
  fetchImpl: typeof fetch
): Promise<CityLocation[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query
  )}&count=5&language=fa&format=json`;

  const response = await fetchWithTimeout(url, fetchImpl);
  if (!response.ok) {
    throw new Error(`Geocoding HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    results?: Array<{
      name?: unknown;
      admin1?: unknown;
      country?: unknown;
      latitude?: unknown;
      longitude?: unknown;
    }>;
  };

  if (!Array.isArray(data?.results)) return [];

  const out: CityLocation[] = [];
  for (const item of data.results) {
    if (
      typeof item.name === 'string' &&
      typeof item.latitude === 'number' &&
      typeof item.longitude === 'number'
    ) {
      const regionParts = [item.admin1, item.country].filter(
        (p): p is string => typeof p === 'string' && p.trim().length > 0
      );
      out.push({
        name: item.name,
        region: regionParts.length > 0 ? regionParts.join('، ') : undefined,
        latitude: item.latitude,
        longitude: item.longitude,
      });
    }
  }
  return out;
}

function mergeCityLists(primary: CityLocation[], secondary: CityLocation[], limit = 5): CityLocation[] {
  const merged: CityLocation[] = [];
  for (const city of [...primary, ...secondary]) {
    const exists = merged.some(
      (m) =>
        Math.abs(m.latitude - city.latitude) < 0.12 &&
        Math.abs(m.longitude - city.longitude) < 0.12
    );
    if (!exists) merged.push(city);
    if (merged.length >= limit) break;
  }
  return merged;
}

export async function searchCitiesWithSuggestions(
  query: string,
  fetchImpl: typeof fetch = fetch
): Promise<CitySearchResult> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return { cities: [], suggestedFromTypo: false };

  // Lazy-load the 150-city Persian fuzzy index only when user actually searches a city
  const { findFuzzyIranCities, normalizePersianCityText } = await import('./iran-cities');
  const normalized = normalizePersianCityText(trimmed);
  const localMatches = findFuzzyIranCities(trimmed, 5);
  const exactLocal = localMatches.filter((m) => m.exact).map((m) => m.city);
  const fuzzyLocal = localMatches.filter((m) => !m.exact).map((m) => m.city);

  let apiCities: CityLocation[] = [];
  let apiFailed = false;
  try {
    apiCities = await fetchOpenMeteoCities(normalized, fetchImpl);
  } catch {
    apiFailed = true;
  }

  // Exact online or local hits found
  if (apiCities.length > 0 || exactLocal.length > 0) {
    return {
      cities: mergeCityLists(exactLocal, apiCities, 5),
      suggestedFromTypo: false,
    };
  }

  // Local Persian typo suggestions (e.g. "بندامام خمینی" -> "بندر امام خمینی")
  if (fuzzyLocal.length > 0) {
    return {
      cities: fuzzyLocal.slice(0, 5),
      suggestedFromTypo: true,
    };
  }

  // Fallback query for non-Iranian / unlisted cities with minor typos (longest token or trimmed suffix)
  if (!apiFailed) {
    const tokens = normalized.split(' ').filter((t) => t.length >= 3);
    const fallbackTerm =
      tokens.length >= 2
        ? tokens.reduce((a, b) => (b.length > a.length ? b : a))
        : normalized.length >= 5
          ? normalized.slice(0, -1)
          : '';
    if (fallbackTerm && fallbackTerm !== normalized) {
      try {
        const fallbackCities = await fetchOpenMeteoCities(fallbackTerm, fetchImpl);
        if (fallbackCities.length > 0) {
          return { cities: fallbackCities.slice(0, 5), suggestedFromTypo: true };
        }
      } catch {
        // ignore fallback fetch error
      }
    }
  }

  if (apiFailed) {
    throw new Error('Geocoding unavailable offline');
  }

  return { cities: [], suggestedFromTypo: false };
}

export async function searchCities(
  query: string,
  fetchImpl: typeof fetch = fetch
): Promise<CityLocation[]> {
  const res = await searchCitiesWithSuggestions(query, fetchImpl);
  return res.cities;
}

export function createWeatherRequestCoordinator(fetchImpl: typeof fetch = fetch) {
  let activeController: AbortController | null = null;
  let seq = 0;

  return {
    async request(city: CityLocation): Promise<WeatherCache | null> {
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      const token = ++seq;

      try {
        const result = await fetchWeather(city, fetchImpl, controller.signal);
        if (token !== seq) return null;
        return result;
      } catch (err) {
        if (token !== seq || controller.signal.aborted) return null;
        throw err;
      } finally {
        if (activeController === controller) {
          activeController = null;
        }
      }
    },
    isBusy(): boolean {
      return activeController !== null;
    },
  };
}

function formatTemp(value: number, numerals: 'fa' | 'en'): HTMLElement {
  return el('span', {
    dir: 'ltr',
    attrs: { style: 'unicode-bidi: isolate; display: inline-block;' },
    text: `${formatDigits(value, numerals)}°`,
  });
}

export function mountWeather(
  triggerBtn: HTMLButtonElement,
  popoverEl: HTMLElement,
  store: Store,
  _onOpenSettingsCity: () => void,
  getPreviewIcon?: () => WeatherIconName | null
): { refresh(force?: boolean): Promise<void>; close(instant?: boolean): void; syncView(): void } {
  const coordinator = createWeatherRequestCoordinator();
  let loading = false;
  let offlineError = false;
  let lastErrorAt: number | null = null;
  let inlineCityOpen = false;
  let inlineCityQuery = '';
  let inlineCitySearching = false;
  let inlineCityError = '';
  let inlineCityResults: CityLocation[] = [];
  let inlineCityFromTypo = false;

  function formatClockStamp(ts: number, numerals: 'fa' | 'en'): string {
    const d = new Date(ts);
    return formatDigits(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, numerals);
  }

  function buildInlineCityPicker(): HTMLElement {
    const input = el('input', {
      id: 'weather-inline-city',
      className: 'field-input',
      type: 'search',
      placeholder: 'نام شهر (مثلاً شیراز، تهران)…',
      value: inlineCityQuery,
      attrs: { 'aria-label': 'جستجوی سریع شهر آب‌وهوا' },
      on: {
        input: () => {
          inlineCityQuery = input.value;
        },
      },
    });

    const form = el(
      'form',
      {
        className: 'todo-form',
        on: {
          submit: async (ev) => {
            ev.preventDefault();
            const q = input.value.trim();
            inlineCityQuery = q;
            if (q.length < 2) {
              inlineCityError = 'حداقل ۲ حرف وارد کنید.';
              inlineCityResults = [];
              inlineCityFromTypo = false;
              renderPopover();
              return;
            }
            inlineCitySearching = true;
            inlineCityError = '';
            inlineCityFromTypo = false;
            renderPopover();
            try {
              const res = await searchCitiesWithSuggestions(q);
              inlineCityResults = res.cities;
              inlineCityFromTypo = res.suggestedFromTypo;
              if (inlineCityResults.length === 0) {
                inlineCityError = 'شهری پیدا نشد. املای شهر را بررسی کنید.';
              }
            } catch {
              inlineCityError = 'جستجو ممکن نشد. اتصال اینترنت را بررسی کنید.';
              inlineCityResults = [];
              inlineCityFromTypo = false;
            } finally {
              inlineCitySearching = false;
              renderPopover();
            }
          },
        },
      },
      input,
      el('button', {
        className: 'btn',
        type: 'submit',
        disabled: inlineCitySearching,
        text: inlineCitySearching ? '…' : 'جستجو',
      })
    );

    const wrap = el('div', { className: 'weather-inline-city' }, form);

    if (inlineCityError) {
      wrap.appendChild(el('p', { className: 'field-error', text: inlineCityError }));
    }

    if (inlineCityResults.length > 0) {
      const box = el('div', { className: 'city-results' });
      if (inlineCityFromTypo) {
        box.appendChild(
          el('span', { className: 'field-label', text: 'منظورتان یکی از این شهرها بود؟' })
        );
      }
      for (const city of inlineCityResults.slice(0, 5)) {
        box.appendChild(
          el(
            'button',
            {
              className: 'city-result-btn',
              type: 'button',
              on: {
                click: async () => {
                  inlineCityOpen = false;
                  inlineCityQuery = '';
                  inlineCityError = '';
                  inlineCityResults = [];
                  inlineCityFromTypo = false;
                  await store.updateSettings({ weatherCity: city });
                  await store.setWeatherCache(null);
                  showToast(`شهر آب‌وهوا روی «${city.name}» تنظیم شد`);
                  void refresh(true);
                },
              },
            },
            el('span', { text: city.name }),
            city.region ? el('span', { className: 'chip-meta', text: city.region }) : null
          )
        );
      }
      wrap.appendChild(box);
    }

    return wrap;
  }

  function renderChip(): void {
    const { settings, weatherCache } = store.getState();
    triggerBtn.hidden = !settings.visibility.weather;
    if (triggerBtn.hidden) return;

    const previewIcon = getPreviewIcon?.() ?? null;

    clear(triggerBtn);
    if (weatherCache) {
      const mapped = mapWmoCode(weatherCache.weatherCode, weatherCache.isDay);
      triggerBtn.append(
        icon(previewIcon ?? mapped.icon, 16),
        formatTemp(weatherCache.temperature, settings.numerals),
        el('span', {
          className: 'chip-meta chip-label-hide-sm',
          text: weatherCache.cityName,
        })
      );
    } else if (loading) {
      triggerBtn.append(icon(previewIcon ?? 'cloud-sun', 16), el('span', { className: 'weather-skeleton' }));
    } else {
      triggerBtn.append(
        icon(previewIcon ?? 'cloud', 16),
        el('span', {
          className: 'chip-meta',
          text: offlineError ? `آفلاین · ${settings.weatherCity.name}` : settings.weatherCity.name,
        })
      );
    }
  }

  function renderPopover(): void {
    const { settings, weatherCache } = store.getState();
    const { numerals } = settings;
    clear(popoverEl);

    if (!weatherCache) {
      const failText =
        offlineError && lastErrorAt
          ? `تلاش ناموفق در ${formatClockStamp(lastErrorAt, numerals)} — اتصال اینترنت را بررسی کنید.`
          : offlineError
            ? 'دریافت وضعیت آب‌وهوا ممکن نشد. اتصال اینترنت را بررسی کنید.'
            : 'در حال دریافت وضعیت آب‌وهوا…';
      popoverEl.append(
        el(
          'div',
          { className: 'empty-state', attrs: { style: 'padding-block: 16px;' } },
          icon('cloud', 24),
          el('div', { text: failText }),
          el(
            'div',
            { className: 'modal-actions-end' },
            el('button', {
              className: 'btn',
              type: 'button',
              disabled: loading,
              text: loading ? 'در حال تلاش…' : 'تلاش مجدد',
              on: { click: () => void refresh(true) },
            }),
            el('button', {
              className: 'btn btn-ghost',
              type: 'button',
              text: inlineCityOpen ? 'بستن' : 'تغییر شهر',
              on: {
                click: () => {
                  inlineCityOpen = !inlineCityOpen;
                  renderPopover();
                  if (inlineCityOpen) {
                    popoverEl.querySelector<HTMLInputElement>('#weather-inline-city')?.focus();
                  }
                },
              },
            })
          )
        )
      );
      if (inlineCityOpen) popoverEl.appendChild(buildInlineCityPicker());
      return;
    }

    const previewIcon = getPreviewIcon?.() ?? null;
    const mapped = mapWmoCode(weatherCache.weatherCode, weatherCache.isDay);
    const updatedDate = new Date(weatherCache.fetchedAt);
    const updatedStr = formatDigits(
      `${pad2(updatedDate.getHours())}:${pad2(updatedDate.getMinutes())}`,
      numerals
    );

    const head = el(
      'div',
      { className: 'weather-pop-head' },
      el(
        'div',
        undefined,
        el('div', { className: 'drawer-title', text: weatherCache.cityName }),
        el('div', { className: 'chip-meta', text: mapped.label })
      ),
      el(
        'div',
        { className: 'modal-actions-end' },
        icon(previewIcon ?? mapped.icon, 26),
        el(
          'span',
          { className: 'weather-pop-temp', dir: 'ltr' },
          `${formatDigits(weatherCache.temperature, numerals)}°`
        )
      )
    );

    const stats = el(
      'div',
      { className: 'weather-pop-grid' },
      el(
        'div',
        { className: 'weather-stat' },
        el('span', { className: 'weather-stat-label', text: 'دمای حسی' }),
        el('span', { className: 'weather-stat-val' }, formatTemp(weatherCache.apparentTemperature, numerals))
      ),
      el(
        'div',
        { className: 'weather-stat' },
        el('span', { className: 'weather-stat-label', text: 'رطوبت' }),
        el('span', {
          className: 'weather-stat-val',
          text: `${formatDigits(weatherCache.humidity, numerals)}٪`,
        })
      ),
      el(
        'div',
        { className: 'weather-stat' },
        el('span', { className: 'weather-stat-label', text: 'بیشینه امروز' }),
        el('span', { className: 'weather-stat-val' }, formatTemp(weatherCache.tempMax, numerals))
      ),
      el(
        'div',
        { className: 'weather-stat' },
        el('span', { className: 'weather-stat-label', text: 'کمینه امروز' }),
        el('span', { className: 'weather-stat-val' }, formatTemp(weatherCache.tempMin, numerals))
      )
    );

    const foot = el(
      'div',
      { className: 'weather-pop-foot' },
      el('span', {
        className: 'cal-note',
        text:
          offlineError && lastErrorAt
            ? `تلاش ناموفق در ${formatClockStamp(lastErrorAt, numerals)} · کش ${updatedStr}`
            : offlineError
              ? `آخرین داده کش (${updatedStr})`
              : `به‌روزرسانی ${updatedStr}`,
      }),
      el(
        'div',
        { className: 'modal-actions-end' },
        el(
          'button',
          {
            className: loading ? 'btn-icon is-spinning' : 'btn-icon',
            type: 'button',
            title: 'به‌روزرسانی',
            disabled: loading,
            attrs: { 'aria-label': 'به‌روزرسانی آب‌وهوا' },
            on: { click: () => void refresh(true) },
          },
          icon('refresh', 15)
        ),
        el('button', {
          className: 'btn btn-ghost',
          type: 'button',
          text: inlineCityOpen ? 'بستن' : 'تغییر شهر',
          on: {
            click: () => {
              inlineCityOpen = !inlineCityOpen;
              renderPopover();
              if (inlineCityOpen) {
                popoverEl.querySelector<HTMLInputElement>('#weather-inline-city')?.focus();
              }
            },
          },
        })
      )
    );

    let forecastEl: HTMLElement | null = null;
    if (weatherCache.daily && weatherCache.daily.length > 1) {
      forecastEl = el('div', {
        className: 'weather-forecast-strip',
        attrs: { 'aria-label': 'پیش‌بینی ۵ روز آینده' },
      });
      weatherCache.daily.slice(0, 5).forEach((day, idx) => {
        const [y, m, d] = day.date.split('-').map(Number);
        const dayLabel =
          idx === 0
            ? 'امروز'
            : y && m && d
              ? (PERSIAN_WEEKDAYS_LONG[getPersianWeekdayIndex(new Date(y, m - 1, d))] ?? '').slice(0, 8)
              : '';
        const dayMapped = mapWmoCode(day.weatherCode, true);
        forecastEl!.appendChild(
          el(
            'div',
            { className: 'weather-forecast-day' },
            el('span', { className: 'weather-forecast-label', text: dayLabel }),
            icon(dayMapped.icon, 16),
            el(
              'span',
              { className: 'weather-forecast-temps' },
              formatTemp(day.tempMax, numerals),
              el('span', { className: 'weather-forecast-min' }, formatTemp(day.tempMin, numerals))
            )
          )
        );
      });
    }

    if (forecastEl) {
      popoverEl.append(head, stats, forecastEl, foot);
    } else {
      popoverEl.append(head, stats, foot);
    }
    if (inlineCityOpen) {
      popoverEl.appendChild(buildInlineCityPicker());
    }
  }

  async function refresh(force = false): Promise<void> {
    const { settings, weatherCache } = store.getState();
    if (!settings.visibility.weather) return;
    if (!force && !isWeatherStale(weatherCache, settings.weatherCity)) return;
    if (!force && loading) return;

    const targetCity = settings.weatherCity;
    loading = true;
    offlineError = false;
    renderChip();
    if (popoverEl.matches(':popover-open')) renderPopover();

    try {
      const fresh = await coordinator.request(targetCity);
      if (!fresh) return; // superseded by newer city request
      const latestCity = store.getState().settings.weatherCity;
      if (latestCity.name !== targetCity.name) return;
      offlineError = false;
      lastErrorAt = null;
      await store.setWeatherCache(fresh);
    } catch {
      offlineError = true;
      lastErrorAt = Date.now();
    } finally {
      loading = coordinator.isBusy();
      renderChip();
      if (popoverEl.matches(':popover-open')) renderPopover();
    }
  }

  popoverEl.addEventListener('toggle', () => {
    const open = popoverEl.matches(':popover-open');
    triggerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      renderPopover();
      anchorPopoverToTrigger(popoverEl, triggerBtn, 'start');
      clearInstantAfterFrame(popoverEl);
    } else {
      inlineCityOpen = false;
      inlineCityError = '';
      inlineCityResults = [];
    }
  });

  triggerBtn.addEventListener('click', () => {
    applyInstantMode(popoverEl, false);
    popoverEl.togglePopover();
  });

  store.subscribe((_, changed) => {
    if (changed === 'weatherCache' || changed === 'settings' || changed === 'all') {
      renderChip();
      if (popoverEl.matches(':popover-open')) renderPopover();
    }
  });

  renderChip();

  return {
    refresh,
    close(instant = false) {
      if (!popoverEl.matches(':popover-open')) return;
      applyInstantMode(popoverEl, instant);
      popoverEl.hidePopover();
    },
    syncView() {
      renderChip();
      if (popoverEl.matches(':popover-open')) renderPopover();
    },
  };
}
