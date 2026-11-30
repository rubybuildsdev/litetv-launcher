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
    <main className="relative z-10 max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center">
      <p className="text-base font-medium text-white/65 tracking-wide">{greeting}</p>
      <div className="text-[5rem] leading-none font-semibold tracking-tight text-white mt-1.5">
        {timeStr}
      </div>
      <div className="flex items-center gap-3 mt-3 text-lg text-white/75 font-normal">
        <span className="capitalize">{dateStr}</span>
        <span className="text-white/35">•</span>
        <span>
          {weather.temp}° {weather.label}, Garut
        </span>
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
      className="relative h-screen w-screen overflow-hidden bg-[#060d1a] flex flex-col items-center justify-between py-12 select-none"
    >
      {wallpaperSrc && (
        <img
          src={wallpaperSrc}
          alt={wallpaperName || 'Wallpaper Mode Jam'}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45 pointer-events-none" />

      <div className="text-center z-10">
        <p className="text-xl font-medium text-white/80 tracking-wide">{greeting}</p>
        <p className="text-2xl font-semibold text-white mt-1 capitalize">{dateStr}</p>
      </div>

      <div className="relative w-full flex-1 flex flex-col items-center justify-center z-10">
        <div className="text-[8.5rem] leading-none font-bold tracking-tight text-white/95 -mt-4">
          {timeStr}
        </div>

        <div className="mt-8 flex gap-3.5">
          <div className="tvos-pill rounded-2xl px-5 py-2.5">
            <div className="text-[11px] uppercase tracking-widest text-white/70">Garut</div>
            <div className="text-lg font-semibold mt-0.5">
              {weather.temp}° {weather.label}
            </div>
          </div>
          <div className="tvos-pill rounded-2xl px-5 py-2.5">
            <div className="text-[11px] uppercase tracking-widest text-white/70">Terbit</div>
            <div className="text-lg font-semibold mt-0.5">{weather.sunrise} WIB</div>
          </div>
        </div>
      </div>

      <div className="z-10 text-sm text-white/75 tracking-wide">
        Tekan OK pada remote untuk membuka
      </div>
    </div>
  );
});
