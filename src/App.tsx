import { lazy, Suspense, useRef, useState } from 'react';
import { pickFocusGlow } from './appTheme';
import { HomeClockBlock } from './components/Clock';
import { Dock } from './components/Dock';
import { RecentAppsRow } from './components/RecentAppsRow';
import { TopNav } from './components/TopNav';
import { YouTubeFeedRow } from './components/YouTubeFeedRow';
import { APP_GRID_COLS, TOP_NAV } from './hooks/tvContentKeys';
import { useLauncherApps } from './hooks/useLauncherApps';
import { useSystemPrefs } from './hooks/useSystemPrefs';
import { useTvNavigation } from './hooks/useTvNavigation';
import { useTvOverlays } from './hooks/useTvOverlays';
import { useWeather } from './hooks/useWeather';
import { useYouTubeFeed } from './hooks/useYouTubeFeed';
import type { WeatherInfo } from './types';
import { WALLPAPERS } from './wallpapers';

const AppGrid = lazy(() => import('./components/AppGrid').then((m) => ({ default: m.AppGrid })));
const BootSplash = lazy(() =>
  import('./components/BootSplash').then((m) => ({ default: m.BootSplash }))
);
const FavoritePickerModal = lazy(() =>
  import('./components/FavoritePickerModal').then((m) => ({ default: m.FavoritePickerModal }))
);
const LockClockScreen = lazy(() =>
  import('./components/LockClockScreen').then((m) => ({ default: m.LockClockScreen }))
);
const SettingsDrawer = lazy(() =>
  import('./components/SettingsDrawer').then((m) => ({ default: m.SettingsDrawer }))
);

interface BerandaViewProps {
  isLowRamDevice: boolean;
  liveTvOnAir: boolean;
  visibleWeather: WeatherInfo | null;
  launcher: ReturnType<typeof useLauncherApps>;
  yt: ReturnType<typeof useYouTubeFeed>;
  nav: ReturnType<typeof useTvNavigation>;
}

