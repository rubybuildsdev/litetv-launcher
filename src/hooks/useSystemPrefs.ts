import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDockSignals } from '../nativeBridge';
import { playSfx, setSoundFxEnabled, suspendSoundEngine } from '../soundFx';
import type { LowRamMode, WallpaperTarget } from '../types';
import {
  getCachedWallpaperSrc,
  loadWallpaperSrc,
  WALLPAPERS,
  type VectorWallpaper,
} from '../wallpapers';

const LOW_RAM_MODE_STORAGE_KEY = 'tv_low_ram_mode_v1';
const NATIVE_LOW_RAM_CACHE_KEY = 'tv_native_low_ram_v1';
const LAUNCH_FEEDBACK_MS = 120;

function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Abaikan jika localStorage penuh atau tidak tersedia
  }
}

function detectLowRamFallback(): boolean {
  try {
    if (localStorage.getItem(NATIVE_LOW_RAM_CACHE_KEY) === '1') {
      return true;
    }
    const nav = navigator as Navigator & { deviceMemory?: number };
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) {
      return true;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
  } catch {
    // Abaikan jika API tidak tersedia
  }
  return false;
}

function readInitialLowRamMode(): LowRamMode {
  try {
    const raw = localStorage.getItem(LOW_RAM_MODE_STORAGE_KEY);
    if (raw === 'on' || raw === 'off' || raw === 'auto') return raw;
  } catch {
    // Abaikan
  }
  return 'auto';
}

export function useSystemPrefs() {
  const [lowRamMode, setLowRamMode] = useState<LowRamMode>(() => readInitialLowRamMode());
  const [nativeLowRam, setNativeLowRam] = useState<boolean>(() => detectLowRamFallback());
  const isLowRamDevice =
    lowRamMode === 'on' ? true : lowRamMode === 'off' ? false : nativeLowRam;
  const [showBootSplash, setShowBootSplash] = useState<boolean>(() => {
    const mode = readInitialLowRamMode();
    const initialLow = mode === 'on' ? true : mode === 'off' ? false : detectLowRamFallback();
    return !initialLow;
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [liveTvOnAir, setLiveTvOnAir] = useState(false);

  const [homeWpId, setHomeWpId] = useState<string>(
    () => localStorage.getItem('tv_home_wp_vec') || WALLPAPERS[0]?.id || ''
  );
  const [lockWpId, setLockWpId] = useState<string>(
    () => localStorage.getItem('tv_lock_wp_vec') || WALLPAPERS[0]?.id || ''
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(
    () => (localStorage.getItem('tv_theme_mode') === 'light' ? 'light' : 'dark')
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    () => localStorage.getItem('tv_sound_fx_enabled') !== 'false'
  );

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const launchClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSoundFxEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') suspendSoundEngine();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const syncSignals = () => {
      void getDockSignals().then((sig) => {
        setLiveTvOnAir(sig.liveTvReady);
        setNativeLowRam(sig.isLowRam);
        writePref(NATIVE_LOW_RAM_CACHE_KEY, sig.isLowRam ? '1' : '0');
        if (sig.isLowRam && lowRamMode === 'auto') {
          setShowBootSplash(false);
        }
      });
    };
    syncSignals();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncSignals();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [lowRamMode]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
      if (launchClearRef.current) clearTimeout(launchClearRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const runLaunchFeedback = useCallback((onFire: () => void, onClear: () => void) => {
    if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    if (launchClearRef.current) clearTimeout(launchClearRef.current);
    playSfx('select');
    launchTimerRef.current = setTimeout(onFire, LAUNCH_FEEDBACK_MS);
    launchClearRef.current = setTimeout(onClear, LAUNCH_FEEDBACK_MS + 160);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      writePref('tv_theme_mode', next);
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      writePref('tv_sound_fx_enabled', String(next));
      setSoundFxEnabled(next);
      if (next) playSfx('chime');
      return next;
    });
  }, []);

  const cycleLowRamMode = useCallback(() => {
    setLowRamMode((prev) => {
      const next: LowRamMode = prev === 'auto' ? 'on' : prev === 'on' ? 'off' : 'auto';
      writePref(LOW_RAM_MODE_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const saveWallpaper = useCallback((id: string, target: WallpaperTarget) => {
    if (target === 'home' || target === 'both') {
      setHomeWpId(id);
      writePref('tv_home_wp_vec', id);
    }
    if (target === 'lock' || target === 'both') {
      setLockWpId(id);
      writePref('tv_lock_wp_vec', id);
    }
  }, []);

  const handleBootSplashDone = useCallback(() => setShowBootSplash(false), []);

  const activeHomeMeta = useMemo(
    () => WALLPAPERS.find((w) => w.id === homeWpId) ?? WALLPAPERS[0],
    [homeWpId]
  );
  const activeLockWpMeta = useMemo(
    () => WALLPAPERS.find((w) => w.id === lockWpId) ?? WALLPAPERS[0],
    [lockWpId]
  );
  const targetHomeWpId = activeHomeMeta?.id ?? '';
  const [loadedHomeWp, setLoadedHomeWp] = useState<{ id: string; src: string }>(() => ({
    id: targetHomeWpId,
    src: targetHomeWpId ? (getCachedWallpaperSrc(targetHomeWpId) ?? '') : '',
  }));

  useEffect(() => {
    if (!targetHomeWpId) return;
    let cancelled = false;
    void loadWallpaperSrc(targetHomeWpId)
      .then((src) => {
        if (!cancelled) {
          setLoadedHomeWp({ id: targetHomeWpId, src });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [targetHomeWpId]);

  const activeHomeSrc =
    loadedHomeWp.id === targetHomeWpId
      ? loadedHomeWp.src
      : (getCachedWallpaperSrc(targetHomeWpId) ?? loadedHomeWp.src);

  const activeHomeWp: VectorWallpaper | undefined = useMemo(
    () => (activeHomeMeta ? { ...activeHomeMeta, src: activeHomeSrc } : undefined),
    [activeHomeMeta, activeHomeSrc]
  );

  const prefsActions = useMemo(
    () => ({ toggleTheme, toggleSound, cycleLowRamMode }),
    [toggleTheme, toggleSound, cycleLowRamMode]
  );

  return {
    lowRamMode,
    nativeLowRam,
    isLowRamDevice,
    showBootSplash,
    toastMsg,
    liveTvOnAir,
    homeWpId,
    lockWpId,
    theme,
    soundEnabled,
    activeHomeWp,
    activeLockWpMeta,
    prefsActions,
    showToast,
    runLaunchFeedback,
    toggleTheme,
    toggleSound,
    cycleLowRamMode,
    saveWallpaper,
    handleBootSplashDone,
  };
}
