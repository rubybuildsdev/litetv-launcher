export interface VectorWallpaper {
  id: string;
  name: string;
  src: string;
}

export interface DepthMaskLayer {
  paths: { d: string; fill: string }[];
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
  { eager: true, import: 'default' }
);

export const WALLPAPERS: VectorWallpaper[] = Object.entries(wallpaperModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src]) => {
    const id = path.split('/').pop() ?? path;
    return {
      id,
      name: formatTitle(path),
      src,
    };
  });

// Lapisan objek depan agar angka jam Mode Jam bisa terhalangi (depth effect)
export const LOCK_DEPTH_MASKS: Record<string, DepthMaskLayer> = {
  'midnight-peaks.svg': {
    paths: [
      {
        d: 'M0 780 L340 570 L620 680 L960 405 L1300 660 L1620 520 L1920 690 L1920 1080 L0 1080 Z',
        fill: '#0f2c5c',
      },
      {
        d: 'M0 910 L290 730 L590 835 L960 535 L1350 815 L1690 695 L1920 855 L1920 1080 L0 1080 Z',
        fill: '#081a38',
      },
    ],
  },
  'pine-valley.svg': {
    paths: [
      {
        d: 'M0 780 Q460 640 960 440 Q1460 640 1920 710 L1920 1080 L0 1080 Z',
        fill: '#0d2c26',
      },
      {
        d: 'M0 880 Q520 750 960 560 Q1420 760 1920 830 L1920 1080 L0 1080 Z',
        fill: '#071a16',
      },
    ],
  },
  'horizon-rings.svg': {
    paths: [
      {
        d: 'M0 760 Q960 470 1920 760 L1920 1080 L0 1080 Z',
        fill: '#090d14',
      },
    ],
  },
  'aurora-dusk.svg': {
    paths: [
      {
        d: 'M0 720 Q420 520 880 610 T1920 560 L1920 1080 L0 1080 Z',
        fill: '#132040',
      },
      {
        d: 'M0 840 Q520 670 1060 760 T1920 710 L1920 1080 L0 1080 Z',
        fill: '#091024',
      },
    ],
  },
  'amber-ridge.svg': {
    paths: [
      {
        d: 'M0 740 Q480 560 980 650 T1920 590 L1920 1080 L0 1080 Z',
        fill: '#2c1522',
      },
      {
        d: 'M0 860 Q540 700 1120 790 T1920 740 L1920 1080 L0 1080 Z',
        fill: '#120a14',
      },
    ],
  },
};
