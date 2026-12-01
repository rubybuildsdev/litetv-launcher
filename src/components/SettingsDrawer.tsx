import { memo, useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  SYSTEM_ACTIONS,
  WEATHER_CITY_PRESETS,
  type LowRamMode,
  type SettingsSection,
  type WallpaperTarget,
  type WeatherCityPreset,
  type WeatherLocationConfig,
  type YouTubeChannelPreset,
} from '../types';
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
  soundEnabled: boolean;
  lowRamMode: LowRamMode;
  nativeLowRam: boolean;
  weatherLocation: WeatherLocationConfig;
  weatherDetecting: boolean;
  weatherExpanded: boolean;
  channelPresets: readonly YouTubeChannelPreset[];
  enabledChannelIds: string[];
  channelsExpanded: boolean;
  channelActionCol: 0 | 1;
  addingChannel: boolean;
  settingsSection: SettingsSection;
  settingsIdx: number;
  wpRefs: RefObject<(HTMLButtonElement | null)[]>;
  channelHeaderRef: RefObject<HTMLButtonElement | null>;
  channelRefs: RefObject<(HTMLButtonElement | null)[]>;
  systemRefs: RefObject<(HTMLButtonElement | null)[]>;
  onSelectWallpaper: (id: string) => void;
  onApplyWallpaper: (id: string, target: WallpaperTarget) => void;
  onCancelPendingWp: () => void;
  onToggleChannelsExpanded: () => void;
  onToggleChannel: (channelId: string) => void;
  onRemoveChannel: (channelId: string) => void;
  onSetAddingChannel: (open: boolean) => void;
  onAddChannel: (input: string) => Promise<void>;
  onSelectWeatherAuto: () => void;
  onSelectWeatherOff: () => void;
  onSelectWeatherCity: (city: WeatherCityPreset) => void;
  onSystemAction: (id: 'theme' | 'sound' | 'lowRam' | 'weather' | 'screensaver' | 'settings') => void;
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
  weatherExpanded,
  channelPresets,
  enabledChannelIds,
  channelsExpanded,
  channelActionCol,
  addingChannel,
  settingsSection,
  settingsIdx,
  wpRefs,
  channelHeaderRef,
  channelRefs,
  systemRefs,
  onSelectWallpaper,
  onApplyWallpaper,
  onCancelPendingWp,
  onToggleChannelsExpanded,
  onToggleChannel,
  onRemoveChannel,
  onSetAddingChannel,
  onAddChannel,
  onSelectWeatherAuto,
  onSelectWeatherOff,
  onSelectWeatherCity,
  onSystemAction,
  onClose,
}: SettingsDrawerProps) {
  const pendingWp = pendingWpId ? wallpapers.find((w) => w.id === pendingWpId) : null;
  const [thumbLimit, setThumbLimit] = useState<number>(() =>
    wallpaperThumbsWarmed ? wallpapers.length : 0
  );
  const [channelInput, setChannelInput] = useState('');
  const [channelLoading, setChannelLoading] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const channelInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (addingChannel) {
      setChannelError(null);
      const t = setTimeout(() => channelInputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
    setChannelInput('');
    setChannelError(null);
  }, [addingChannel]);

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

  const handleSubmitChannel = async (ev: FormEvent) => {
    ev.preventDefault();
    if (channelLoading) return;
    const trimmed = channelInput.trim();
    if (!trimmed) {
      setChannelError('Masukkan @handle atau ID UC...');
      return;
    }
    setChannelLoading(true);
    setChannelError(null);
    try {
      await onAddChannel(trimmed);
      setChannelInput('');
    } catch (err) {
      setChannelError(err instanceof Error ? err.message : 'Channel tidak ditemukan');
    } finally {
      setChannelLoading(false);
    }
  };

  const isChannelHeaderFocused = !pendingWp && settingsSection === 'channels' && settingsIdx === 0;
  const isAddChannelFocused =
    !pendingWp &&
    channelsExpanded &&
    settingsSection === 'channels' &&
    settingsIdx === channelPresets.length + 1;
  const weatherOptionsCount = weatherExpanded ? 2 + WEATHER_CITY_PRESETS.length : 0;

  const lowRamBadge =
    lowRamMode === 'on'
      ? 'Aktif'
      : lowRamMode === 'off'
        ? 'Mati'
        : nativeLowRam
          ? 'Otomatis (Aktif)'
          : 'Otomatis';

  const weatherBadge = weatherDetecting
    ? 'Mencari...'
    : weatherLocation.mode === 'off'
      ? 'Mati'
      : weatherLocation.city || 'Otomatis';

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
                    backgroundColor: 'var(--tv-surface-subtle)',
                  }}
                  className={`tv-wp-card w-[114px] shrink-0 relative rounded-xl p-1.5 flex flex-col items-center gap-1.5 ${
                    focused ? 'tv-wp-card-focused' : ''
                  }`}
                >
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden">
                    {idx < thumbLimit ? (
                      <img
                        src={wp.src}
                        alt={wp.name}
                        width={114}
                        height={64}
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

        <section className="shrink-0">
          <h3 className="text-xs font-semibold text-[var(--tv-text-muted)] mb-2">
            Konten Beranda
          </h3>
          <button
            type="button"
            ref={channelHeaderRef}
            aria-expanded={channelsExpanded}
            onClick={onToggleChannelsExpanded}
            className={`tv-nav-btn w-full rounded-xl px-4 py-3 text-left scroll-my-3 flex items-center justify-between gap-3 ${
              isChannelHeaderFocused ? 'tv-nav-focused' : 'tv-pill'
            }`}
          >
            <span className="text-xs font-semibold">Channel YouTube Beranda</span>
            <span className="flex items-center gap-2 shrink-0">
              <span
                style={{
                  backgroundColor: isChannelHeaderFocused
                    ? 'rgba(128,128,128,0.2)'
                    : 'var(--tv-badge-bg)',
                }}
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              >
                {enabledChannelIds.length} aktif
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className={`w-4 h-4 transition-transform duration-200 ${
                  channelsExpanded ? 'rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 7.5l5 5 5-5" />
              </svg>
            </span>
          </button>

          {channelsExpanded && (
            <div
              style={{ borderColor: 'var(--tv-divider)', backgroundColor: 'var(--tv-surface-subtle)' }}
              className="mt-2 rounded-xl border p-2 flex flex-col gap-1.5"
            >
              {channelPresets.length === 0 && (
                <p className="px-2.5 py-2 text-[11px] text-[var(--tv-text-muted)]">
                  Belum ada channel. Tambah dengan @handle atau ID channel YouTube di bawah.
                </p>
              )}

              {channelPresets.map((ch, idx) => {
                const rowFocused =
                  !pendingWp && settingsSection === 'channels' && settingsIdx === idx + 1;
                const toggleFocused = rowFocused && (!ch.isCustom || channelActionCol === 0);
                const removeFocused = rowFocused && Boolean(ch.isCustom) && channelActionCol === 1;
                const enabled = enabledChannelIds.includes(ch.id);

                return (
                  <div key={ch.id} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      ref={(el) => {
                        channelRefs.current[idx] = el;
                      }}
                      onClick={() => onToggleChannel(ch.id)}
                      className={`tv-nav-btn flex-1 min-w-0 rounded-lg px-3.5 py-2 text-left scroll-my-3 flex items-center justify-between gap-3 ${
                        toggleFocused ? 'tv-nav-focused' : 'hover:bg-white/5 text-[var(--tv-text)]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-xs font-semibold truncate">{ch.name}</span>
                        <span className="text-[10px] opacity-65 shrink-0">{ch.category}</span>
                      </div>
                      <span
                        style={{
                          backgroundColor: toggleFocused
                            ? 'rgba(128,128,128,0.22)'
                            : enabled
                              ? 'var(--tv-badge-active-bg)'
                              : 'var(--tv-badge-bg)',
                          color: toggleFocused
                            ? 'inherit'
                            : enabled
                              ? 'var(--tv-badge-active-text)'
                              : 'var(--tv-text-muted)',
                        }}
                        className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      >
                        {enabled ? 'Aktif' : 'Mati'}
                      </span>
                    </button>

                    {ch.isCustom && (
                      <button
                        type="button"
                        aria-label={`Hapus ${ch.name}`}
                        onClick={() => onRemoveChannel(ch.id)}
                        className={`tv-nav-btn shrink-0 rounded-lg px-2.5 py-2 text-[11px] font-semibold ${
                          removeFocused
                            ? 'tv-nav-focused'
                            : 'bg-red-500/15 text-red-300 hover:bg-red-500/25'
                        }`}
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                );
              })}

              {addingChannel ? (
                <form onSubmit={handleSubmitChannel} className="mt-1 flex flex-col gap-2 px-1 py-1">
                  <div className="flex items-center gap-2">
                    <input
                      ref={channelInputRef}
                      type="text"
                      value={channelInput}
                      onChange={(ev) => setChannelInput(ev.target.value)}
                      placeholder="@nama_channel atau UC..."
                      disabled={channelLoading}
                      style={{
                        borderColor: 'var(--tv-divider)',
                        backgroundColor: 'var(--tv-canvas)',
                        color: 'var(--tv-text)',
                      }}
                      className="flex-1 min-w-0 rounded-lg border px-3 py-1.5 text-xs focus:border-sky-400"
                    />
                    <button
                      type="submit"
                      disabled={channelLoading}
                      className="tv-nav-btn tv-pill rounded-lg px-3 py-1.5 text-xs font-semibold shrink-0"
                    >
                      {channelLoading ? 'Mencari...' : 'Simpan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetAddingChannel(false)}
                      className="tv-nav-btn tv-pill rounded-lg px-2.5 py-1.5 text-xs shrink-0"
                    >
                      Batal
                    </button>
                  </div>
                  {channelError && (
                    <p className="text-[11px] text-red-400 px-1">{channelError}</p>
                  )}
                </form>
              ) : (
                <button
                  type="button"
                  ref={(el) => {
                    channelRefs.current[channelPresets.length] = el;
                  }}
                  onClick={() => onSetAddingChannel(true)}
                  className={`tv-nav-btn rounded-lg px-3.5 py-2 text-left scroll-my-3 text-xs font-semibold ${
                    isAddChannelFocused
                      ? 'tv-nav-focused'
                      : 'text-[var(--tv-text)] hover:bg-white/5'
                  }`}
                >
                  + Tambah Channel (@handle / ID)
                </button>
              )}
            </div>
          )}
        </section>

        <section className="shrink-0 pb-1">
          <h3 className="text-xs font-semibold text-[var(--tv-text-muted)] mb-2">Sistem TV</h3>
          <div className="flex flex-col gap-2.5">
            {SYSTEM_ACTIONS.map((act, baseIdx) => {
              const offset = baseIdx > 3 ? weatherOptionsCount : 0;
              const flatIdx = baseIdx + offset;
              const focused = !pendingWp && settingsSection === 'system' && settingsIdx === flatIdx;
              const badgeText =
                act.id === 'theme'
                  ? theme === 'light'
                    ? 'Terang'
                    : 'Gelap'
                  : act.id === 'sound'
                    ? soundEnabled
                      ? 'Aktif'
                      : 'Mati'
                    : act.id === 'lowRam'
                      ? lowRamBadge
                      : act.id === 'weather'
                        ? weatherBadge
                        : null;

              return (
                <div key={act.id} className="flex flex-col gap-2">
                  <button
                    type="button"
                    ref={(el) => {
                      systemRefs.current[flatIdx] = el;
                    }}
                    aria-expanded={act.id === 'weather' ? weatherExpanded : undefined}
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

                  {act.id === 'weather' && weatherExpanded && (
                    <div
                      style={{
                        borderColor: 'var(--tv-divider)',
                        backgroundColor: 'var(--tv-surface-subtle)',
                      }}
                      className="rounded-xl border p-2 flex flex-col gap-1.5"
                    >
                      {[
                        {
                          key: '__auto__',
                          label: 'Deteksi Otomatis (IP)',
                          active: weatherLocation.mode === 'auto',
                          onPick: onSelectWeatherAuto,
                        },
                        {
                          key: '__off__',
                          label: 'Nonaktifkan Cuaca',
                          active: weatherLocation.mode === 'off',
                          onPick: onSelectWeatherOff,
                        },
                        ...WEATHER_CITY_PRESETS.map((city) => ({
                          key: city.city,
                          label: city.city,
                          active:
                            weatherLocation.mode === 'manual' &&
                            weatherLocation.city === city.city,
                          onPick: () => onSelectWeatherCity(city),
                        })),
                      ].map((opt, optIdx) => {
                        const subFlatIdx = 4 + optIdx;
                        const subFocused =
                          !pendingWp && settingsSection === 'system' && settingsIdx === subFlatIdx;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            ref={(el) => {
                              systemRefs.current[subFlatIdx] = el;
                            }}
                            onClick={opt.onPick}
                            className={`tv-nav-btn rounded-lg px-3.5 py-2 text-left scroll-my-3 flex items-center justify-between gap-3 ${
                              subFocused
                                ? 'tv-nav-focused'
                                : 'hover:bg-white/5 text-[var(--tv-text)]'
                            }`}
                          >
                            <span className="text-xs font-semibold">{opt.label}</span>
                            {opt.active && (
                              <span
                                style={{
                                  backgroundColor: subFocused
                                    ? 'rgba(128,128,128,0.22)'
                                    : 'var(--tv-badge-active-bg)',
                                  color: subFocused ? 'inherit' : 'var(--tv-badge-active-text)',
                                }}
                                className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              >
                                Aktif
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
});
