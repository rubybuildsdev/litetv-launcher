import { Capacitor, registerPlugin } from '@capacitor/core';
import type { InstalledApp, YouTubeFeedItem } from './types';

export type { InstalledApp, YouTubeFeedItem };

export interface NativeInstalledApp {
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

export interface DockSignals {
  liveTvReady: boolean;
  liveTvInputCount: number;
  isLowRam: boolean;
  totalRamMb: number;
}

export interface TvBridgePlugin {
  getInstalledApps(): Promise<{ apps: NativeInstalledApp[] }>;
  getDockSignals(): Promise<DockSignals>;
  searchYouTubeChannels(options: { query: string }): Promise<{ channels: { id: string; name: string }[] }>;
  fetchYouTubeFeed(options: {
    channelIds: string[];
    maxPerChannel?: number;
  }): Promise<{ items: YouTubeFeedItem[] }>;
  launchApp(options: { packageName: string }): Promise<void>;
  openUrl(options: { url: string }): Promise<void>;
  openLiveTv(): Promise<void>;
  openSettings(options: { target: 'settings' | 'wifi' | 'input' }): Promise<void>;
  playNavSfx(options: { kind: 'move' | 'select' | 'back' | 'chime' }): Promise<void>;
}

export const TvBridge = registerPlugin<TvBridgePlugin>('TvBridge');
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

let inFlightAppsPromise: Promise<InstalledApp[]> | null = null;

export async function getInstalledApps(
  onBackgroundUpdate?: (apps: InstalledApp[]) => void,
  onBackgroundSettled?: () => void
): Promise<InstalledApp[]> {
  const cached = readCachedApps();
  if (!isNative) {
    onBackgroundSettled?.();
    return cached;
  }

  const runFresh = (): Promise<InstalledApp[]> => {
    if (inFlightAppsPromise) {
      return inFlightAppsPromise;
    }
    const prevSig = buildAppsSignature(cached);
    inFlightAppsPromise = TvBridge.getInstalledApps()
      .then((res) => {
        const fresh = (res.apps ?? []).map(hydrateApp);
        const nextSig = buildAppsSignature(fresh);
        if (fresh.length > 0 && prevSig !== nextSig) {
          writeCachedApps(fresh);
          onBackgroundUpdate?.(fresh);
        } else if (cached.length === 0 && fresh.length > 0) {
          writeCachedApps(fresh);
        }
        return fresh;
      })
      .catch(() => cached)
      .finally(() => {
        inFlightAppsPromise = null;
      });
    return inFlightAppsPromise;
  };

  if (cached.length > 0) {
    // Tampilkan instan dari cache, lalu refresh diam-diam di background
    void runFresh().finally(() => {
      onBackgroundSettled?.();
    });
    return cached;
  }

  try {
    return await runFresh();
  } finally {
    onBackgroundSettled?.();
  }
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

export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  if (isNative) {
    await TvBridge.openUrl({ url });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export async function openTvSystem(target: 'settings' | 'wifi' | 'input'): Promise<void> {
  if (isNative) {
    await TvBridge.openSettings({ target });
  } else {
    console.log('Buka menu sistem:', target);
  }
}

export async function getDockSignals(): Promise<DockSignals> {
  if (!isNative) {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
    const memGb = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : 0;
    return {
      liveTvReady: true,
      liveTvInputCount: 1,
      isLowRam: memGb > 0 && memGb <= 2,
      totalRamMb: memGb > 0 ? Math.round(memGb * 1024) : 0,
    };
  }
  try {
    const res = await TvBridge.getDockSignals();
    return {
      liveTvReady: Boolean(res?.liveTvReady),
      liveTvInputCount: Number(res?.liveTvInputCount ?? 0),
      isLowRam: Boolean(res?.isLowRam),
      totalRamMb: Number(res?.totalRamMb ?? 0),
    };
  } catch {
    return { liveTvReady: false, liveTvInputCount: 0, isLowRam: false, totalRamMb: 0 };
  }
}

export function playNativeSfx(kind: 'move' | 'select' | 'back' | 'chime'): void {
  if (!isNative) return;
  void TvBridge.playNavSfx({ kind }).catch(() => {});
}

export { searchYouTubeChannels, fetchYouTubeFeed } from './youtubeService';
