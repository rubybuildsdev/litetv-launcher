import { Capacitor, registerPlugin } from '@capacitor/core';
import type { InstalledApp, YouTubeFeedItem } from './types';

export type { InstalledApp, YouTubeFeedItem };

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

export interface DockSignals {
  liveTvReady: boolean;
  liveTvInputCount: number;
  isLowRam: boolean;
  totalRamMb: number;
}

interface TvBridgePlugin {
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

const TvBridge = registerPlugin<TvBridgePlugin>('TvBridge');
export const isNative = Capacitor.isNativePlatform();

const LEGACY_APPS_CACHE_KEY = 'tv_installed_apps_cache_v2';
const APPS_CACHE_KEY = 'tv_installed_apps_cache_v3';
const MAX_CACHE_BYTES = 256 * 1024; // 256 KB batas aman untuk metadata saja

const YT_FEED_CACHE_KEY = 'tv_yt_feed_cache_v1';
const YT_FEED_TTL_MS = 30 * 60 * 1000; // 30 menit

interface CachedYouTubeFeed {
  key: string;
  ts: number;
  items: YouTubeFeedItem[];
}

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

export async function searchYouTubeChannels(
  query: string
): Promise<{ id: string; name: string }[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Ketik nama channel YouTube');
  }
  if (isNative) {
    const res = await TvBridge.searchYouTubeChannels({ query: trimmed });
    return res.channels ?? [];
  }

  // Preview browser via Vite proxy (/yt-rss dan /yt-channel)
  const ucMatch = trimmed.match(/(UC[A-Za-z0-9_-]{22})/);
  if (ucMatch && (trimmed.startsWith('UC') || trimmed.includes('/channel/'))) {
    const channelId = ucMatch[1];
    try {
      const res = await fetch(`/yt-rss?channel_id=${encodeURIComponent(channelId)}`);
      if (res.ok) {
        const xml = await res.text();
        const doc = new DOMParser().parseFromString(xml, 'application/xml');
        const title = doc.querySelector('feed > title')?.textContent?.trim();
        return [{ id: channelId, name: title || channelId }];
      }
    } catch {
      // Fallback ke ID jika offline di preview
    }
    return [{ id: channelId, name: channelId }];
  }

  const urlHandle = trimmed.match(/youtube\.com\/@([A-Za-z0-9._-]+)/);
  const explicitHandle = urlHandle
    ? urlHandle[1]
    : trimmed.startsWith('@') && /^[A-Za-z0-9._-]+$/.test(trimmed.slice(1))
      ? trimmed.slice(1)
      : null;

  if (explicitHandle) {
    const res = await fetch(`/yt-channel/@${encodeURIComponent(explicitHandle)}`);
    if (res.ok) {
      const html = await res.text();
      const idMatch = html.match(
        /(?:channel_id=|"externalId"\s*:\s*"|"browseId"\s*:\s*")(UC[A-Za-z0-9_-]{22})/
      );
      if (idMatch) {
        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        let name = `@${explicitHandle}`;
        if (titleMatch) {
          const doc = new DOMParser().parseFromString(titleMatch[1], 'text/html');
          const decoded = (doc.body.textContent ?? '').replace(/\s*-\s*YouTube$/i, '').trim();
          if (decoded && decoded.toLowerCase() !== 'youtube') {
            name = decoded;
          }
        }
        return [{ id: idMatch[1], name }];
      }
    }
  }

  const searchRes = await fetch(
    `/yt-channel/results?search_query=${encodeURIComponent(trimmed)}&sp=EgIQAg%3D%3D`
  );
  if (!searchRes.ok) {
    throw new Error('Gagal mencari channel YouTube');
  }
  const html = await searchRes.text();
  const pattern =
    /"channelRenderer":\{"channelId":"(UC[A-Za-z0-9_-]{22})","title":\{"simpleText":"((?:\\.|[^"\\])*)"/g;
  const results: { id: string; name: string }[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null && results.length < 5) {
    const id = match[1];
    if (seen.has(id)) continue;
    seen.add(id);
    let name = match[2];
    try {
      name = String(JSON.parse(`"${match[2]}"`)).trim();
    } catch {
      name = match[2].trim();
    }
    results.push({ id, name: name || id });
  }
  return results;
}

