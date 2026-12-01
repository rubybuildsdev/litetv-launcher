import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { openTvSystem } from '../nativeBridge';
import { playSfx } from '../soundFx';
import type { DockActionId, DockEntry, InstalledApp, TabId, YouTubeFeedItem, Zone } from '../types';
import {
  handleContentKeyDown,
  handleContentKeyUp,
  handleTopKeyDown,
  type ContentKeyContext,
} from './tvContentKeys';
import { handleOverlayKeyDown } from './tvOverlayKeys';
import { scrollElIntoView, type useTvOverlays } from './useTvOverlays';
import type { useLauncherApps } from './useLauncherApps';
import type { useWeather } from './useWeather';
import type { useYouTubeFeed } from './useYouTubeFeed';

function scrollHorizontalCenter(
  container: HTMLElement | null,
  el: HTMLElement | null | undefined,
  instant: boolean
): void {
  if (!container || !el) return;
  const left = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
  container.scrollTo({ left: Math.max(left, 0), behavior: instant ? 'auto' : 'smooth' });
}

interface UseTvNavigationParams {
  isLowRamDevice: boolean;
  isRapidNavRef: RefObject<boolean>;
  showToast: (msg: string) => void;
  weather: ReturnType<typeof useWeather>;
  yt: ReturnType<typeof useYouTubeFeed>;
  launcher: ReturnType<typeof useLauncherApps>;
  overlays: ReturnType<typeof useTvOverlays>;
  prefs: { toggleTheme: () => void; toggleSound: () => void; cycleLowRamMode: () => void };
}

