import { memo, useEffect, useState } from 'react';
import { LOCK_DEPTH_MASKS } from '../lockDepthMasks';
import type { WeatherInfo } from '../types';
import { getCachedWallpaperSrc, loadWallpaperSrc, WALLPAPERS } from '../wallpapers';
import { useMinuteClock } from './Clock';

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

  const targetWpId = wallpaperId ?? WALLPAPERS[0]?.id ?? '';
  const [loadedWp, setLoadedWp] = useState<{ id: string; src: string }>(() => ({
    id: targetWpId,
    src: wallpaperSrc ?? (targetWpId ? (getCachedWallpaperSrc(targetWpId) ?? '') : ''),
  }));

  useEffect(() => {
    if (wallpaperSrc || !targetWpId) return;
    let cancelled = false;
    void loadWallpaperSrc(targetWpId)
      .then((src) => {
        if (!cancelled) {
          setLoadedWp({ id: targetWpId, src });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [wallpaperSrc, targetWpId]);

  const resolvedWallpaperSrc =
    wallpaperSrc ??
    (loadedWp.id === targetWpId ? loadedWp.src : getCachedWallpaperSrc(targetWpId));

  return (
    <div
      onClick={onDismiss}
      className={`tv-lock-enter font-lock-display relative h-screen w-screen overflow-hidden bg-[#070a12] flex flex-col items-center justify-between py-7 px-10 select-none ${
        isLowRamDevice ? 'tv-low-ram' : ''
      }`}
    >
      {/* Lapisan 0: Wallpaper penuh + cahaya aurora halus */}
      {resolvedWallpaperSrc && (
        <img
          src={resolvedWallpaperSrc}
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
