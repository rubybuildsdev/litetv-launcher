export interface VectorWallpaper {
  id: string;
  name: string;
  src: string;
}

function formatTitle(filePath: string): string {
  const filename = filePath.split('/').pop() ?? 'Wallpaper';
  const base = filename.replace(/\.[^.]+$/, '');
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function loadFolder(modules: Record<string, string>): VectorWallpaper[] {
  return Object.entries(modules)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, src]) => {
      const id = path.split('/').pop() ?? path;
      return {
        id,
        name: formatTitle(path),
        src,
      };
    });
}

// Otomatis memuat semua file SVG / PNG / WebP / JPG yang kamu taruh di folder ini
const homeModules = import.meta.glob<string>(
  './assets/wallpapers/home/*.{svg,png,jpg,jpeg,webp}',
  { eager: true, import: 'default' }
);

const lockModules = import.meta.glob<string>(
  './assets/wallpapers/lockscreen/*.{svg,png,jpg,jpeg,webp}',
  { eager: true, import: 'default' }
);

export const HOME_WALLPAPERS: VectorWallpaper[] = loadFolder(homeModules);
export const LOCK_WALLPAPERS: VectorWallpaper[] = loadFolder(lockModules);
