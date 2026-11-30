import { Capacitor, registerPlugin } from '@capacitor/core';

export interface InstalledApp {
  name: string;
  packageName: string;
  icon: string;
  isBanner?: boolean;
}

interface TvBridgePlugin {
  getInstalledApps(): Promise<{ apps: InstalledApp[] }>;
  launchApp(options: { packageName: string }): Promise<void>;
  openLiveTv(): Promise<void>;
  openSettings(options: { target: 'settings' | 'wifi' | 'input' }): Promise<void>;
}

const TvBridge = registerPlugin<TvBridgePlugin>('TvBridge');
export const isNative = Capacitor.isNativePlatform();

const APPS_CACHE_KEY = 'tv_installed_apps_cache_v2';

export function readCachedApps(): InstalledApp[] {
  try {
    const raw = localStorage.getItem(APPS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCachedApps(apps: InstalledApp[]): void {
  try {
    localStorage.setItem(APPS_CACHE_KEY, JSON.stringify(apps));
  } catch {
    // Abaikan kalau kuota localStorage penuh di perangkat RAM kecil
  }
}

export async function getInstalledApps(
  onBackgroundUpdate?: (apps: InstalledApp[]) => void
): Promise<InstalledApp[]> {
  const cached = readCachedApps();
  if (!isNative) return cached;

  const fetchFresh = async (): Promise<InstalledApp[]> => {
    try {
      const res = await TvBridge.getInstalledApps();
      const fresh = res.apps ?? [];
      const prevSig = cached.map((a) => `${a.packageName}:${a.name}`).join('|');
      const nextSig = fresh.map((a) => `${a.packageName}:${a.name}`).join('|');
      if (fresh.length > 0 && prevSig !== nextSig) {
        writeCachedApps(fresh);
        onBackgroundUpdate?.(fresh);
      } else if (cached.length === 0 && fresh.length > 0) {
        writeCachedApps(fresh);
      }
      return fresh;
    } catch {
      return cached;
    }
  };

  if (cached.length > 0) {
    // Tampilkan instan dari cache, lalu refresh diam-diam di background
    void fetchFresh();
    return cached;
  }

  return fetchFresh();
}

export async function launchPackage(packageName: string): Promise<void> {
  if (packageName === '__LIVE_TV__') {
    if (isNative) {
      await TvBridge.openLiveTv();
    } else {
      console.log('Buka Live TV');
    }
    return;
  }
  if (isNative) {
    await TvBridge.launchApp({ packageName });
  } else {
    console.log('Buka aplikasi:', packageName);
  }
}

export async function openTvSystem(target: 'settings' | 'wifi' | 'input'): Promise<void> {
  if (isNative) {
    await TvBridge.openSettings({ target });
  } else {
    console.log('Buka menu sistem:', target);
  }
}
