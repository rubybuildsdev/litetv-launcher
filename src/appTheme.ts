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

export function getFallbackSwatch(pkg: string) {
  const idx = hashPackageName(pkg.toLowerCase()) % FALLBACK_TILE_PALETTE.length;
  return FALLBACK_TILE_PALETTE[idx];
}

export function pickTileBg(pkg: string, hasBanner?: boolean): string {
  if (hasBanner) return 'bg-[#0f172a]';
  const k = pkg.toLowerCase();
  if (k === '__live_tv__') return 'bg-gradient-to-br from-[#2563eb] to-[#1e3a8a]';
  if (k.includes('youtube')) return 'bg-white';
  if (k.includes('vending')) return 'bg-white';
  if (k.includes('bstar') || k.includes('bili')) return 'bg-gradient-to-br from-[#0284c7] to-[#075985]';
  if (k.includes('vlc')) return 'bg-gradient-to-br from-[#ea580c] to-[#9a3412]';
  if (k.includes('netflix')) return 'bg-[#141414]';
  return getFallbackSwatch(pkg).bg;
}

export function pickFocusGlow(pkg: string): string {
  const k = pkg.toLowerCase();
  if (k === '__live_tv__') return 'rgba(59, 130, 246, 0.52)';
  if (k.includes('youtube')) return 'rgba(239, 68, 68, 0.52)';
  if (k.includes('bstar') || k.includes('bili')) return 'rgba(14, 165, 233, 0.52)';
  if (k.includes('vlc')) return 'rgba(249, 115, 22, 0.52)';
  if (k.includes('vending')) return 'rgba(16, 185, 129, 0.48)';
  if (k.includes('netflix')) return 'rgba(220, 38, 38, 0.5)';
  return getFallbackSwatch(pkg).glow;
}
