import type { RefObject } from 'react';
import { SYSTEM_ACTIONS, type SettingsSection, type WallpaperTarget } from '../types';
import type { VectorWallpaper } from '../wallpapers';

const APPLY_OPTIONS: { id: WallpaperTarget; label: string }[] = [
  { id: 'home', label: 'Beranda saja' },
  { id: 'lock', label: 'Mode Jam saja' },
  { id: 'both', label: 'Keduanya' },
];

interface SettingsDrawerProps {
  wallpapers: VectorWallpaper[];
  homeWpId: string;
  lockWpId: string;
  pendingWpId: string | null;
  wpTargetIdx: number;
  glassBlur: boolean;
  weatherCity: string;
  settingsSection: SettingsSection;
  settingsIdx: number;
  wpRefs: RefObject<(HTMLButtonElement | null)[]>;
  systemRefs: RefObject<(HTMLButtonElement | null)[]>;
  onSelectWallpaper: (id: string) => void;
  onApplyWallpaper: (id: string, target: WallpaperTarget) => void;
  onCancelPendingWp: () => void;
  onSystemAction: (id: 'weatherCity' | 'glassBlur' | 'screensaver' | 'settings') => void;
  onClose: () => void;
}

export function SettingsDrawer({
  wallpapers,
  homeWpId,
  lockWpId,
  pendingWpId,
  wpTargetIdx,
  glassBlur,
  weatherCity,
  settingsSection,
  settingsIdx,
  wpRefs,
  systemRefs,
  onSelectWallpaper,
  onApplyWallpaper,
  onCancelPendingWp,
  onSystemAction,
  onClose,
}: SettingsDrawerProps) {
  const pendingWp = pendingWpId ? wallpapers.find((w) => w.id === pendingWpId) : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-end p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tampilan dan Setelan"
        className="tv-drawer-panel w-[560px] h-full max-h-[calc(100vh-2.5rem)] rounded-2xl p-5 flex flex-col gap-5 overflow-y-auto no-scrollbar"
      >
        <div className="flex items-center justify-between shrink-0 border-b border-white/12 pb-3">
          <h2 className="text-base font-semibold tracking-tight text-white">
            Tampilan & Setelan
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="tv-nav-btn tv-pill rounded-full px-3 py-1 text-[11px] font-medium text-white/90"
          >
            Tutup
          </button>
        </div>

        <section className="shrink-0">
          <h3 className="text-xs font-semibold text-white/85 mb-2">
            Wallpaper ({wallpapers.length})
          </h3>
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar p-1.5">
            {wallpapers.map((wp, idx) => {
              const focused = !pendingWp && settingsSection === 'wallpapers' && settingsIdx === idx;
              const isHome = homeWpId === wp.id;
              const isLock = lockWpId === wp.id;
              const activeLabel =
                isHome && isLock ? 'Beranda · Jam' : isHome ? 'Beranda' : isLock ? 'Jam' : null;

              return (
                <button
                  key={wp.id}
                  type="button"
                  ref={(el) => {
                    wpRefs.current[idx] = el;
                  }}
                  onClick={() => onSelectWallpaper(wp.id)}
                  className={`tv-card w-[124px] shrink-0 relative rounded-xl p-1.5 flex flex-col items-center gap-1.5 border ${
                    focused
                      ? 'tv-card-focused bg-white/18 border-white'
                      : pendingWpId === wp.id
                        ? 'bg-white/15 border-white/60'
                        : activeLabel
                          ? 'bg-amber-400/12 border-amber-300/70'
                          : 'bg-white/5 border-white/12'
                  }`}
                >
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden">
                    <img
                      src={wp.src}
                      alt={wp.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {activeLabel && (
                      <span className="absolute top-1 right-1 rounded-full bg-amber-400 text-[#070a12] px-1.5 py-0.5 text-[9px] font-bold leading-none shadow">
                        {activeLabel}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-white/90 truncate w-full text-center px-0.5">
                    {wp.name}
                  </span>
                </button>
              );
            })}
          </div>

          {pendingWp && (
            <div className="mt-3 tv-pill rounded-xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white truncate">
                  Terapkan “{pendingWp.name}” di:
                </span>
                <button
                  type="button"
                  onClick={onCancelPendingWp}
                  className="text-[11px] text-white/60 hover:text-white"
                >
                  Batal
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {APPLY_OPTIONS.map((opt, idx) => {
                  const focused = wpTargetIdx === idx;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onApplyWallpaper(pendingWp.id, opt.id)}
                      className={`tv-nav-btn rounded-lg px-2.5 py-2 text-xs font-semibold text-center ${
                        focused ? 'tv-nav-focused' : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="shrink-0 pb-1">
          <h3 className="text-xs font-semibold text-white/85 mb-2">Sistem TV</h3>
          <div className="flex flex-col gap-2">
            {SYSTEM_ACTIONS.map((act, idx) => {
              const focused = !pendingWp && settingsSection === 'system' && settingsIdx === idx;
              const badgeText =
                act.id === 'weatherCity'
                  ? weatherCity
                  : act.id === 'glassBlur'
                    ? glassBlur
                      ? 'Aktif'
                      : 'Mati'
                    : null;
              const badgeActive = act.id === 'weatherCity' || (act.id === 'glassBlur' && glassBlur);

              return (
                <button
                  key={act.id}
                  type="button"
                  ref={(el) => {
                    systemRefs.current[idx] = el;
                  }}
                  onClick={() => onSystemAction(act.id)}
                  className={`tv-nav-btn rounded-xl px-4 py-2.5 text-left scroll-my-3 flex items-center justify-between gap-3 ${
                    focused ? 'tv-nav-focused' : 'tv-pill text-white'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">{act.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        focused ? 'text-[#070a12]/75' : 'text-white/60'
                      }`}
                    >
                      {act.description}
                    </div>
                  </div>
                  {badgeText && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        badgeActive
                          ? 'bg-amber-400 text-[#070a12]'
                          : focused
                            ? 'bg-[#070a12]/15 text-[#070a12]'
                            : 'bg-white/12 text-white/75'
                      }`}
                    >
                      {badgeText}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
