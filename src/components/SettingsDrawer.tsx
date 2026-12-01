import { memo, useEffect, useState, type RefObject } from 'react';
import {
  SETTINGS_MENU_ITEMS,
  type LowRamMode,
  type SettingsSection,
  type SettingsView,
  type WallpaperTarget,
  type WeatherCityPreset,
  type WeatherLocationConfig,
  type YouTubeChannelPreset,
} from '../types';
import type { VectorWallpaper } from '../wallpapers';
import { SettingsChannelsView } from './SettingsChannelsView';
import { SettingsWeatherView } from './SettingsWeatherView';

const APPLY_OPTIONS: { id: WallpaperTarget; label: string }[] = [
  { id: 'home', label: 'Beranda' },
  { id: 'lock', label: 'Mode Jam' },
  { id: 'both', label: 'Keduanya' },
];

export interface YouTubeSearchResult {
  id: string;
  name: string;
}

export interface SettingsDrawerProps {
  wallpapers: VectorWallpaper[];
  homeWpId: string;
  lockWpId: string;
  pendingWpId: string | null;
  wpTargetIdx: number;
  theme: 'dark' | 'light';
  soundEnabled: boolean;
  lowRamMode: LowRamMode;
  nativeLowRam: boolean;
  weatherLocation: WeatherLocationConfig;
  weatherDetecting: boolean;
  channelPresets: readonly YouTubeChannelPreset[];
  enabledChannelIds: string[];
  ytSearchResults: YouTubeSearchResult[];
  channelActionCol: 0 | 1;
  settingsView: SettingsView;
  settingsSection: SettingsSection;
  settingsIdx: number;
  wpRefs: RefObject<(HTMLButtonElement | null)[]>;
  menuRefs: RefObject<(HTMLButtonElement | null)[]>;
  channelRefs: RefObject<(HTMLButtonElement | null)[]>;
  weatherRefs: RefObject<(HTMLButtonElement | null)[]>;
  onChangeView: (view: SettingsView) => void;
  onSelectWallpaper: (id: string) => void;
  onApplyWallpaper: (id: string, target: WallpaperTarget) => void;
  onCancelPendingWp: () => void;
  onSearchChannels: (query: string) => Promise<YouTubeSearchResult[]>;
  onClearChannelSearch: () => void;
  onAddResolvedChannel: (channel: YouTubeSearchResult) => void;
  onToggleChannel: (channelId: string) => void;
  onRemoveChannel: (channelId: string) => void;
  onSelectWeatherAuto: () => void;
  onSelectWeatherOff: () => void;
  onSelectWeatherCity: (city: WeatherCityPreset) => void;
  onMenuAction: (
    id: 'channels' | 'weather' | 'theme' | 'sound' | 'lowRam' | 'screensaver' | 'settings'
  ) => void;
  onClose: () => void;
}

let wallpaperThumbsWarmed = false;

