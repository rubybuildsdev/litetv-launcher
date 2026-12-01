import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pickTileBg } from '../appTheme';
import { getInstalledApps, launchPackage, readCachedApps } from '../nativeBridge';
import type { DockActionId, DockActionOption, DockEntry, InstalledApp } from '../types';

const FAVORITES_STORAGE_KEY = 'tv_favorite_dock_pkgs_v2';
const RECENT_APPS_STORAGE_KEY = 'tv_recent_apps_v1';
const MAX_RECENT_APPS = 8;
const MIN_SYNC_GAP_MS = 5 * 1000;

const DEFAULT_FAVORITE_KEYS = [
  'youtube.tv',
  'youtube',
  'bstar',
  'bili',
  'videolan.vlc',
  'android.vending',
];

const PREVIEW_FALLBACK_APPS: InstalledApp[] = [
  { name: 'YouTube', packageName: 'com.google.android.youtube.tv', icon: '' },
  { name: 'Bstation', packageName: 'com.bstar.intl', icon: '' },
  { name: 'VLC', packageName: 'org.videolan.vlc', icon: '' },
  { name: 'Play Store', packageName: 'com.android.vending', icon: '' },
];

const LIVE_TV_DOCK_ENTRY: DockEntry = {
  id: 'livetv',
  name: 'Live TV',
  packageName: '__LIVE_TV__',
  icon: '',
  tileBg: pickTileBg('__LIVE_TV__'),
  isLiveTv: true,
};

function toAppDockEntry(app: InstalledApp): DockEntry {
  return {
    id: app.packageName,
    name: app.name,
    packageName: app.packageName,
    icon: app.icon,
    isBanner: app.isBanner,
    tileBg: pickTileBg(app.packageName, app.isBanner),
  };
}

function readStoredStringArray(key: string): string[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === 'string') : null;
  } catch {
    return null;
  }
}

function saveAppStorage(key: string, value: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika localStorage penuh
  }
}

export function useLauncherApps(
  showToast: (msg: string) => void,
  runLaunchFeedback: (onFire: () => void, onClear: () => void) => void,
  isLowRamDevice = false
) {
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>(() => readCachedApps());
  const [favoritePkgs, setFavoritePkgs] = useState<string[] | null>(
    () => readStoredStringArray(FAVORITES_STORAGE_KEY)
  );
  const [recentPkgs, setRecentPkgs] = useState<string[]>(
    () => readStoredStringArray(RECENT_APPS_STORAGE_KEY) ?? []
  );
  const [launchingPkg, setLaunchingPkg] = useState<string | null>(null);
  const [dockActionTarget, setDockActionTarget] = useState<{
    packageName: string;
    name: string;
  } | null>(null);
  const [dockActionIdx, setDockActionIdx] = useState(0);
  const hasSyncedOnStartRef = useRef(false);

  useEffect(() => {
    // 'visibilitychange' dan 'focus' sering terpicu nyaris bersamaan saat kembali
    // dari aplikasi lain (mis. tekan Back), yang tanpa penjagaan ini memicu dua
    // scan getInstalledApps() native sekaligus secara paralel.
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
      ).then((initial) => {
        if (initial.length > 0) {
          setInstalledApps((prev) => (prev.length === 0 ? initial : prev));
        }
      });
    };

    if (!hasSyncedOnStartRef.current) {
      hasSyncedOnStartRef.current = true;
      syncApps();
    }

    if (isLowRamDevice) {
      return;
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncApps();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncApps);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncApps);
    };
  }, [isLowRamDevice]);

  const allAppsList = useMemo(
    () => (installedApps.length > 0 ? installedApps : PREVIEW_FALLBACK_APPS),
    [installedApps]
  );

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
    saveAppStorage(FAVORITES_STORAGE_KEY, nextList);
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
    (pkg: string, direction: -1 | 1): number | null => {
      const currentIdx = activeFavoritePkgs.indexOf(pkg);
      if (currentIdx === -1) return null;
      const targetIdx = currentIdx + direction;
      if (targetIdx < 0 || targetIdx >= activeFavoritePkgs.length) return null;

      const next = [...activeFavoritePkgs];
      const [moved] = next.splice(currentIdx, 1);
      next.splice(targetIdx, 0, moved);
      syncFavorites(next);
      return targetIdx + 1;
    },
    [activeFavoritePkgs, syncFavorites]
  );

  const dockItems = useMemo<DockEntry[]>(() => {
    const pinnedApps = activeFavoritePkgs
      .map((pkg) => allAppsList.find((a) => a.packageName === pkg))
      .filter((app): app is InstalledApp => Boolean(app))
      .map(toAppDockEntry);

    const addButtonItem: DockEntry = {
      id: '__ADD_FAV__',
      name: 'Tambah',
      packageName: '__ADD_FAV__',
      icon: '',
      tileBg: 'bg-white/10',
      isAddBtn: true,
    };

    return [LIVE_TV_DOCK_ENTRY, ...pinnedApps, addButtonItem];
  }, [activeFavoritePkgs, allAppsList]);

  const recentItems = useMemo<DockEntry[]>(() => {
    return recentPkgs
      .map((pkg): DockEntry | null => {
        if (pkg === '__LIVE_TV__') {
          return LIVE_TV_DOCK_ENTRY;
        }
        const app = allAppsList.find((a) => a.packageName === pkg);
        return app ? toAppDockEntry(app) : null;
      })
      .filter((item): item is DockEntry => item !== null);
  }, [recentPkgs, allAppsList]);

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
    (actionId: DockActionId, onMovedDock?: (idx: number) => void) => {
      if (!dockActionTarget) return;
      if (actionId === 'moveLeft' || actionId === 'moveRight') {
        const nextDockIdx = moveFavoritePkg(
          dockActionTarget.packageName,
          actionId === 'moveLeft' ? -1 : 1
        );
        if (nextDockIdx !== null) onMovedDock?.(nextDockIdx);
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

  const launchAndTrack = useCallback(
    (packageName: string) => {
      if (packageName && packageName !== '__ADD_FAV__') {
        setRecentPkgs((prev) => {
          const next = [packageName, ...prev.filter((p) => p !== packageName)].slice(0, MAX_RECENT_APPS);
          saveAppStorage(RECENT_APPS_STORAGE_KEY, next);
          return next;
        });
      }

      setLaunchingPkg(packageName);
      runLaunchFeedback(
        () => void launchPackage(packageName),
        () => setLaunchingPkg(null)
      );
    },
    [runLaunchFeedback]
  );

  return {
    allAppsList,
    activeFavoritePkgs,
    dockItems,
    recentItems,
    launchingPkg,
    dockActionTarget,
    setDockActionTarget,
    dockActionIdx,
    setDockActionIdx,
    dockActionOptions,
    toggleFavoritePkg,
    launchAndTrack,
    executeDockAction,
  };
}
