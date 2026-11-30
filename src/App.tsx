import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppTileVisual, PinStarIcon, TopBarIcon } from './components/AppIcons';
import { HomeClockBlock, LockClockScreen } from './components/Clock';
import { FavoritePickerModal } from './components/FavoritePickerModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import {
  getInstalledApps,
  launchPackage,
  openTvSystem,
  readCachedApps,
} from './nativeBridge';
import {
  SYSTEM_ACTIONS,
  WEATHER_CITIES,
  type DockEntry,
  type InstalledApp,
  type SettingsSection,
  type TabId,
  type TopNavId,
  type WeatherInfo,
  type Zone,
} from './types';
import { HOME_WALLPAPERS, LOCK_WALLPAPERS } from './wallpapers';

const FAVORITES_STORAGE_KEY = 'tv_favorite_dock_pkgs_v2';
const DEFAULT_FAVORITE_KEYS = [
  'youtube.tv',
  'youtube',
  'bstar',
  'bili',
  'videolan.vlc',
  'android.vending',
];

const TOP_NAV: { id: TopNavId; label: string; kind: 'tab' | 'icon' }[] = [
  { id: 'beranda', label: 'Beranda', kind: 'tab' },
  { id: 'aplikasi', label: 'Aplikasi', kind: 'tab' },
  { id: 'input', label: 'Input', kind: 'icon' },
  { id: 'wifi', label: 'Wi-Fi', kind: 'icon' },
  { id: 'settings', label: 'Setelan', kind: 'icon' },
];

const PREVIEW_FALLBACK_APPS: InstalledApp[] = [
  { name: 'YouTube', packageName: 'com.google.android.youtube.tv', icon: '' },
  { name: 'Bstation', packageName: 'com.bstar.intl', icon: '' },
  { name: 'VLC', packageName: 'org.videolan.vlc', icon: '' },
  { name: 'Play Store', packageName: 'com.android.vending', icon: '' },
];

const PICKER_COLS = 4;
const APP_GRID_COLS = 5;
const LONG_PRESS_MS = 550;
const WEATHER_CITY_KEY = 'tv_weather_city_v1';

function pickTileBg(pkg: string, hasBanner?: boolean): string {
  if (hasBanner) return 'bg-[#0f172a]';
  const k = pkg.toLowerCase();
  if (k === '__live_tv__') return 'bg-gradient-to-br from-[#2563eb] to-[#1e3a8a]';
  if (k.includes('youtube')) return 'bg-white';
  if (k.includes('vending')) return 'bg-white';
  if (k.includes('bstar') || k.includes('bili')) return 'bg-gradient-to-br from-[#0284c7] to-[#075985]';
  if (k.includes('vlc')) return 'bg-gradient-to-br from-[#ea580c] to-[#9a3412]';
  if (k.includes('netflix')) return 'bg-[#141414]';
  return 'bg-gradient-to-br from-[#1e293b] to-[#0f172a]';
}

function weatherCodeToLabel(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 3) return 'Berawan';
  if (code <= 48) return 'Berkabut';
  if (code <= 67) return 'Hujan Ringan';
  if (code <= 82) return 'Hujan';
  return 'Badai Petir';
}

type DockActionId = 'moveLeft' | 'moveRight' | 'unpin' | 'close';