function readCachedYouTubeFeed(channelKey: string): CachedYouTubeFeed | null {
  try {
    const raw = localStorage.getItem(YT_FEED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedYouTubeFeed;
    if (parsed?.key === channelKey && Array.isArray(parsed.items)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedYouTubeFeed(key: string, items: YouTubeFeedItem[]): void {
  try {
    const payload: CachedYouTubeFeed = { key, ts: Date.now(), items };
    localStorage.setItem(YT_FEED_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

function parseAtomXml(xmlText: string, channelId: string, maxItems: number): YouTubeFeedItem[] {
  try {
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const entries = Array.from(doc.getElementsByTagName('entry')).slice(0, maxItems);
    const items: YouTubeFeedItem[] = [];

    for (const entry of entries) {
      const videoIdEl =
        entry.getElementsByTagName('yt:videoId')[0] ??
        entry.getElementsByTagNameNS('*', 'videoId')[0];
      const videoId = videoIdEl?.textContent?.trim() || '';
      const title = entry.getElementsByTagName('title')[0]?.textContent?.trim() || '';
      const published = entry.getElementsByTagName('published')[0]?.textContent?.trim() || '';
      const authorEl = entry.getElementsByTagName('author')[0];
      const channelName =
        authorEl?.getElementsByTagName('name')[0]?.textContent?.trim() || 'YouTube';

      if (!videoId || !title) continue;
      items.push({
        id: `${channelId}:${videoId}`,
        videoId,
        title,
        channelName,
        channelId,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
        published,
        url: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchYouTubeFeedViaProxy(
  channelIds: string[],
  maxPerChannel = 4
): Promise<YouTubeFeedItem[]> {
  const results = await Promise.allSettled(
    channelIds.map(async (channelId) => {
      const res = await fetch(`/yt-rss?channel_id=${encodeURIComponent(channelId)}`);
      if (!res.ok) return [];
      const xml = await res.text();
      return parseAtomXml(xml, channelId, maxPerChannel);
    })
  );

  const merged: YouTubeFeedItem[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') merged.push(...r.value);
  }
  merged.sort((a, b) => b.published.localeCompare(a.published));
  return merged.slice(0, 16);
}

function buildYouTubeSignature(items: YouTubeFeedItem[]): string {
  return items.map((item) => `${item.id}:${item.published}:${item.title}`).join('|');
}

export async function fetchYouTubeFeed(
  channelIds: string[],
  onBackgroundUpdate?: (items: YouTubeFeedItem[]) => void
): Promise<YouTubeFeedItem[]> {
  if (channelIds.length === 0) return [];
  const channelKey = [...channelIds].sort().join(',');
  const cached = readCachedYouTubeFeed(channelKey);
  const isFresh = cached !== null && Date.now() - cached.ts < YT_FEED_TTL_MS;

  const fetchLatest = async (): Promise<YouTubeFeedItem[]> => {
    try {
      const fresh = isNative
        ? (await TvBridge.fetchYouTubeFeed({ channelIds, maxPerChannel: 4 })).items ?? []
        : await fetchYouTubeFeedViaProxy(channelIds, 4);

      if (fresh.length > 0) {
        writeCachedYouTubeFeed(channelKey, fresh);
        const prevSig = cached ? buildYouTubeSignature(cached.items) : '';
        const nextSig = buildYouTubeSignature(fresh);
        if (prevSig !== nextSig) {
          onBackgroundUpdate?.(fresh);
        }
        return fresh;
      }
      return cached?.items ?? [];
    } catch {
      return cached?.items ?? [];
    }
  };

  if (cached && cached.items.length > 0) {
    if (!isFresh) {
      void fetchLatest();
    }
    return cached.items;
  }

  return fetchLatest();
}

export function playNativeSfx(kind: 'move' | 'select' | 'back' | 'chime'): void {
  if (!isNative) return;
  void TvBridge.playNavSfx({ kind }).catch(() => {});
}
