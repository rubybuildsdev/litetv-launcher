import { memo, type RefObject } from 'react';
import { pickFocusGlow } from '../appTheme';
import type { DockActionId, DockActionOption, DockEntry } from '../types';
import { AppTileVisual } from './AppIcons';

interface DockProps {
  dockItems: DockEntry[];
  focusedIdx: number | null;
  longPressIdx: number | null;
  launchingPkg: string | null;
  liveTvOnAir: boolean;
  lastOpenedPkg: string | null;
  dockActionTarget: { packageName: string; name: string } | null;
  dockActionOptions: DockActionOption[];
  dockActionIdx: number;
  isLowRamDevice?: boolean;
  dockScrollRef: RefObject<HTMLDivElement | null>;
  dockItemRefs: RefObject<(HTMLDivElement | null)[]>;
  onExecuteDockAction: (actionId: DockActionId) => void;
  onItemClick: (idx: number, item: DockEntry) => void;
  onItemContextMenu: (idx: number, item: DockEntry) => void;
}

export const Dock = memo(function Dock({
  dockItems,
  focusedIdx,
  longPressIdx,
  launchingPkg,
  liveTvOnAir,
  lastOpenedPkg,
  dockActionTarget,
  dockActionOptions,
  dockActionIdx,
  isLowRamDevice = false,
  dockScrollRef,
  dockItemRefs,
  onExecuteDockAction,
  onItemClick,
  onItemContextMenu,
}: DockProps) {
  return (
    <section aria-label="Aplikasi Favorit" className="relative z-10 w-full max-w-6xl mx-auto shrink-0">
      {dockActionTarget && (
        <div className="mb-2.5 tv-drawer-panel rounded-xl px-4 py-2 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-[var(--tv-text)] truncate">
            {dockActionTarget.name}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {dockActionOptions.map((opt, idx) => {
              const focused = dockActionIdx === idx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => onExecuteDockAction(opt.id)}
                  className={`tv-nav-btn rounded-full px-3 py-1 text-xs font-semibold ${
                    opt.disabled
                      ? 'opacity-35 cursor-not-allowed tv-pill'
                      : focused
                        ? 'tv-nav-focused'
                        : opt.id === 'unpin'
                          ? 'bg-red-500/20 border border-red-400/40 text-red-200'
                          : 'tv-pill text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="tv-tray relative rounded-[22px] px-3 py-1.5">
        {!isLowRamDevice && (
          <div
            aria-hidden="true"
            style={{
              background:
                focusedIdx !== null && dockItems[focusedIdx]
                  ? `linear-gradient(90deg, transparent 10%, ${pickFocusGlow(dockItems[focusedIdx].packageName)} 50%, transparent 90%)`
                  : 'transparent',
            }}
            className="pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full opacity-80"
          />
        )}
        <div
          ref={dockScrollRef}
          className="flex items-center gap-4 overflow-x-auto no-scrollbar px-4 pt-3.5 pb-2.5"
        >
          {dockItems.map((item, idx) => {
            const isFocused = focusedIdx === idx;
            const canManage = !item.isLiveTv && !item.isAddBtn;
            const isLaunching = launchingPkg === item.packageName;
            const showLiveBadge = Boolean(item.isLiveTv && liveTvOnAir);
            const showRecentDot = !item.isLiveTv && !item.isAddBtn && lastOpenedPkg === item.packageName;

            return (
              <div
                key={item.id}
                ref={(el) => {
                  dockItemRefs.current[idx] = el;
                }}
                className="relative flex flex-col items-center shrink-0"
              >
                <button
                  type="button"
                  aria-label={item.name}
                  onClick={() => onItemClick(idx, item)}
                  onContextMenu={(ev) => {
                    if (!canManage) return;
                    ev.preventDefault();
                    onItemContextMenu(idx, item);
                  }}
                  style={{
                    backgroundColor: item.isAddBtn ? 'var(--tv-surface-subtle)' : undefined,
                    color: item.isAddBtn ? 'var(--tv-text)' : undefined,
                    ['--tv-card-glow' as string]: item.isAddBtn
                      ? 'rgba(148, 163, 184, 0.36)'
                      : pickFocusGlow(item.packageName),
                  }}
                  className={`tv-card h-[76px] rounded-xl flex items-center justify-center ${
                    item.isAddBtn ? 'w-[76px]' : 'aspect-video'
                  } ${item.isAddBtn ? '' : item.tileBg} ${
                    isFocused ? 'tv-card-focused' : 'opacity-90'
                  } ${isLaunching ? 'tv-card-launching' : ''}`}
                >
                  {showLiveBadge && (
                    <span
                      title="Siaran tersedia"
                      className="absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-emerald-300"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                      ON AIR
                    </span>
                  )}

                  {showRecentDot && (
                    <span
                      title="Terakhir dibuka"
                      className="absolute top-2 right-2 z-10 w-2 h-2 rounded-full bg-sky-400 ring-2 ring-black/40"
                    />
                  )}

                  {item.isAddBtn ? (
                    <span className="text-2xl font-light leading-none">+</span>
                  ) : (
                    <AppTileVisual
                      packageName={item.packageName}
                      icon={item.icon}
                      isBanner={item.isBanner}
                      name={item.name}
                      variant="dock"
                    />
                  )}
                  {longPressIdx === idx && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-1 bg-white/25 overflow-hidden pointer-events-none"
                    >
                      <span className="block h-full w-full bg-amber-400 tv-longpress-bar" />
                    </span>
                  )}
                </button>

                <span
                  aria-hidden="true"
                  style={{
                    backgroundColor: isFocused
                      ? item.isAddBtn
                        ? 'var(--tv-text)'
                        : pickFocusGlow(item.packageName).replace(/[\d.]+\)$/, '0.95)')
                      : 'transparent',
                  }}
                  className={`mt-1.5 h-1 rounded-full transition-all duration-200 ${
                    isFocused ? 'w-6 opacity-100' : 'w-1.5 opacity-0'
                  }`}
                />
                <span
                  className={`mt-1 text-xs font-medium text-[var(--tv-text)] max-w-[130px] truncate transition-opacity duration-150 ${
                    isFocused ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  {item.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
