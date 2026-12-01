import type { Dispatch, RefObject, SetStateAction } from 'react';
import { openTvSystem } from '../nativeBridge';
import { playSfx } from '../soundFx';
import type { TabId, TopNavItem, Zone } from '../types';
import { moveGridIndex, type OverlayKeyContext } from './tvOverlayKeys';

export const APP_GRID_COLS = 5;
export const LONG_PRESS_MS = 550;

export const TOP_NAV: readonly TopNavItem[] = [
  { id: 'beranda', label: 'Beranda', kind: 'tab' },
  { id: 'aplikasi', label: 'Aplikasi', kind: 'tab' },
  { id: 'input', label: 'Input', kind: 'icon' },
  { id: 'wifi', label: 'Wi-Fi', kind: 'icon' },
  { id: 'settings', label: 'Setelan', kind: 'icon' },
];

export interface LongPressRefs {
  longPressTimerRef: RefObject<ReturnType<typeof setTimeout> | null>;
  longPressTriggeredRef: RefObject<boolean>;
  okPressStartedInContentRef: RefObject<boolean>;
  clearLongPress: () => void;
}

export interface ContentKeyContext extends OverlayKeyContext {
  nav: {
    zone: Zone;
    topIdx: number;
    activeTab: TabId;
    activeHomeRow: 'dock' | 'recent' | 'youtube';
    safeDockIdx: number;
    safeRecentIdx: number;
    safeYtIdx: number;
    safeAppGridIdx: number;
    selectTab: (tab: TabId) => void;
    setZone: Dispatch<SetStateAction<Zone>>;
    setTopIdx: Dispatch<SetStateAction<number>>;
    setActiveTab: Dispatch<SetStateAction<TabId>>;
    setHomeRow: Dispatch<SetStateAction<'dock' | 'recent' | 'youtube'>>;
    setDockIdx: Dispatch<SetStateAction<number>>;
    setRecentIdx: Dispatch<SetStateAction<number>>;
    setYtIdx: Dispatch<SetStateAction<number>>;
    setAppGridIdx: Dispatch<SetStateAction<number>>;
    setLongPressTarget: Dispatch<SetStateAction<{ surface: 'dock' | 'grid'; index: number } | null>>;
  };
  showToast: (msg: string) => void;
}

export function handleTopKeyDown(
  e: KeyboardEvent,
  key: string,
  isOk: boolean,
  isBack: boolean,
  ctx: ContentKeyContext
): void {
  const { nav, overlays } = ctx;
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    e.preventDefault();
    playSfx('move');
    const idx =
      key === 'ArrowRight'
        ? Math.min(nav.topIdx + 1, TOP_NAV.length - 1)
        : Math.max(nav.topIdx - 1, 0);
    nav.setTopIdx(idx);
    if (TOP_NAV[idx].id === 'beranda') nav.selectTab('beranda');
    if (TOP_NAV[idx].id === 'aplikasi') nav.selectTab('aplikasi');
  } else if (key === 'ArrowDown') {
    e.preventDefault();
    playSfx('move');
    nav.setZone('content');
  } else if (isOk) {
    e.preventDefault();
    playSfx('select');
    const item = TOP_NAV[nav.topIdx];
    if (item.id === 'beranda' || item.id === 'aplikasi') {
      nav.selectTab(item.id);
      nav.setZone('content');
    } else if (item.id === 'settings') {
      overlays.openSettings();
    } else {
      void openTvSystem(item.id);
    }
  } else if (isBack) {
    e.preventDefault();
    nav.setActiveTab('beranda');
    nav.setTopIdx(0);
    nav.setZone('content');
  }
}

