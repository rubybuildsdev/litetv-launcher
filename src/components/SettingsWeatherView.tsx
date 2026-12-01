import { memo, type RefObject } from 'react';
import {
  WEATHER_CITY_PRESETS,
  type SettingsView,
  type WeatherCityPreset,
  type WeatherLocationConfig,
} from '../types';

interface SettingsWeatherViewProps {
  weatherLocation: WeatherLocationConfig;
  weatherBadge: string;
  settingsIdx: number;
  weatherRefs: RefObject<(HTMLButtonElement | null)[]>;
  onChangeView: (view: SettingsView) => void;
  onSelectWeatherAuto: () => void;
  onSelectWeatherOff: () => void;
  onSelectWeatherCity: (city: WeatherCityPreset) => void;
}

export const SettingsWeatherView = memo(function SettingsWeatherView({
  weatherLocation,
  weatherBadge,
  settingsIdx,
  weatherRefs,
  onChangeView,
  onSelectWeatherAuto,
  onSelectWeatherOff,
  onSelectWeatherCity,
}: SettingsWeatherViewProps) {
  return (
    <>
      <div
        style={{ borderColor: 'var(--tv-divider)' }}
        className="flex items-center justify-between gap-2 shrink-0 border-b pb-3"
      >
        <button
          type="button"
          ref={(el) => {
            weatherRefs.current[0] = el;
          }}
          onClick={() => onChangeView('main')}
          className={`tv-nav-btn rounded-full px-3 py-1 text-xs font-semibold ${
            settingsIdx === 0 ? 'tv-nav-focused' : 'tv-pill'
          }`}
        >
          ‹ Kembali
        </button>
        <h2 className="text-sm font-semibold tracking-tight text-[var(--tv-text)] truncate">
          Lokasi Cuaca ({weatherBadge})
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-2.5 shrink-0">
        <button
          type="button"
          ref={(el) => {
            weatherRefs.current[1] = el;
          }}
          onClick={onSelectWeatherAuto}
          className={`tv-nav-btn rounded-xl px-3.5 py-2.5 text-left flex items-center justify-between gap-2 ${
            settingsIdx === 1 ? 'tv-nav-focused' : 'tv-pill'
          }`}
        >
          <span className="text-xs font-semibold truncate">Deteksi Otomatis</span>
          {weatherLocation.mode === 'auto' && (
            <span className="text-[10px] font-semibold opacity-80">Aktif</span>
          )}
        </button>

        <button
          type="button"
          ref={(el) => {
            weatherRefs.current[2] = el;
          }}
          onClick={onSelectWeatherOff}
          className={`tv-nav-btn rounded-xl px-3.5 py-2.5 text-left flex items-center justify-between gap-2 ${
            settingsIdx === 2 ? 'tv-nav-focused' : 'tv-pill'
          }`}
        >
          <span className="text-xs font-semibold truncate">Matikan Cuaca</span>
          {weatherLocation.mode === 'off' && (
            <span className="text-[10px] font-semibold opacity-80">Aktif</span>
          )}
        </button>
      </div>

      <section className="flex flex-col gap-2 pb-1">
        <h3 className="text-[11px] font-semibold text-[var(--tv-text-muted)] px-1">
          Pilih Kota
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {WEATHER_CITY_PRESETS.map((city, idx) => {
            const flatIdx = 3 + idx;
            const focused = settingsIdx === flatIdx;
            const active =
              weatherLocation.mode === 'manual' && weatherLocation.city === city.city;
            return (
              <button
                key={city.city}
                type="button"
                ref={(el) => {
                  weatherRefs.current[flatIdx] = el;
                }}
                onClick={() => onSelectWeatherCity(city)}
                className={`tv-nav-btn rounded-xl px-3.5 py-2 text-left scroll-my-3 flex items-center justify-between gap-2 ${
                  focused ? 'tv-nav-focused' : 'tv-pill'
                }`}
              >
                <span className="text-xs font-semibold truncate">{city.city}</span>
                {active && (
                  <span className="text-[10px] font-semibold opacity-80">Aktif</span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
});
