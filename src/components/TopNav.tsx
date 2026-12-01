import { memo } from 'react';
import type { TabId, TopNavItem } from '../types';
import { TopBarIcon } from './AppIcons';

interface TopNavProps {
  items: readonly TopNavItem[];
  activeTab: TabId;
  focusedIdx: number | null;
  onSelectTab: (idx: number, tab: TabId) => void;
  onOpenSettings: (idx: number) => void;
  onOpenSystem: (idx: number, target: 'input' | 'wifi') => void;
}

export const TopNav = memo(function TopNav({
  items,
  activeTab,
  focusedIdx,
  onSelectTab,
  onOpenSettings,
  onOpenSystem,
}: TopNavProps) {
  return (
    <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between shrink-0">
      <nav aria-label="Navigasi Utama" className="flex items-center gap-1.5">
        {items.slice(0, 2).map((item, idx) => {
          const isFocused = focusedIdx === idx;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(idx, item.id as TabId)}
              className={`tv-nav-btn rounded-full px-4 py-1.5 text-sm font-medium ${
                isFocused
                  ? 'tv-nav-focused'
                  : isActive
                    ? 'tv-pill-active'
                    : 'text-[var(--tv-text-muted)] hover:text-[var(--tv-text)] tv-text-shadow'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2">
        {items.slice(2).map((item, i) => {
          const idx = i + 2;
          const isFocused = focusedIdx === idx;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              title={item.label}
              onClick={() => {
                if (item.id === 'settings') {
                  onOpenSettings(idx);
                } else {
                  onOpenSystem(idx, item.id as 'input' | 'wifi');
                }
              }}
              className={`tv-nav-btn h-9 rounded-full px-3 flex items-center gap-1.5 ${
                isFocused ? 'tv-nav-focused' : 'tv-pill'
              }`}
            >
              <TopBarIcon id={item.id as 'input' | 'wifi' | 'settings'} />
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
});
