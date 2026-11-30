import { memo, type RefObject } from 'react';
import type { DockActionId, DockActionOption, DockEntry } from '../types';
import { AppTileVisual } from './AppIcons';

interface DockProps {
  dockItems: DockEntry[];
  focusedIdx: number | null;
  longPressIdx: number | null;
  dockActionTarget: { packageName: string; name: string } | null;
  dockActionOptions: DockActionOption[];
  dockActionIdx: number;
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
  dockActionTarget,
  dockActionOptions,
  dockActionIdx,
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
          <span className="text-sm font-semibold text-white truncate">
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
                      ? 'bg-white/5 text-white/30 cursor-not-allowed'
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

      <div className="tv-tray rounded-[22px] px-3 py-1.5">
        <div
          ref={dockScrollRef}
          className="flex items-center gap-3.5 overflow-x-auto no-scrollbar px-3 pt-3 pb-2"
        >
          {dockItems.map((item, idx) => {
            const isFocused = focusedIdx === idx;
            const canManage = !item.isLiveTv && !item.isAddBtn;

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
                  }}
                  className={`tv-card h-[76px] rounded-xl flex items-center justify-center ${
                    item.isAddBtn ? 'w-[76px]' : 'aspect-video'
                  } ${item.isAddBtn ? '' : item.tileBg} ${
                    isFocused ? 'tv-card-focused' : 'opacity-90'
                  }`}
                >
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
                  className={`mt-1.5 text-xs font-medium text-[var(--tv-text)] max-w-[130px] truncate transition-opacity duration-150 ${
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
