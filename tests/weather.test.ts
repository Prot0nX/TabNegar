import { describe, expect, it } from 'vitest';
import {
  WEATHER_TTL_MS,
  createWeatherRequestCoordinator,
  fetchWeather,
  isWeatherStale,
  mapWmoCode,
  searchCitiesWithSuggestions,
  searchCities,
} from '../src/features/weather';
import { DEFAULT_CITY, type WeatherCache } from '../src/core/types';

describe('WMO weather code mapping', () => {
  it('maps day/night clear, cloudy, rain, snow, fog, and storm codes cleanly', () => {
    expect(mapWmoCode(0, true)).toEqual({ label: 'آفتابی', icon: 'sun' });
    expect(mapWmoCode(0, false)).toEqual({ label: 'صاف', icon: 'moon' });
    expect(mapWmoCode(2, true)).toEqual({ label: 'نیمه‌ابری', icon: 'cloud-sun' });
    expect(mapWmoCode(2, false)).toEqual({ label: 'نیمه‌ابری', icon: 'cloud-moon' });
    expect(mapWmoCode(45, true).icon).toBe('fog');
    expect(mapWmoCode(61, true).icon).toBe('rain');
    expect(mapWmoCode(73, true).icon).toBe('snow');
    expect(mapWmoCode(95, true).icon).toBe('storm');
  });
});

