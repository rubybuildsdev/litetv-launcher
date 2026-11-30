import { useEffect, useMemo, useRef, useState } from 'react';
import { HomeClockBlock, LockClockScreen } from './components/Clock';
import {
  getInstalledApps,
  launchPackage,
  openTvSystem,
  readCachedApps,
  type InstalledApp,
} from './nativeBridge';
import { HOME_WALLPAPERS, LOCK_WALLPAPERS } from './wallpapers';

interface WeatherInfo {
  temp: number;
  label: string;
  sunrise: string;
}

interface DockEntry {
  id: string;
  name: string;
  packageName: string;
  icon: string;
  accent: string;
  shortLabel: string;
  isLiveTv?: boolean;
  isAddBtn?: boolean;
}

type Zone = 'top' | 'content';
type TabId = 'beranda' | 'aplikasi';
type TopNavId = 'beranda' | 'aplikasi' | 'input' | 'wifi' | 'settings';
type SettingsSection = 'homeWp' | 'lockWp' | 'system';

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

const SYSTEM_ACTIONS = [
  { id: 'screensaver', label: 'Tampilkan Mode Jam Sekarang' },
  { id: 'settings', label: 'Buka Setelan Sistem Android TV' },
] as const;

const PREVIEW_FALLBACK_APPS: InstalledApp[] = [
  { name: 'YouTube', packageName: 'com.google.android.youtube.tv', icon: '' },
  { name: 'Bstation', packageName: 'com.bstar.intl', icon: '' },
  { name: 'VLC', packageName: 'org.videolan.vlc', icon: '' },
  { name: 'Play Store', packageName: 'com.android.vending', icon: '' },
];

const WP_COLS = 4;
const PICKER_COLS = 4;
const APP_GRID_COLS = 5;

function pickAccent(pkg: string): string {
  const k = pkg.toLowerCase();
  if (k === '__live_tv__') return 'from-[#2563eb]/80 to-[#1e40af]/80';
  if (k.includes('youtube')) return 'from-[#dc2626]/80 to-[#991b1b]/80';
  if (k.includes('bstar') || k.includes('bili')) return 'from-[#0284c7]/80 to-[#075985]/80';
  if (k.includes('vlc')) return 'from-[#ea580c]/80 to-[#9a3412]/80';
  if (k.includes('vending')) return 'from-[#059669]/80 to-[#065f46]/80';
  return 'from-[#334155]/80 to-[#1e293b]/80';
}

function weatherCodeToLabel(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 3) return 'Berawan';
  if (code <= 48) return 'Berkabut';
  if (code <= 67) return 'Hujan Ringan';
  if (code <= 82) return 'Hujan';
  return 'Badai Petir';
}

