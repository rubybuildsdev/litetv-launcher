import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { YouTubeSearchResult } from '../components/SettingsDrawer';
import { openTvSystem } from '../nativeBridge';
import { playSfx } from '../soundFx';
import type { SettingsSection, SettingsView, WallpaperTarget } from '../types';
import { WALLPAPERS } from '../wallpapers';

export function scrollElIntoView(
  el: HTMLElement | null | undefined,
  instant: boolean,
  inline?: ScrollLogicalPosition
): void {
  if (!el) return;
  el.scrollIntoView({
    block: 'nearest',
    ...(inline ? { inline } : {}),
    behavior: instant ? 'auto' : 'smooth',
  });
}

interface UseTvOverlaysParams {
  isLowRamDevice: boolean;
  isRapidNavRef: RefObject<boolean>;
  setDockActionTarget: Dispatch<SetStateAction<{ packageName: string; name: string } | null>>;
  toggleFavoritePkg: (pkg: string) => boolean;
  searchChannels: (query: string) => Promise<YouTubeSearchResult[]>;
  clearChannelSearch: () => void;
  removeChannel: (channelId: string) => void;
  setYtSearchResults: Dispatch<SetStateAction<YouTubeSearchResult[]>>;
  toggleTheme: () => void;
  toggleSound: () => void;
  cycleLowRamMode: () => void;
  saveWallpaper: (id: string, target: WallpaperTarget) => void;
}