describe('Open-Meteo weather client and resilience (Review Focus #5)', () => {
  it('parses valid Open-Meteo response into WeatherCache', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          current: {
            temperature_2m: 12.4,
            apparent_temperature: 10.6,
            relative_humidity_2m: 44,
            weather_code: 1,
            is_day: 1,
          },
          daily: {
            time: ['2026-12-30', '2026-12-31', '2027-01-01'],
            weather_code: [1, 3, 61],
            temperature_2m_min: [4.2, 3.1, 2.0],
            temperature_2m_max: [14.8, 12.2, 9.6],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const cache = await fetchWeather(DEFAULT_CITY, mockFetch);
    expect(cache.cityName).toBe('تهران');
    expect(cache.temperature).toBe(12);
    expect(cache.apparentTemperature).toBe(11);
    expect(cache.humidity).toBe(44);
    expect(cache.tempMin).toBe(4);
    expect(cache.tempMax).toBe(15);
    expect(cache.daily).toHaveLength(3);
    expect(cache.daily?.[2]).toEqual({ date: '2027-01-01', weatherCode: 61, tempMin: 2, tempMax: 10 });
    expect(cache.isDay).toBe(true);
    expect(isWeatherStale(cache, DEFAULT_CITY, cache.fetchedAt + 1000)).toBe(false);
    expect(isWeatherStale(cache, DEFAULT_CITY, cache.fetchedAt + WEATHER_TTL_MS + 1)).toBe(true);
  });

  it('rejects cleanly on HTTP 500, malformed JSON, and network errors without leaking raw crashes', async () => {
    const err500: typeof fetch = async () => new Response('Server error', { status: 500 });
    await expect(fetchWeather(DEFAULT_CITY, err500)).rejects.toThrow(/500|HTTP/);

    const badJson: typeof fetch = async () =>
      new Response('{"unexpected": true}', { status: 200 });
    await expect(fetchWeather(DEFAULT_CITY, badJson)).rejects.toThrow();

    const offline: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(fetchWeather(DEFAULT_CITY, offline)).rejects.toThrow();
  });

  it('marks cache stale when user changes city', () => {
    const cache: WeatherCache = {
      cityName: 'تهران',
      latitude: 35.6892,
      longitude: 51.389,
      temperature: 12,
      apparentTemperature: 10,
      humidity: 40,
      weatherCode: 0,
      isDay: true,
      tempMin: 5,
      tempMax: 15,
      fetchedAt: Date.now(),
    };
    const isfahan = { name: 'اصفهان', latitude: 32.6546, longitude: 51.668 };
    expect(isWeatherStale(cache, isfahan, cache.fetchedAt)).toBe(true);
  });

  it('searches cities and skips queries shorter than 2 chars', async () => {
    let called = false;
    const mockFetch: typeof fetch = async () => {
      called = true;
      return new Response(
        JSON.stringify({
          results: [
            { name: 'شیراز', admin1: 'فارس', country: 'ایران', latitude: 29.5926, longitude: 52.5836 },
          ],
        }),
        { status: 200 }
      );
    };

    expect(await searchCities('ش', mockFetch)).toEqual([]);
    expect(called).toBe(false);

    const results = await searchCities('شیراز', mockFetch);
    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      name: 'شیراز',
      region: 'فارس، ایران',
      latitude: 29.5926,
      longitude: 52.5836,
    });
  });

  it('detects Persian typos like بندامام خمینی, اصفهات, یشراز, and تهرانن and suggests closest cities', async () => {
    const emptyApi: typeof fetch = async () =>
      new Response(JSON.stringify({}), { status: 200 });

    const bandar = await searchCitiesWithSuggestions('بندامام خمینی', emptyApi);
    expect(bandar.suggestedFromTypo).toBe(true);
    expect(bandar.cities[0]?.name).toBe('بندر امام خمینی');

    const isfahan = await searchCitiesWithSuggestions('اصفهات', emptyApi);
    expect(isfahan.suggestedFromTypo).toBe(true);
    expect(isfahan.cities[0]?.name).toBe('اصفهان');

    const shiraz = await searchCitiesWithSuggestions('یشراز', emptyApi);
    expect(shiraz.suggestedFromTypo).toBe(true);
    expect(shiraz.cities[0]?.name).toBe('شیراز');

    const tehran = await searchCitiesWithSuggestions('تهرانن', emptyApi);
    expect(tehran.suggestedFromTypo).toBe(true);
    expect(tehran.cities[0]?.name).toBe('تهران');

    // Exact match without space (بندرعباس / بندر عباس) should match cleanly without typo warning
    const abbas = await searchCitiesWithSuggestions('بندرعباس', emptyApi);
    expect(abbas.suggestedFromTypo).toBe(false);
    expect(abbas.cities[0]?.name).toBe('بندرعباس');

    // Unrelated gibberish should return no false suggestions
    const gibberish = await searchCitiesWithSuggestions('قغثصضطظ', emptyApi);
    expect(gibberish.cities).toEqual([]);
  });

  it('aborts superseded city fetch and ignores stale responses on rapid city switch', async () => {
    let tehranAborted = false;
    let resolveTehran!: (r: Response) => void;
    const tehranPromise = new Promise<Response>((r) => {
      resolveTehran = r;
    });

    const mockFetch: typeof fetch = (input, init) => {
      const url = String(input);
      if (url.includes('35.6892')) {
        init?.signal?.addEventListener('abort', () => {
          tehranAborted = true;
        });
        return tehranPromise;
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            current: {
              temperature_2m: 21,
              apparent_temperature: 20,
              relative_humidity_2m: 30,
              weather_code: 0,
              is_day: 1,
            },
            daily: { temperature_2m_min: [12], temperature_2m_max: [25] },
          }),
          { status: 200 }
        )
      );
    };

    const coordinator = createWeatherRequestCoordinator(mockFetch);
    const shiraz = { name: 'شیراز', latitude: 29.5926, longitude: 52.5836 };

    const p1 = coordinator.request(DEFAULT_CITY);
    const p2 = coordinator.request(shiraz);

    // Resolve Tehran after Shiraz was already started
    resolveTehran(
      new Response(
        JSON.stringify({
          current: {
            temperature_2m: 5,
            apparent_temperature: 3,
            relative_humidity_2m: 60,
            weather_code: 3,
            is_day: 1,
          },
          daily: { temperature_2m_min: [1], temperature_2m_max: [9] },
        }),
        { status: 200 }
      )
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(tehranAborted).toBe(true);
    expect(r1).toBeNull();
    expect(r2?.cityName).toBe('شیراز');
    expect(r2?.temperature).toBe(21);
  });
});
