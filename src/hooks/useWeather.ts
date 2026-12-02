import { useCallback, useEffect, useState } from 'react';
import type { WeatherCityPreset, WeatherInfo, WeatherLocationConfig } from '../types';

const WEATHER_LOCATION_STORAGE_KEY = 'tv_weather_location_v1';
const WEATHER_CACHE_KEY = 'tv_weather_cache_v2';

export type TimeOfDay = 'pagi' | 'siang' | 'sore' | 'malam';

const DEFAULT_WEATHER_LOCATION: WeatherLocationConfig = {
  mode: 'auto',
  city: '',
  lat: 0,
  lon: 0,
  timezone: 'auto',
};

function resolveTimeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 16) return 'siang';
  if (hour >= 16 && hour < 19) return 'sore';
  return 'malam';
}

function readInitialWeatherLocation(): WeatherLocationConfig {
  try {
    const raw = localStorage.getItem(WEATHER_LOCATION_STORAGE_KEY);
    if (!raw) return DEFAULT_WEATHER_LOCATION;
    const parsed = JSON.parse(raw);
    if (
      (parsed?.mode === 'auto' || parsed?.mode === 'manual' || parsed?.mode === 'off') &&
      typeof parsed?.city === 'string' &&
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lon === 'number'
    ) {
      return {
        mode: parsed.mode,
        city: parsed.city,
        lat: parsed.lat,
        lon: parsed.lon,
        timezone: typeof parsed.timezone === 'string' && parsed.timezone ? parsed.timezone : 'auto',
      };
    }
  } catch {
    // Abaikan jika config lokasi rusak
  }
  return DEFAULT_WEATHER_LOCATION;
}

function readCachedWeatherEntry(city: string): { info: WeatherInfo; ts: number } | null {
  if (!city) return null;
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        typeof parsed?.temp === 'number' &&
        typeof parsed?.label === 'string' &&
        parsed?.city === city
      ) {
        return {
          info: {
            temp: parsed.temp,
            label: parsed.label,
            sunrise: typeof parsed.sunrise === 'string' ? parsed.sunrise : '06:00',
            code: typeof parsed.code === 'number' ? parsed.code : 0,
            city,
          },
          ts: typeof parsed.ts === 'number' ? parsed.ts : 0,
        };
      }
    }
  } catch {
    // Abaikan jika cache rusak
  }
  return null;
}

async function detectLocationByIp(): Promise<WeatherLocationConfig | null> {
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
    if (!res.ok) return null;
    const data = await res.json();
    const lat = Number(data?.latitude);
    const lon = Number(data?.longitude);
    const city = typeof data?.city === 'string' ? data.city.trim() : '';
    const timezone = typeof data?.timezone === 'string' && data.timezone ? data.timezone : 'auto';
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !city) return null;
    return { mode: 'auto', city, lat, lon, timezone };
  } catch {
    return null;
  }
}

function weatherCodeToLabel(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 3) return 'Berawan';
  if (code <= 48) return 'Berkabut';
  if (code <= 67) return 'Hujan Ringan';
  if (code <= 82) return 'Hujan';
  return 'Badai Petir';
}

