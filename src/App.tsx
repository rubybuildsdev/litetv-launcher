import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { pickFocusGlow, pickTileBg } from './appTheme';
import { AppGrid } from './components/AppGrid';
import { HomeClockBlock, LockClockScreen } from './components/Clock';
import { Dock } from './components/Dock';
import { FavoritePickerModal } from './components/FavoritePickerModal';
import { RecentAppsRow } from './components/RecentAppsRow';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TopNav } from './components/TopNav';
import { YouTubeFeedRow } from './components/YouTubeFeedRow';
import {
  fetchYouTubeFeed,
  getDockSignals,
  getInstalledApps,
  launchPackage,
  openExternalUrl,
  openTvSystem,
  readCachedApps,
} from './nativeBridge';
import {
  SYSTEM_ACTIONS,
  type DockActionId,
  type DockActionOption,
  type DockEntry,
  type InstalledApp,
  type SettingsSection,
  type TabId,
  type TopNavItem,
  type WallpaperTarget,
  type WeatherInfo,
  type YouTubeFeedItem,
  type Zone,
} from './types';
import { playSfx, setSoundFxEnabled, suspendSoundEngine } from './soundFx';
import { WALLPAPERS } from './wallpapers';
import { DEFAULT_ENABLED_YT_CHANNELS, YOUTUBE_CHANNEL_PRESETS } from './youtubeChannels';

const FAVORITES_STORAGE_KEY = 'tv_favorite_dock_pkgs_v2';
const RECENT_APPS_STORAGE_KEY = 'tv_recent_apps_v1';
const YT_CHANNELS_STORAGE_KEY = 'tv_yt_channels_v1';
const MAX_RECENT_APPS = 8;
const DEFAULT_FAVORITE_KEYS = [
  'youtube.tv',
  'youtube',
  'bstar',
  'bili',
  'videolan.vlc',
  'android.vending',
];

const TOP_NAV: readonly TopNavItem[] = [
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
const LAUNCH_FEEDBACK_MS = 120;
const EMPTY_YT_ITEMS: YouTubeFeedItem[] = [];

function sameYtFeedSignature(a: YouTubeFeedItem[], b: YouTubeFeedItem[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].id !== b[i].id ||
      a[i].published !== b[i].published ||
      a[i].title !== b[i].title
    ) {
      return false;
    }
  }
  return true;
}

type TimeOfDay = 'pagi' | 'siang' | 'sore' | 'malam';

function resolveTimeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 16) return 'siang';
  if (hour >= 16 && hour < 19) return 'sore';
  return 'malam';
}
const GARUT_LOCATION = {
  city: 'Garut',
  lat: -7.2278,
  lon: 107.9087,
  timezone: 'Asia/Jakarta',
} as const;

const WEATHER_CACHE_KEY = 'tv_weather_garut_v1';

function readCachedWeather(): WeatherInfo {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.temp === 'number' && typeof parsed?.label === 'string') {
        return {
          temp: parsed.temp,
          label: parsed.label,
          sunrise: typeof parsed.sunrise === 'string' ? parsed.sunrise : '05:35',
          code: typeof parsed.code === 'number' ? parsed.code : 0,
          city: GARUT_LOCATION.city,
        };
      }
    }
  } catch {
    // Abaikan jika cache rusak
  }
  return {
    temp: 24,
    label: 'Cerah',
    sunrise: '05:35',
    code: 0,
    city: GARUT_LOCATION.city,
  };
}

function weatherCodeToLabel(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 3) return 'Berawan';
  if (code <= 48) return 'Berkabut';
  if (code <= 67) return 'Hujan Ringan';
  if (code <= 82) return 'Hujan';
  return 'Badai Petir';
}

type GridNavResult =
  | { kind: 'move'; nextIndex: number }
  | { kind: 'exit-top' }
  | { kind: 'none' };

function moveGridIndex(
  currentIdx: number,
  total: number,
  cols: number,
  key: string,
  allowVertical: boolean
): GridNavResult {
  if (total <= 0) return { kind: 'none' };
  const safeCols = Math.max(cols, 1);
  if (key === 'ArrowRight') {
    return { kind: 'move', nextIndex: Math.min(currentIdx + 1, total - 1) };
  }
  if (key === 'ArrowLeft') {
    return { kind: 'move', nextIndex: Math.max(currentIdx - 1, 0) };
  }
  if (key === 'ArrowUp') {
    if (currentIdx < safeCols) {
      return { kind: 'exit-top' };
    }
    return { kind: 'move', nextIndex: currentIdx - safeCols };
  }
  if (allowVertical && key === 'ArrowDown') {
    return { kind: 'move', nextIndex: Math.min(currentIdx + safeCols, total - 1) };
  }
  return { kind: 'none' };
}

function detectLowRamDevice(): boolean {
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) {
      return true;
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return true;
    }
  } catch {
    // Abaikan jika API tidak tersedia
  }
  return false;
}

