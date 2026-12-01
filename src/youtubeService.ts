import { TvBridge, isNative } from './nativeBridge';
import type { YouTubeFeedItem } from './types';

const YT_FEED_CACHE_KEY = 'tv_yt_feed_cache_v1';
const YT_FEED_TTL_MS = 30 * 60 * 1000; // 30 menit
const MAX_CACHED_YT_ITEMS = 16;
const MAX_YT_CACHE_BYTES = 128 * 1024;

export interface FetchYouTubeFeedOptions {
  maxPerChannel?: number;
}

interface CachedYouTubeFeed {
  key: string;
  ts: number;
  items: YouTubeFeedItem[];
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
      const items = parsed.items
        .filter(
          (item): item is YouTubeFeedItem =>
            Boolean(
              item &&
                typeof item.id === 'string' &&
                typeof item.videoId === 'string' &&
                typeof item.title === 'string' &&
                typeof item.url === 'string'
            )
        )
        .slice(0, MAX_CACHED_YT_ITEMS);
      return {
        key: parsed.key,
        ts: typeof parsed.ts === 'number' ? parsed.ts : 0,
        items,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedYouTubeFeed(key: string, items: YouTubeFeedItem[]): void {
  try {
    const payload: CachedYouTubeFeed = {
      key,
      ts: Date.now(),
      items: items.slice(0, MAX_CACHED_YT_ITEMS),
    };
    const serialized = JSON.stringify(payload);
    if (serialized.length <= MAX_YT_CACHE_BYTES) {
      localStorage.setItem(YT_FEED_CACHE_KEY, serialized);
    }
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

export function getCachedYouTubeFeed(channelIds: string[]): YouTubeFeedItem[] {
  if (channelIds.length === 0) return [];
  const channelKey = [...channelIds].sort().join(',');
  return readCachedYouTubeFeed(channelKey)?.items ?? [];
}

export function clearYouTubeFeedCache(): void {
  try {
    localStorage.removeItem(YT_FEED_CACHE_KEY);
  } catch {
    // Abaikan jika localStorage gagal diakses
  }
}

export function parseAtomXml(xmlText: string, channelId: string, maxItems: number): YouTubeFeedItem[] {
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

export function buildYouTubeSignature(items: YouTubeFeedItem[]): string {
  return items.map((item) => `${item.id}:${item.published}:${item.title}`).join('|');
}

export async function fetchYouTubeFeed(
  channelIds: string[],
  onBackgroundUpdate?: (items: YouTubeFeedItem[]) => void,
  options?: FetchYouTubeFeedOptions
): Promise<YouTubeFeedItem[]> {
  if (channelIds.length === 0) return [];
  const maxPerChannel = options?.maxPerChannel ?? 4;
  const channelKey = [...channelIds].sort().join(',');
  const cached = readCachedYouTubeFeed(channelKey);
  const isFresh = cached !== null && Date.now() - cached.ts < YT_FEED_TTL_MS;

  const fetchLatest = async (): Promise<YouTubeFeedItem[]> => {
    try {
      const fresh = isNative
        ? (await TvBridge.fetchYouTubeFeed({ channelIds, maxPerChannel })).items ?? []
        : await fetchYouTubeFeedViaProxy(channelIds, maxPerChannel);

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
