import { memo, useRef, useState, type FormEvent, type RefObject } from 'react';
import type { SettingsView, YouTubeChannelPreset } from '../types';
import type { YouTubeSearchResult } from './SettingsDrawer';

interface SettingsChannelsViewProps {
  channelPresets: readonly YouTubeChannelPreset[];
  enabledChannelIds: string[];
  ytSearchResults: YouTubeSearchResult[];
  channelActionCol: 0 | 1;
  settingsIdx: number;
  channelRefs: RefObject<(HTMLButtonElement | null)[]>;
  onChangeView: (view: SettingsView) => void;
  onSearchChannels: (query: string) => Promise<YouTubeSearchResult[]>;
  onClearChannelSearch: () => void;
  onAddResolvedChannel: (channel: YouTubeSearchResult) => void;
  onToggleChannel: (channelId: string) => void;
  onRemoveChannel: (channelId: string) => void;
}

export const SettingsChannelsView = memo(function SettingsChannelsView({
  channelPresets,
  enabledChannelIds,
  ytSearchResults,
  channelActionCol,
  settingsIdx,
  channelRefs,
  onChangeView,
  onSearchChannels,
  onClearChannelSearch,
  onAddResolvedChannel,
  onToggleChannel,
  onRemoveChannel,
}: SettingsChannelsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const handleSearchSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (searching) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchError('Ketik nama channel YouTube yang ingin dicari');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const found = await onSearchChannels(trimmed);
      if (found.length === 0) {
        setSearchError('Channel tidak ditemukan. Coba nama lain.');
      } else {
        searchInputRef.current?.blur();
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Gagal mencari channel');
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <div
        style={{ borderColor: 'var(--tv-divider)' }}
        className="flex items-center justify-between gap-2 shrink-0 border-b pb-3"
      >
        <button
          type="button"
          ref={(el) => {
            channelRefs.current[0] = el;
          }}
          onClick={() => onChangeView('main')}
          className={`tv-nav-btn rounded-full px-3 py-1 text-xs font-semibold ${
            settingsIdx === 0 ? 'tv-nav-focused' : 'tv-pill'
          }`}
        >
          ‹ Kembali
        </button>
        <h2 className="text-sm font-semibold tracking-tight text-[var(--tv-text)] truncate">
          Channel YouTube ({enabledChannelIds.length} aktif)
        </h2>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(ev) => setSearchQuery(ev.target.value)}
            placeholder="Ketik nama channel (mis. GadgetIn, KompasTV)"
            disabled={searching}
            style={{
              borderColor: 'var(--tv-divider)',
              backgroundColor: 'var(--tv-canvas)',
              color: 'var(--tv-text)',
            }}
            className="flex-1 min-w-0 rounded-xl border px-3.5 py-2 text-xs focus:border-sky-400"
          />
          <button
            type="submit"
            ref={(el) => {
              channelRefs.current[1] = el;
            }}
            onClick={(ev) => {
              // Jika tombol dipicu tanpa isi teks (mis. OK di remote), buka keyboard input dulu
              if (!searchQuery.trim()) {
                ev.preventDefault();
                searchInputRef.current?.focus();
              }
            }}
            disabled={searching}
            className={`tv-nav-btn rounded-xl px-4 py-2 text-xs font-semibold shrink-0 ${
              settingsIdx === 1 ? 'tv-nav-focused' : 'tv-pill'
            }`}
          >
            {searching ? 'Mencari...' : 'Cari'}
          </button>
        </div>
        {searchError && <p className="text-[11px] text-red-400 px-1">{searchError}</p>}
      </form>

      {ytSearchResults.length > 0 && (
        <section className="flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-[var(--tv-text-muted)]">
              Pilih Channel untuk Ditambahkan
            </span>
            <button
              type="button"
              onClick={onClearChannelSearch}
              className="text-[11px] text-[var(--tv-text-muted)] hover:text-[var(--tv-text)]"
            >
              Tutup hasil
            </button>
          </div>
          <div
            style={{ borderColor: 'var(--tv-divider)', backgroundColor: 'var(--tv-surface-subtle)' }}
            className="rounded-xl border p-2 flex flex-col gap-1.5"
          >
            {ytSearchResults.map((res, idx) => {
              const flatIdx = 2 + idx;
              const focused = settingsIdx === flatIdx;
              const alreadyAdded = channelPresets.some((c) => c.id === res.id);
              return (
                <button
                  key={res.id}
                  type="button"
                  ref={(el) => {
                    channelRefs.current[flatIdx] = el;
                  }}
                  onClick={() => onAddResolvedChannel(res)}
                  className={`tv-nav-btn rounded-lg px-3.5 py-2 text-left scroll-my-3 flex items-center justify-between gap-3 ${
                    focused ? 'tv-nav-focused' : 'hover:bg-white/5 text-[var(--tv-text)]'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{res.name}</span>
                  <span
                    style={{
                      backgroundColor: focused
                        ? 'rgba(128,128,128,0.22)'
                        : 'var(--tv-badge-bg)',
                    }}
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  >
                    {alreadyAdded ? 'Sudah ada' : '+ Tambah'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-1.5 pb-1">
        <h3 className="text-[11px] font-semibold text-[var(--tv-text-muted)] px-1">
          Channel Tersimpan ({channelPresets.length})
        </h3>
        <div
          style={{ borderColor: 'var(--tv-divider)', backgroundColor: 'var(--tv-surface-subtle)' }}
          className="rounded-xl border p-2 flex flex-col gap-1.5"
        >
          {channelPresets.length === 0 ? (
            <p className="px-2.5 py-3 text-xs text-[var(--tv-text-muted)] text-center">
              Belum ada channel. Ketik nama channel favorit Anda di kotak pencarian di atas.
            </p>
          ) : (
            channelPresets.map((ch, idx) => {
              const flatIdx = 2 + ytSearchResults.length + idx;
              const rowFocused = settingsIdx === flatIdx;
              const toggleFocused = rowFocused && (!ch.isCustom || channelActionCol === 0);
              const removeFocused = rowFocused && Boolean(ch.isCustom) && channelActionCol === 1;
              const enabled = enabledChannelIds.includes(ch.id);

              return (
                <div key={ch.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    ref={(el) => {
                      channelRefs.current[flatIdx] = el;
                    }}
                    onClick={() => onToggleChannel(ch.id)}
                    className={`tv-nav-btn flex-1 min-w-0 rounded-lg px-3.5 py-2 text-left scroll-my-3 flex items-center justify-between gap-3 ${
                      toggleFocused ? 'tv-nav-focused' : 'hover:bg-white/5 text-[var(--tv-text)]'
                    }`}
                  >
                    <span className="text-xs font-semibold truncate">{ch.name}</span>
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
            })
          )}
        </div>
      </section>
    </>
  );
});
