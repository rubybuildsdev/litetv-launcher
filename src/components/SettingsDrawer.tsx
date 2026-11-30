import type { RefObject } from 'react';
import { SYSTEM_ACTIONS, type SettingsSection, type WallpaperTarget } from '../types';
import type { VectorWallpaper } from '../wallpapers';

const APPLY_OPTIONS: { id: WallpaperTarget; label: string }[] = [
  { id: 'home', label: 'Beranda' },
  { id: 'lock', label: 'Mode Jam' },
  { id: 'both', label: 'Keduanya' },
];

interface SettingsDrawerProps {
  wallpapers: VectorWallpaper[];
  homeWpId: string;
  lockWpId: string;
  pendingWpId: string | null;
  wpTargetIdx: number;
  theme: 'dark' | 'light';
  settingsSection: SettingsSection;
  settingsIdx: number;
  wpRefs: RefObject<(HTMLButtonElement | null)[]>;
  systemRefs: RefObject<(HTMLButtonElement | null)[]>;
  onSelectWallpaper: (id: string) => void;
  onApplyWallpaper: (id: string, target: WallpaperTarget) => void;
  onCancelPendingWp: () => void;
  onSystemAction: (id: 'theme' | 'screensaver' | 'settings') => void;
  onClose: () => void;
}

export function SettingsDrawer({
  wallpapers,
  homeWpId,
  lockWpId,
  pendingWpId,
  wpTargetIdx,
  theme,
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
    <div
      style={{ backgroundColor: 'var(--tv-backdrop)' }}
      className="fixed inset-0 z-50 flex items-center justify-end p-5"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Setelan"
        className="tv-drawer-enter tv-drawer-panel w-[500px] h-full max-h-[calc(100vh-2.5rem)] rounded-2xl p-5 flex flex-col gap-5 overflow-y-auto no-scrollbar"
      >
        <div
          style={{ borderColor: 'var(--tv-divider)' }}
          className="flex items-center justify-between shrink-0 border-b pb-3"
        >
          <h2 className="text-base font-semibold tracking-tight text-[var(--tv-text)]">
            Setelan
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="tv-nav-btn tv-pill rounded-full px-3.5 py-1 text-xs font-medium"
          >
            Tutup
          </button>
        </div>

        <section className="shrink-0">
          <h3 className="text-xs font-semibold text-[var(--tv-text-muted)] mb-1">
            Wallpaper ({wallpapers.length})
          </h3>
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar px-3 py-3.5 -mx-3">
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
                  style={{
                    backgroundColor:
                      pendingWpId === wp.id || activeLabel
                        ? 'var(--tv-surface-subtle)'
                        : 'var(--tv-surface-subtle)',
                  }}
                  className={`tv-wp-card w-[114px] shrink-0 relative rounded-xl p-1.5 flex flex-col items-center gap-1.5 ${
                    focused ? 'tv-wp-card-focused' : ''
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
                      <span
                        style={{
                          backgroundColor: 'var(--tv-badge-active-bg)',
                          color: 'var(--tv-badge-active-text)',
                        }}
                        className="absolute top-1 right-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold leading-none shadow"
                      >
                        {activeLabel}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-[var(--tv-text)] truncate w-full text-center px-0.5">
                    {wp.name}
                  </span>
                </button>
              );
            })}
          </div>

          {pendingWp && (
            <div className="mt-1 tv-pill rounded-xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--tv-text)] truncate">
                  Terapkan “{pendingWp.name}” di:
                </span>
                <button
                  type="button"
                  onClick={onCancelPendingWp}
                  className="text-[11px] text-[var(--tv-text-muted)] hover:text-[var(--tv-text)]"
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
                      style={{
                        backgroundColor: focused ? undefined : 'var(--tv-surface-subtle)',
                      }}
                      className={`tv-nav-btn rounded-lg px-2.5 py-2 text-xs font-semibold text-center ${
                        focused ? 'tv-nav-focused' : 'text-[var(--tv-text)]'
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
          <h3 className="text-xs font-semibold text-[var(--tv-text-muted)] mb-2">Sistem TV</h3>
          <div className="flex flex-col gap-2.5">
            {SYSTEM_ACTIONS.map((act, idx) => {
              const focused = !pendingWp && settingsSection === 'system' && settingsIdx === idx;
              const badgeText =
                act.id === 'theme' ? (theme === 'light' ? 'Terang' : 'Gelap') : null;

              return (
                <button
                  key={act.id}
                  type="button"
                  ref={(el) => {
                    systemRefs.current[idx] = el;
                  }}
                  onClick={() => onSystemAction(act.id)}
                  className={`tv-nav-btn rounded-xl px-4 py-3 text-left scroll-my-3 flex items-center justify-between gap-3 ${
                    focused ? 'tv-nav-focused' : 'tv-pill'
                  }`}
                >
                  <span className="text-xs font-semibold">{act.label}</span>
                  {badgeText && (
                    <span
                      style={{
                        backgroundColor: focused ? 'rgba(128,128,128,0.2)' : 'var(--tv-badge-bg)',
                      }}
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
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
