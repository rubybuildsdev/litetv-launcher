import { memo, type RefObject } from 'react';
import { pickFocusGlow, pickTileBg } from '../appTheme';
import type { InstalledApp } from '../types';
import { AppTileVisual, PinStarIcon } from './AppIcons';

interface AppGridProps {
  apps: InstalledApp[];
  favoritePkgs: string[];
  focusedIdx: number | null;
  longPressIdx: number | null;
  launchingPkg: string | null;
  appCardRefs: RefObject<(HTMLDivElement | null)[]>;
  onLaunchApp: (packageName: string) => void;
  onTogglePinApp: (app: InstalledApp) => void;
}

export const AppGrid = memo(function AppGrid({
  apps,
  favoritePkgs,
  focusedIdx,
  longPressIdx,
  launchingPkg,
  appCardRefs,
  onLaunchApp,
  onTogglePinApp,
}: AppGridProps) {
  return (
    <main
      key="aplikasi"
      className="tv-view-enter relative z-10 w-full max-w-6xl mx-auto flex-1 mt-4 flex flex-col min-h-0"
    >
      <div className="flex items-center justify-between mb-1 shrink-0">
        <h1 className="text-base font-semibold tracking-tight text-[var(--tv-text)] tv-text-shadow">
          Semua Aplikasi ({apps.length})
        </h1>
        <span className="text-xs text-[var(--tv-text-muted)] tv-text-shadow">
          {favoritePkgs.length} di Dock
        </span>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar -mx-4 px-4 pt-4 pb-6">
        <div className="grid grid-cols-5 gap-5">
          {apps.map((app, idx) => {
            const isFocused = focusedIdx === idx;
            const isFav = favoritePkgs.includes(app.packageName);
            const isLaunching = launchingPkg === app.packageName;
            const tileBg = pickTileBg(app.packageName, app.isBanner);

            return (
              <div
                key={`${app.packageName}-${idx}`}
                ref={(el) => {
                  appCardRefs.current[idx] = el;
                }}
                style={{ animationDelay: `${Math.min(idx, 9) * 20}ms` }}
                className="tv-stagger-in flex flex-col items-center scroll-my-5"
              >
                <button
                  type="button"
                  aria-label={app.name}
                  style={{ ['--tv-card-glow' as string]: pickFocusGlow(app.packageName) }}
                  onClick={() => onLaunchApp(app.packageName)}
                  onContextMenu={(ev) => {
                    ev.preventDefault();
                    onTogglePinApp(app);
                  }}
                  className={`tv-card relative aspect-video w-full rounded-xl flex items-center justify-center ${tileBg} ${
                    isFocused ? 'tv-card-focused' : 'opacity-90'
                  } ${isLaunching ? 'tv-card-launching' : ''}`}
                >
                  {isFav && (
                    <span
                      title="Di Dock"
                      className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full bg-amber-400 text-[#070a12] flex items-center justify-center shadow"
                    >
                      <PinStarIcon filled />
                    </span>
                  )}
                  <AppTileVisual
                    packageName={app.packageName}
                    icon={app.icon}
                    isBanner={app.isBanner}
                    name={app.name}
                    variant="grid"
                  />
                  {longPressIdx === idx && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-1 bg-white/25 overflow-hidden pointer-events-none"
                    >
                      <span className="block h-full w-full bg-amber-400 tv-longpress-bar" />
                    </span>
                  )}
                </button>

                <span className="mt-2 text-xs font-medium text-[var(--tv-text)] max-w-[140px] truncate text-center tv-text-shadow">
                  {app.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
});