export default function App() {
  const [weatherCity, setWeatherCity] = useState<string>(
    () => localStorage.getItem(WEATHER_CITY_KEY) || WEATHER_CITIES[0].name
  );
  const [weather, setWeather] = useState<WeatherInfo>(() => ({
    temp: 24,
    label: 'Cerah',
    sunrise: '05:35',
    code: 0,
    city: localStorage.getItem(WEATHER_CITY_KEY) || WEATHER_CITIES[0].name,
  }));

  const [installedApps, setInstalledApps] = useState<InstalledApp[]>(() => readCachedApps());
  const [favoritePkgs, setFavoritePkgs] = useState<string[] | null>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  });

  const [zone, setZone] = useState<Zone>('content');
  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [topIdx, setTopIdx] = useState(0);
  const [dockIdx, setDockIdx] = useState(0);
  const [appGridIdx, setAppGridIdx] = useState(0);
  const [isIdle, setIsIdle] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [homeWpId, setHomeWpId] = useState<string>(
    () => localStorage.getItem('tv_home_wp_vec') || HOME_WALLPAPERS[0]?.id || ''
  );
  const [lockWpId, setLockWpId] = useState<string>(
    () => localStorage.getItem('tv_lock_wp_vec') || LOCK_WALLPAPERS[0]?.id || ''
  );
  const [glassBlur, setGlassBlur] = useState<boolean>(
    () => localStorage.getItem('tv_glass_blur') === '1'
  );

  const toggleGlassBlur = useCallback(() => {
    setGlassBlur((prev) => {
      const next = !prev;
      localStorage.setItem('tv_glass_blur', next ? '1' : '0');
      return next;
    });
  }, []);

  const cycleWeatherCity = useCallback((step: 1 | -1 = 1) => {
    setWeatherCity((prev) => {
      const idx = WEATHER_CITIES.findIndex((c) => c.name === prev);
      const base = idx === -1 ? 0 : idx;
      const nextCity = WEATHER_CITIES[(base + step + WEATHER_CITIES.length) % WEATHER_CITIES.length].name;
      localStorage.setItem(WEATHER_CITY_KEY, nextCity);
      setWeather((w) => ({ ...w, city: nextCity }));
      return nextCity;
    });
  }, []);

  const [dockActionTarget, setDockActionTarget] = useState<{
    packageName: string;
    name: string;
  } | null>(null);
  const [dockActionIdx, setDockActionIdx] = useState(0);

  const [showFavPicker, setShowFavPicker] = useState(false);
  const [pickerIdx, setPickerIdx] = useState(0);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('homeWp');
  const [settingsIdx, setSettingsIdx] = useState(0);

  const dockItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const appCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pickerItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const homeWpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lockWpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const systemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const activeHomeWp = useMemo(
    () => HOME_WALLPAPERS.find((w) => w.id === homeWpId) ?? HOME_WALLPAPERS[0],
    [homeWpId]
  );

  const activeLockWp = useMemo(
    () => LOCK_WALLPAPERS.find((w) => w.id === lockWpId) ?? LOCK_WALLPAPERS[0],
    [lockWpId]
  );

  const allAppsList = useMemo(() => {
    return installedApps.length > 0 ? installedApps : PREVIEW_FALLBACK_APPS;
  }, [installedApps]);

  const activeFavoritePkgs = useMemo(() => {
    if (favoritePkgs !== null) {
      return favoritePkgs;
    }
    const defaults: string[] = [];
    for (const app of allAppsList) {
      const lower = app.packageName.toLowerCase();
      if (DEFAULT_FAVORITE_KEYS.some((k) => lower.includes(k))) {
        defaults.push(app.packageName);
      }
    }
    return defaults;
  }, [favoritePkgs, allAppsList]);

  const syncFavorites = useCallback((nextList: string[]) => {
    setFavoritePkgs(nextList);
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Abaikan jika localStorage penuh
    }
  }, []);

  const toggleFavoritePkg = useCallback(
    (pkg: string) => {
      const exists = activeFavoritePkgs.includes(pkg);
      const next = exists
        ? activeFavoritePkgs.filter((p) => p !== pkg)
        : [...activeFavoritePkgs, pkg];
      syncFavorites(next);
      return !exists;
    },
    [activeFavoritePkgs, syncFavorites]
  );

  const moveFavoritePkg = useCallback(
    (pkg: string, direction: -1 | 1) => {
      const currentIdx = activeFavoritePkgs.indexOf(pkg);
      if (currentIdx === -1) return;
      const targetIdx = currentIdx + direction;
      if (targetIdx < 0 || targetIdx >= activeFavoritePkgs.length) return;

      const next = [...activeFavoritePkgs];
      const [moved] = next.splice(currentIdx, 1);
      next.splice(targetIdx, 0, moved);
      syncFavorites(next);
      setDockIdx(targetIdx + 1);
    },
    [activeFavoritePkgs, syncFavorites]
  );

  const openFavoritePicker = useCallback(() => {
    setDockActionTarget(null);
    setShowSettings(false);
    setPickerIdx(0);
    setShowFavPicker(true);
  }, []);

  const dockItems = useMemo<DockEntry[]>(() => {
    const liveTvItem: DockEntry = {
      id: 'livetv',
      name: 'Live TV',
      packageName: '__LIVE_TV__',
      icon: '',
      tileBg: pickTileBg('__LIVE_TV__'),
      isLiveTv: true,
    };

    const pinnedApps: DockEntry[] = activeFavoritePkgs
      .map((pkg) => allAppsList.find((a) => a.packageName === pkg))
      .filter((app): app is InstalledApp => Boolean(app))
      .map((app) => ({
        id: app.packageName,
        name: app.name,
        packageName: app.packageName,
        icon: app.icon,
        isBanner: app.isBanner,
        tileBg: pickTileBg(app.packageName, app.isBanner),
      }));

    const addButtonItem: DockEntry = {
      id: '__ADD_FAV__',
      name: 'Tambah',
      packageName: '__ADD_FAV__',
      icon: '',
      tileBg: 'bg-white/10',
      isAddBtn: true,
    };

    return [liveTvItem, ...pinnedApps, addButtonItem];
  }, [activeFavoritePkgs, allAppsList]);

  const safeDockIdx = Math.min(dockIdx, Math.max(dockItems.length - 1, 0));
  const safeAppGridIdx = Math.min(appGridIdx, Math.max(allAppsList.length - 1, 0));

  const dockActionOptions = useMemo<{ id: DockActionId; label: string; disabled?: boolean }[]>(() => {
    if (!dockActionTarget) return [];
    const pinnedPos = activeFavoritePkgs.indexOf(dockActionTarget.packageName);
    return [
      { id: 'moveLeft', label: 'Geser Kiri', disabled: pinnedPos <= 0 },
      {
        id: 'moveRight',
        label: 'Geser Kanan',
        disabled: pinnedPos === -1 || pinnedPos >= activeFavoritePkgs.length - 1,
      },
      { id: 'unpin', label: 'Hapus' },
      { id: 'close', label: 'Tutup' },
    ];
  }, [dockActionTarget, activeFavoritePkgs]);

  const executeDockAction = useCallback(
    (actionId: DockActionId) => {
      if (!dockActionTarget) return;
      if (actionId === 'moveLeft') {
        moveFavoritePkg(dockActionTarget.packageName, -1);
      } else if (actionId === 'moveRight') {
        moveFavoritePkg(dockActionTarget.packageName, 1);
      } else if (actionId === 'unpin') {
        toggleFavoritePkg(dockActionTarget.packageName);
        showToast(`${dockActionTarget.name} dihapus`);
        setDockActionTarget(null);
      } else {
        setDockActionTarget(null);
      }
    },
    [dockActionTarget, moveFavoritePkg, toggleFavoritePkg, showToast]
  );

  useEffect(() => {
    if (
      activeTab === 'beranda' &&
      zone === 'content' &&
      !showSettings &&
      !showFavPicker &&
      !dockActionTarget
    ) {
      const el = dockItemRefs.current[safeDockIdx];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  }, [activeTab, zone, safeDockIdx, showSettings, showFavPicker, dockActionTarget, dockItems.length]);

  const selectHomeWp = (id: string) => {
    setHomeWpId(id);
    localStorage.setItem('tv_home_wp_vec', id);
  };

  const selectLockWp = (id: string) => {
    setLockWpId(id);
    localStorage.setItem('tv_lock_wp_vec', id);
  };

  useEffect(() => {
    const cityObj = WEATHER_CITIES.find((c) => c.name === weatherCity) ?? WEATHER_CITIES[0];

    const fetchWeather = async () => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${cityObj.lat}&longitude=${cityObj.lon}&current=temperature_2m,weather_code&daily=sunrise&timezone=auto&forecast_days=1`
        );
        const data = await res.json();
        const temp = Math.round(data?.current?.temperature_2m ?? 24);
        const code = Number(data?.current?.weather_code ?? 0);
        const sunriseRaw: string = data?.daily?.sunrise?.[0] ?? '';
        const sunrise = sunriseRaw.includes('T') ? sunriseRaw.split('T')[1].slice(0, 5) : '05:35';
        setWeather({ temp, label: weatherCodeToLabel(code), sunrise, code, city: cityObj.name });
      } catch {
        // Fallback diam saat offline
      }
    };
    void fetchWeather();
    const interval = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [weatherCity]);

  useEffect(() => {
    const syncApps = () => {
      void getInstalledApps((updated) => {
        setInstalledApps(updated);
      }).then((initial) => {
        if (initial.length > 0) {
          setInstalledApps(initial);
        }
      });
    };
    syncApps();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncApps();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncApps);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncApps);
    };
  }, []);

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
  }, [showSettings, showFavPicker, dockActionTarget]);

  useEffect(() => {
    const onNativeBack = () => {
      if (isIdle) {
        setIsIdle(false);
      } else if (dockActionTarget) {
        setDockActionTarget(null);
      } else if (showFavPicker) {
        setShowFavPicker(false);
      } else if (showSettings) {
        setShowSettings(false);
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
  }, [isIdle, dockActionTarget, showFavPicker, showSettings, activeTab, zone]);

  useEffect(() => {
    if (activeTab === 'aplikasi' && zone === 'content' && !showSettings && !showFavPicker) {
      const el = appCardRefs.current[safeAppGridIdx];
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [activeTab, zone, safeAppGridIdx, showSettings, showFavPicker]);

  useEffect(() => {
    if (!showFavPicker) return;
    const el = pickerItemRefs.current[pickerIdx];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [showFavPicker, pickerIdx]);

  useEffect(() => {
    if (!showSettings) return;
    let targetEl: HTMLButtonElement | null = null;
    if (settingsSection === 'homeWp') {
      targetEl = homeWpRefs.current[settingsIdx] ?? null;
    } else if (settingsSection === 'lockWp') {
      targetEl = lockWpRefs.current[settingsIdx] ?? null;
    } else if (settingsSection === 'system') {
      targetEl = systemRefs.current[settingsIdx] ?? null;
    }
    if (targetEl) {
      targetEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }, [showSettings, settingsSection, settingsIdx]);

  useEffect(() => {
    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const isOk = key === 'Enter' || key === ' ' || e.keyCode === 23;
      const isBack = key === 'Escape' || key === 'Backspace';

      if (isIdle) {
        if (isOk || isBack) {
          e.preventDefault();
          setIsIdle(false);
        }
        return;
      }

      if (dockActionTarget) {
        if (isBack) {
          e.preventDefault();
          setDockActionTarget(null);
          return;
        }
        if (key === 'ArrowRight' || key === 'ArrowDown') {
          e.preventDefault();
          setDockActionIdx((prev) => Math.min(prev + 1, dockActionOptions.length - 1));
        } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
          e.preventDefault();
          setDockActionIdx((prev) => Math.max(prev - 1, 0));
        } else if (isOk) {
          e.preventDefault();
          const opt = dockActionOptions[dockActionIdx];
          if (opt && !opt.disabled) {
            executeDockAction(opt.id);
          }
        }
        return;
      }

      if (showFavPicker) {
        if (isBack) {
          e.preventDefault();
          setShowFavPicker(false);
          return;
        }
        const total = allAppsList.length;
        if (key === 'ArrowRight') {
          e.preventDefault();
          setPickerIdx((prev) => Math.min(prev + 1, total - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setPickerIdx((prev) => Math.max(prev - 1, 0));
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          setPickerIdx((prev) => Math.min(prev + PICKER_COLS, total - 1));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          setPickerIdx((prev) => Math.max(prev - PICKER_COLS, 0));
        } else if (isOk) {
          e.preventDefault();
          const target = allAppsList[pickerIdx];
          if (target) toggleFavoritePkg(target.packageName);
        }
        return;
      }

      if (showSettings) {
        if (isBack) {
          e.preventDefault();
          setShowSettings(false);
          return;
        }

        const goNextSectionFromHome = () => {
          if (LOCK_WALLPAPERS.length > 0) {
            setSettingsSection('lockWp');
            setSettingsIdx(0);
          } else {
            setSettingsSection('system');
            setSettingsIdx(0);
          }
        };

        const goPrevSectionFromLock = () => {
          if (HOME_WALLPAPERS.length > 0) {
            setSettingsSection('homeWp');
            setSettingsIdx(0);
          }
        };

        const goPrevSectionFromSystem = () => {
          if (LOCK_WALLPAPERS.length > 0) {
            setSettingsSection('lockWp');
            setSettingsIdx(0);
          } else if (HOME_WALLPAPERS.length > 0) {
            setSettingsSection('homeWp');
            setSettingsIdx(0);
          }
        };

        if (key === 'ArrowDown') {
          e.preventDefault();
          if (settingsSection === 'homeWp') {
            goNextSectionFromHome();
          } else if (settingsSection === 'lockWp') {
            setSettingsSection('system');
            setSettingsIdx(0);
          } else {
            setSettingsIdx((prev) => Math.min(prev + 1, SYSTEM_ACTIONS.length - 1));
          }
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          if (settingsSection === 'system') {
            if (settingsIdx > 0) {
              setSettingsIdx((prev) => prev - 1);
            } else {
              goPrevSectionFromSystem();
            }
          } else if (settingsSection === 'lockWp') {
            goPrevSectionFromLock();
          }
        } else if (key === 'ArrowRight') {
          e.preventDefault();
          if (settingsSection === 'homeWp') {
            setSettingsIdx((prev) => Math.min(prev + 1, HOME_WALLPAPERS.length - 1));
          } else if (settingsSection === 'lockWp') {
            setSettingsIdx((prev) => Math.min(prev + 1, LOCK_WALLPAPERS.length - 1));
          } else if (SYSTEM_ACTIONS[settingsIdx]?.id === 'weatherCity') {
            cycleWeatherCity(1);
          }
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          if (settingsSection === 'homeWp' || settingsSection === 'lockWp') {
            setSettingsIdx((prev) => Math.max(prev - 1, 0));
          } else if (SYSTEM_ACTIONS[settingsIdx]?.id === 'weatherCity') {
            cycleWeatherCity(-1);
          }
        } else if (isOk) {
          e.preventDefault();
          if (settingsSection === 'homeWp' && HOME_WALLPAPERS[settingsIdx]) {
            selectHomeWp(HOME_WALLPAPERS[settingsIdx].id);
          } else if (settingsSection === 'lockWp' && LOCK_WALLPAPERS[settingsIdx]) {
            selectLockWp(LOCK_WALLPAPERS[settingsIdx].id);
          } else if (settingsSection === 'system') {
            const act = SYSTEM_ACTIONS[settingsIdx].id;
            if (act === 'weatherCity') {
              cycleWeatherCity(1);
            } else if (act === 'glassBlur') {
              toggleGlassBlur();
            } else if (act === 'screensaver') {
              setShowSettings(false);
              setIsIdle(true);
            } else {
              void openTvSystem(act);
            }
          }
        }
        return;
      }

      if (zone === 'top') {
        if (key === 'ArrowRight') {
          e.preventDefault();
          const next = Math.min(topIdx + 1, TOP_NAV.length - 1);
          setTopIdx(next);
          if (TOP_NAV[next].id === 'beranda') setActiveTab('beranda');
          if (TOP_NAV[next].id === 'aplikasi') setActiveTab('aplikasi');
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          const prev = Math.max(topIdx - 1, 0);
          setTopIdx(prev);
          if (TOP_NAV[prev].id === 'beranda') setActiveTab('beranda');
          if (TOP_NAV[prev].id === 'aplikasi') setActiveTab('aplikasi');
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          setZone('content');
        } else if (isOk) {
          e.preventDefault();
          const nav = TOP_NAV[topIdx];
          if (nav.id === 'beranda') {
            setActiveTab('beranda');
            setZone('content');
          } else if (nav.id === 'aplikasi') {
            setActiveTab('aplikasi');
            setZone('content');
          } else if (nav.id === 'settings') {
            setSettingsSection(HOME_WALLPAPERS.length > 0 ? 'homeWp' : 'system');
            setSettingsIdx(0);
            setShowSettings(true);
          } else {
            void openTvSystem(nav.id);
          }
        } else if (isBack) {
          e.preventDefault();
          setActiveTab('beranda');
          setTopIdx(0);
          setZone('content');
        }
        return;
      }

      if (activeTab === 'beranda') {
        if (key === 'ArrowRight') {
          e.preventDefault();
          setDockIdx(Math.min(safeDockIdx + 1, dockItems.length - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setDockIdx(Math.max(safeDockIdx - 1, 0));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          setTopIdx(0);
          setZone('top');
        } else if (isOk) {
          e.preventDefault();
          if (e.repeat) return;
          const item = dockItems[safeDockIdx];
          if (!item) return;

          if (!item.isLiveTv && !item.isAddBtn) {
            longPressTriggeredRef.current = false;
            clearLongPress();
            longPressTimerRef.current = setTimeout(() => {
              longPressTriggeredRef.current = true;
              setDockActionIdx(2);
              setDockActionTarget({ packageName: item.packageName, name: item.name });
            }, LONG_PRESS_MS);
          } else {
            longPressTriggeredRef.current = true;
            if (item.isAddBtn) {
              openFavoritePicker();
            } else {
              void launchPackage(item.packageName);
            }
          }
        }
      } else {
        const total = allAppsList.length;
        if (key === 'ArrowRight') {
          e.preventDefault();
          setAppGridIdx(Math.min(safeAppGridIdx + 1, total - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setAppGridIdx(Math.max(safeAppGridIdx - 1, 0));
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          setAppGridIdx(Math.min(safeAppGridIdx + APP_GRID_COLS, total - 1));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          if (safeAppGridIdx < APP_GRID_COLS) {
            setTopIdx(1);
            setZone('top');
          } else {
            setAppGridIdx(safeAppGridIdx - APP_GRID_COLS);
          }
        } else if (isOk) {
          e.preventDefault();
          if (e.repeat) return;
          const target = allAppsList[safeAppGridIdx];
          if (!target) return;

          longPressTriggeredRef.current = false;
          clearLongPress();
          longPressTimerRef.current = setTimeout(() => {
            longPressTriggeredRef.current = true;
            const added = toggleFavoritePkg(target.packageName);
            showToast(
              added ? `${target.name} disematkan` : `${target.name} dihapus`
            );
          }, LONG_PRESS_MS);
        } else if (isBack) {
          e.preventDefault();
          setActiveTab('beranda');
          setTopIdx(0);
          setZone('content');
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key;
      const isOk = key === 'Enter' || key === ' ' || e.keyCode === 23;
      if (!isOk) return;

      const wasTriggered = longPressTriggeredRef.current;
      clearLongPress();
      longPressTriggeredRef.current = false;

      if (wasTriggered || isIdle || dockActionTarget || showFavPicker || showSettings || zone !== 'content') {
        return;
      }

      if (activeTab === 'beranda') {
        const item = dockItems[safeDockIdx];
        if (item && !item.isAddBtn) {
          void launchPackage(item.packageName);
        }
      } else {
        const target = allAppsList[safeAppGridIdx];
        if (target) {
          void launchPackage(target.packageName);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      clearLongPress();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    isIdle,
    dockActionTarget,
    dockActionIdx,
    dockActionOptions,
    executeDockAction,
    showFavPicker,
    pickerIdx,
    showSettings,
    settingsSection,
    settingsIdx,
    zone,
    topIdx,
    activeTab,
    safeDockIdx,
    safeAppGridIdx,
    dockItems,
    allAppsList,
    toggleFavoritePkg,
    openFavoritePicker,
    showToast,
    toggleGlassBlur,
    cycleWeatherCity,
  ]);

  if (isIdle) {
    return (
      <LockClockScreen
        weather={weather}
        wallpaperId={activeLockWp?.id}
        wallpaperSrc={activeLockWp?.src}
        wallpaperName={activeLockWp?.name}
        glassBlur={glassBlur}
        onDismiss={() => setIsIdle(false)}
      />
    );
  }

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden bg-[#070a12] text-slate-50 px-10 pt-6 pb-6 flex flex-col justify-between select-none ${
        glassBlur ? 'tv-blur-on' : ''
      }`}
    >
      {activeHomeWp && (
        <img
          src={activeHomeWp.src}
          alt={activeHomeWp.name}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div className="absolute inset-0 tv-cinema-vignette pointer-events-none" />

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between shrink-0">
        <nav aria-label="Navigasi Utama" className="flex items-center gap-1.5">
          {TOP_NAV.slice(0, 2).map((item, idx) => {
            const isFocused =
              !showSettings && !showFavPicker && !dockActionTarget && zone === 'top' && topIdx === idx;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTopIdx(idx);
                  setActiveTab(item.id as TabId);
                  setZone('top');
                }}
                className={`tv-nav-btn rounded-full px-4 py-1.5 text-sm font-medium ${
                  isFocused
                    ? 'tv-nav-focused'
                    : isActive
                      ? 'tv-pill-active'
                      : 'text-white/75 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {TOP_NAV.slice(2).map((item, i) => {
            const idx = i + 2;
            const isFocused =
              !showSettings && !showFavPicker && !dockActionTarget && zone === 'top' && topIdx === idx;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={item.label}
                onClick={() => {
                  setTopIdx(idx);
                  if (item.id === 'settings') {
                    setDockActionTarget(null);
                    setShowFavPicker(false);
                    setSettingsSection(HOME_WALLPAPERS.length > 0 ? 'homeWp' : 'system');
                    setSettingsIdx(0);
                    setShowSettings(true);
                  } else {
                    void openTvSystem(item.id as 'input' | 'wifi');
                  }
                }}
                className={`tv-nav-btn h-9 rounded-full px-3 flex items-center gap-1.5 ${
                  isFocused ? 'tv-nav-focused' : 'tv-pill text-white/90'
                }`}
              >
                <TopBarIcon id={item.id as 'input' | 'wifi' | 'settings'} />
                <span className="text-xs font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Surface */}
      {activeTab === 'beranda' ? (
        <>
          <HomeClockBlock weather={weather} />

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
                        onClick={() => executeDockAction(opt.id)}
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

            <div className="tv-tray rounded-[22px] px-3.5 py-2.5">
              <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar px-1.5 pt-1.5 pb-1">
                {dockItems.map((item, idx) => {
                  const isFocused =
                    !showSettings &&
                    !showFavPicker &&
                    !dockActionTarget &&
                    zone === 'content' &&
                    safeDockIdx === idx;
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
                        onClick={() => {
                          setDockIdx(idx);
                          if (item.isAddBtn) {
                            openFavoritePicker();
                          } else {
                            void launchPackage(item.packageName);
                          }
                        }}
                        onContextMenu={(ev) => {
                          if (!canManage) return;
                          ev.preventDefault();
                          setDockIdx(idx);
                          setDockActionIdx(2);
                          setDockActionTarget({
                            packageName: item.packageName,
                            name: item.name,
                          });
                        }}
                        className={`tv-card h-[76px] rounded-xl overflow-hidden flex items-center justify-center ${
                          item.isAddBtn ? 'w-[76px]' : 'aspect-video'
                        } ${item.tileBg} border ${
                          isFocused
                            ? 'tv-card-focused border-white'
                            : 'border-white/16 opacity-95'
                        }`}
                      >
                        {item.isAddBtn ? (
                          <span className="text-2xl font-light leading-none text-white/90">+</span>
                        ) : (
                          <AppTileVisual
                            packageName={item.packageName}
                            icon={item.icon}
                            isBanner={item.isBanner}
                            name={item.name}
                            variant="dock"
                          />
                        )}
                      </button>

                      <span
                        className={`mt-1.5 text-xs font-medium text-white/95 max-w-[130px] truncate transition-opacity duration-150 ${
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
        </>
      ) : (
        <main className="relative z-10 w-full max-w-6xl mx-auto flex-1 mt-4 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <h1 className="text-base font-semibold tracking-tight text-white">
              Semua Aplikasi ({allAppsList.length})
            </h1>
            <span className="text-xs text-white/60">
              {activeFavoritePkgs.length} di Dock
            </span>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar -mx-2 px-2 pt-1.5 pb-3">
            <div className="grid grid-cols-5 gap-4">
              {allAppsList.map((app, idx) => {
                const isFocused =
                  !showSettings &&
                  !showFavPicker &&
                  zone === 'content' &&
                  safeAppGridIdx === idx;
                const isFav = activeFavoritePkgs.includes(app.packageName);
                const tileBg = pickTileBg(app.packageName, app.isBanner);

                return (
                  <div
                    key={`${app.packageName}-${idx}`}
                    ref={(el) => {
                      appCardRefs.current[idx] = el;
                    }}
                    className="flex flex-col items-center scroll-my-3"
                  >
                    <button
                      type="button"
                      aria-label={app.name}
                      onClick={() => void launchPackage(app.packageName)}
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        const added = toggleFavoritePkg(app.packageName);
                        showToast(
                          added ? `${app.name} disematkan` : `${app.name} dihapus`
                        );
                      }}
                      className={`tv-card relative aspect-video w-full rounded-xl overflow-hidden flex items-center justify-center ${tileBg} border ${
                        isFocused ? 'tv-card-focused border-white' : 'border-white/15'
                      }`}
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
                    </button>

                    <span className="mt-1.5 text-xs font-medium text-white/90 max-w-[140px] truncate text-center">
                      {app.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {toastMsg && (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50 tv-drawer-panel rounded-full px-4 py-2 text-xs font-medium text-white">
          {toastMsg}
        </div>
      )}

      {showFavPicker && (
        <FavoritePickerModal
          allApps={allAppsList}
          favoritePkgs={activeFavoritePkgs}
          pickerIdx={pickerIdx}
          pickerItemRefs={pickerItemRefs}
          onToggleFavorite={(pkg) => toggleFavoritePkg(pkg)}
          onClose={() => setShowFavPicker(false)}
        />
      )}

      {showSettings && (
        <SettingsDrawer
          homeWallpapers={HOME_WALLPAPERS}
          lockWallpapers={LOCK_WALLPAPERS}
          homeWpId={homeWpId}
          lockWpId={lockWpId}
          glassBlur={glassBlur}
          weatherCity={weatherCity}
          settingsSection={settingsSection}
          settingsIdx={settingsIdx}
          homeWpRefs={homeWpRefs}
          lockWpRefs={lockWpRefs}
          systemRefs={systemRefs}
          onSelectHomeWp={selectHomeWp}
          onSelectLockWp={selectLockWp}
          onSystemAction={(id) => {
            if (id === 'weatherCity') {
              cycleWeatherCity(1);
            } else if (id === 'glassBlur') {
              toggleGlassBlur();
            } else if (id === 'screensaver') {
              setShowSettings(false);
              setIsIdle(true);
            } else {
              void openTvSystem(id);
            }
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