export const SettingsDrawer = memo(function SettingsDrawer({
  wallpapers,
  homeWpId,
  lockWpId,
  pendingWpId,
  wpTargetIdx,
  theme,
  soundEnabled,
  lowRamMode,
  nativeLowRam,
  weatherLocation,
  weatherDetecting,
  channelPresets,
  enabledChannelIds,
  ytSearchResults,
  channelActionCol,
  settingsView,
  settingsSection,
  settingsIdx,
  wpRefs,
  menuRefs,
  channelRefs,
  weatherRefs,
  onChangeView,
  onSelectWallpaper,
  onApplyWallpaper,
  onCancelPendingWp,
  onSearchChannels,
  onClearChannelSearch,
  onAddResolvedChannel,
  onToggleChannel,
  onRemoveChannel,
  onSelectWeatherAuto,
  onSelectWeatherOff,
  onSelectWeatherCity,
  onMenuAction,
  onClose,
}: SettingsDrawerProps) {
  const pendingWp = pendingWpId ? wallpapers.find((w) => w.id === pendingWpId) : null;
  const [thumbLimit, setThumbLimit] = useState<number>(() =>
    wallpaperThumbsWarmed ? wallpapers.length : 0
  );

  useEffect(() => {
    if (wallpaperThumbsWarmed) {
      setThumbLimit(wallpapers.length);
      return;
    }
    // Biarkan animasi drawer masuk mulus 60fps dulu, baru decode thumbnail bertahap
    const t1 = setTimeout(() => setThumbLimit(4), 120);
    const t2 = setTimeout(() => {
      wallpaperThumbsWarmed = true;
      setThumbLimit(wallpapers.length);
    }, 280);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [wallpapers.length]);

  const lowRamBadge =
    lowRamMode === 'on'
      ? 'Aktif'
      : lowRamMode === 'off'
        ? 'Mati'
        : nativeLowRam
          ? 'Auto (Aktif)'
          : 'Otomatis';

  const weatherBadge = weatherDetecting
    ? 'Mencari...'
    : weatherLocation.mode === 'off'
      ? 'Mati'
      : weatherLocation.city || 'Otomatis';

  const getMenuBadge = (id: (typeof SETTINGS_MENU_ITEMS)[number]['id']): string | null => {
    if (id === 'channels') return `${enabledChannelIds.length} aktif ›`;
    if (id === 'weather') return `${weatherBadge} ›`;
    if (id === 'theme') return theme === 'light' ? 'Terang' : 'Gelap';
    if (id === 'sound') return soundEnabled ? 'Aktif' : 'Mati';
    if (id === 'lowRam') return lowRamBadge;
    if (id === 'screensaver') return 'Buka';
    return null;
  };

  const gridMenuItems = SETTINGS_MENU_ITEMS.slice(0, 6);
  const bottomMenuItem = SETTINGS_MENU_ITEMS[6];

  return (
    <div
      style={{ backgroundColor: 'var(--tv-backdrop)' }}
      className="fixed inset-0 z-50 flex items-center justify-end p-5"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Setelan"
        className="tv-drawer-enter tv-drawer-panel w-[520px] h-full max-h-[calc(100vh-2.5rem)] rounded-2xl p-5 flex flex-col gap-4 overflow-y-auto no-scrollbar"
      >
        {settingsView === 'main' && (
          <>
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
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar px-3 py-3 -mx-3">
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
                      style={{ backgroundColor: 'var(--tv-surface-subtle)' }}
                      className={`tv-wp-card w-[112px] shrink-0 relative rounded-xl p-1.5 flex flex-col items-center gap-1.5 ${
                        focused ? 'tv-wp-card-focused' : ''
                      }`}
                    >
                      <div className="relative w-full aspect-video rounded-lg overflow-hidden">
                        {idx < thumbLimit ? (
                          <img
                            src={wp.src}
                            alt={wp.name}
                            width={112}
                            height={63}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-white/10" aria-hidden="true" />
                        )}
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
                          style={{ backgroundColor: focused ? undefined : 'var(--tv-surface-subtle)' }}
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

            <section className="shrink-0 flex flex-col gap-2.5 pb-1">
              <h3 className="text-xs font-semibold text-[var(--tv-text-muted)]">
                Pengaturan Umum
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {gridMenuItems.map((item, idx) => {
                  const focused = !pendingWp && settingsSection === 'menu' && settingsIdx === idx;
                  const badgeText = getMenuBadge(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      ref={(el) => {
                        menuRefs.current[idx] = el;
                      }}
                      onClick={() => onMenuAction(item.id)}
                      className={`tv-nav-btn rounded-xl px-3.5 py-2.5 text-left flex flex-col gap-1 ${
                        focused ? 'tv-nav-focused' : 'tv-pill'
                      }`}
                    >
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                      {badgeText && (
                        <span className="text-[11px] opacity-75 truncate">{badgeText}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {bottomMenuItem && (
                <button
                  type="button"
                  ref={(el) => {
                    menuRefs.current[6] = el;
                  }}
                  onClick={() => onMenuAction(bottomMenuItem.id)}
                  className={`tv-nav-btn rounded-xl px-4 py-2.5 text-left flex items-center justify-between ${
                    !pendingWp && settingsSection === 'menu' && settingsIdx === 6
                      ? 'tv-nav-focused'
                      : 'tv-pill'
                  }`}
                >
                  <span className="text-xs font-semibold">{bottomMenuItem.label}</span>
                  <span className="text-xs opacity-70">›</span>
                </button>
              )}
            </section>
          </>
        )}

        {settingsView === 'channels' && (
          <SettingsChannelsView
            channelPresets={channelPresets}
            enabledChannelIds={enabledChannelIds}
            ytSearchResults={ytSearchResults}
            channelActionCol={channelActionCol}
            settingsIdx={settingsIdx}
            channelRefs={channelRefs}
            onChangeView={onChangeView}
            onSearchChannels={onSearchChannels}
            onClearChannelSearch={onClearChannelSearch}
            onAddResolvedChannel={onAddResolvedChannel}
            onToggleChannel={onToggleChannel}
            onRemoveChannel={onRemoveChannel}
          />
        )}

        {settingsView === 'weather' && (
          <SettingsWeatherView
            weatherLocation={weatherLocation}
            weatherBadge={weatherBadge}
            settingsIdx={settingsIdx}
            weatherRefs={weatherRefs}
            onChangeView={onChangeView}
            onSelectWeatherAuto={onSelectWeatherAuto}
            onSelectWeatherOff={onSelectWeatherOff}
            onSelectWeatherCity={onSelectWeatherCity}
          />
        )}
      </div>
    </div>
  );
});
