import type { RefObject } from 'react';
import type { InstalledApp } from '../types';
import { AppTileVisual, CheckIcon } from './AppIcons';

interface FavoritePickerModalProps {
  allApps: InstalledApp[];
  favoritePkgs: string[];
  pickerIdx: number;
  isLowRamDevice?: boolean;
  pickerItemRefs: RefObject<(HTMLButtonElement | null)[]>;
  onToggleFavorite: (packageName: string) => void;
  onClose: () => void;
}

export function FavoritePickerModal({
  allApps,
  favoritePkgs,
  pickerIdx,
  isLowRamDevice = false,
  pickerItemRefs,
  onToggleFavorite,
  onClose,
}: FavoritePickerModalProps) {
  return (
    <div
      style={{ backgroundColor: 'var(--tv-backdrop)' }}
      className="fixed inset-0 z-50 flex items-center justify-center px-10 py-8"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atur Aplikasi Favorit Dock"
        className="tv-modal-enter tv-drawer-panel w-full max-w-4xl max-h-full rounded-2xl p-5 flex flex-col gap-4 overflow-y-auto no-scrollbar"
      >
        <div
          style={{ borderColor: 'var(--tv-divider)' }}
          className="flex items-center justify-between shrink-0 border-b pb-3"
        >
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--tv-text)]">
              Favorit Dock
            </h2>
            <p className="text-xs text-[var(--tv-text-muted)] mt-0.5">
              {favoritePkgs.length} aplikasi tersemat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tv-nav-btn tv-pill rounded-full px-3.5 py-1 text-xs font-medium"
          >
            Selesai
          </button>
        </div>

        <div className="grid grid-cols-4 gap-3 py-1">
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
                style={{
                  backgroundColor: pinned ? 'var(--tv-surface-subtle)' : 'transparent',
                }}
                className={`tv-card rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left scroll-my-3 ${
                  focused ? 'tv-card-focused' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AppTileVisual
                    packageName={app.packageName}
                    icon={app.icon}
                    isBanner={false}
                    name={app.name}
                    variant="mini"
                    lazy={isLowRamDevice}
                  />
                  <span className="text-xs font-semibold text-[var(--tv-text)] truncate">
                    {app.name}
                  </span>
                </div>

                <span
                  style={{
                    backgroundColor: pinned
                      ? 'var(--tv-badge-active-bg)'
                      : 'var(--tv-badge-bg)',
                    color: pinned ? 'var(--tv-badge-active-text)' : 'var(--tv-text)',
                  }}
                  className="shrink-0 w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold"
                >
                  {pinned ? <CheckIcon /> : '+'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