function TopIcon({ id }: { id: 'input' | 'wifi' | 'settings' }) {
  if (id === 'input') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="13" rx="2.5" />
        <path d="M8 21h8" />
        <path d="M12 17v4" />
        <path d="M9 10.5h6" />
        <path d="M12.5 8l2.5 2.5-2.5 2.5" />
      </svg>
    );
  }
  if (id === 'wifi') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.55a11 11 0 0 1 14.08 0" />
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
        <path d="M2 8.82a15 15 0 0 1 20 0" />
        <circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export default function App() {
  const [weather, setWeather] = useState<WeatherInfo>({
    temp: 24,
    label: 'Cerah',
    sunrise: '05:35',
  });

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
  const [hoveredDockIdx, setHoveredDockIdx] = useState<number | null>(null);
  const [hoveredAppIdx, setHoveredAppIdx] = useState<number | null>(null);
  const [isIdle, setIsIdle] = useState(false);

  const [homeWpId, setHomeWpId] = useState<string>(
    () => localStorage.getItem('tv_home_wp_vec') || HOME_WALLPAPERS[0]?.id || ''
  );
  const [lockWpId, setLockWpId] = useState<string>(
    () => localStorage.getItem('tv_lock_wp_vec') || LOCK_WALLPAPERS[0]?.id || ''
  );

  // Modal khusus tambah/hapus aplikasi favorit saat klik tombol "+" di Dock
  const [showFavPicker, setShowFavPicker] = useState(false);
  const [pickerIdx, setPickerIdx] = useState(0);

  // Panel Setelan (hanya Wallpaper Beranda, Wallpaper Lockscreen & Sistem TV)
  const [showSettings, setShowSettings] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('homeWp');
  const [settingsIdx, setSettingsIdx] = useState(0);

  const dockItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const appCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pickerItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const homeWpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lockWpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const systemRefs = useRef<(HTMLButtonElement | null)[]>([]);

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

  const syncFavorites = (nextList: string[]) => {
    setFavoritePkgs(nextList);
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Abaikan jika gagal simpan
    }
  };

  const toggleFavoritePkg = (pkg: string) => {
    const exists = activeFavoritePkgs.includes(pkg);
    const next = exists
      ? activeFavoritePkgs.filter((p) => p !== pkg)
      : [...activeFavoritePkgs, pkg];
    syncFavorites(next);
  };

  const openFavoritePicker = () => {
    setShowSettings(false);
    setPickerIdx(0);
    setShowFavPicker(true);
  };

  const dockItems = useMemo<DockEntry[]>(() => {
    const liveTvItem: DockEntry = {
      id: 'livetv',
      name: 'Live TV',
      packageName: '__LIVE_TV__',
      icon: '',
      accent: 'from-[#2563eb]/80 to-[#1e40af]/80',
      shortLabel: 'TV',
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
        accent: pickAccent(app.packageName),
        shortLabel: app.name.slice(0, 2).toUpperCase(),
      }));

    const addButtonItem: DockEntry = {
      id: '__ADD_FAV__',
      name: 'Tambah Favorit',
      packageName: '__ADD_FAV__',
      icon: '',
      accent: 'from-white/14 to-white/6',
      shortLabel: '+',
      isAddBtn: true,
    };

    return [liveTvItem, ...pinnedApps, addButtonItem];
  }, [activeFavoritePkgs, allAppsList]);

  useEffect(() => {
    if (dockIdx >= dockItems.length) {
      setDockIdx(Math.max(dockItems.length - 1, 0));
    }
  }, [dockIdx, dockItems.length]);

  useEffect(() => {
    if (activeTab === 'beranda' && zone === 'content' && !showSettings && !showFavPicker) {
      const el = dockItemRefs.current[dockIdx];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  }, [activeTab, zone, dockIdx, showSettings, showFavPicker, dockItems.length]);

  const selectHomeWp = (id: string) => {
    setHomeWpId(id);
    localStorage.setItem('tv_home_wp_vec', id);
  };

  const selectLockWp = (id: string) => {
    setLockWpId(id);
    localStorage.setItem('tv_lock_wp_vec', id);
  };

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const res = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=-7.2279&longitude=107.9087&current=temperature_2m,weather_code&daily=sunrise&timezone=Asia%2FJakarta&forecast_days=1'
        );
        const data = await res.json();
        const temp = Math.round(data?.current?.temperature_2m ?? 24);
        const code = Number(data?.current?.weather_code ?? 0);
        const sunriseRaw: string = data?.daily?.sunrise?.[0] ?? '';
        const sunrise = sunriseRaw.includes('T') ? sunriseRaw.split('T')[1].slice(0, 5) : '05:35';
        setWeather({ temp, label: weatherCodeToLabel(code), sunrise });
      } catch {
        // Fallback diam saat offline
      }
    };
    fetchWeather();
    const interval = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    void getInstalledApps((updated) => {
      setInstalledApps(updated);
    }).then((initial) => {
      if (initial.length > 0) {
        setInstalledApps(initial);
      }
    });
  }, []);

  useEffect(() => {
    let idleTimer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!showSettings && !showFavPicker) setIsIdle(true);
      }, 3 * 60 * 1000);
    };
    resetIdle();
    window.addEventListener('keydown', resetIdle);
    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener('keydown', resetIdle);
    };
  }, [showSettings, showFavPicker]);

  useEffect(() => {
    const onNativeBack = () => {
      if (isIdle) {
        setIsIdle(false);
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
  }, [isIdle, showFavPicker, showSettings, activeTab, zone]);

  useEffect(() => {
    if (activeTab === 'aplikasi' && zone === 'content' && !showSettings && !showFavPicker) {
      const el = appCardRefs.current[appGridIdx];
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [activeTab, zone, appGridIdx, showSettings, showFavPicker]);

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
      targetEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [showSettings, settingsSection, settingsIdx]);

  useEffect(() => {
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
            if (settingsIdx + WP_COLS < HOME_WALLPAPERS.length) {
              setSettingsIdx(settingsIdx + WP_COLS);
            } else {
              goNextSectionFromHome();
            }
          } else if (settingsSection === 'lockWp') {
            if (settingsIdx + WP_COLS < LOCK_WALLPAPERS.length) {
              setSettingsIdx(settingsIdx + WP_COLS);
            } else {
              setSettingsSection('system');
              setSettingsIdx(0);
            }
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
            if (settingsIdx >= WP_COLS) {
              setSettingsIdx(settingsIdx - WP_COLS);
            } else {
              goPrevSectionFromLock();
            }
          } else if (settingsSection === 'homeWp' && settingsIdx >= WP_COLS) {
            setSettingsIdx(settingsIdx - WP_COLS);
          }
        } else if (key === 'ArrowRight') {
          e.preventDefault();
          if (settingsSection === 'homeWp') {
            setSettingsIdx((prev) => Math.min(prev + 1, HOME_WALLPAPERS.length - 1));
          } else if (settingsSection === 'lockWp') {
            setSettingsIdx((prev) => Math.min(prev + 1, LOCK_WALLPAPERS.length - 1));
          }
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          if (settingsSection === 'homeWp' || settingsSection === 'lockWp') {
            setSettingsIdx((prev) => Math.max(prev - 1, 0));
          }
        } else if (isOk) {
          e.preventDefault();
          if (settingsSection === 'homeWp' && HOME_WALLPAPERS[settingsIdx]) {
            selectHomeWp(HOME_WALLPAPERS[settingsIdx].id);
          } else if (settingsSection === 'lockWp' && LOCK_WALLPAPERS[settingsIdx]) {
            selectLockWp(LOCK_WALLPAPERS[settingsIdx].id);
          } else if (settingsSection === 'system') {
            const act = SYSTEM_ACTIONS[settingsIdx].id;
            if (act === 'screensaver') {
              setShowSettings(false);
              setIsIdle(true);
            } else {
              openTvSystem(act);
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
            openTvSystem(nav.id);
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
          setDockIdx((prev) => Math.min(prev + 1, dockItems.length - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setDockIdx((prev) => Math.max(prev - 1, 0));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          setTopIdx(0);
          setZone('top');
        } else if (isOk) {
          e.preventDefault();
          const item = dockItems[dockIdx];
          if (!item) return;
          if (item.isAddBtn) {
            openFavoritePicker();
          } else {
            void launchPackage(item.packageName);
          }
        }
      } else {
        const total = allAppsList.length;
        if (key === 'ArrowRight') {
          e.preventDefault();
          setAppGridIdx((prev) => Math.min(prev + 1, total - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setAppGridIdx((prev) => Math.max(prev - 1, 0));
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          setAppGridIdx((prev) => Math.min(prev + APP_GRID_COLS, total - 1));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          if (appGridIdx < APP_GRID_COLS) {
            setTopIdx(1);
            setZone('top');
          } else {
            setAppGridIdx((prev) => prev - APP_GRID_COLS);
          }
        } else if (isOk) {
          e.preventDefault();
          const target = allAppsList[appGridIdx];
          if (target) void launchPackage(target.packageName);
        } else if (isBack) {
          e.preventDefault();
          setActiveTab('beranda');
          setTopIdx(0);
          setZone('content');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isIdle,
    showFavPicker,
    pickerIdx,
    showSettings,
    settingsSection,
    settingsIdx,
    zone,
    topIdx,
    activeTab,
    dockIdx,
    appGridIdx,
    dockItems,
    allAppsList,
    activeFavoritePkgs,
  ]);

  if (isIdle) {
    return (
      <LockClockScreen
        weather={weather}
        wallpaperSrc={activeLockWp?.src}
        wallpaperName={activeLockWp?.name}
        onDismiss={() => setIsIdle(false)}
      />
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05080f] text-slate-50 px-16 py-12 flex flex-col justify-between select-none">
      {activeHomeWp && (
        <img
          src={activeHomeWp.src}
          alt={activeHomeWp.name}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      {/* Vignet layar TV agar tepi wallpaper lembut dan fokus tengah lebih hidup */}
      <div className="absolute inset-0 tv-vignette pointer-events-none" />

      <header className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between shrink-0">
        <nav aria-label="Navigasi Utama" className="flex items-center gap-1.5">
          {TOP_NAV.slice(0, 2).map((item, idx) => {
            const isFocused = !showSettings && !showFavPicker && zone === 'top' && topIdx === idx;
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
                className={`tvos-nav-interactive rounded-full px-4 py-1.5 text-sm font-medium transition-transform duration-150 ${
                  isFocused
                    ? 'tvos-focus-pill'
                    : isActive
                      ? 'tvos-glass-pill-active text-white'
                      : 'text-white/70 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {TOP_NAV.slice(2).map((item, i) => {
            const idx = i + 2;
            const isFocused = !showSettings && !showFavPicker && zone === 'top' && topIdx === idx;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={item.label}
                onClick={() => {
                  if (item.id === 'settings') {
                    setShowFavPicker(false);
                    setSettingsSection(HOME_WALLPAPERS.length > 0 ? 'homeWp' : 'system');
                    setSettingsIdx(0);
                    setShowSettings(true);
                  } else {
                    void openTvSystem(item.id as 'input' | 'wifi');
                  }
                }}
                className={`tvos-nav-interactive w-10 h-10 rounded-full flex items-center justify-center transition-transform duration-150 ${
                  isFocused ? 'tvos-focus-pill' : 'tvos-glass-pill text-white/85'
                }`}
              >
                <TopIcon id={item.id as 'input' | 'wifi' | 'settings'} />
              </button>
            );
          })}
        </div>
      </header>

      {activeTab === 'beranda' ? (
        <>
          <HomeClockBlock weather={weather} />

          <footer className="relative z-10 w-full max-w-6xl mx-auto tvos-dock-tray rounded-[28px] px-4 py-3">
            <div className="flex items-center gap-4 overflow-x-auto no-scrollbar px-2.5 py-2">
              {dockItems.map((item, idx) => {
                const isFocused = !showSettings && !showFavPicker && zone === 'content' && dockIdx === idx;
                const isHovered = hoveredDockIdx === idx;
                const showLabel = isFocused || isHovered;
                const canUnpin = !item.isLiveTv && !item.isAddBtn;

                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      dockItemRefs.current[idx] = el;
                    }}
                    onMouseEnter={() => setHoveredDockIdx(idx)}
                    onMouseLeave={() => setHoveredDockIdx(null)}
                    className="relative flex flex-col items-center shrink-0"
                  >
                    <button
                      type="button"
                      aria-label={item.name}
                      onClick={() => {
                        if (item.isAddBtn) {
                          openFavoritePicker();
                        } else {
                          void launchPackage(item.packageName);
                        }
                      }}
                      className={`tvos-tile-interactive aspect-video h-[84px] rounded-[18px] px-4 flex items-center justify-center bg-gradient-to-br ${item.accent} transition-transform duration-150 ${
                        isFocused ? 'tvos-focus-card' : 'opacity-95'
                      }`}
                    >
                      {item.isAddBtn ? (
                        <span className="text-3xl font-light leading-none text-white">+</span>
                      ) : item.icon ? (
                        <img
                          src={item.icon}
                          alt={item.name}
                          className="h-12 w-auto max-w-[96px] rounded-xl object-contain"
                        />
                      ) : (
                        <span className="text-lg font-bold tracking-tight text-white">
                          {item.shortLabel}
                        </span>
                      )}
                    </button>

                    {canUnpin && showLabel && (
                      <button
                        type="button"
                        aria-label={`Hapus ${item.name} dari favorit`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          toggleFavoritePkg(item.packageName);
                        }}
                        className="absolute -top-2 -right-2 z-30 w-6 h-6 rounded-full bg-[#05080f] border border-white/80 text-white text-xs font-bold flex items-center justify-center hover:bg-white hover:text-[#05080f]"
                      >
                        ×
                      </button>
                    )}

                    <span
                      className={`mt-1.5 text-xs font-medium tracking-tight text-white/95 max-w-[144px] truncate transition-opacity duration-150 ${
                        showLabel ? 'opacity-100' : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      {item.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </footer>
        </>
      ) : (
        <main className="relative z-10 w-full max-w-6xl mx-auto flex-1 mt-6 -mx-4 px-4 pt-3 pb-6 overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-5 gap-6">
            {allAppsList.map((app, idx) => {
              const isFocused = !showSettings && !showFavPicker && zone === 'content' && appGridIdx === idx;
              const isHovered = hoveredAppIdx === idx;
              const showLabel = isFocused || isHovered;
              const isFav = activeFavoritePkgs.includes(app.packageName);

              return (
                <div
                  key={`${app.packageName}-${idx}`}
                  ref={(el) => {
                    appCardRefs.current[idx] = el;
                  }}
                  onMouseEnter={() => setHoveredAppIdx(idx)}
                  onMouseLeave={() => setHoveredAppIdx(null)}
                  className="flex flex-col items-center scroll-my-4"
                >
                  <button
                    type="button"
                    aria-label={app.name}
                    onClick={() => void launchPackage(app.packageName)}
                    className={`tvos-tile-interactive relative tvos-tile-surface aspect-video w-full rounded-[20px] px-4 flex items-center justify-center transition-transform duration-150 ${
                      isFocused ? 'tvos-focus-card bg-white/20' : ''
                    }`}
                  >
                    {isFav && (
                      <span
                        title="Favorit di Dock"
                        className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-sky-300"
                      />
                    )}
                    {app.icon ? (
                      <img
                        src={app.icon}
                        alt={app.name}
                        className="h-14 w-auto max-w-[116px] rounded-xl object-contain"
                      />
                    ) : (
                      <span className="text-xl font-bold tracking-tight text-white">
                        {app.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </button>

                  <span
                    className={`mt-2 text-xs font-medium text-white/95 max-w-[160px] truncate text-center transition-opacity duration-150 ${
                      showLabel ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    {app.name}
                  </span>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* Modal Tambah/Hapus Favorit Dock khusus saat tombol "+" diklik */}
      {showFavPicker && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center px-16 py-12">
          <div className="tvos-drawer-surface w-full max-w-4xl max-h-full rounded-[28px] p-7 flex flex-col gap-5 overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between shrink-0 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  Atur Aplikasi Favorit Dock
                </h2>
                <p className="text-xs text-white/60 mt-0.5">
                  {activeFavoritePkgs.length} aplikasi tersemat di dock • OK untuk tambah atau hapus
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFavPicker(false)}
                className="tvos-nav-interactive tvos-glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-white/85"
              >
                Selesai / Back
              </button>
            </div>

            <div className="grid grid-cols-4 gap-3.5">
              {allAppsList.map((app, idx) => {
                const focused = pickerIdx === idx;
                const pinned = activeFavoritePkgs.includes(app.packageName);
                return (
                  <button
                    key={`${app.packageName}-picker-${idx}`}
                    type="button"
                    ref={(el) => {
                      pickerItemRefs.current[idx] = el;
                    }}
                    onClick={() => toggleFavoritePkg(app.packageName)}
                    className={`tvos-tile-interactive rounded-2xl px-4 py-3.5 flex items-center justify-between gap-2 transition-transform duration-150 scroll-my-3 ${
                      focused
                        ? 'tvos-focus-card bg-white/25'
                        : pinned
                          ? 'bg-white/16 border border-white/30'
                          : 'bg-white/6 border border-white/10 opacity-80'
                    }`}
                  >
                    <span className="text-sm font-medium text-white truncate">{app.name}</span>
                    <span className="text-xs font-semibold shrink-0 text-sky-200">
                      {pinned ? 'Hapus' : '+'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Panel Setelan: Wallpaper Beranda, Wallpaper Lockscreen & Sistem TV (siap untuk banyak wallpaper) */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-end p-8">
          <div className="tvos-drawer-surface w-[660px] h-full max-h-[calc(100vh-4rem)] rounded-[28px] p-6 flex flex-col gap-6 overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between shrink-0 border-b border-white/10 pb-3.5">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-white">Tampilan & Setelan</h2>
                <p className="text-xs text-white/55 mt-0.5">Wallpaper vektor & sistem TV</p>
              </div>
              <span className="text-xs text-white/55">Back untuk tutup</span>
            </div>

            <div className="shrink-0">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[11px] uppercase tracking-widest text-white/60 font-semibold">
                  Wallpaper Beranda ({HOME_WALLPAPERS.length})
                </p>
                <span className="text-[11px] text-white/45">4 kolom</span>
              </div>
              <div className="grid grid-cols-4 gap-3 max-h-60 overflow-y-auto no-scrollbar p-1">
                {HOME_WALLPAPERS.map((wp, idx) => {
                  const focused = settingsSection === 'homeWp' && settingsIdx === idx;
                  const active = homeWpId === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      ref={(el) => {
                        homeWpRefs.current[idx] = el;
                      }}
                      onClick={() => selectHomeWp(wp.id)}
                      className={`tvos-tile-interactive rounded-xl p-1 flex flex-col items-center gap-1 transition-transform duration-150 scroll-my-3 ${
                        focused ? 'tvos-focus-card bg-white/20' : 'bg-white/5'
                      }`}
                    >
                      <div
                        className={`w-full aspect-video rounded-lg overflow-hidden border ${
                          active ? 'border-white' : 'border-white/15'
                        }`}
                      >
                        <img
                          src={wp.src}
                          alt={wp.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[11px] font-medium text-white/85 truncate w-full text-center">
                        {wp.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[11px] uppercase tracking-widest text-white/60 font-semibold">
                  Wallpaper Lockscreen / Mode Jam ({LOCK_WALLPAPERS.length})
                </p>
                <span className="text-[11px] text-white/45">4 kolom</span>
              </div>
              <div className="grid grid-cols-4 gap-3 max-h-60 overflow-y-auto no-scrollbar p-1">
                {LOCK_WALLPAPERS.map((wp, idx) => {
                  const focused = settingsSection === 'lockWp' && settingsIdx === idx;
                  const active = lockWpId === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      ref={(el) => {
                        lockWpRefs.current[idx] = el;
                      }}
                      onClick={() => selectLockWp(wp.id)}
                      className={`tvos-tile-interactive rounded-xl p-1 flex flex-col items-center gap-1 transition-transform duration-150 scroll-my-3 ${
                        focused ? 'tvos-focus-card bg-white/20' : 'bg-white/5'
                      }`}
                    >
                      <div
                        className={`w-full aspect-video rounded-lg overflow-hidden border ${
                          active ? 'border-white' : 'border-white/15'
                        }`}
                      >
                        <img
                          src={wp.src}
                          alt={wp.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[11px] font-medium text-white/85 truncate w-full text-center">
                        {wp.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 pb-1">
              <p className="text-[11px] uppercase tracking-widest text-white/60 font-semibold mb-2.5">
                Sistem TV
              </p>
              <div className="flex flex-col gap-2">
                {SYSTEM_ACTIONS.map((act, idx) => {
                  const focused = settingsSection === 'system' && settingsIdx === idx;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      ref={(el) => {
                        systemRefs.current[idx] = el;
                      }}
                      onClick={() => {
                        if (act.id === 'screensaver') {
                          setShowSettings(false);
                          setIsIdle(true);
                        } else {
                          void openTvSystem(act.id);
                        }
                      }}
                      className={`tvos-nav-interactive rounded-xl px-4 py-2.5 text-left text-sm font-medium transition-transform duration-150 scroll-my-3 ${
                        focused ? 'tvos-focus-pill' : 'tvos-glass-pill text-white/90'
                      }`}
                    >
                      {act.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