export default function App() {
  const [weather, setWeather] = useState<WeatherInfo>(() => readCachedWeather());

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
  const [homeRow, setHomeRow] = useState<'dock' | 'recent' | 'youtube'>('dock');
  const [dockIdx, setDockIdx] = useState(0);
  const [recentIdx, setRecentIdx] = useState(0);
  const [ytIdx, setYtIdx] = useState(0);
  const [ytItems, setYtItems] = useState<YouTubeFeedItem[]>([]);
  const [launchingYtId, setLaunchingYtId] = useState<string | null>(null);
  const [enabledChannelIds, setEnabledChannelIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(YT_CHANNELS_STORAGE_KEY);
      if (!raw) return DEFAULT_ENABLED_YT_CHANNELS;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : DEFAULT_ENABLED_YT_CHANNELS;
    } catch {
      return DEFAULT_ENABLED_YT_CHANNELS;
    }
  });
  const [appGridIdx, setAppGridIdx] = useState(0);
  const [recentPkgs, setRecentPkgs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_APPS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === 'string') : [];
    } catch {
      return [];
    }
  });
  const [isIdle, setIsIdle] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [longPressTarget, setLongPressTarget] = useState<{
    surface: 'dock' | 'grid';
    index: number;
  } | null>(null);
  const [launchingPkg, setLaunchingPkg] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => resolveTimeOfDay(new Date().getHours()));
  const [liveTvOnAir, setLiveTvOnAir] = useState(false);

  const [homeWpId, setHomeWpId] = useState<string>(
    () => localStorage.getItem('tv_home_wp_vec') || WALLPAPERS[0]?.id || ''
  );
  const [lockWpId, setLockWpId] = useState<string>(
    () => localStorage.getItem('tv_lock_wp_vec') || WALLPAPERS[0]?.id || ''
  );
  const [pendingWpId, setPendingWpId] = useState<string | null>(null);
  const [wpTargetIdx, setWpTargetIdx] = useState(2);
  const [theme, setTheme] = useState<'dark' | 'light'>(
    () => (localStorage.getItem('tv_theme_mode') === 'light' ? 'light' : 'dark')
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    () => localStorage.getItem('tv_sound_fx_enabled') !== 'false'
  );

  useEffect(() => {
    setSoundFxEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        suspendSoundEngine();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('tv_theme_mode', next);
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('tv_sound_fx_enabled', String(next));
      setSoundFxEnabled(next);
      if (next) playSfx('chime');
      return next;
    });
  }, []);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const okPressStartedInContentRef = useRef(false);
  const isRapidNavRef = useRef(false);
  const lastNavKeyTimeRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const launchClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectTab = useCallback((tab: TabId) => {
    if (tab === 'aplikasi') {
      setAppGridIdx(0);
    } else {
      setHomeRow('dock');
    }
    setActiveTab(tab);
  }, []);

  const launchAndTrack = useCallback((packageName: string) => {
    if (packageName && packageName !== '__ADD_FAV__') {
      setRecentPkgs((prev) => {
        const next = [packageName, ...prev.filter((p) => p !== packageName)].slice(0, MAX_RECENT_APPS);
        try {
          localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Abaikan jika localStorage penuh
        }
        return next;
      });
    }

    if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    if (launchClearRef.current) clearTimeout(launchClearRef.current);
    playSfx('select');
    setLaunchingPkg(packageName);
    launchTimerRef.current = setTimeout(() => {
      void launchPackage(packageName);
    }, LAUNCH_FEEDBACK_MS);
    launchClearRef.current = setTimeout(() => {
      setLaunchingPkg(null);
    }, LAUNCH_FEEDBACK_MS + 160);
  }, []);

  const toggleChannel = useCallback((channelId: string) => {
    setEnabledChannelIds((prev) => {
      const exists = prev.includes(channelId);
      const next = exists ? prev.filter((id) => id !== channelId) : [...prev, channelId];
      try {
        localStorage.setItem(YT_CHANNELS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan jika localStorage penuh
      }
      return next;
    });
  }, []);

  const launchYouTubeVideo = useCallback((item: YouTubeFeedItem) => {
    if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    if (launchClearRef.current) clearTimeout(launchClearRef.current);
    playSfx('select');
    setLaunchingYtId(item.id);
    launchTimerRef.current = setTimeout(() => {
      void openExternalUrl(item.url);
    }, LAUNCH_FEEDBACK_MS);
    launchClearRef.current = setTimeout(() => {
      setLaunchingYtId(null);
    }, LAUNCH_FEEDBACK_MS + 160);
  }, []);

  const [dockActionTarget, setDockActionTarget] = useState<{
    packageName: string;
    name: string;
  } | null>(null);
  const [dockActionIdx, setDockActionIdx] = useState(0);

  const [showFavPicker, setShowFavPicker] = useState(false);
  const [pickerIdx, setPickerIdx] = useState(0);

  const [showSettings, setShowSettings] = useState(false);
  const [channelsExpanded, setChannelsExpanded] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('wallpapers');
  const [settingsIdx, setSettingsIdx] = useState(0);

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
  const pickerItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const wpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const channelHeaderRef = useRef<HTMLButtonElement | null>(null);
  const channelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const systemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const activeHomeWp = useMemo(
    () => WALLPAPERS.find((w) => w.id === homeWpId) ?? WALLPAPERS[0],
    [homeWpId]
  );

  const activeLockWp = useMemo(
    () => WALLPAPERS.find((w) => w.id === lockWpId) ?? WALLPAPERS[0],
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

  const recentItems = useMemo<DockEntry[]>(() => {
    return recentPkgs
      .map((pkg): DockEntry | null => {
        if (pkg === '__LIVE_TV__') {
          return {
            id: 'livetv',
            name: 'Live TV',
            packageName: '__LIVE_TV__',
            icon: '',
            tileBg: pickTileBg('__LIVE_TV__'),
            isLiveTv: true,
          };
        }
        const app = allAppsList.find((a) => a.packageName === pkg);
        if (!app) return null;
        return {
          id: app.packageName,
          name: app.name,
          packageName: app.packageName,
          icon: app.icon,
          isBanner: app.isBanner,
          tileBg: pickTileBg(app.packageName, app.isBanner),
        };
      })
      .filter((item): item is DockEntry => item !== null);
  }, [recentPkgs, allAppsList]);

  const visibleYtItems = enabledChannelIds.length === 0 ? EMPTY_YT_ITEMS : ytItems;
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

  const dockActionOptions = useMemo<DockActionOption[]>(() => {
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
      activeHomeRow === 'dock' &&
      !showSettings &&
      !showFavPicker &&
      !dockActionTarget
    ) {
      const container = dockScrollRef.current;
      const el = dockItemRefs.current[safeDockIdx];
      if (container && el) {
        const left = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
        container.scrollTo({ left: Math.max(left, 0), behavior: isRapidNavRef.current ? 'auto' : 'smooth' });
      }
    }
  }, [activeTab, zone, activeHomeRow, safeDockIdx, showSettings, showFavPicker, dockActionTarget, dockItems.length]);

  useEffect(() => {
    if (
      activeTab === 'beranda' &&
      zone === 'content' &&
      activeHomeRow === 'recent' &&
      !showSettings &&
      !showFavPicker &&
      !dockActionTarget
    ) {
      const container = recentScrollRef.current;
      const el = recentItemRefs.current[safeRecentIdx];
      if (container && el) {
        const left = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
        container.scrollTo({ left: Math.max(left, 0), behavior: isRapidNavRef.current ? 'auto' : 'smooth' });
      }
    }
  }, [activeTab, zone, activeHomeRow, safeRecentIdx, showSettings, showFavPicker, dockActionTarget, recentItems.length]);

  useEffect(() => {
    if (
      activeTab === 'beranda' &&
      zone === 'content' &&
      activeHomeRow === 'youtube' &&
      !showSettings &&
      !showFavPicker &&
      !dockActionTarget
    ) {
      const container = ytScrollRef.current;
      const el = ytItemRefs.current[safeYtIdx];
      if (container && el) {
        const left = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
        container.scrollTo({ left: Math.max(left, 0), behavior: isRapidNavRef.current ? 'auto' : 'smooth' });
      }
    }
  }, [activeTab, zone, activeHomeRow, safeYtIdx, showSettings, showFavPicker, dockActionTarget, visibleYtItems.length]);

  useEffect(() => {
    if (activeTab !== 'beranda') return;
    if (zone === 'top' || activeHomeRow === 'dock') {
      homeScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (activeHomeRow === 'recent') {
      recentSectionRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else if (activeHomeRow === 'youtube') {
      ytSectionRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeTab, zone, activeHomeRow]);

  useEffect(() => {
    if (enabledChannelIds.length === 0) {
      return;
    }
    let cancelled = false;
    const applyFeed = (next: YouTubeFeedItem[]) => {
      if (cancelled) return;
      setYtItems((prev) => (sameYtFeedSignature(prev, next) ? prev : next));
    };
    const syncFeed = () => {
      void fetchYouTubeFeed(enabledChannelIds, applyFeed).then(applyFeed);
    };
    syncFeed();
    const interval = setInterval(syncFeed, 30 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncFeed();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabledChannelIds]);

  const applyWallpaper = useCallback((id: string, target: WallpaperTarget) => {
    if (target === 'home' || target === 'both') {
      setHomeWpId(id);
      localStorage.setItem('tv_home_wp_vec', id);
    }
    if (target === 'lock' || target === 'both') {
      setLockWpId(id);
      localStorage.setItem('tv_lock_wp_vec', id);
    }
    setPendingWpId(null);
  }, []);

  useEffect(() => {
    let lastSuccessTs = 0;

    const fetchWeather = async (force = false) => {
      if (!force && lastSuccessTs > 0 && Date.now() - lastSuccessTs < 5 * 60 * 1000) {
        return;
      }
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${GARUT_LOCATION.lat}&longitude=${GARUT_LOCATION.lon}` +
          `&current=temperature_2m,weather_code&daily=sunrise&timezone=${encodeURIComponent(GARUT_LOCATION.timezone)}&forecast_days=1`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data?.current?.temperature_2m !== 'number') return;

        const temp = Math.round(data.current.temperature_2m);
        const code = Number(data.current.weather_code ?? 0);
        const sunriseRaw: string = data?.daily?.sunrise?.[0] ?? '';
        const sunrise = sunriseRaw.includes('T') ? sunriseRaw.split('T')[1].slice(0, 5) : '05:35';
        const nextWeather: WeatherInfo = {
          temp,
          label: weatherCodeToLabel(code),
          sunrise,
          code,
          city: GARUT_LOCATION.city,
        };
        lastSuccessTs = Date.now();
        setWeather(nextWeather);
        try {
          localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(nextWeather));
        } catch {
          // Abaikan jika localStorage penuh
        }
      } catch {
        // Fallback diam saat offline
      }
    };

    void fetchWeather(true);
    const interval = setInterval(() => void fetchWeather(true), 30 * 60 * 1000);
    const onOnline = () => void fetchWeather(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void fetchWeather(false);
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const syncTimeOfDay = () => setTimeOfDay(resolveTimeOfDay(new Date().getHours()));
    const interval = setInterval(syncTimeOfDay, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const syncSignals = () => {
      void getDockSignals().then((sig) => setLiveTvOnAir(sig.liveTvReady));
    };
    syncSignals();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncSignals();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
      if (launchClearRef.current) clearTimeout(launchClearRef.current);
    };
  }, []);

  useEffect(() => {
    // 'visibilitychange' dan 'focus' sering terpicu nyaris bersamaan saat kembali
    // dari aplikasi lain (mis. tekan Back), yang tanpa penjagaan ini memicu dua
    // scan getInstalledApps() native sekaligus secara paralel.
    const MIN_SYNC_GAP_MS = 5 * 1000;
    let lastSyncAt = 0;
    let pending = false;

    const syncApps = () => {
      const now = Date.now();
      if (pending || now - lastSyncAt < MIN_SYNC_GAP_MS) return;
      pending = true;
      lastSyncAt = now;
      void getInstalledApps(
        (updated) => {
          setInstalledApps(updated);
        },
        () => {
          pending = false;
        }
      )
        .then((initial) => {
          setInstalledApps((prev) =>
            prev.length === 0 && initial.length > 0 ? initial : prev
          );
        })
        .catch(() => {
          pending = false;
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
      playSfx('back');
      if (isIdle) {
        setIsIdle(false);
      } else if (dockActionTarget) {
        setDockActionTarget(null);
      } else if (showFavPicker) {
        setShowFavPicker(false);
      } else if (pendingWpId) {
        setPendingWpId(null);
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
  }, [isIdle, dockActionTarget, showFavPicker, pendingWpId, showSettings, activeTab, zone]);

  useEffect(() => {
    if (activeTab === 'aplikasi' && zone === 'content' && !showSettings && !showFavPicker) {
      const el = appCardRefs.current[safeAppGridIdx];
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: isRapidNavRef.current ? 'auto' : 'smooth' });
      }
    }
  }, [activeTab, zone, safeAppGridIdx, showSettings, showFavPicker]);

  useEffect(() => {
    if (!showFavPicker) return;
    const el = pickerItemRefs.current[pickerIdx];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: isRapidNavRef.current ? 'auto' : 'smooth' });
    }
  }, [showFavPicker, pickerIdx]);

  useEffect(() => {
    if (!showSettings || pendingWpId) return;
    let targetEl: HTMLButtonElement | null = null;
    if (settingsSection === 'wallpapers') {
      targetEl = wpRefs.current[settingsIdx] ?? null;
    } else if (settingsSection === 'channels') {
      targetEl =
        settingsIdx === 0
          ? channelHeaderRef.current
          : channelRefs.current[settingsIdx - 1] ?? null;
    } else if (settingsSection === 'system') {
      targetEl = systemRefs.current[settingsIdx] ?? null;
    }
    if (targetEl) {
      targetEl.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: isRapidNavRef.current ? 'auto' : 'smooth' });
    }
  }, [showSettings, pendingWpId, settingsSection, settingsIdx]);

  const keyStateRef = useRef({
    isIdle,
    dockActionTarget,
    dockActionIdx,
    dockActionOptions,
    executeDockAction,
    showFavPicker,
    pickerIdx,
    pendingWpId,
    wpTargetIdx,
    showSettings,
    channelsExpanded,
    settingsSection,
    settingsIdx,
    zone,
    topIdx,
    activeTab,
    activeHomeRow,
    safeDockIdx,
    safeRecentIdx,
    safeYtIdx,
    safeAppGridIdx,
    dockItems,
    recentItems,
    ytItems: visibleYtItems,
    allAppsList,
    selectTab,
    launchAndTrack,
    toggleChannel,
    launchYouTubeVideo,
    toggleFavoritePkg,
    openFavoritePicker,
    showToast,
    toggleTheme,
    toggleSound,
    applyWallpaper,
  });

  useLayoutEffect(() => {
    keyStateRef.current = {
      isIdle,
      dockActionTarget,
      dockActionIdx,
      dockActionOptions,
      executeDockAction,
      showFavPicker,
      pickerIdx,
      pendingWpId,
      wpTargetIdx,
      showSettings,
      channelsExpanded,
      settingsSection,
      settingsIdx,
      zone,
      topIdx,
      activeTab,
      activeHomeRow,
      safeDockIdx,
      safeRecentIdx,
      safeYtIdx,
      safeAppGridIdx,
      dockItems,
      recentItems,
      ytItems: visibleYtItems,
      allAppsList,
      selectTab,
      launchAndTrack,
      toggleChannel,
      launchYouTubeVideo,
      toggleFavoritePkg,
      openFavoritePicker,
      showToast,
      toggleTheme,
      toggleSound,
      applyWallpaper,
    };
  });

  useEffect(() => {
    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      setLongPressTarget(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const {
        isIdle: curIsIdle,
        dockActionTarget: curDockActionTarget,
        dockActionIdx: curDockActionIdx,
        dockActionOptions: curDockActionOptions,
        executeDockAction: curExecuteDockAction,
        showFavPicker: curShowFavPicker,
        pickerIdx: curPickerIdx,
        pendingWpId: curPendingWpId,
        wpTargetIdx: curWpTargetIdx,
        showSettings: curShowSettings,
        channelsExpanded: curChannelsExpanded,
        settingsSection: curSettingsSection,
        settingsIdx: curSettingsIdx,
        zone: curZone,
        topIdx: curTopIdx,
        activeTab: curActiveTab,
        activeHomeRow: curHomeRow,
        safeDockIdx: curSafeDockIdx,
        safeRecentIdx: curSafeRecentIdx,
        safeYtIdx: curSafeYtIdx,
        safeAppGridIdx: curSafeAppGridIdx,
        dockItems: curDockItems,
        recentItems: curRecentItems,
        ytItems: curYtItems,
        allAppsList: curAllAppsList,
        selectTab: curSelectTab,
        launchAndTrack: curLaunchAndTrack,
        toggleChannel: curToggleChannel,
        launchYouTubeVideo: curLaunchYouTubeVideo,
        toggleFavoritePkg: curToggleFavoritePkg,
        openFavoritePicker: curOpenFavoritePicker,
        toggleTheme: curToggleTheme,
        toggleSound: curToggleSound,
        applyWallpaper: curApplyWallpaper,
      } = keyStateRef.current;

      const key = e.key;
      if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        const nowTs = performance.now();
        isRapidNavRef.current = e.repeat || nowTs - lastNavKeyTimeRef.current < 150;
        lastNavKeyTimeRef.current = nowTs;
      }
      const isOk = key === 'Enter' || key === ' ' || e.keyCode === 23;
      const isBack = key === 'Escape' || key === 'Backspace';
      if (isOk && !e.repeat) {
        okPressStartedInContentRef.current = false;
      }

      if (curIsIdle) {
        if (isOk || isBack) {
          e.preventDefault();
          playSfx(isOk ? 'select' : 'back');
          setIsIdle(false);
        }
        return;
      }

      if (curDockActionTarget) {
        if (isBack) {
          e.preventDefault();
          setDockActionTarget(null);
          return;
        }
        if (key === 'ArrowRight' || key === 'ArrowDown') {
          e.preventDefault();
          setDockActionIdx((prev) => Math.min(prev + 1, curDockActionOptions.length - 1));
        } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
          e.preventDefault();
          setDockActionIdx((prev) => Math.max(prev - 1, 0));
        } else if (isOk) {
          e.preventDefault();
          const opt = curDockActionOptions[curDockActionIdx];
          if (opt && !opt.disabled) {
            curExecuteDockAction(opt.id);
          }
        }
        return;
      }

      if (curShowFavPicker) {
        if (isBack) {
          e.preventDefault();
          setShowFavPicker(false);
          return;
        }
        const pickerMove = moveGridIndex(
          curPickerIdx,
          curAllAppsList.length,
          PICKER_COLS,
          key,
          true
        );
        if (pickerMove.kind === 'move') {
          e.preventDefault();
          setPickerIdx(pickerMove.nextIndex);
        } else if (pickerMove.kind === 'exit-top') {
          e.preventDefault();
        } else if (isOk) {
          e.preventDefault();
          const target = curAllAppsList[curPickerIdx];
          if (target) curToggleFavoritePkg(target.packageName);
        }
        return;
      }

      if (curShowSettings) {
        if (curPendingWpId) {
          if (isBack) {
            e.preventDefault();
            setPendingWpId(null);
          } else if (key === 'ArrowRight') {
            e.preventDefault();
            setWpTargetIdx((prev) => Math.min(prev + 1, 2));
          } else if (key === 'ArrowLeft') {
            e.preventDefault();
            setWpTargetIdx((prev) => Math.max(prev - 1, 0));
          } else if (isOk) {
            e.preventDefault();
            const target = (['home', 'lock', 'both'] as const)[curWpTargetIdx] ?? 'both';
            curApplyWallpaper(curPendingWpId, target);
          }
          return;
        }

        if (isBack) {
          e.preventDefault();
          playSfx('back');
          if (curChannelsExpanded) {
            setChannelsExpanded(false);
            if (curSettingsSection === 'channels') setSettingsIdx(0);
          } else {
            setShowSettings(false);
          }
          return;
        }

        if (key === 'ArrowDown') {
          e.preventDefault();
          playSfx('move');
          if (curSettingsSection === 'wallpapers') {
            setSettingsSection('channels');
            setSettingsIdx(0);
          } else if (curSettingsSection === 'channels') {
            const maxChannelIdx = curChannelsExpanded ? YOUTUBE_CHANNEL_PRESETS.length : 0;
            if (curSettingsIdx < maxChannelIdx) {
              setSettingsIdx((prev) => prev + 1);
            } else {
              setSettingsSection('system');
              setSettingsIdx(0);
            }
          } else {
            setSettingsIdx((prev) => Math.min(prev + 1, SYSTEM_ACTIONS.length - 1));
          }
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          playSfx('move');
          if (curSettingsSection === 'system') {
            if (curSettingsIdx > 0) {
              setSettingsIdx((prev) => prev - 1);
            } else {
              setSettingsSection('channels');
              setSettingsIdx(curChannelsExpanded ? YOUTUBE_CHANNEL_PRESETS.length : 0);
            }
          } else if (curSettingsSection === 'channels') {
            if (curSettingsIdx > 0) {
              setSettingsIdx((prev) => prev - 1);
            } else if (WALLPAPERS.length > 0) {
              setSettingsSection('wallpapers');
              setSettingsIdx(0);
            }
          }
        } else if (key === 'ArrowRight') {
          e.preventDefault();
          if (curSettingsSection === 'wallpapers') {
            setSettingsIdx((prev) => Math.min(prev + 1, WALLPAPERS.length - 1));
          } else if (
            curSettingsSection === 'channels' &&
            curChannelsExpanded &&
            curSettingsIdx > 0 &&
            YOUTUBE_CHANNEL_PRESETS[curSettingsIdx - 1]
          ) {
            curToggleChannel(YOUTUBE_CHANNEL_PRESETS[curSettingsIdx - 1].id);
          } else if (curSettingsSection === 'system') {
            const act = SYSTEM_ACTIONS[curSettingsIdx]?.id;
            if (act === 'theme') {
              playSfx('select');
              curToggleTheme();
            } else if (act === 'sound') {
              curToggleSound();
            }
          }
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          if (curSettingsSection === 'wallpapers') {
            playSfx('move');
            setSettingsIdx((prev) => Math.max(prev - 1, 0));
          } else if (
            curSettingsSection === 'channels' &&
            curChannelsExpanded &&
            curSettingsIdx > 0 &&
            YOUTUBE_CHANNEL_PRESETS[curSettingsIdx - 1]
          ) {
            playSfx('select');
            curToggleChannel(YOUTUBE_CHANNEL_PRESETS[curSettingsIdx - 1].id);
          } else if (curSettingsSection === 'system') {
            const act = SYSTEM_ACTIONS[curSettingsIdx]?.id;
            if (act === 'theme') {
              playSfx('select');
              curToggleTheme();
            } else if (act === 'sound') {
              curToggleSound();
            }
          }
        } else if (isOk) {
          e.preventDefault();
          if (curSettingsSection === 'wallpapers' && WALLPAPERS[curSettingsIdx]) {
            playSfx('select');
            setWpTargetIdx(2);
            setPendingWpId(WALLPAPERS[curSettingsIdx].id);
          } else if (curSettingsSection === 'channels') {
            playSfx('select');
            if (curSettingsIdx === 0) {
              setChannelsExpanded((prev) => !prev);
            } else if (curChannelsExpanded && YOUTUBE_CHANNEL_PRESETS[curSettingsIdx - 1]) {
              curToggleChannel(YOUTUBE_CHANNEL_PRESETS[curSettingsIdx - 1].id);
            }
          } else if (curSettingsSection === 'system') {
            const act = SYSTEM_ACTIONS[curSettingsIdx].id;
            if (act === 'theme') {
              playSfx('select');
              curToggleTheme();
            } else if (act === 'sound') {
              curToggleSound();
            } else if (act === 'screensaver') {
              playSfx('select');
              setShowSettings(false);
              setIsIdle(true);
            } else {
              playSfx('select');
              void openTvSystem(act);
            }
          }
        }
        return;
      }

      if (curZone === 'top') {
        if (key === 'ArrowRight') {
          e.preventDefault();
          playSfx('move');
          const next = Math.min(curTopIdx + 1, TOP_NAV.length - 1);
          setTopIdx(next);
          if (TOP_NAV[next].id === 'beranda') curSelectTab('beranda');
          if (TOP_NAV[next].id === 'aplikasi') curSelectTab('aplikasi');
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          playSfx('move');
          const prev = Math.max(curTopIdx - 1, 0);
          setTopIdx(prev);
          if (TOP_NAV[prev].id === 'beranda') curSelectTab('beranda');
          if (TOP_NAV[prev].id === 'aplikasi') curSelectTab('aplikasi');
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          playSfx('move');
          setZone('content');
        } else if (isOk) {
          e.preventDefault();
          playSfx('select');
          const nav = TOP_NAV[curTopIdx];
          if (nav.id === 'beranda') {
            curSelectTab('beranda');
            setZone('content');
          } else if (nav.id === 'aplikasi') {
            curSelectTab('aplikasi');
            setZone('content');
          } else if (nav.id === 'settings') {
            setPendingWpId(null);
            setChannelsExpanded(false);
            setSettingsSection(WALLPAPERS.length > 0 ? 'wallpapers' : 'system');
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

      const isBeranda = curActiveTab === 'beranda';
      const isRecentRow = isBeranda && curHomeRow === 'recent';
      const isYtRow = isBeranda && curHomeRow === 'youtube';

      if (isBeranda && key === 'ArrowDown') {
        if (!isRecentRow && !isYtRow) {
          if (curRecentItems.length > 0) {
            e.preventDefault();
            setRecentIdx((prev) => Math.min(prev, curRecentItems.length - 1));
            playSfx('move');
            setHomeRow('recent');
            return;
          }
          if (curYtItems.length > 0) {
            e.preventDefault();
            setYtIdx((prev) => Math.min(prev, curYtItems.length - 1));
            playSfx('move');
            setHomeRow('youtube');
            return;
          }
        } else if (isRecentRow && curYtItems.length > 0) {
          e.preventDefault();
          setYtIdx((prev) => Math.min(prev, curYtItems.length - 1));
          playSfx('move');
          setHomeRow('youtube');
          return;
        }
      }

      const navResult = moveGridIndex(
        isYtRow
          ? curSafeYtIdx
          : isRecentRow
            ? curSafeRecentIdx
            : isBeranda
              ? curSafeDockIdx
              : curSafeAppGridIdx,
        isYtRow
          ? curYtItems.length
          : isRecentRow
            ? curRecentItems.length
            : isBeranda
              ? curDockItems.length
              : curAllAppsList.length,
        isYtRow
          ? Math.max(curYtItems.length, 1)
          : isRecentRow
            ? Math.max(curRecentItems.length, 1)
            : isBeranda
              ? Math.max(curDockItems.length, 1)
              : APP_GRID_COLS,
        key,
        !isBeranda
      );

      if (navResult.kind === 'move') {
        e.preventDefault();
        playSfx('move');
        if (isYtRow) {
          setYtIdx(navResult.nextIndex);
        } else if (isRecentRow) {
          setRecentIdx(navResult.nextIndex);
        } else if (isBeranda) {
          setDockIdx(navResult.nextIndex);
        } else {
          setAppGridIdx(navResult.nextIndex);
        }
        return;
      }

      if (navResult.kind === 'exit-top') {
        e.preventDefault();
        playSfx('move');
        if (isYtRow) {
          setHomeRow(curRecentItems.length > 0 ? 'recent' : 'dock');
        } else if (isRecentRow) {
          setHomeRow('dock');
        } else {
          setTopIdx(isBeranda ? 0 : 1);
          setZone('top');
        }
        return;
      }

      if (isOk) {
        e.preventDefault();
        if (e.repeat) return;

        if (isYtRow) {
          const ytItem = curYtItems[curSafeYtIdx];
          if (!ytItem) return;
          longPressTriggeredRef.current = true;
          curLaunchYouTubeVideo(ytItem);
        } else if (isRecentRow) {
          const item = curRecentItems[curSafeRecentIdx];
          if (!item) return;
          longPressTriggeredRef.current = true;
          curLaunchAndTrack(item.packageName);
        } else if (isBeranda) {
          const item = curDockItems[curSafeDockIdx];
          if (!item) return;

          if (!item.isLiveTv && !item.isAddBtn) {
            okPressStartedInContentRef.current = true;
            longPressTriggeredRef.current = false;
            clearLongPress();
            setLongPressTarget({ surface: 'dock', index: curSafeDockIdx });
            longPressTimerRef.current = setTimeout(() => {
              longPressTriggeredRef.current = true;
              setLongPressTarget(null);
              playSfx('chime');
              setDockActionIdx(2);
              setDockActionTarget({ packageName: item.packageName, name: item.name });
            }, LONG_PRESS_MS);
          } else {
            longPressTriggeredRef.current = true;
            if (item.isAddBtn) {
              curOpenFavoritePicker();
            } else {
              curLaunchAndTrack(item.packageName);
            }
          }
        } else {
          const target = curAllAppsList[curSafeAppGridIdx];
          if (!target) return;

          okPressStartedInContentRef.current = true;
          longPressTriggeredRef.current = false;
          clearLongPress();
          setLongPressTarget({ surface: 'grid', index: curSafeAppGridIdx });
          longPressTimerRef.current = setTimeout(() => {
            longPressTriggeredRef.current = true;
            setLongPressTarget(null);
            playSfx('chime');
            const added = keyStateRef.current.toggleFavoritePkg(target.packageName);
            keyStateRef.current.showToast(
              added ? `${target.name} disematkan` : `${target.name} dihapus`
            );
          }, LONG_PRESS_MS);
        }
      } else if ((isRecentRow || isYtRow) && isBack) {
        e.preventDefault();
        setHomeRow('dock');
      } else if (!isBeranda && isBack) {
        e.preventDefault();
        curSelectTab('beranda');
        setTopIdx(0);
        setZone('content');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key;
      const isOk = key === 'Enter' || key === ' ' || e.keyCode === 23;
      if (!isOk) return;

      const startedInContent = okPressStartedInContentRef.current;
      okPressStartedInContentRef.current = false;
      const wasTriggered = longPressTriggeredRef.current;
      clearLongPress();
      longPressTriggeredRef.current = false;

      if (!startedInContent) {
        return;
      }

      const {
        isIdle: curIsIdle,
        dockActionTarget: curDockActionTarget,
        showFavPicker: curShowFavPicker,
        showSettings: curShowSettings,
        zone: curZone,
        activeTab: curActiveTab,
        activeHomeRow: curHomeRow,
        safeDockIdx: curSafeDockIdx,
        safeAppGridIdx: curSafeAppGridIdx,
        dockItems: curDockItems,
        allAppsList: curAllAppsList,
        launchAndTrack: curLaunchAndTrack,
      } = keyStateRef.current;

      if (
        wasTriggered ||
        curIsIdle ||
        curDockActionTarget ||
        curShowFavPicker ||
        curShowSettings ||
        curZone !== 'content'
      ) {
        return;
      }

      if (curActiveTab === 'beranda') {
        if (curHomeRow === 'dock') {
          const item = curDockItems[curSafeDockIdx];
          if (item && !item.isAddBtn) {
            curLaunchAndTrack(item.packageName);
          }
        }
      } else {
        const target = curAllAppsList[curSafeAppGridIdx];
        if (target) {
          curLaunchAndTrack(target.packageName);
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
  }, []);

  const isLowRamDevice = useMemo(() => detectLowRamDevice(), []);

  const handleTopSelectTab = useCallback(
    (idx: number, tab: TabId) => {
      setTopIdx(idx);
      selectTab(tab);
      setZone('top');
    },
    [selectTab]
  );

  const handleTopOpenSettings = useCallback((idx: number) => {
    setTopIdx(idx);
    setDockActionTarget(null);
    setShowFavPicker(false);
    setPendingWpId(null);
    setChannelsExpanded(false);
    setSettingsSection(WALLPAPERS.length > 0 ? 'wallpapers' : 'system');
    setSettingsIdx(0);
    setShowSettings(true);
  }, []);

  const handleTopOpenSystem = useCallback((idx: number, target: 'input' | 'wifi') => {
    setTopIdx(idx);
    void openTvSystem(target);
  }, []);

  const handleDockItemClick = useCallback(
    (idx: number, item: DockEntry) => {
      setHomeRow('dock');
      setDockIdx(idx);
      if (item.isAddBtn) {
        openFavoritePicker();
      } else {
        launchAndTrack(item.packageName);
      }
    },
    [openFavoritePicker, launchAndTrack]
  );

  const handleDockItemContextMenu = useCallback((idx: number, item: DockEntry) => {
    setHomeRow('dock');
    setDockIdx(idx);
    setDockActionIdx(2);
    setDockActionTarget({
      packageName: item.packageName,
      name: item.name,
    });
  }, []);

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
    (packageName: string) => {
      launchAndTrack(packageName);
    },
    [launchAndTrack]
  );

  const handleGridTogglePinApp = useCallback(
    (app: InstalledApp) => {
      const added = toggleFavoritePkg(app.packageName);
      showToast(added ? `${app.name} disematkan` : `${app.name} dihapus`);
    },
    [toggleFavoritePkg, showToast]
  );

  const handleToggleFavorite = useCallback(
    (pkg: string) => {
      toggleFavoritePkg(pkg);
    },
    [toggleFavoritePkg]
  );

  const handleCloseFavPicker = useCallback(() => {
    setShowFavPicker(false);
  }, []);

  const handleToggleChannelsExpanded = useCallback(() => {
    setChannelsExpanded((prev) => !prev);
  }, []);

  const handleSelectWallpaper = useCallback((id: string) => {
    setWpTargetIdx(2);
    setPendingWpId(id);
  }, []);

  const handleCancelPendingWp = useCallback(() => {
    setPendingWpId(null);
  }, []);

  const handleSettingsSystemAction = useCallback(
    (id: 'theme' | 'sound' | 'screensaver' | 'settings') => {
      if (id === 'theme') {
        playSfx('select');
        toggleTheme();
      } else if (id === 'sound') {
        toggleSound();
      } else if (id === 'screensaver') {
        setShowSettings(false);
        setIsIdle(true);
      } else {
        void openTvSystem(id);
      }
    },
    [toggleTheme, toggleSound]
  );

  const handleCloseSettings = useCallback(() => {
    setPendingWpId(null);
    setShowSettings(false);
  }, []);

  if (isIdle) {
    return (
      <LockClockScreen
        weather={weather}
        wallpaperId={activeLockWp?.id}
        wallpaperSrc={activeLockWp?.src}
        wallpaperName={activeLockWp?.name}
        onDismiss={() => setIsIdle(false)}
      />
    );
  }

  const focusedPkg =
    activeTab === 'beranda'
      ? activeHomeRow === 'youtube'
        ? null
        : activeHomeRow === 'recent'
          ? recentItems[safeRecentIdx]?.packageName
          : dockItems[safeDockIdx]?.packageName
      : allAppsList[safeAppGridIdx]?.packageName;
  const focusedAmbientGlow =
    activeTab === 'beranda' && activeHomeRow === 'youtube'
      ? 'rgba(239, 68, 68, 0.48)'
      : focusedPkg
        ? pickFocusGlow(focusedPkg)
        : 'rgba(59, 130, 246, 0.35)';

  const activeColIdx =
    activeTab === 'beranda'
      ? activeHomeRow === 'youtube'
        ? safeYtIdx
        : activeHomeRow === 'recent'
          ? safeRecentIdx
          : safeDockIdx
      : safeAppGridIdx % APP_GRID_COLS;
  const parallaxX = Math.max(Math.min((activeColIdx - 2) * -12, 36), -36);
  const parallaxY =
    zone === 'top'
      ? 10
      : activeTab === 'beranda' && activeHomeRow === 'youtube'
        ? -22
        : activeTab === 'beranda' && activeHomeRow === 'recent'
          ? -12
          : 0;

  const hasOverlay = showSettings || showFavPicker || Boolean(dockActionTarget);
  const topFocusedIdx = !hasOverlay && zone === 'top' ? topIdx : null;
  const dockFocusedIdx =
    !hasOverlay && zone === 'content' && activeTab === 'beranda' && activeHomeRow === 'dock'
      ? safeDockIdx
      : null;
  const recentFocusedIdx =
    !hasOverlay && zone === 'content' && activeTab === 'beranda' && activeHomeRow === 'recent'
      ? safeRecentIdx
      : null;
  const ytFocusedIdx =
    !hasOverlay && zone === 'content' && activeTab === 'beranda' && activeHomeRow === 'youtube'
      ? safeYtIdx
      : null;
  const gridFocusedIdx = !hasOverlay && zone === 'content' && activeTab === 'aplikasi' ? safeAppGridIdx : null;
  const dockLongPressIdx = longPressTarget?.surface === 'dock' ? longPressTarget.index : null;
  const gridLongPressIdx = longPressTarget?.surface === 'grid' ? longPressTarget.index : null;

  const lastOpenedPkg = recentItems[0]?.packageName ?? null;
  const lastOpenedAppName = recentItems[0]?.name ?? null;

  return (
    <div
      data-time-of-day={timeOfDay}
      style={{ backgroundColor: 'var(--tv-canvas)', color: 'var(--tv-text)' }}
      className={`relative h-screen w-screen overflow-hidden px-10 pt-6 pb-6 flex flex-col justify-between select-none ${
        theme === 'light' ? 'tv-light' : ''
      } ${isLowRamDevice ? 'tv-low-ram' : ''}`}
    >
      {activeHomeWp && (
        <img
          src={activeHomeWp.src}
          alt={activeHomeWp.name}
          style={{
            transform: `translate3d(${parallaxX}px, ${parallaxY}px, 0) scale(1.12)`,
          }}
          className="tv-wallpaper absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div aria-hidden="true" className="absolute inset-0 tv-time-overlay pointer-events-none" />
      <div className="absolute inset-0 tv-aurora pointer-events-none" />
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse 58% 42% at ${Math.min(Math.max(24 + activeColIdx * 13, 18), 82)}% 88%, ${focusedAmbientGlow} 0%, transparent 72%)`,
        }}
        className={`absolute inset-0 pointer-events-none ${
          theme === 'light' ? 'opacity-30' : 'opacity-55'
        }`}
      />
      <div className="absolute inset-0 tv-cinema-vignette pointer-events-none" />

      {/* Top Navigation */}
      <TopNav
        items={TOP_NAV}
        activeTab={activeTab}
        focusedIdx={topFocusedIdx}
        onSelectTab={handleTopSelectTab}
        onOpenSettings={handleTopOpenSettings}
        onOpenSystem={handleTopOpenSystem}
      />

      {/* Main Surface */}
      {activeTab === 'beranda' ? (
        <div
          key="beranda"
          ref={homeScrollRef}
          className="tv-view-enter relative z-10 flex-1 overflow-y-auto no-scrollbar min-h-0 -mx-8 px-8"
        >
          {/* Lapisan 1: Hero Jam + Dock memenuhi layar utama secara lapang */}
          <div className="min-h-full flex flex-col justify-between pb-1">
            <HomeClockBlock weather={weather} lastOpenedAppName={lastOpenedAppName} />

            <Dock
              dockItems={dockItems}
              focusedIdx={dockFocusedIdx}
              longPressIdx={dockLongPressIdx}
              launchingPkg={launchingPkg}
              liveTvOnAir={liveTvOnAir}
              lastOpenedPkg={lastOpenedPkg}
              dockActionTarget={dockActionTarget}
              dockActionOptions={dockActionOptions}
              dockActionIdx={dockActionIdx}
              dockScrollRef={dockScrollRef}
              dockItemRefs={dockItemRefs}
              onExecuteDockAction={executeDockAction}
              onItemClick={handleDockItemClick}
              onItemContextMenu={handleDockItemContextMenu}
            />
          </div>

          {/* Lapisan 2: Terakhir Dibuka & YouTube Favorit saat scroll ke bawah */}
          {(recentItems.length > 0 || visibleYtItems.length > 0) && (
            <div className="pt-2 pb-6 flex flex-col gap-2">
              <div ref={recentSectionRef}>
                <RecentAppsRow
                  items={recentItems}
                  focusedIdx={recentFocusedIdx}
                  launchingPkg={launchingPkg}
                  scrollRef={recentScrollRef}
                  itemRefs={recentItemRefs}
                  onItemClick={handleRecentItemClick}
                />
              </div>

              <div ref={ytSectionRef}>
                <YouTubeFeedRow
                  items={visibleYtItems}
                  focusedIdx={ytFocusedIdx}
                  launchingId={launchingYtId}
                  scrollRef={ytScrollRef}
                  itemRefs={ytItemRefs}
                  onItemClick={handleYouTubeItemClick}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <AppGrid
          apps={allAppsList}
          favoritePkgs={activeFavoritePkgs}
          focusedIdx={gridFocusedIdx}
          longPressIdx={gridLongPressIdx}
          launchingPkg={launchingPkg}
          appCardRefs={appCardRefs}
          onLaunchApp={handleGridLaunchApp}
          onTogglePinApp={handleGridTogglePinApp}
        />
      )}

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-8 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
      >
        {toastMsg && (
          <div className="tv-drawer-panel rounded-full px-4 py-2 text-xs font-medium text-[var(--tv-text)]">
            {toastMsg}
          </div>
        )}
      </div>

      {showFavPicker && (
        <FavoritePickerModal
          allApps={allAppsList}
          favoritePkgs={activeFavoritePkgs}
          pickerIdx={pickerIdx}
          pickerItemRefs={pickerItemRefs}
          onToggleFavorite={handleToggleFavorite}
          onClose={handleCloseFavPicker}
        />
      )}

      {showSettings && (
        <SettingsDrawer
          wallpapers={WALLPAPERS}
          homeWpId={homeWpId}
          lockWpId={lockWpId}
          pendingWpId={pendingWpId}
          wpTargetIdx={wpTargetIdx}
          theme={theme}
          soundEnabled={soundEnabled}
          channelPresets={YOUTUBE_CHANNEL_PRESETS}
          enabledChannelIds={enabledChannelIds}
          channelsExpanded={channelsExpanded}
          settingsSection={settingsSection}
          settingsIdx={settingsIdx}
          wpRefs={wpRefs}
          channelHeaderRef={channelHeaderRef}
          channelRefs={channelRefs}
          systemRefs={systemRefs}
          onToggleChannelsExpanded={handleToggleChannelsExpanded}
          onToggleChannel={toggleChannel}
          onSelectWallpaper={handleSelectWallpaper}
          onApplyWallpaper={applyWallpaper}
          onCancelPendingWp={handleCancelPendingWp}
          onSystemAction={handleSettingsSystemAction}
          onClose={handleCloseSettings}
        />
      )}
    </div>
  );
}
