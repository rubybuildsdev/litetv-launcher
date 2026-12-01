import { memo, type RefObject } from 'react';
import type { YouTubeFeedItem } from '../types';

interface YouTubeFeedRowProps {
  items: YouTubeFeedItem[];
  focusedIdx: number | null;
  launchingId: string | null;
  isLowRamDevice?: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  itemRefs: RefObject<(HTMLDivElement | null)[]>;
  onItemClick: (idx: number, item: YouTubeFeedItem) => void;
}

export const YouTubeFeedRow = memo(function YouTubeFeedRow({
  items,
  focusedIdx,
  launchingId,
  isLowRamDevice = false,
  scrollRef,
  itemRefs,
  onItemClick,
}: YouTubeFeedRowProps) {
  if (items.length === 0) return null;

  return (
    <section
      aria-label="YouTube Favorit"
      className="relative z-10 w-full max-w-6xl mx-auto mt-3 shrink-0"
    >
      <div className="flex items-center justify-between px-2 mb-1">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tv-text-muted)] tv-text-shadow">
          YouTube Favorit
        </h2>
        <span className="text-[11px] text-[var(--tv-text-muted)] tv-text-shadow">
          {items.length} video terbaru
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex items-start gap-4 overflow-x-auto no-scrollbar px-4 py-3.5"
      >
        {items.map((item, idx) => {
          const isFocused = focusedIdx === idx;
          const isLaunching = launchingId === item.id;

          return (
            <div
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              className="flex flex-col w-[188px] shrink-0"
            >
              <button
                type="button"
                aria-label={`${item.title} — ${item.channelName}`}
                onClick={() => onItemClick(idx, item)}
                className={`tv-card relative w-full aspect-video rounded-xl bg-[#0f172a] ${
                  isFocused ? 'tv-card-focused' : 'opacity-90'
                } ${isLaunching ? 'tv-card-launching' : ''}`}
              >
                <img
                  src={item.thumbnail}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1.5 left-1.5 max-w-[85%] truncate rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {item.channelName}
                </span>
              </button>

              <span
                className={`mt-2 text-xs font-medium leading-snug line-clamp-2 tv-text-shadow ${
                  isLowRamDevice ? '' : 'transition-colors duration-150 '
                }${isFocused ? 'text-[var(--tv-text)]' : 'text-[var(--tv-text-muted)]'}`}
              >
                {item.title}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
});