export function useWeather(showToast: (msg: string) => void, isLowRamDevice = false) {
  const [weatherLocation, setWeatherLocation] = useState<WeatherLocationConfig>(
    () => readInitialWeatherLocation()
  );
  const [weatherDetecting, setWeatherDetecting] = useState(false);
  const [weather, setWeather] = useState<WeatherInfo | null>(() => {
    const loc = readInitialWeatherLocation();
    return loc.mode === 'off' ? null : (readCachedWeatherEntry(loc.city)?.info ?? null);
  });
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => resolveTimeOfDay(new Date().getHours()));

  const persistWeatherLocation = useCallback((loc: WeatherLocationConfig) => {
    setWeatherLocation(loc);
    setWeatherDetecting(false);
    setWeather(loc.mode === 'off' ? null : (readCachedWeatherEntry(loc.city)?.info ?? null));
    try {
      localStorage.setItem(WEATHER_LOCATION_STORAGE_KEY, JSON.stringify(loc));
    } catch {
      // Abaikan jika localStorage penuh
    }
  }, []);

  const handleSelectWeatherAuto = useCallback(async () => {
    setWeatherDetecting(true);
    try {
      const detected = await detectLocationByIp();
      if (detected) {
        persistWeatherLocation(detected);
        showToast(`Lokasi cuaca: ${detected.city}`);
      } else {
        showToast('Gagal deteksi lokasi otomatis');
      }
    } finally {
      setWeatherDetecting(false);
    }
  }, [persistWeatherLocation, showToast]);

  const handleSelectWeatherOff = useCallback(() => {
    persistWeatherLocation({ mode: 'off', city: '', lat: 0, lon: 0, timezone: 'auto' });
    showToast('Cuaca dinonaktifkan');
  }, [persistWeatherLocation, showToast]);

  const handleSelectWeatherCity = useCallback(
    (preset: WeatherCityPreset) => {
      persistWeatherLocation({
        mode: 'manual',
        city: preset.city,
        lat: preset.lat,
        lon: preset.lon,
        timezone: preset.timezone,
      });
      showToast(`Lokasi cuaca: ${preset.city}`);
    },
    [persistWeatherLocation, showToast]
  );

  useEffect(() => {
    if (weatherLocation.mode === 'off') return;
    let cancelled = false;
    let lastSuccessTs = 0;

    const fetchWeather = async (force = false) => {
      if (!force && lastSuccessTs > 0 && Date.now() - lastSuccessTs < 5 * 60 * 1000) {
        return;
      }
      let activeLoc = weatherLocation;
      if (activeLoc.mode === 'auto' && !activeLoc.city) {
        setWeatherDetecting(true);
        let detected: WeatherLocationConfig | null = null;
        try {
          detected = await detectLocationByIp();
        } finally {
          setWeatherDetecting(false);
        }
        if (cancelled || !detected) return;
        activeLoc = detected;
        persistWeatherLocation(detected);
      }
      if (!activeLoc.city || (activeLoc.lat === 0 && activeLoc.lon === 0)) return;

      try {
        const tz = activeLoc.timezone || 'auto';
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${activeLoc.lat}&longitude=${activeLoc.lon}` +
          `&current=temperature_2m,weather_code&daily=sunrise&timezone=${encodeURIComponent(tz)}&forecast_days=1`;
        const res = await fetch(url);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled || typeof data?.current?.temperature_2m !== 'number') return;

        const temp = Math.round(data.current.temperature_2m);
        const code = Number(data.current.weather_code ?? 0);
        const sunriseRaw: string = data?.daily?.sunrise?.[0] ?? '';
        const sunrise = sunriseRaw.includes('T') ? sunriseRaw.split('T')[1].slice(0, 5) : '06:00';
        const nextWeather: WeatherInfo = {
          temp,
          label: weatherCodeToLabel(code),
          sunrise,
          code,
          city: activeLoc.city,
        };
        lastSuccessTs = Date.now();
        setWeather(nextWeather);
        try {
          localStorage.setItem(
            WEATHER_CACHE_KEY,
            JSON.stringify({ ...nextWeather, ts: Date.now() })
          );
        } catch {
          // Abaikan jika localStorage penuh
        }
      } catch {
        // Fallback diam saat offline
      }
    };

    const cachedEntry = weatherLocation.city ? readCachedWeatherEntry(weatherLocation.city) : null;
    const skipInitialFetch =
      isLowRamDevice &&
      cachedEntry !== null &&
      cachedEntry.ts > 0 &&
      Date.now() - cachedEntry.ts < 30 * 60 * 1000;

    if (!skipInitialFetch) {
      void fetchWeather(true);
    }
    const refreshMs = isLowRamDevice ? 60 * 60 * 1000 : 30 * 60 * 1000;
    const interval = setInterval(() => void fetchWeather(true), refreshMs);
    if (isLowRamDevice) {
      return () => {
        cancelled = true;
        clearInterval(interval);
      };
    }
    const onOnline = () => void fetchWeather(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void fetchWeather(false);
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [weatherLocation, persistWeatherLocation, isLowRamDevice]);

  useEffect(() => {
    if (isLowRamDevice) return;
    const syncTimeOfDay = () => setTimeOfDay(resolveTimeOfDay(new Date().getHours()));
    syncTimeOfDay();
    const interval = setInterval(syncTimeOfDay, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, [isLowRamDevice]);

  const visibleWeather = weatherLocation.mode === 'off' ? null : weather;

  return {
    weatherLocation,
    weatherDetecting,
    visibleWeather,
    timeOfDay,
    handleSelectWeatherAuto,
    handleSelectWeatherOff,
    handleSelectWeatherCity,
  };
}
