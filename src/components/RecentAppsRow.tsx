import { memo, type RefObject } from 'react';
import type { DockEntry } from '../types';
import { AppTileVisual } from './AppIcons';

interface RecentAppsRowProps {
  items: DockEntry[];
  focusedIdx: number | null;
  launchingPkg: string | null;
  isLowRamDevice?: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  itemRefs: RefObject<(HTMLDivElement | null)[]>;
  onItemClick: (idx: number, item: DockEntry) => void;
}

export const RecentAppsRow = memo(function RecentAppsRow({
  items,
  focusedIdx,
  launchingPkg,
  isLowRamDevice = false,
  scrollRef,
  itemRefs,
  onItemClick,
}: RecentAppsRowProps) {
  if (items.length === 0) return null;

  return (
    <section
      aria-label="Terakhir Dibuka"
      className="relative z-10 w-full max-w-6xl mx-auto mt-4 shrink-0"
    >
      <div className="flex items-center justify-between px-2 mb-1">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tv-text-muted)] tv-text-shadow">
          Terakhir Dibuka
        </h2>
      </div>

      <div
        ref={scrollRef}
        className="flex items-center gap-4 overflow-x-auto no-scrollbar px-4 py-3"
      >
        {items.map((item, idx) => {
          const isFocused = focusedIdx === idx;
          const isLaunching = launchingPkg === item.packageName;
          return (
            <div
              key={`recent-${item.id}`}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              className="relative flex flex-col items-center shrink-0"
            >
              <button
                type="button"
                aria-label={item.name}
                onClick={() => onItemClick(idx, item)}
                className={`tv-card h-[64px] aspect-video rounded-xl flex items-center justify-center ${item.tileBg} ${
                  isFocused ? 'tv-card-focused' : 'opacity-90'
                } ${isLaunching ? 'tv-card-launching' : ''}`}
              >
                <AppTileVisual
                  packageName={item.packageName}
                  icon={item.icon}
                  isBanner={item.isBanner}
                  name={item.name}
                  variant="dock"
                  lazy={isLowRamDevice}
                />
              </button>

              <span
                className={`mt-1.5 text-[11px] font-medium text-[var(--tv-text)] max-w-[116px] truncate tv-text-shadow transition-opacity duration-150 ${
                  isFocused ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                {item.name}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
});