export function useTvOverlays({
  isLowRamDevice,
  isRapidNavRef,
  setDockActionTarget,
  toggleFavoritePkg,
  searchChannels,
  clearChannelSearch,
  removeChannel,
  setYtSearchResults,
  toggleTheme,
  toggleSound,
  cycleLowRamMode,
  saveWallpaper,
}: UseTvOverlaysParams) {
  const [isIdle, setIsIdle] = useState(false);
  const [showFavPicker, setShowFavPicker] = useState(false);
  const [pickerIdx, setPickerIdx] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsView, setSettingsView] = useState<SettingsView>('main');
  const [channelActionCol, setChannelActionCol] = useState<0 | 1>(0);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('wallpapers');
  const [settingsIdx, setSettingsIdx] = useState(0);
  const [pendingWpId, setPendingWpId] = useState<string | null>(null);
  const [wpTargetIdx, setWpTargetIdx] = useState(2);

  const pickerItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const wpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const channelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const weatherRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!showFavPicker) return;
    scrollElIntoView(pickerItemRefs.current[pickerIdx], isLowRamDevice || isRapidNavRef.current);
  }, [showFavPicker, pickerIdx, isLowRamDevice, isRapidNavRef]);

  useEffect(() => {
    if (!showSettings || pendingWpId) return;
    let targetEl: HTMLButtonElement | null = null;
    if (settingsView === 'channels') {
      targetEl = channelRefs.current[settingsIdx] ?? null;
    } else if (settingsView === 'weather') {
      targetEl = weatherRefs.current[settingsIdx] ?? null;
    } else if (settingsSection === 'wallpapers') {
      targetEl = wpRefs.current[settingsIdx] ?? null;
    } else if (settingsSection === 'menu') {
      targetEl = menuRefs.current[settingsIdx] ?? null;
    }
    scrollElIntoView(targetEl, isLowRamDevice || isRapidNavRef.current, 'nearest');
  }, [
    showSettings,
    pendingWpId,
    settingsView,
    settingsSection,
    settingsIdx,
    isLowRamDevice,
    isRapidNavRef,
  ]);

  const applyWallpaper = useCallback(
    (id: string, target: WallpaperTarget) => {
      saveWallpaper(id, target);
      setPendingWpId(null);
    },
    [saveWallpaper]
  );

  const openFavoritePicker = useCallback(() => {
    setDockActionTarget(null);
    setShowSettings(false);
    setPickerIdx(0);
    setShowFavPicker(true);
  }, [setDockActionTarget]);

  const openSettings = useCallback(() => {
    setDockActionTarget(null);
    setShowFavPicker(false);
    setPendingWpId(null);
    setSettingsView('main');
    setYtSearchResults([]);
    setChannelActionCol(0);
    setSettingsSection(WALLPAPERS.length > 0 ? 'wallpapers' : 'menu');
    setSettingsIdx(0);
    setShowSettings(true);
  }, [setDockActionTarget, setYtSearchResults]);

  const handleSearchChannels = useCallback(
    async (query: string) => {
      const results = await searchChannels(query);
      if (results.length > 0) {
        setSettingsIdx(2);
        setChannelActionCol(0);
      }
      return results;
    },
    [searchChannels]
  );

  const handleClearChannelSearch = useCallback(() => {
    clearChannelSearch();
    setSettingsIdx(1);
    setChannelActionCol(0);
  }, [clearChannelSearch]);

  const handleRemoveChannel = useCallback(
    (channelId: string) => {
      removeChannel(channelId);
      setChannelActionCol(0);
      setSettingsIdx((prev) => Math.max(prev - 1, 0));
    },
    [removeChannel]
  );

  const handleChangeSettingsView = useCallback(
    (view: SettingsView) => {
      setSettingsView(view);
      setChannelActionCol(0);
      if (view === 'channels' || view === 'weather') {
        setSettingsIdx(1);
      } else {
        setYtSearchResults([]);
        setSettingsSection('menu');
        setSettingsIdx((prev) => (prev === 0 || prev === 1 ? prev : 0));
      }
    },
    [setYtSearchResults]
  );

  const handleToggleFavorite = useCallback(
    (pkg: string) => {
      toggleFavoritePkg(pkg);
    },
    [toggleFavoritePkg]
  );

  const handleCloseFavPicker = useCallback(() => setShowFavPicker(false), []);
  const handleDismissIdle = useCallback(() => setIsIdle(false), []);
  const handleSelectWallpaper = useCallback((id: string) => {
    setWpTargetIdx(2);
    setPendingWpId(id);
  }, []);
  const handleCancelPendingWp = useCallback(() => setPendingWpId(null), []);
  const handleCloseSettings = useCallback(() => {
    setPendingWpId(null);
    setSettingsView('main');
    setYtSearchResults([]);
    setShowSettings(false);
  }, [setYtSearchResults]);

  const handleSettingsMenuAction = useCallback(
    (id: 'channels' | 'weather' | 'theme' | 'sound' | 'lowRam' | 'screensaver' | 'settings') => {
      if (id === 'channels') {
        playSfx('select');
        handleChangeSettingsView('channels');
      } else if (id === 'weather') {
        playSfx('select');
        handleChangeSettingsView('weather');
      } else if (id === 'theme') {
        playSfx('select');
        toggleTheme();
      } else if (id === 'sound') {
        toggleSound();
      } else if (id === 'lowRam') {
        playSfx('select');
        cycleLowRamMode();
      } else if (id === 'screensaver') {
        setShowSettings(false);
        setIsIdle(true);
      } else {
        void openTvSystem(id);
      }
    },
    [handleChangeSettingsView, toggleTheme, toggleSound, cycleLowRamMode]
  );

  const handleOverlayBack = useCallback((): boolean => {
    if (isIdle) {
      setIsIdle(false);
      return true;
    }
    if (showFavPicker) {
      setShowFavPicker(false);
      return true;
    }
    if (pendingWpId) {
      setPendingWpId(null);
      return true;
    }
    if (showSettings && settingsView !== 'main') {
      const prevMenuIdx = settingsView === 'weather' ? 1 : 0;
      setSettingsView('main');
      setYtSearchResults([]);
      setChannelActionCol(0);
      setSettingsSection('menu');
      setSettingsIdx(prevMenuIdx);
      return true;
    }
    if (showSettings) {
      setShowSettings(false);
      return true;
    }
    return false;
  }, [isIdle, showFavPicker, pendingWpId, showSettings, settingsView, setYtSearchResults]);

  return {
    isIdle,
    setIsIdle,
    showFavPicker,
    setShowFavPicker,
    pickerIdx,
    setPickerIdx,
    showSettings,
    setShowSettings,
    settingsView,
    setSettingsView,
    channelActionCol,
    setChannelActionCol,
    settingsSection,
    setSettingsSection,
    settingsIdx,
    setSettingsIdx,
    pendingWpId,
    setPendingWpId,
    wpTargetIdx,
    setWpTargetIdx,
    pickerItemRefs,
    wpRefs,
    menuRefs,
    channelRefs,
    weatherRefs,
    applyWallpaper,
    openFavoritePicker,
    openSettings,
    handleSearchChannels,
    handleClearChannelSearch,
    handleRemoveChannel,
    handleChangeSettingsView,
    handleToggleFavorite,
    handleCloseFavPicker,
    handleDismissIdle,
    handleSelectWallpaper,
    handleCancelPendingWp,
    handleCloseSettings,
    handleSettingsMenuAction,
    handleOverlayBack,
  };
}
