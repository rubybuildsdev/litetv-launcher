import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getInstalledApps,
  launchPackage,
  openTvSystem,
  type InstalledApp,
} from './nativeBridge';
import { HOME_WALLPAPERS, LOCK_WALLPAPERS } from './wallpapers';

interface DockItem {
  id: string;
  name: string;
  packageName: string;
  matchKeys: string[];
  accent: string;
  shortLabel: string;
}

interface WeatherInfo {
  temp: number;
  label: string;
  sunrise: string;
}

type Zone = 'top' | 'content';
type TabId = 'beranda' | 'aplikasi';
type TopNavId = 'beranda' | 'aplikasi' | 'input' | 'wifi' | 'settings';
type SettingsSection = 'homeWp' | 'lockWp' | 'system';

const TOP_NAV: { id: TopNavId; label: string; kind: 'tab' | 'icon' }[] = [
  { id: 'beranda', label: 'Beranda', kind: 'tab' },
  { id: 'aplikasi', label: 'Aplikasi', kind: 'tab' },
  { id: 'input', label: 'Input', kind: 'icon' },
  { id: 'wifi', label: 'Wi-Fi', kind: 'icon' },
  { id: 'settings', label: 'Setelan', kind: 'icon' },
];

// Tanpa duplikat Wi-Fi & Input/HDMI (sudah ada di Top Bar)
const SYSTEM_ACTIONS = [
  { id: 'screensaver', label: 'Tampilkan Mode Jam Sekarang' },
  { id: 'settings', label: 'Buka Setelan Sistem Android TV' },
] as const;

const DOCK_ITEMS: DockItem[] = [
  {
    id: 'livetv',
    name: 'Live TV',
    packageName: '__LIVE_TV__',
    matchKeys: ['livetv', 'tvplayer'],
    accent: 'from-[#1a8cff] to-[#0055cc]',
    shortLabel: 'TV',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    packageName: 'com.google.android.youtube.tv',
    matchKeys: ['youtube.tv', 'youtube'],
    accent: 'from-[#e52d27] to-[#9b111e]',
    shortLabel: 'YT',
  },
  {
    id: 'bstation',
    name: 'Bstation',
    packageName: 'com.bstar.intl',
    matchKeys: ['bstar', 'bili'],
    accent: 'from-[#00aeec] to-[#0077b6]',
    shortLabel: 'BS',
  },
  {
    id: 'vlc',
    name: 'VLC',
    packageName: 'org.videolan.vlc',
    matchKeys: ['videolan.vlc'],
    accent: 'from-[#ff8800] to-[#cc5500]',
    shortLabel: 'VLC',
  },
  {
    id: 'playstore',
    name: 'Play Store',
    packageName: 'com.android.vending',
    matchKeys: ['android.vending'],
    accent: 'from-[#00c896] to-[#007f5f]',
    shortLabel: 'Play',
  },
];

const WP_COLS = 3;

