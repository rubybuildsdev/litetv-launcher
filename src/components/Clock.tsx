import { memo, useEffect, useState } from 'react';

interface WeatherInfo {
  temp: number;
  label: string;
  sunrise: string;
}

function getGreeting(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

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
    greeting: getGreeting(d.getHours()),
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
  const { timeStr, dateStr, greeting } = useMinuteClock();

  return (
    <main className="relative z-10 w-full max-w-6xl mx-auto flex-1 flex flex-col justify-center">
      <div className="inline-flex items-center gap-2.5 text-sm font-medium tracking-wide text-white/70">
        <span>{greeting}</span>
        <span className="text-white/30">•</span>
        <span className="capitalize">{dateStr}</span>
      </div>

      <div className="tabular-clock text-[6.5rem] leading-[0.95] font-semibold tracking-[-0.04em] text-white mt-2.5">
        {timeStr}
      </div>

      <div className="mt-4 flex items-center gap-3 text-base text-white/75 font-normal">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/12 px-3.5 py-1 text-sm text-white/90">
          <span className="tabular-clock font-medium">{weather.temp}°</span>
          <span>{weather.label}</span>
        </span>
        <span className="text-sm text-white/60">Garut</span>
      </div>
    </main>
  );
});

export const LockClockScreen = memo(function LockClockScreen({
  weather,
  wallpaperSrc,
  wallpaperName,
  onDismiss,
}: {
  weather: WeatherInfo;
  wallpaperSrc?: string;
  wallpaperName?: string;
  onDismiss: () => void;
}) {
  const { timeStr, dateStr, greeting } = useMinuteClock();

  return (
    <div
      onClick={onDismiss}
      className="relative h-screen w-screen overflow-hidden bg-[#06090f] flex flex-col items-center justify-between py-12 px-14 select-none"
    >
      {wallpaperSrc && (
        <img
          src={wallpaperSrc}
          alt={wallpaperName || 'Wallpaper Mode Jam'}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/15 to-black/55 pointer-events-none" />

      <div className="text-center z-10">
        <p className="text-lg font-medium text-white/80 tracking-wide">{greeting}</p>
        <p className="text-2xl font-semibold text-white mt-0.5 capitalize">{dateStr}</p>
      </div>

      <div className="relative w-full flex-1 flex flex-col items-center justify-center z-10">
        <div className="tabular-clock text-[9rem] leading-none font-semibold tracking-[-0.04em] text-white/95">
          {timeStr}
        </div>

        <div className="mt-8 flex items-center gap-3.5">
          <div className="tvos-glass-pill rounded-2xl px-5 py-2.5">
            <div className="text-[11px] uppercase tracking-widest text-white/60">Garut</div>
            <div className="tabular-clock text-lg font-semibold mt-0.5">
              {weather.temp}° {weather.label}
            </div>
          </div>
          <div className="tvos-glass-pill rounded-2xl px-5 py-2.5">
            <div className="text-[11px] uppercase tracking-widest text-white/60">Terbit</div>
            <div className="tabular-clock text-lg font-semibold mt-0.5">{weather.sunrise} WIB</div>
          </div>
        </div>
      </div>

      <div className="z-10 text-xs uppercase tracking-widest text-white/65">
        Tekan OK pada remote untuk membuka
      </div>
    </div>
  );
});
