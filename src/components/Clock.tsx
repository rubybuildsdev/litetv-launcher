import { memo, useEffect, useState } from 'react';
import type { WeatherInfo } from '../types';
import { LOCK_DEPTH_MASKS } from '../wallpapers';
import { WeatherGlyph } from './AppIcons';

function msUntilNextMinute(from: Date): number {
  const next = new Date(from.getTime());
  next.setSeconds(0, 0);
  next.setMinutes(next.getMinutes() + 1);
  return Math.max(next.getTime() - from.getTime(), 250);
}

function formatClockParts(d: Date) {
  return {
    timeStr: d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    dateStr: d.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  };
}

function useMinuteClock() {
  const [clock, setClock] = useState(() => formatClockParts(new Date()));

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleNext = () => {
      timeoutId = setTimeout(() => {
        setClock(formatClockParts(new Date()));
        scheduleNext();
      }, msUntilNextMinute(new Date()));
    };
    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, []);

  return clock;
}

export const HomeClockBlock = memo(function HomeClockBlock({
  weather,
}: {
  weather: WeatherInfo;
}) {
  const { timeStr, dateStr } = useMinuteClock();

  return (
    <main className="relative z-10 w-full max-w-6xl mx-auto flex-1 flex flex-col justify-center">
      <div className="max-w-md">
        <div
          key={timeStr}
          className="tv-clock-tick tabular-clock text-[4.5rem] leading-[0.95] font-semibold tracking-[-0.03em] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.45)]"
        >
          {timeStr}
        </div>

        <p className="mt-2 text-base font-medium tracking-[-0.01em] text-white/90 capitalize drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
          {dateStr}
        </p>

        <div className="mt-3 inline-flex items-center gap-2 rounded-full tv-pill px-3.5 py-1 text-xs">
          <WeatherGlyph code={weather.code} />
          <span className="tabular-clock font-semibold text-[var(--tv-text)]">{weather.temp}°</span>
          <span className="text-[var(--tv-text-muted)]">{weather.label}</span>
          <span aria-hidden="true" className="text-[var(--tv-text-muted)] opacity-50">•</span>
          <span className="font-semibold text-[var(--tv-text)]">{weather.city}</span>
        </div>
      </div>
    </main>
  );
});

export const LockClockScreen = memo(function LockClockScreen({
  weather,
  wallpaperId,
  wallpaperSrc,
  wallpaperName,
  onDismiss,
}: {
  weather: WeatherInfo;
  wallpaperId?: string;
  wallpaperSrc?: string;
  wallpaperName?: string;
  onDismiss: () => void;
}) {
  const { timeStr, dateStr } = useMinuteClock();
  const lockTimeStr = timeStr.replace('.', ':');
  const depthMask = wallpaperId ? LOCK_DEPTH_MASKS[wallpaperId] : undefined;

  return (
    <div
      onClick={onDismiss}
      className="tv-lock-enter font-lock-display relative h-screen w-screen overflow-hidden bg-[#070a12] flex flex-col items-center justify-between py-7 px-10 select-none"
    >
      {/* Lapisan 0: Wallpaper penuh + cahaya aurora halus */}
      {wallpaperSrc && (
        <img
          src={wallpaperSrc}
          alt={wallpaperName || 'Wallpaper Mode Jam'}
          className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div className="absolute inset-0 z-0 tv-aurora pointer-events-none" />

      {/* Lapisan 10: Jam besar di belakang objek depan (depth occlusion) */}
      <div className="pointer-events-none absolute inset-x-0 top-[21%] z-10 flex justify-center">
        <div
          key={lockTimeStr}
          className="tv-clock-tick tabular-clock text-[11rem] leading-[0.88] font-extrabold tracking-[-0.02em] text-white drop-shadow-[0_10px_34px_rgba(0,0,0,0.45)]"
        >
          {lockTimeStr}
        </div>
      </div>

      {/* Lapisan 20: Siluet objek depan yang menutupi bagian bawah jam */}
      {depthMask && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 z-20 w-full h-full pointer-events-none"
        >
          {depthMask.paths.map((layer, i) => (
            <path key={i} d={layer.d} fill={layer.fill} />
          ))}
        </svg>
      )}

      <div className="absolute inset-0 z-20 tv-lock-vignette pointer-events-none opacity-65" />

      {/* Lapisan 30: Tanggal di atas, pill cuaca & matahari terbit, dan petunjuk bawah */}
      <div className="text-center z-30 pt-1">
        <p className="text-lg font-bold text-white/95 capitalize tracking-[0.01em] drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
          {dateStr}
        </p>
      </div>

      <div className="relative z-30 mt-28 flex items-center gap-3">
        <div className="tv-pill rounded-2xl px-4 py-2 min-w-[144px]">
          <div className="text-[10px] uppercase tracking-wider font-bold text-white/70">
            {weather.city}
          </div>
          <div className="tabular-clock text-sm font-bold text-white mt-0.5 flex items-center gap-1.5">
            <span>{weather.temp}°</span>
            <span>{weather.label}</span>
          </div>
        </div>

        <div className="tv-pill rounded-2xl px-4 py-2 min-w-[132px]">
          <div className="text-[10px] uppercase tracking-wider font-bold text-white/70">
            Terbit
          </div>
          <div className="tabular-clock text-sm font-bold text-white mt-0.5">
            {weather.sunrise} WIB
          </div>
        </div>
      </div>

      <p className="z-30 text-xs font-semibold text-white/75 drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]">
        Tekan OK untuk membuka
      </p>
    </div>
  );
});
