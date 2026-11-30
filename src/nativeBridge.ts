import { Capacitor, registerPlugin } from '@capacitor/core';
import type { InstalledApp } from './types';

export type { InstalledApp };

interface NativeInstalledApp {
  name: string;
  packageName: string;
  icon?: string;
  iconPath?: string;
  isBanner?: boolean;
  versionKey?: string;
}

interface CachedAppMeta {
  name: string;
  packageName: string;
  iconPath?: string;
  isBanner?: boolean;
  versionKey?: string;
}

interface TvBridgePlugin {
  getInstalledApps(): Promise<{ apps: NativeInstalledApp[] }>;
  launchApp(options: { packageName: string }): Promise<void>;
  openLiveTv(): Promise<void>;
  openSettings(options: { target: 'settings' | 'wifi' | 'input' }): Promise<void>;
}

const TvBridge = registerPlugin<TvBridgePlugin>('TvBridge');
export const isNative = Capacitor.isNativePlatform();

const LEGACY_APPS_CACHE_KEY = 'tv_installed_apps_cache_v2';
const APPS_CACHE_KEY = 'tv_installed_apps_cache_v3';
const MAX_CACHE_BYTES = 256 * 1024; // 256 KB batas aman untuk metadata saja

function resolveIconUrl(iconPath?: string, fallbackIcon?: string): string {
  if (iconPath) {
    if (
      iconPath.startsWith('http://') ||
      iconPath.startsWith('https://') ||
      iconPath.startsWith('/_capacitor_file_')
    ) {
      return iconPath;
    }
    return isNative ? Capacitor.convertFileSrc(iconPath) : iconPath;
  }
  return fallbackIcon ?? '';
}

function hydrateApp(raw: NativeInstalledApp | CachedAppMeta): InstalledApp {
  const iconPath = typeof raw.iconPath === 'string' ? raw.iconPath : '';
  const fallbackIcon = 'icon' in raw && typeof raw.icon === 'string' ? raw.icon : '';
  return {
    name: raw.name,
    packageName: raw.packageName,
    icon: resolveIconUrl(iconPath, fallbackIcon),
    iconPath: iconPath || undefined,
    isBanner: Boolean(raw.isBanner),
    versionKey: raw.versionKey,
  };
}

function toCacheMeta(app: InstalledApp): CachedAppMeta {
  // Jangan pernah simpan data:image base64 ke localStorage
  const safeIconPath =
    app.iconPath && !app.iconPath.startsWith('data:') ? app.iconPath : undefined;
  return {
    name: app.name,
    packageName: app.packageName,
    iconPath: safeIconPath,
    isBanner: app.isBanner,
    versionKey: app.versionKey,
  };
}

function buildAppsSignature(apps: InstalledApp[]): string {
  return apps
    .map((a) => `${a.packageName}:${a.name}:${a.versionKey ?? ''}:${a.iconPath ?? ''}`)
    .join('|');
}

export function readCachedApps(): InstalledApp[] {
  try {
    // Bersihkan cache v2 lama yang menyimpan base64 penuh agar kuota localStorage lega
    if (localStorage.getItem(LEGACY_APPS_CACHE_KEY) !== null) {
      localStorage.removeItem(LEGACY_APPS_CACHE_KEY);
    }
    const raw = localStorage.getItem(APPS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CachedAppMeta => Boolean(item?.packageName && item?.name))
      .map(hydrateApp);
  } catch {
    return [];
  }
}

export function writeCachedApps(apps: InstalledApp[]): void {
  try {
    const compact = apps.map(toCacheMeta);
    const serialized = JSON.stringify(compact);
    if (serialized.length > MAX_CACHE_BYTES) {
      // Fallback: simpan tanpa iconPath jika metadata tetap melewati batas
      const minimal = compact.map(({ name, packageName, isBanner, versionKey }) => ({
        name,
        packageName,
        isBanner,
        versionKey,
      }));
      const minSerialized = JSON.stringify(minimal);
      if (minSerialized.length <= MAX_CACHE_BYTES) {
        localStorage.setItem(APPS_CACHE_KEY, minSerialized);
      }
      return;
    }
    localStorage.setItem(APPS_CACHE_KEY, serialized);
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
      const fresh = (res.apps ?? []).map(hydrateApp);
      const prevSig = buildAppsSignature(cached);
      const nextSig = buildAppsSignature(fresh);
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
