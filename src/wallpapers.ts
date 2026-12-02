export interface WallpaperMeta {
  id: string;
  name: string;
}

export interface VectorWallpaper extends WallpaperMeta {
  src: string;
}

function formatTitle(filePath: string): string {
  const filename = filePath.split('/').pop() ?? 'Wallpaper';
  const base = filename.replace(/\.[^.]+$/, '');
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const wallpaperModules = import.meta.glob<string>(
  './assets/wallpapers/*.{svg,png,jpg,jpeg,webp}',
  { import: 'default' }
);

const sortedWallpaperEntries = Object.entries(wallpaperModules).sort(([a], [b]) =>
  a.localeCompare(b)
);

export const WALLPAPERS: WallpaperMeta[] = sortedWallpaperEntries.map(([path]) => ({
  id: path.split('/').pop() ?? path,
  name: formatTitle(path),
}));

const wallpaperLoaders = new Map<string, () => Promise<string>>(
  sortedWallpaperEntries.map(([path, loader]) => [path.split('/').pop() ?? path, loader])
);

const wallpaperSrcCache = new Map<string, string>();
const wallpaperInFlight = new Map<string, Promise<string>>();

function resolveWallpaperId(id: string): string {
  if (wallpaperLoaders.has(id)) return id;
  return WALLPAPERS[0]?.id ?? '';
}

export function getCachedWallpaperSrc(id: string): string | undefined {
  const targetId = resolveWallpaperId(id);
  return targetId ? wallpaperSrcCache.get(targetId) : undefined;
}

export function loadWallpaperSrc(id: string): Promise<string> {
  const targetId = resolveWallpaperId(id);
  if (!targetId) return Promise.resolve('');

  const cached = wallpaperSrcCache.get(targetId);
  if (cached !== undefined) return Promise.resolve(cached);

  const pending = wallpaperInFlight.get(targetId);
  if (pending) return pending;

  const loader = wallpaperLoaders.get(targetId);
  if (!loader) return Promise.resolve('');

  const promise = loader()
    .then((src) => {
      wallpaperSrcCache.set(targetId, src);
      wallpaperInFlight.delete(targetId);
      return src;
    })
    .catch((err) => {
      wallpaperInFlight.delete(targetId);
      throw err;
    });

  wallpaperInFlight.set(targetId, promise);
  return promise;
}
