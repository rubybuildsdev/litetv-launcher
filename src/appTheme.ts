const FALLBACK_TILE_PALETTE = [
  { bg: 'bg-gradient-to-br from-[#2563eb] to-[#1e3a8a]', glow: 'rgba(59, 130, 246, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#0d9488] to-[#115e59]', glow: 'rgba(20, 184, 166, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#7c3aed] to-[#4c1d95]', glow: 'rgba(139, 92, 246, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#db2777] to-[#831843]', glow: 'rgba(236, 72, 153, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#d97706] to-[#78350f]', glow: 'rgba(245, 158, 11, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#059669] to-[#064e3b]', glow: 'rgba(16, 185, 129, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#4f46e5] to-[#312e81]', glow: 'rgba(99, 102, 241, 0.48)' },
  { bg: 'bg-gradient-to-br from-[#0284c7] to-[#0c4a6e]', glow: 'rgba(14, 165, 233, 0.48)' },
] as const;

function hashPackageName(pkg: string): number {
  let hash = 2166136261;
  for (let i = 0; i < pkg.length; i += 1) {
    hash ^= pkg.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export type BrandId = 'live_tv' | 'youtube' | 'bstation' | 'vlc' | 'play_store' | 'netflix';

interface BrandTheme {
  bg: string;
  glow: string;
}

const BRAND_MATCHERS: readonly { id: BrandId; match: (lowerPkg: string) => boolean }[] = [
  { id: 'live_tv', match: (k) => k === '__live_tv__' },
  { id: 'youtube', match: (k) => k.includes('youtube') },
  { id: 'bstation', match: (k) => k.includes('bstar') || k.includes('bili') },
  { id: 'vlc', match: (k) => k.includes('vlc') },
  { id: 'play_store', match: (k) => k.includes('vending') },
  { id: 'netflix', match: (k) => k.includes('netflix') },
];

const BRAND_THEMES: Record<BrandId, BrandTheme> = {
  live_tv: {
    bg: 'bg-gradient-to-br from-[#2563eb] to-[#1e3a8a]',
    glow: 'rgba(59, 130, 246, 0.52)',
  },
  youtube: {
    bg: 'bg-white',
    glow: 'rgba(239, 68, 68, 0.52)',
  },
  bstation: {
    bg: 'bg-gradient-to-br from-[#0284c7] to-[#075985]',
    glow: 'rgba(14, 165, 233, 0.52)',
  },
  vlc: {
    bg: 'bg-gradient-to-br from-[#ea580c] to-[#9a3412]',
    glow: 'rgba(249, 115, 22, 0.52)',
  },
  play_store: {
    bg: 'bg-white',
    glow: 'rgba(16, 185, 129, 0.48)',
  },
  netflix: {
    bg: 'bg-[#141414]',
    glow: 'rgba(220, 38, 38, 0.5)',
  },
};

export function resolveBrandId(pkg: string): BrandId | null {
  const k = pkg.toLowerCase();
  for (const entry of BRAND_MATCHERS) {
    if (entry.match(k)) return entry.id;
  }
  return null;
}

export function getFallbackSwatch(pkg: string) {
  const idx = hashPackageName(pkg.toLowerCase()) % FALLBACK_TILE_PALETTE.length;
  return FALLBACK_TILE_PALETTE[idx];
}

export function pickTileBg(pkg: string, hasBanner?: boolean): string {
  if (hasBanner) return 'bg-[#0f172a]';
  const brand = resolveBrandId(pkg);
  return brand ? BRAND_THEMES[brand].bg : getFallbackSwatch(pkg).bg;
}

export function pickFocusGlow(pkg: string): string {
  const brand = resolveBrandId(pkg);
  return brand ? BRAND_THEMES[brand].glow : getFallbackSwatch(pkg).glow;
}