export function useTvNavigation({
  isLowRamDevice,
  isRapidNavRef,
  showToast,
  weather,
  yt,
  launcher,
  overlays,
  prefs,
}: UseTvNavigationParams) {
  const [zone, setZone] = useState<Zone>('content');
  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [topIdx, setTopIdx] = useState(0);
  const [homeRow, setHomeRow] = useState<'dock' | 'recent' | 'youtube'>('dock');
  const [dockIdx, setDockIdx] = useState(0);
  const [recentIdx, setRecentIdx] = useState(0);
  const [ytIdx, setYtIdx] = useState(0);
  const [appGridIdx, setAppGridIdx] = useState(0);
  const [longPressTarget, setLongPressTarget] = useState<{
    surface: 'dock' | 'grid';
    index: number;
  } | null>(null);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const okPressStartedInContentRef = useRef(false);
  const lastNavKeyTimeRef = useRef(0);

  const dockScrollRef = useRef<HTMLDivElement | null>(null);
  const dockItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const homeScrollRef = useRef<HTMLDivElement | null>(null);
  const recentSectionRef = useRef<HTMLDivElement | null>(null);
  const ytSectionRef = useRef<HTMLDivElement | null>(null);
  const recentScrollRef = useRef<HTMLDivElement | null>(null);
  const recentItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ytScrollRef = useRef<HTMLDivElement | null>(null);
  const ytItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const appCardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const {
    isIdle,
    setIsIdle,
    showSettings,
    showFavPicker,
    openFavoritePicker,
    openSettings,
    handleOverlayBack,
  } = overlays;
  const {
    dockActionTarget,
    setDockActionTarget,
    setDockActionIdx,
    executeDockAction,
    launchAndTrack,
    toggleFavoritePkg,
    dockItems,
    recentItems,
    allAppsList,
  } = launcher;
  const { visibleYtItems, launchYouTubeVideo } = yt;

  const safeDockIdx = Math.min(dockIdx, Math.max(dockItems.length - 1, 0));
  const safeRecentIdx = Math.min(recentIdx, Math.max(recentItems.length - 1, 0));
  const safeYtIdx = Math.min(ytIdx, Math.max(visibleYtItems.length - 1, 0));
  const safeAppGridIdx = Math.min(appGridIdx, Math.max(allAppsList.length - 1, 0));
  const activeHomeRow: 'dock' | 'recent' | 'youtube' =
    homeRow === 'youtube' && visibleYtItems.length > 0
      ? 'youtube'
      : homeRow === 'recent' && recentItems.length > 0
        ? 'recent'
        : 'dock';

  const selectTab = useCallback((tab: TabId) => {
    if (tab === 'aplikasi') setAppGridIdx(0);
    else setHomeRow('dock');
    setActiveTab(tab);
  }, []);

  const handleExecuteDockAction = useCallback(
    (actionId: DockActionId) => executeDockAction(actionId, setDockIdx),
    [executeDockAction]
  );

  useEffect(() => {
    if (
      activeTab === 'beranda' &&
      zone === 'content' &&
      !showSettings &&
      !showFavPicker &&
      !dockActionTarget
    ) {
      const instant = isLowRamDevice || isRapidNavRef.current;
      if (activeHomeRow === 'dock') {
        scrollHorizontalCenter(dockScrollRef.current, dockItemRefs.current[safeDockIdx], instant);
      } else if (activeHomeRow === 'recent') {
        scrollHorizontalCenter(
          recentScrollRef.current,
          recentItemRefs.current[safeRecentIdx],
          instant
        );
      } else {
        scrollHorizontalCenter(ytScrollRef.current, ytItemRefs.current[safeYtIdx], instant);
      }
    }
  }, [
    activeTab, zone, activeHomeRow, safeDockIdx, safeRecentIdx, safeYtIdx,
    showSettings, showFavPicker, dockActionTarget, dockItems.length,
    recentItems.length, visibleYtItems.length, isLowRamDevice, isRapidNavRef,
  ]);

  useEffect(() => {
    if (activeTab !== 'beranda') return;
    if (zone === 'top' || activeHomeRow === 'dock') {
      homeScrollRef.current?.scrollTo({ top: 0, behavior: isLowRamDevice ? 'auto' : 'smooth' });
    } else if (activeHomeRow === 'recent') {
      scrollElIntoView(recentSectionRef.current, isLowRamDevice);
    } else {
      scrollElIntoView(ytSectionRef.current, isLowRamDevice);
    }
  }, [activeTab, zone, activeHomeRow, isLowRamDevice]);

  useEffect(() => {
    if (activeTab === 'aplikasi' && zone === 'content' && !showSettings && !showFavPicker) {
      scrollElIntoView(
        appCardRefs.current[safeAppGridIdx],
        isLowRamDevice || isRapidNavRef.current
      );
    }
  }, [activeTab, zone, safeAppGridIdx, showSettings, showFavPicker, isLowRamDevice, isRapidNavRef]);

  useEffect(() => {
    let idleTimer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!showSettings && !showFavPicker && !dockActionTarget) setIsIdle(true);
      }, 3 * 60 * 1000);
    };
    resetIdle();
    window.addEventListener('keydown', resetIdle);
    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener('keydown', resetIdle);
    };
  }, [showSettings, showFavPicker, dockActionTarget, setIsIdle]);

  useEffect(() => {
    const onNativeBack = () => {
      playSfx('back');
      if (isIdle) setIsIdle(false);
      else if (dockActionTarget) setDockActionTarget(null);
      else if (handleOverlayBack()) {
        // Handled by active modal/drawer overlay
      } else if (activeTab === 'aplikasi') {
        setActiveTab('beranda');
        setTopIdx(0);
        setZone('content');
      } else if (zone === 'top') {
        setZone('content');
      }
    };
    window.addEventListener('tvBackPressed', onNativeBack);
    return () => window.removeEventListener('tvBackPressed', onNativeBack);
  }, [isIdle, setIsIdle, dockActionTarget, setDockActionTarget, handleOverlayBack, activeTab, zone]);

  const keyState: ContentKeyContext = {
    overlays,
    launcher,
    executeDockAction: handleExecuteDockAction,
    yt,
    weather,
    prefs,
    nav: {
      zone, topIdx, activeTab, activeHomeRow,
      safeDockIdx, safeRecentIdx, safeYtIdx, safeAppGridIdx,
      selectTab, setZone, setTopIdx, setActiveTab, setHomeRow,
      setDockIdx, setRecentIdx, setYtIdx, setAppGridIdx, setLongPressTarget,
    },
    showToast,
  };

  const keyStateRef = useRef(keyState);
  useLayoutEffect(() => {
    keyStateRef.current = keyState;
  });

  useEffect(() => {
    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      setLongPressTarget(null);
    };
    const timers = { longPressTimerRef, longPressTriggeredRef, okPressStartedInContentRef, clearLongPress };

    const handleKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          targetEl.blur();
        }
        return;
      }

      const key = e.key;
      if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        const nowTs = performance.now();
        isRapidNavRef.current = e.repeat || nowTs - lastNavKeyTimeRef.current < 150;
        lastNavKeyTimeRef.current = nowTs;
      }
      const isOk = key === 'Enter' || key === ' ' || e.keyCode === 23;
      const isBack = key === 'Escape' || key === 'Backspace';
      if (isOk && !e.repeat) okPressStartedInContentRef.current = false;

      const s = keyStateRef.current;
      if (handleOverlayKeyDown(e, key, isOk, isBack, s)) return;
      if (s.nav.zone === 'top') {
        handleTopKeyDown(e, key, isOk, isBack, s);
        return;
      }
      handleContentKeyDown(e, key, isOk, isBack, s, keyStateRef, timers);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      handleContentKeyUp(e, keyStateRef.current, timers);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      clearLongPress();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isRapidNavRef]);

  const handleTopSelectTab = useCallback(
    (idx: number, tab: TabId) => { setTopIdx(idx); selectTab(tab); setZone('top'); },
    [selectTab]
  );
  const handleTopOpenSettings = useCallback(
    (idx: number) => { setTopIdx(idx); openSettings(); },
    [openSettings]
  );
  const handleTopOpenSystem = useCallback(
    (idx: number, target: 'input' | 'wifi') => { setTopIdx(idx); void openTvSystem(target); },
    []
  );
  const handleDockItemClick = useCallback(
    (idx: number, item: DockEntry) => {
      setHomeRow('dock');
      setDockIdx(idx);
      if (item.isAddBtn) openFavoritePicker();
      else launchAndTrack(item.packageName);
    },
    [openFavoritePicker, launchAndTrack]
  );
  const handleDockItemContextMenu = useCallback(
    (idx: number, item: DockEntry) => {
      setHomeRow('dock');
      setDockIdx(idx);
      setDockActionIdx(2);
      setDockActionTarget({ packageName: item.packageName, name: item.name });
    },
    [setDockActionIdx, setDockActionTarget]
  );
  const handleRecentItemClick = useCallback(
    (idx: number, item: DockEntry) => {
      setHomeRow('recent');
      setRecentIdx(idx);
      launchAndTrack(item.packageName);
    },
    [launchAndTrack]
  );
  const handleYouTubeItemClick = useCallback(
    (idx: number, item: YouTubeFeedItem) => {
      setHomeRow('youtube');
      setYtIdx(idx);
      launchYouTubeVideo(item);
    },
    [launchYouTubeVideo]
  );
  const handleGridLaunchApp = useCallback(
    (packageName: string) => launchAndTrack(packageName),
    [launchAndTrack]
  );
  const handleGridTogglePinApp = useCallback(
    (app: InstalledApp) => {
      const added = toggleFavoritePkg(app.packageName);
      showToast(added ? `${app.name} disematkan` : `${app.name} dihapus`);
    },
    [toggleFavoritePkg, showToast]
  );

  const hasOverlay = showSettings || showFavPicker || Boolean(dockActionTarget);

  return {
    zone, activeTab, activeHomeRow, safeDockIdx, safeRecentIdx, safeYtIdx, safeAppGridIdx,
    topFocusedIdx: !hasOverlay && zone === 'top' ? topIdx : null,
    dockFocusedIdx:
      !hasOverlay && zone === 'content' && activeTab === 'beranda' && activeHomeRow === 'dock'
        ? safeDockIdx : null,
    recentFocusedIdx:
      !hasOverlay && zone === 'content' && activeTab === 'beranda' && activeHomeRow === 'recent'
        ? safeRecentIdx : null,
    ytFocusedIdx:
      !hasOverlay && zone === 'content' && activeTab === 'beranda' && activeHomeRow === 'youtube'
        ? safeYtIdx : null,
    gridFocusedIdx:
      !hasOverlay && zone === 'content' && activeTab === 'aplikasi' ? safeAppGridIdx : null,
    dockLongPressIdx: longPressTarget?.surface === 'dock' ? longPressTarget.index : null,
    gridLongPressIdx: longPressTarget?.surface === 'grid' ? longPressTarget.index : null,
    dockScrollRef, dockItemRefs, homeScrollRef, recentSectionRef, ytSectionRef,
    recentScrollRef, recentItemRefs, ytScrollRef, ytItemRefs, appCardRefs,
    handleExecuteDockAction, handleTopSelectTab, handleTopOpenSettings, handleTopOpenSystem,
    handleDockItemClick, handleDockItemContextMenu, handleRecentItemClick,
    handleYouTubeItemClick, handleGridLaunchApp, handleGridTogglePinApp,
  };
}