function BerandaView({
  isLowRamDevice,
  liveTvOnAir,
  visibleWeather,
  launcher,
  yt,
  nav,
}: BerandaViewProps) {
  const [l2Revealed, setL2Revealed] = useState(false);
  const lastOpenedPkg = launcher.recentItems[0]?.packageName ?? null;
  const lastOpenedAppName = launcher.recentItems[0]?.name ?? null;
  const showL2 = !isLowRamDevice || l2Revealed || nav.activeHomeRow !== 'dock';

  return (
    <div
      ref={nav.homeScrollRef}
      onScroll={
        isLowRamDevice
          ? (e) => {
              const top = e.currentTarget.scrollTop;
              if (!l2Revealed && top > 24) setL2Revealed(true);
              else if (l2Revealed && top <= 4) setL2Revealed(false);
            }
          : undefined
      }
      onWheel={
        isLowRamDevice
          ? (e) => {
              if (!l2Revealed && e.deltaY > 0) setL2Revealed(true);
              else if (l2Revealed && e.deltaY < 0 && e.currentTarget.scrollTop <= 4) {
                setL2Revealed(false);
              }
            }
          : undefined
      }
      className="tv-view-enter relative z-10 flex-1 overflow-y-auto no-scrollbar min-h-0 -mx-8 px-8"
    >
      <div className="min-h-full flex flex-col justify-between pb-1">
        <HomeClockBlock
          weather={visibleWeather}
          lastOpenedAppName={lastOpenedAppName}
          isLowRamDevice={isLowRamDevice}
        />
        <Dock
          dockItems={launcher.dockItems}
          focusedIdx={nav.dockFocusedIdx}
          longPressIdx={nav.dockLongPressIdx}
          launchingPkg={launcher.launchingPkg}
          liveTvOnAir={liveTvOnAir}
          lastOpenedPkg={lastOpenedPkg}
          dockActionTarget={launcher.dockActionTarget}
          dockActionOptions={launcher.dockActionOptions}
          dockActionIdx={launcher.dockActionIdx}
          isLowRamDevice={isLowRamDevice}
          dockScrollRef={nav.dockScrollRef}
          dockItemRefs={nav.dockItemRefs}
          onExecuteDockAction={nav.handleExecuteDockAction}
          onItemClick={nav.handleDockItemClick}
          onItemContextMenu={nav.handleDockItemContextMenu}
        />
      </div>

      {showL2 && (launcher.recentItems.length > 0 || yt.visibleYtItems.length > 0) && (
        <div className="pt-2 pb-6 flex flex-col gap-2">
          <div ref={nav.recentSectionRef}>
            <RecentAppsRow
              items={launcher.recentItems}
              focusedIdx={nav.recentFocusedIdx}
              launchingPkg={launcher.launchingPkg}
              isLowRamDevice={isLowRamDevice}
              scrollRef={nav.recentScrollRef}
              itemRefs={nav.recentItemRefs}
              onItemClick={nav.handleRecentItemClick}
            />
          </div>
          <div ref={nav.ytSectionRef}>
            <YouTubeFeedRow
              items={yt.visibleYtItems}
              focusedIdx={nav.ytFocusedIdx}
              launchingId={yt.launchingYtId}
              isLowRamDevice={isLowRamDevice}
              scrollRef={nav.ytScrollRef}
              itemRefs={nav.ytItemRefs}
              onItemClick={nav.handleYouTubeItemClick}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const isRapidNavRef = useRef(false);
  const sys = useSystemPrefs();
  const weather = useWeather(sys.showToast, sys.isLowRamDevice);
  const yt = useYouTubeFeed(sys.showToast, sys.runLaunchFeedback, sys.isLowRamDevice);
  const launcher = useLauncherApps(sys.showToast, sys.runLaunchFeedback, sys.isLowRamDevice);
  const overlays = useTvOverlays({
    isLowRamDevice: sys.isLowRamDevice,
    isRapidNavRef,
    setDockActionTarget: launcher.setDockActionTarget,
    toggleFavoritePkg: launcher.toggleFavoritePkg,
    searchChannels: yt.searchChannels,
    clearChannelSearch: yt.clearChannelSearch,
    removeChannel: yt.removeChannel,
    setYtSearchResults: yt.setYtSearchResults,
    toggleTheme: sys.toggleTheme,
    toggleSound: sys.toggleSound,
    cycleLowRamMode: sys.cycleLowRamMode,
    saveWallpaper: sys.saveWallpaper,
  });
  const nav = useTvNavigation({
    isLowRamDevice: sys.isLowRamDevice,
    isRapidNavRef,
    showToast: sys.showToast,
    weather,
    yt,
    launcher,
    overlays,
    prefs: sys.prefsActions,
  });
  if (overlays.isIdle) {
    return (
      <Suspense fallback={null}>
        <LockClockScreen
          weather={weather.visibleWeather}
          wallpaperId={sys.activeLockWpMeta?.id}
          wallpaperName={sys.activeLockWpMeta?.name}
          isLowRamDevice={sys.isLowRamDevice}
          onDismiss={overlays.handleDismissIdle}
        />
      </Suspense>
    );
  }

  let wallpaperTransform: string | undefined;
  let ambientGlowBg: string | undefined;
  if (!sys.isLowRamDevice) {
    const focusedPkg =
      nav.activeTab === 'beranda'
        ? nav.activeHomeRow === 'youtube'
          ? null
          : nav.activeHomeRow === 'recent'
            ? launcher.recentItems[nav.safeRecentIdx]?.packageName
            : launcher.dockItems[nav.safeDockIdx]?.packageName
        : launcher.allAppsList[nav.safeAppGridIdx]?.packageName;
    const focusedAmbientGlow =
      nav.activeTab === 'beranda' && nav.activeHomeRow === 'youtube'
        ? 'rgba(239, 68, 68, 0.48)'
        : focusedPkg
          ? pickFocusGlow(focusedPkg)
          : 'rgba(59, 130, 246, 0.35)';

    const activeColIdx =
      nav.activeTab === 'beranda'
        ? nav.activeHomeRow === 'youtube'
          ? nav.safeYtIdx
          : nav.activeHomeRow === 'recent'
            ? nav.safeRecentIdx
            : nav.safeDockIdx
        : nav.safeAppGridIdx % APP_GRID_COLS;
    const parallaxX = Math.max(Math.min((activeColIdx - 2) * -12, 36), -36);
    const parallaxY =
      nav.zone === 'top'
        ? 10
        : nav.activeTab === 'beranda' && nav.activeHomeRow === 'youtube'
          ? -22
          : nav.activeTab === 'beranda' && nav.activeHomeRow === 'recent'
            ? -12
            : 0;
    wallpaperTransform = `translate3d(${parallaxX}px, ${parallaxY}px, 0) scale(1.12)`;
    ambientGlowBg = `radial-gradient(ellipse 58% 42% at ${Math.min(Math.max(24 + activeColIdx * 13, 18), 82)}% 88%, ${focusedAmbientGlow} 0%, transparent 72%)`;
  }

  return (
    <div
      data-time-of-day={weather.timeOfDay}
      style={{ backgroundColor: 'var(--tv-canvas)', color: 'var(--tv-text)' }}
      className={`relative h-screen w-screen overflow-hidden px-10 pt-6 pb-6 flex flex-col justify-between select-none ${
        sys.theme === 'light' ? 'tv-light' : ''
      } ${sys.isLowRamDevice ? 'tv-low-ram' : ''}`}
    >
      {sys.activeHomeWp?.src && (
        <img
          src={sys.activeHomeWp.src}
          alt={sys.activeHomeWp.name}
          decoding="async"
          style={wallpaperTransform ? { transform: wallpaperTransform } : undefined}
          className="tv-wallpaper absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      {sys.isLowRamDevice ? (
        <div
          aria-hidden="true"
          style={{
            backgroundColor:
              sys.theme === 'light' ? 'rgba(241, 245, 251, 0.52)' : 'rgba(5, 8, 16, 0.56)',
          }}
          className="absolute inset-0 pointer-events-none"
        />
      ) : (
        <>
          <div aria-hidden="true" className="absolute inset-0 tv-time-overlay pointer-events-none" />
          <div className="absolute inset-0 tv-aurora pointer-events-none" />
          <div
            aria-hidden="true"
            style={{ background: ambientGlowBg }}
            className={`absolute inset-0 pointer-events-none ${
              sys.theme === 'light' ? 'opacity-30' : 'opacity-55'
            }`}
          />
          <div className="absolute inset-0 tv-cinema-vignette pointer-events-none" />
        </>
      )}

      <TopNav
        items={TOP_NAV}
        activeTab={nav.activeTab}
        focusedIdx={nav.topFocusedIdx}
        onSelectTab={nav.handleTopSelectTab}
        onOpenSettings={nav.handleTopOpenSettings}
        onOpenSystem={nav.handleTopOpenSystem}
      />

      {nav.activeTab === 'beranda' ? (
        <BerandaView
          isLowRamDevice={sys.isLowRamDevice}
          liveTvOnAir={sys.liveTvOnAir}
          visibleWeather={weather.visibleWeather}
          launcher={launcher}
          yt={yt}
          nav={nav}
        />
      ) : (
        <Suspense fallback={null}>
          <AppGrid
            apps={launcher.allAppsList}
            favoritePkgs={launcher.activeFavoritePkgs}
            focusedIdx={nav.gridFocusedIdx}
            longPressIdx={nav.gridLongPressIdx}
            launchingPkg={launcher.launchingPkg}
            isLowRamDevice={sys.isLowRamDevice}
            appCardRefs={nav.appCardRefs}
            onLaunchApp={nav.handleGridLaunchApp}
            onTogglePinApp={nav.handleGridTogglePinApp}
          />
        </Suspense>
      )}

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-8 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
      >
        {sys.toastMsg && (
          <div className="tv-drawer-panel rounded-full px-4 py-2 text-xs font-medium text-[var(--tv-text)]">
            {sys.toastMsg}
          </div>
        )}
      </div>

      {overlays.showFavPicker && (
        <Suspense fallback={null}>
          <FavoritePickerModal
            allApps={launcher.allAppsList}
            favoritePkgs={launcher.activeFavoritePkgs}
            pickerIdx={overlays.pickerIdx}
            isLowRamDevice={sys.isLowRamDevice}
            pickerItemRefs={overlays.pickerItemRefs}
            onToggleFavorite={overlays.handleToggleFavorite}
            onClose={overlays.handleCloseFavPicker}
          />
        </Suspense>
      )}

      {sys.showBootSplash && (
        <Suspense fallback={null}>
          <BootSplash onDone={sys.handleBootSplashDone} />
        </Suspense>
      )}

      {overlays.showSettings && (
        <Suspense fallback={null}>
          <SettingsDrawer
            wallpapers={WALLPAPERS}
            homeWpId={sys.homeWpId}
            lockWpId={sys.lockWpId}
            pendingWpId={overlays.pendingWpId}
            wpTargetIdx={overlays.wpTargetIdx}
            theme={sys.theme}
            soundEnabled={sys.soundEnabled}
            lowRamMode={sys.lowRamMode}
            nativeLowRam={sys.nativeLowRam}
            isLowRamDevice={sys.isLowRamDevice}
            weatherLocation={weather.weatherLocation}
            weatherDetecting={weather.weatherDetecting}
            channelPresets={yt.allChannels}
            enabledChannelIds={yt.enabledChannelIds}
            ytSearchResults={yt.ytSearchResults}
            channelActionCol={overlays.channelActionCol}
            settingsView={overlays.settingsView}
            settingsSection={overlays.settingsSection}
            settingsIdx={overlays.settingsIdx}
            wpRefs={overlays.wpRefs}
            menuRefs={overlays.menuRefs}
            channelRefs={overlays.channelRefs}
            weatherRefs={overlays.weatherRefs}
            onChangeView={overlays.handleChangeSettingsView}
            onSearchChannels={overlays.handleSearchChannels}
            onClearChannelSearch={overlays.handleClearChannelSearch}
            onAddResolvedChannel={yt.handleAddResolvedChannel}
            onToggleChannel={yt.toggleChannel}
            onRemoveChannel={overlays.handleRemoveChannel}
            onSelectWeatherAuto={weather.handleSelectWeatherAuto}
            onSelectWeatherOff={weather.handleSelectWeatherOff}
            onSelectWeatherCity={weather.handleSelectWeatherCity}
            onSelectWallpaper={overlays.handleSelectWallpaper}
            onApplyWallpaper={overlays.applyWallpaper}
            onCancelPendingWp={overlays.handleCancelPendingWp}
            onMenuAction={overlays.handleSettingsMenuAction}
            onClose={overlays.handleCloseSettings}
          />
        </Suspense>
      )}
    </div>
  );
}