function getGreeting(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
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
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.55a11 11 0 0 1 14.08 0" />
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
        <path d="M2 8.82a15 15 0 0 1 20 0" />
        <circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export default function App() {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<WeatherInfo>({
    temp: 24,
    label: 'Cerah',
    sunrise: '05:35',
  });
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [zone, setZone] = useState<Zone>('content');
  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [topIdx, setTopIdx] = useState(0);
  const [dockIdx, setDockIdx] = useState(0);
  const [appGridIdx, setAppGridIdx] = useState(0);
  const [isIdle, setIsIdle] = useState(false);

  const [homeWpId, setHomeWpId] = useState<string>(
    () => localStorage.getItem('tv_home_wp_vec') || HOME_WALLPAPERS[0]?.id || ''
  );
  const [lockWpId, setLockWpId] = useState<string>(
    () => localStorage.getItem('tv_lock_wp_vec') || LOCK_WALLPAPERS[0]?.id || ''
  );

  const [showSettings, setShowSettings] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('homeWp');
  const [settingsIdx, setSettingsIdx] = useState(0);

  const appCardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const activeHomeWp = useMemo(
    () => HOME_WALLPAPERS.find((w) => w.id === homeWpId) ?? HOME_WALLPAPERS[0],
    [homeWpId]
  );

  const activeLockWp = useMemo(
    () => LOCK_WALLPAPERS.find((w) => w.id === lockWpId) ?? LOCK_WALLPAPERS[0],
    [lockWpId]
  );

  const selectHomeWp = (id: string) => {
    setHomeWpId(id);
    localStorage.setItem('tv_home_wp_vec', id);
  };

  const selectLockWp = (id: string) => {
    setLockWpId(id);
    localStorage.setItem('tv_lock_wp_vec', id);
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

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
    getInstalledApps().then(setInstalledApps);
  }, []);

  useEffect(() => {
    let idleTimer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!showSettings) setIsIdle(true);
      }, 3 * 60 * 1000);
    };
    resetIdle();
    window.addEventListener('keydown', resetIdle);
    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener('keydown', resetIdle);
    };
  }, [showSettings]);

  useEffect(() => {
    const onNativeBack = () => {
      if (isIdle) {
        setIsIdle(false);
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
  }, [isIdle, showSettings, activeTab, zone]);

  useEffect(() => {
    if (activeTab === 'aplikasi' && zone === 'content' && !showSettings) {
      const el = appCardRefs.current[appGridIdx];
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [activeTab, zone, appGridIdx, showSettings]);

  const resolvedDock = useMemo(() => {
    return DOCK_ITEMS.map((item) => {
      const matched = installedApps.find((app) =>
        item.matchKeys.some((k) => app.packageName.toLowerCase().includes(k))
      );
      return {
        ...item,
        packageName: item.id === 'livetv' ? '__LIVE_TV__' : (matched?.packageName ?? item.packageName),
        icon: matched?.icon ?? '',
      };
    });
  }, [installedApps]);

  const allAppsList = useMemo(() => {
    if (installedApps.length > 0) return installedApps;
    return resolvedDock.map((d) => ({
      name: d.name,
      packageName: d.packageName,
      icon: d.icon,
    }));
  }, [installedApps, resolvedDock]);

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

      if (showSettings) {
        if (isBack) {
          e.preventDefault();
          setShowSettings(false);
          return;
        }

        if (key === 'ArrowDown') {
          e.preventDefault();
          if (settingsSection === 'homeWp') {
            if (settingsIdx + WP_COLS < HOME_WALLPAPERS.length) {
              setSettingsIdx(settingsIdx + WP_COLS);
            } else if (LOCK_WALLPAPERS.length > 0) {
              setSettingsSection('lockWp');
              setSettingsIdx(0);
            } else {
              setSettingsSection('system');
              setSettingsIdx(0);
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
            } else if (LOCK_WALLPAPERS.length > 0) {
              setSettingsSection('lockWp');
              setSettingsIdx(0);
            } else if (HOME_WALLPAPERS.length > 0) {
              setSettingsSection('homeWp');
              setSettingsIdx(0);
            }
          } else if (settingsSection === 'lockWp') {
            if (settingsIdx >= WP_COLS) {
              setSettingsIdx(settingsIdx - WP_COLS);
            } else if (HOME_WALLPAPERS.length > 0) {
              setSettingsSection('homeWp');
              setSettingsIdx(0);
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
          setDockIdx((prev) => Math.min(prev + 1, resolvedDock.length - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setDockIdx((prev) => Math.max(prev - 1, 0));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          setTopIdx(0);
          setZone('top');
        } else if (isOk) {
          e.preventDefault();
          const app = resolvedDock[dockIdx];
          if (app) launchPackage(app.packageName);
        }
      } else {
        const cols = 5;
        const total = allAppsList.length;
        if (key === 'ArrowRight') {
          e.preventDefault();
          setAppGridIdx((prev) => Math.min(prev + 1, total - 1));
        } else if (key === 'ArrowLeft') {
          e.preventDefault();
          setAppGridIdx((prev) => Math.max(prev - 1, 0));
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          setAppGridIdx((prev) => Math.min(prev + cols, total - 1));
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          if (appGridIdx < cols) {
            setTopIdx(1);
            setZone('top');
          } else {
            setAppGridIdx((prev) => prev - cols);
          }
        } else if (isOk) {
          e.preventDefault();
          const target = allAppsList[appGridIdx];
          if (target) launchPackage(target.packageName);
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
    showSettings,
    settingsSection,
    settingsIdx,
    zone,
    topIdx,
    activeTab,
    dockIdx,
    appGridIdx,
    resolvedDock,
    allAppsList,
  ]);

  const timeStr = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const dateStr = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const greeting = getGreeting(now.getHours());

  // Mode Jam / Lockscreen dengan Wallpaper Vektor
  if (isIdle) {
    return (
      <div
        onClick={() => setIsIdle(false)}
        className="relative h-screen w-screen overflow-hidden bg-[#060d1a] flex flex-col items-center justify-between py-12 select-none"
      >
        {activeLockWp && (
          <img
            src={activeLockWp.src}
            alt={activeLockWp.name}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45 pointer-events-none" />

        <div className="text-center z-10">
          <p className="text-2xl font-medium text-white/85 tracking-wide">{greeting}</p>
          <p className="text-3xl font-semibold text-white mt-1 capitalize">{dateStr}</p>
        </div>

        <div className="relative w-full flex-1 flex flex-col items-center justify-center z-10">
          <div className="text-[13rem] leading-none font-bold tracking-tight text-white/95 drop-shadow-[0_8px_32px_rgba(0,0,0,0.45)] -mt-8">
            {timeStr}
          </div>

          <div className="mt-10 flex gap-4">
            <div className="tvos-pill rounded-2xl px-6 py-3">
              <div className="text-xs uppercase tracking-widest text-white/75">Garut</div>
              <div className="text-2xl font-semibold mt-0.5">
                {weather.temp}° {weather.label}
              </div>
            </div>
            <div className="tvos-pill rounded-2xl px-6 py-3">
              <div className="text-xs uppercase tracking-widest text-white/75">Terbit</div>
              <div className="text-2xl font-semibold mt-0.5">{weather.sunrise} WIB</div>
            </div>
          </div>
        </div>

        <div className="z-10 text-lg text-white/80 tracking-wide">
          Tekan OK pada remote untuk membuka
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050a14] text-white px-12 py-9 flex flex-col justify-between select-none">
      {/* Latar Wallpaper Vektor Beranda */}
      {activeHomeWp && (
        <img
          src={activeHomeWp.src}
          alt={activeHomeWp.name}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/45 pointer-events-none" />

      {/* Top Bar: Navigasi satu garis <> (Beranda, Aplikasi, Input, Wifi, Setelan) */}
      <header className="relative z-10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-8">
          <span className="text-lg font-semibold tracking-tight text-white/85">TV Keluarga</span>

          <nav className="flex items-center gap-2">
            {TOP_NAV.slice(0, 2).map((item, idx) => {
              const isFocused = !showSettings && zone === 'top' && topIdx === idx;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTopIdx(idx);
                    setActiveTab(item.id as TabId);
                    setZone('top');
                  }}
                  className={`rounded-full px-6 py-2 text-lg font-medium transition-all duration-150 ${
                    isFocused
                      ? 'tvos-focus-nav'
                      : isActive
                        ? 'tvos-pill-active text-white'
                        : 'text-white/75 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Ikon saja untuk Input, Wi-Fi, Setelan */}
        <div className="flex items-center gap-3">
          {TOP_NAV.slice(2).map((item, i) => {
            const idx = i + 2;
            const isFocused = !showSettings && zone === 'top' && topIdx === idx;
            return (
              <button
                key={item.id}
                aria-label={item.label}
                title={item.label}
                onClick={() => {
                  if (item.id === 'settings') {
                    setSettingsSection(HOME_WALLPAPERS.length > 0 ? 'homeWp' : 'system');
                    setSettingsIdx(0);
                    setShowSettings(true);
                  } else {
                    openTvSystem(item.id as 'input' | 'wifi');
                  }
                }}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-150 ${
                  isFocused ? 'tvos-focus-nav' : 'tvos-pill text-white/90'
                }`}
              >
                <TopIcon id={item.id as 'input' | 'wifi' | 'settings'} />
              </button>
            );
          })}
        </div>
      </header>

      {/* Konten Utama */}
      {activeTab === 'beranda' ? (
        <>
          <main className="relative z-10 flex-1 flex flex-col justify-center px-2">
            <p className="text-2xl font-medium text-white/80 tracking-wide">{greeting}</p>
            <div className="text-[7.5rem] leading-none font-semibold tracking-tight text-white mt-2 drop-shadow-[0_6px_24px_rgba(0,0,0,0.4)]">
              {timeStr}
            </div>
            <div className="flex items-center gap-4 mt-4 text-2xl text-white/85 font-normal">
              <span className="capitalize">{dateStr}</span>
              <span className="text-white/40">•</span>
              <span>
                {weather.temp}° {weather.label}, Garut
              </span>
            </div>
          </main>

          <footer className="relative z-10 tvos-dock rounded-[32px] p-4">
            <div className="grid grid-cols-5 gap-4">
              {resolvedDock.map((app, idx) => {
                const isFocused = !showSettings && zone === 'content' && dockIdx === idx;
                return (
                  <button
                    key={app.id}
                    onClick={() => launchPackage(app.packageName)}
                    className={`rounded-[22px] h-28 px-5 flex items-center gap-4 bg-gradient-to-br ${app.accent} transition-all duration-150 ${
                      isFocused ? 'tvos-focus-tile' : 'opacity-90'
                    }`}
                  >
                    {app.icon ? (
                      <img
                        src={app.icon}
                        alt={app.name}
                        className="w-14 h-14 rounded-2xl object-contain bg-white/15 p-1.5"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-xl font-bold">
                        {app.shortLabel}
                      </div>
                    )}
                    <span className="text-2xl font-semibold tracking-tight truncate">
                      {app.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </footer>
        </>
      ) : (
        <main className="relative z-10 flex-1 mt-4 -mx-5 px-5 pt-6 pb-10 overflow-y-auto no-scrollbar">
          <div className="grid grid-cols-5 gap-6">
            {allAppsList.map((app, idx) => {
              const isFocused = !showSettings && zone === 'content' && appGridIdx === idx;
              return (
                <button
                  key={`${app.packageName}-${idx}`}
                  ref={(el) => {
                    appCardRefs.current[idx] = el;
                  }}
                  onClick={() => launchPackage(app.packageName)}
                  className={`tvos-card rounded-[24px] p-5 h-36 flex flex-col items-center justify-center gap-3 transition-all duration-150 scroll-my-6 ${
                    isFocused ? 'tvos-focus-tile bg-white/20' : ''
                  }`}
                >
                  {app.icon ? (
                    <img
                      src={app.icon}
                      alt={app.name}
                      className="w-14 h-14 rounded-2xl object-contain"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center text-lg font-bold">
                      {app.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="text-lg font-medium text-white/95 truncate w-full text-center">
                    {app.name}
                  </span>
                </button>
              );
            })}
          </div>
        </main>
      )}

      {/* Panel Setelan & Wallpaper Vektor */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-end p-8">
          <div className="tvos-sheet w-[560px] max-h-full rounded-[32px] p-7 flex flex-col gap-6 overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold tracking-tight">Tampilan & Setelan</h2>
              <span className="text-sm text-white/55">Back untuk tutup</span>
            </div>

            {/* Bagian 1: Wallpaper Beranda (Vektor) */}
            <div>
              <p className="text-xs uppercase tracking-widest text-white/60 font-semibold mb-3">
                Wallpaper Beranda
              </p>
              <div className="grid grid-cols-3 gap-3.5">
                {HOME_WALLPAPERS.map((wp, idx) => {
                  const focused = settingsSection === 'homeWp' && settingsIdx === idx;
                  const active = homeWpId === wp.id;
                  return (
                    <button
                      key={wp.id}
                      onClick={() => selectHomeWp(wp.id)}
                      className={`rounded-2xl p-1.5 flex flex-col items-center gap-1.5 transition-all duration-150 ${
                        focused ? 'tvos-focus-tile bg-white/20' : 'bg-white/5'
                      }`}
                    >
                      <div
                        className={`w-full aspect-video rounded-xl overflow-hidden border ${
                          active ? 'border-white' : 'border-white/15'
                        }`}
                      >
                        <img
                          src={wp.src}
                          alt={wp.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs font-medium text-white/85 truncate w-full text-center">
                        {wp.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bagian 2: Wallpaper Lockscreen (Vektor) */}
            <div>
              <p className="text-xs uppercase tracking-widest text-white/60 font-semibold mb-3">
                Wallpaper Lockscreen (Mode Jam)
              </p>
              <div className="grid grid-cols-3 gap-3.5">
                {LOCK_WALLPAPERS.map((wp, idx) => {
                  const focused = settingsSection === 'lockWp' && settingsIdx === idx;
                  const active = lockWpId === wp.id;
                  return (
                    <button
                      key={wp.id}
                      onClick={() => selectLockWp(wp.id)}
                      className={`rounded-2xl p-1.5 flex flex-col items-center gap-1.5 transition-all duration-150 ${
                        focused ? 'tvos-focus-tile bg-white/20' : 'bg-white/5'
                      }`}
                    >
                      <div
                        className={`w-full aspect-video rounded-xl overflow-hidden border ${
                          active ? 'border-white' : 'border-white/15'
                        }`}
                      >
                        <img
                          src={wp.src}
                          alt={wp.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs font-medium text-white/85 truncate w-full text-center">
                        {wp.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bagian 3: Sistem TV (Tanpa duplikat Wi-Fi & Input) */}
            <div>
              <p className="text-xs uppercase tracking-widest text-white/60 font-semibold mb-3">
                Sistem TV
              </p>
              <div className="flex flex-col gap-2.5">
                {SYSTEM_ACTIONS.map((act, idx) => {
                  const focused = settingsSection === 'system' && settingsIdx === idx;
                  return (
                    <button
                      key={act.id}
                      onClick={() => {
                        if (act.id === 'screensaver') {
                          setShowSettings(false);
                          setIsIdle(true);
                        } else {
                          openTvSystem(act.id);
                        }
                      }}
                      className={`rounded-2xl px-5 py-3.5 text-left text-base font-medium transition-all duration-150 ${
                        focused ? 'tvos-focus-nav' : 'tvos-pill text-white/90'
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
