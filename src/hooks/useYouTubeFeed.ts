import { useCallback, useEffect, useMemo, useState } from 'react';
import type { YouTubeSearchResult } from '../components/SettingsDrawer';
import { fetchYouTubeFeed, openExternalUrl, searchYouTubeChannels } from '../nativeBridge';
import type { YouTubeChannelPreset, YouTubeFeedItem } from '../types';
import { YOUTUBE_CHANNEL_PRESETS, DEFAULT_ENABLED_YT_CHANNELS } from '../youtubeChannels';
import { clearYouTubeFeedCache, getCachedYouTubeFeed } from '../youtubeService';

const YT_CHANNELS_STORAGE_KEY = 'tv_yt_channels_v1';
const YT_CUSTOM_CHANNELS_STORAGE_KEY = 'tv_yt_custom_channels_v1';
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

function saveYtStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika localStorage penuh
  }
}

function readCustomChannels(): YouTubeChannelPreset[] {
  try {
    const raw = localStorage.getItem(YT_CUSTOM_CHANNELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is { id: string; name: string; category?: string } =>
          typeof c?.id === 'string' && c.id.startsWith('UC') && typeof c?.name === 'string'
      )
      .map((c) => ({
        id: c.id,
        name: c.name,
        category: typeof c.category === 'string' && c.category ? c.category : 'YouTube',
        isCustom: true,
      }));
  } catch {
    return [];
  }
}

function readInitialEnabledChannelIds(): string[] {
  const knownIds = new Set([
    ...YOUTUBE_CHANNEL_PRESETS.map((c) => c.id),
    ...readCustomChannels().map((c) => c.id),
  ]);
  try {
    const raw = localStorage.getItem(YT_CHANNELS_STORAGE_KEY);
    if (!raw) return DEFAULT_ENABLED_YT_CHANNELS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ENABLED_YT_CHANNELS;
    const filtered = parsed.filter(
      (id): id is string => typeof id === 'string' && knownIds.has(id)
    );
    if (filtered.length !== parsed.length) {
      saveYtStorage(YT_CHANNELS_STORAGE_KEY, filtered);
    }
    return filtered;
  } catch {
    return DEFAULT_ENABLED_YT_CHANNELS;
  }
}

export function useYouTubeFeed(
  showToast: (msg: string) => void,
  runLaunchFeedback: (onFire: () => void, onClear: () => void) => void,
  isLowRamDevice = false
) {
  const [launchingYtId, setLaunchingYtId] = useState<string | null>(null);
  const [customChannels, setCustomChannels] = useState<YouTubeChannelPreset[]>(
    () => readCustomChannels()
  );
  const [enabledChannelIds, setEnabledChannelIds] = useState<string[]>(
    () => readInitialEnabledChannelIds()
  );
  const [ytItems, setYtItems] = useState<YouTubeFeedItem[]>(
    () => getCachedYouTubeFeed(enabledChannelIds)
  );
  const [ytSearchResults, setYtSearchResults] = useState<YouTubeSearchResult[]>([]);

  const allChannels = useMemo<YouTubeChannelPreset[]>(
    () => [...YOUTUBE_CHANNEL_PRESETS, ...customChannels],
    [customChannels]
  );

  const toggleChannel = useCallback((channelId: string) => {
    setEnabledChannelIds((prev) => {
      const exists = prev.includes(channelId);
      const next = exists ? prev.filter((id) => id !== channelId) : [...prev, channelId];
      saveYtStorage(YT_CHANNELS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const searchChannels = useCallback(async (query: string) => {
    const results = await searchYouTubeChannels(query);
    setYtSearchResults(results);
    return results;
  }, []);

  const clearChannelSearch = useCallback(() => {
    setYtSearchResults([]);
  }, []);

  const handleAddResolvedChannel = useCallback(
    (resolved: YouTubeSearchResult) => {
      const alreadyExists = allChannels.some((c) => c.id === resolved.id);
      if (alreadyExists) {
        if (!enabledChannelIds.includes(resolved.id)) {
          toggleChannel(resolved.id);
        }
        showToast(`${resolved.name} sudah ada`);
        return;
      }

      const newEntry: YouTubeChannelPreset = {
        id: resolved.id,
        name: resolved.name,
        category: 'YouTube',
        isCustom: true,
      };
      setCustomChannels((prev) => {
        const next = [...prev, newEntry];
        saveYtStorage(
          YT_CUSTOM_CHANNELS_STORAGE_KEY,
          next.map(({ id, name, category }) => ({ id, name, category }))
        );
        return next;
      });
      setEnabledChannelIds((prev) => {
        const next = prev.includes(resolved.id) ? prev : [...prev, resolved.id];
        saveYtStorage(YT_CHANNELS_STORAGE_KEY, next);
        return next;
      });
      showToast(`${resolved.name} ditambahkan`);
    },
    [allChannels, enabledChannelIds, showToast, toggleChannel]
  );

  const removeChannel = useCallback(
    (channelId: string) => {
      const target = customChannels.find((c) => c.id === channelId);
      setCustomChannels((prev) => {
        const next = prev.filter((c) => c.id !== channelId);
        saveYtStorage(
          YT_CUSTOM_CHANNELS_STORAGE_KEY,
          next.map(({ id, name, category }) => ({ id, name, category }))
        );
        return next;
      });
      setEnabledChannelIds((prev) => {
        const next = prev.filter((id) => id !== channelId);
        saveYtStorage(YT_CHANNELS_STORAGE_KEY, next);
        return next;
      });
      if (target) {
        showToast(`${target.name} dihapus`);
      }
    },
    [customChannels, showToast]
  );

  const launchYouTubeVideo = useCallback(
    (item: YouTubeFeedItem) => {
      setLaunchingYtId(item.id);
      runLaunchFeedback(
        () => void openExternalUrl(item.url),
        () => setLaunchingYtId(null)
      );
    },
    [runLaunchFeedback]
  );

  useEffect(() => {
    if (enabledChannelIds.length === 0) {
      clearYouTubeFeedCache();
      return;
    }
    let cancelled = false;
    const maxPerChannel = isLowRamDevice ? 2 : 4;
    const refreshMs = isLowRamDevice ? 60 * 60 * 1000 : 30 * 60 * 1000;
    const applyYtItems = (next: YouTubeFeedItem[]) => {
      if (cancelled) return;
      setYtItems((prev) => (sameYtFeedSignature(prev, next) ? prev : next));
    };
    const syncFeed = () => {
      void fetchYouTubeFeed(enabledChannelIds, applyYtItems, { maxPerChannel }).then(applyYtItems);
    };
    syncFeed();
    const interval = setInterval(syncFeed, refreshMs);
    if (isLowRamDevice) {
      return () => {
        cancelled = true;
        clearInterval(interval);
      };
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncFeed();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabledChannelIds, isLowRamDevice]);

  const visibleYtItems = enabledChannelIds.length === 0 ? EMPTY_YT_ITEMS : ytItems;

  return {
    allChannels,
    enabledChannelIds,
    visibleYtItems,
    launchingYtId,
    ytSearchResults,
    setYtSearchResults,
    toggleChannel,
    searchChannels,
    clearChannelSearch,
    handleAddResolvedChannel,
    removeChannel,
    launchYouTubeVideo,
  };
}
