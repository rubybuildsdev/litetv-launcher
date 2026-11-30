import type { RefObject } from 'react';
import type { InstalledApp } from '../types';
import { AppTileVisual, CheckIcon } from './AppIcons';

interface FavoritePickerModalProps {
  allApps: InstalledApp[];
  favoritePkgs: string[];
  pickerIdx: number;
  pickerItemRefs: RefObject<(HTMLButtonElement | null)[]>;
  onToggleFavorite: (packageName: string) => void;
  onClose: () => void;
}

export function FavoritePickerModal({
  allApps,
  favoritePkgs,
  pickerIdx,
  pickerItemRefs,
  onToggleFavorite,
  onClose,
}: FavoritePickerModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-10 py-8">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atur Aplikasi Favorit Dock"
        className="tv-drawer-panel w-full max-w-4xl max-h-full rounded-2xl p-5 flex flex-col gap-4 overflow-y-auto no-scrollbar"
      >
        <div className="flex items-center justify-between shrink-0 border-b border-white/12 pb-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-white">
              Favorit Dock
            </h2>
            <p className="text-xs text-white/65 mt-0.5">
              {favoritePkgs.length} aplikasi tersemat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tv-nav-btn tv-pill rounded-full px-3 py-1 text-[11px] font-medium text-white/90"
          >
            Selesai
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {allApps.map((app, idx) => {
            const focused = pickerIdx === idx;
            const pinned = favoritePkgs.includes(app.packageName);
            return (
              <button
                key={`${app.packageName}-picker-${idx}`}
                type="button"
                ref={(el) => {
                  pickerItemRefs.current[idx] = el;
                }}
                onClick={() => onToggleFavorite(app.packageName)}
                className={`tv-card rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left scroll-my-3 border ${
                  focused
                    ? 'tv-card-focused bg-white/20 border-white'
                    : pinned
                      ? 'bg-amber-400/12 border-amber-300/60'
                      : 'bg-white/6 border-white/12'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AppTileVisual
                    packageName={app.packageName}
                    icon={app.icon}
                    isBanner={false}
                    name={app.name}
                    variant="mini"
                  />
                  <span className="text-xs font-semibold text-white truncate">
                    {app.name}
                  </span>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    pinned
                      ? 'bg-amber-400 text-[#070a12]'
                      : 'bg-white/12 text-white/85'
                  }`}
                >
                  {pinned ? (
                    <>
                      <CheckIcon />
                      <span>Aktif</span>
                    </>
                  ) : (
                    <span>+</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
