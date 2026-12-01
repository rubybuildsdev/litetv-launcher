import { memo, useEffect, useMemo, useState } from 'react';
import type { WeatherInfo } from '../types';
import { LOCK_DEPTH_MASKS } from '../wallpapers';
import { WeatherGlyph } from './AppIcons';

function msUntilNextMinute(from: Date): number {
  const next = new Date(from.getTime());
  next.setSeconds(0, 0);
  next.setMinutes(next.getMinutes() + 1);
  return Math.max(next.getTime() - from.getTime(), 250);
}

function getDayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  const diff = d.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function getWeekOfYear(dayOfYear: number): number {
  return Math.ceil(dayOfYear / 7);
}

function getTimeQuote(hour: number): string {
  if (hour >= 5 && hour < 11) return 'Selamat pagi, semoga harimu lancar';
  if (hour >= 11 && hour < 16) return 'Waktunya rehat sejenak di ruang keluarga';
  if (hour >= 16 && hour < 19) return 'Sore yang tenang untuk bersantai di rumah';
  return 'Selamat malam, nikmati waktu istirahat';
}

function formatClockParts(d: Date) {
  const dayOfYear = getDayOfYear(d);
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
    hour: d.getHours(),
    dayOfYear,
    weekOfYear: getWeekOfYear(dayOfYear),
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

const SUBTITLE_ROTATE_MS = 60 * 1000;

export const HomeClockBlock = memo(function HomeClockBlock({
  weather,
  lastOpenedAppName,
  isLowRamDevice = false,
}: {
  weather: WeatherInfo | null;
  lastOpenedAppName?: string | null;
  isLowRamDevice?: boolean;
}) {
  const { timeStr, dateStr, hour, dayOfYear, weekOfYear } = useMinuteClock();
  const [subtitleIdx, setSubtitleIdx] = useState(0);

  const subtitleKinds = useMemo(() => {
    const list: ('weather' | 'recent' | 'calendar' | 'quote')[] = [];
    if (weather) list.push('weather');
    if (lastOpenedAppName) list.push('recent');
    list.push('calendar', 'quote');
    return list;
  }, [weather, lastOpenedAppName]);

  useEffect(() => {
    if (isLowRamDevice) return;
    const timer = setInterval(() => {
      setSubtitleIdx((prev) => (prev + 1) % subtitleKinds.length);
    }, SUBTITLE_ROTATE_MS);
    return () => clearInterval(timer);
  }, [subtitleKinds.length, isLowRamDevice]);

  const activeKind = isLowRamDevice
    ? (subtitleKinds[0] ?? 'calendar')
    : (subtitleKinds[subtitleIdx % subtitleKinds.length] ?? 'weather');

  return (
    <main className="relative z-10 w-full max-w-6xl mx-auto flex-1 flex flex-col justify-center">
      <div className="max-w-md">
        <div
          className="tv-clock-tick tabular-clock text-[4.5rem] leading-[0.95] font-semibold tracking-[-0.03em] text-[var(--tv-text)] tv-clock-shadow"
        >
          {(() => {
            const sep = timeStr.includes(':') ? ':' : '.';
            const parts = timeStr.split(sep);
            if (parts.length !== 2) return timeStr;
            return (
              <>
                <span>{parts[0]}</span>
                <span className="tv-colon-pulse inline-block mx-0.5">{sep}</span>
                <span>{parts[1]}</span>
              </>
            );
          })()}
        </div>

        <p className="mt-2 text-base font-medium tracking-[-0.01em] text-[var(--tv-text)] opacity-90 capitalize tv-text-shadow">
          {dateStr}
        </p>

        <div
          key={isLowRamDevice ? 'static' : activeKind}
          className="tv-clock-tick mt-3 inline-flex items-center gap-2 rounded-full tv-pill px-3.5 py-1 text-xs"
        >
          {activeKind === 'weather' && weather && (
            <>
              <WeatherGlyph code={weather.code} />
              <span className="tabular-clock font-semibold text-[var(--tv-text)]">{weather.temp}°</span>
              <span className="text-[var(--tv-text-muted)]">{weather.label}</span>
              <span aria-hidden="true" className="text-[var(--tv-text-muted)] opacity-50">•</span>
              <span className="font-semibold text-[var(--tv-text)]">{weather.city}</span>
            </>
          )}

          {activeKind === 'recent' && lastOpenedAppName && (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" aria-hidden="true" />
              <span className="text-[var(--tv-text-muted)]">Terakhir dibuka</span>
              <span aria-hidden="true" className="text-[var(--tv-text-muted)] opacity-50">•</span>
              <span className="font-semibold text-[var(--tv-text)] max-w-[160px] truncate">
                {lastOpenedAppName}
              </span>
            </>
          )}

          {activeKind === 'calendar' && (
            <>
              <span className="tabular-clock font-semibold text-[var(--tv-text)]">
                Hari ke-{dayOfYear}
              </span>
              <span aria-hidden="true" className="text-[var(--tv-text-muted)] opacity-50">•</span>
              <span className="tabular-clock text-[var(--tv-text-muted)]">
                Minggu ke-{weekOfYear}
              </span>
            </>
          )}

          {activeKind === 'quote' && (
            <span className="text-[var(--tv-text)] font-medium">
              {getTimeQuote(hour)}
            </span>
          )}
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
  isLowRamDevice = false,
  onDismiss,
}: {
  weather: WeatherInfo | null;
  wallpaperId?: string;
  wallpaperSrc?: string;
  wallpaperName?: string;
  isLowRamDevice?: boolean;
  onDismiss: () => void;
}) {
  const { timeStr, dateStr } = useMinuteClock();
  const lockTimeStr = timeStr.replace('.', ':');
  const depthMask = !isLowRamDevice && wallpaperId ? LOCK_DEPTH_MASKS[wallpaperId] : undefined;

  return (
    <div
      onClick={onDismiss}
      className={`tv-lock-enter font-lock-display relative h-screen w-screen overflow-hidden bg-[#070a12] flex flex-col items-center justify-between py-7 px-10 select-none ${
        isLowRamDevice ? 'tv-low-ram' : ''
      }`}
    >
      {/* Lapisan 0: Wallpaper penuh + cahaya aurora halus */}
      {wallpaperSrc && (
        <img
          src={wallpaperSrc}
          alt={wallpaperName || 'Wallpaper Mode Jam'}
          decoding="async"
          className="absolute inset-0 z-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      {!isLowRamDevice && <div className="absolute inset-0 z-0 tv-aurora pointer-events-none" />}

      {/* Lapisan 10: Jam besar di belakang objek depan (depth occlusion) */}
      <div className="pointer-events-none absolute inset-x-0 top-[21%] z-10 flex justify-center">
        <div
          className={`tv-clock-tick tabular-clock text-[11rem] leading-[0.88] font-extrabold tracking-[-0.02em] text-white ${
            isLowRamDevice ? '' : 'drop-shadow-[0_10px_34px_rgba(0,0,0,0.45)]'
          }`}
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

      {isLowRamDevice ? (
        <div
          aria-hidden="true"
          style={{ backgroundColor: 'rgba(4, 6, 12, 0.55)' }}
          className="absolute inset-0 z-20 pointer-events-none"
        />
      ) : (
        <div className="absolute inset-0 z-20 tv-lock-vignette pointer-events-none opacity-65" />
      )}

      {/* Lapisan 30: Tanggal di atas, pill cuaca & matahari terbit, dan petunjuk bawah */}
      <div className="text-center z-30 pt-1">
        <p
          className={`text-lg font-bold text-white/95 capitalize tracking-[0.01em] ${
            isLowRamDevice ? '' : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
          }`}
        >
          {dateStr}
        </p>
      </div>

      {weather && (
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
              {weather.sunrise}
            </div>
          </div>
        </div>
      )}

      <p
        className={`z-30 text-xs font-semibold text-white/75 ${
          isLowRamDevice ? '' : 'drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]'
        }`}
      >
        Tekan OK untuk membuka
      </p>
    </div>
  );
});