export function handleContentKeyDown(
  e: KeyboardEvent,
  key: string,
  isOk: boolean,
  isBack: boolean,
  ctx: ContentKeyContext,
  ctxRef: RefObject<ContentKeyContext>,
  timers: LongPressRefs
): void {
  const { nav, launcher, yt, overlays } = ctx;
  const isBeranda = nav.activeTab === 'beranda';
  const isRecentRow = isBeranda && nav.activeHomeRow === 'recent';
  const isYtRow = isBeranda && nav.activeHomeRow === 'youtube';

  if (isBeranda && key === 'ArrowDown') {
    if (!isRecentRow && !isYtRow) {
      if (launcher.recentItems.length > 0) {
        e.preventDefault();
        nav.setRecentIdx((prev) => Math.min(prev, launcher.recentItems.length - 1));
        playSfx('move');
        nav.setHomeRow('recent');
        return;
      }
      if (yt.visibleYtItems.length > 0) {
        e.preventDefault();
        nav.setYtIdx((prev) => Math.min(prev, yt.visibleYtItems.length - 1));
        playSfx('move');
        nav.setHomeRow('youtube');
        return;
      }
    } else if (isRecentRow && yt.visibleYtItems.length > 0) {
      e.preventDefault();
      nav.setYtIdx((prev) => Math.min(prev, yt.visibleYtItems.length - 1));
      playSfx('move');
      nav.setHomeRow('youtube');
      return;
    }
  }

  const navResult = moveGridIndex(
    isYtRow
      ? nav.safeYtIdx
      : isRecentRow
        ? nav.safeRecentIdx
        : isBeranda
          ? nav.safeDockIdx
          : nav.safeAppGridIdx,
    isYtRow
      ? yt.visibleYtItems.length
      : isRecentRow
        ? launcher.recentItems.length
        : isBeranda
          ? launcher.dockItems.length
          : launcher.allAppsList.length,
    isYtRow
      ? Math.max(yt.visibleYtItems.length, 1)
      : isRecentRow
        ? Math.max(launcher.recentItems.length, 1)
        : isBeranda
          ? Math.max(launcher.dockItems.length, 1)
          : APP_GRID_COLS,
    key,
    !isBeranda
  );

  if (navResult.kind === 'move') {
    e.preventDefault();
    playSfx('move');
    if (isYtRow) nav.setYtIdx(navResult.nextIndex);
    else if (isRecentRow) nav.setRecentIdx(navResult.nextIndex);
    else if (isBeranda) nav.setDockIdx(navResult.nextIndex);
    else nav.setAppGridIdx(navResult.nextIndex);
    return;
  }

  if (navResult.kind === 'exit-top') {
    e.preventDefault();
    playSfx('move');
    if (isYtRow) nav.setHomeRow(launcher.recentItems.length > 0 ? 'recent' : 'dock');
    else if (isRecentRow) nav.setHomeRow('dock');
    else {
      nav.setTopIdx(isBeranda ? 0 : 1);
      nav.setZone('top');
    }
    return;
  }

  if (isOk) {
    e.preventDefault();
    if (e.repeat) return;

    if (isYtRow) {
      const ytItem = yt.visibleYtItems[nav.safeYtIdx];
      if (!ytItem) return;
      timers.longPressTriggeredRef.current = true;
      yt.launchYouTubeVideo(ytItem);
    } else if (isRecentRow) {
      const item = launcher.recentItems[nav.safeRecentIdx];
      if (!item) return;
      timers.longPressTriggeredRef.current = true;
      launcher.launchAndTrack(item.packageName);
    } else if (isBeranda) {
      const item = launcher.dockItems[nav.safeDockIdx];
      if (!item) return;
      if (!item.isLiveTv && !item.isAddBtn) {
        timers.okPressStartedInContentRef.current = true;
        timers.longPressTriggeredRef.current = false;
        timers.clearLongPress();
        nav.setLongPressTarget({ surface: 'dock', index: nav.safeDockIdx });
        timers.longPressTimerRef.current = setTimeout(() => {
          timers.longPressTriggeredRef.current = true;
          nav.setLongPressTarget(null);
          playSfx('chime');
          launcher.setDockActionIdx(2);
          launcher.setDockActionTarget({ packageName: item.packageName, name: item.name });
        }, LONG_PRESS_MS);
      } else {
        timers.longPressTriggeredRef.current = true;
        if (item.isAddBtn) overlays.openFavoritePicker();
        else launcher.launchAndTrack(item.packageName);
      }
    } else {
      const target = launcher.allAppsList[nav.safeAppGridIdx];
      if (!target) return;
      timers.okPressStartedInContentRef.current = true;
      timers.longPressTriggeredRef.current = false;
      timers.clearLongPress();
      nav.setLongPressTarget({ surface: 'grid', index: nav.safeAppGridIdx });
      timers.longPressTimerRef.current = setTimeout(() => {
        timers.longPressTriggeredRef.current = true;
        nav.setLongPressTarget(null);
        playSfx('chime');
        const latest = ctxRef.current;
        const added = latest.launcher.toggleFavoritePkg(target.packageName);
        latest.showToast(added ? `${target.name} disematkan` : `${target.name} dihapus`);
      }, LONG_PRESS_MS);
    }
  } else if ((isRecentRow || isYtRow) && isBack) {
    e.preventDefault();
    nav.setHomeRow('dock');
  } else if (!isBeranda && isBack) {
    e.preventDefault();
    nav.selectTab('beranda');
    nav.setTopIdx(0);
    nav.setZone('content');
  }
}

export function handleContentKeyUp(
  e: KeyboardEvent,
  ctx: ContentKeyContext,
  timers: LongPressRefs
): void {
  const key = e.key;
  const isOk = key === 'Enter' || key === ' ' || e.keyCode === 23;
  if (!isOk) return;

  const startedInContent = timers.okPressStartedInContentRef.current;
  timers.okPressStartedInContentRef.current = false;
  const wasTriggered = timers.longPressTriggeredRef.current;
  timers.clearLongPress();
  timers.longPressTriggeredRef.current = false;

  if (!startedInContent) return;

  const { overlays, launcher, nav } = ctx;
  if (
    wasTriggered ||
    overlays.isIdle ||
    launcher.dockActionTarget ||
    overlays.showFavPicker ||
    overlays.showSettings ||
    nav.zone !== 'content'
  ) {
    return;
  }

  if (nav.activeTab === 'beranda') {
    if (nav.activeHomeRow === 'dock') {
      const item = launcher.dockItems[nav.safeDockIdx];
      if (item && !item.isAddBtn) launcher.launchAndTrack(item.packageName);
    }
  } else {
    const target = launcher.allAppsList[nav.safeAppGridIdx];
    if (target) launcher.launchAndTrack(target.packageName);
  }
}
