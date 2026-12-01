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

function getFallbackSwatch(pkg: string) {
  const idx = hashPackageName(pkg.toLowerCase()) % FALLBACK_TILE_PALETTE.length;
  return FALLBACK_TILE_PALETTE[idx];
}

function extractAppInitials(name: string): string {
  const words = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'TV';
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

export function TopBarIcon({ id }: { id: 'input' | 'wifi' | 'settings' }) {
  if (id === 'input') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="13" rx="2.5" />
        <path d="M8 21h8" />
        <path d="M12 17v4" />
        <path d="M8.5 10.5h7" />
        <path d="M12.5 8l3 2.5-3 2.5" />
      </svg>
    );
  }
  if (id === 'wifi') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.55a11 11 0 0 1 14.08 0" />
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
        <path d="M2 8.82a15 15 0 0 1 20 0" />
        <circle cx="12" cy="19.5" r="1.15" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function WeatherGlyph({ code }: { code: number }) {
  if (code === 0) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  if (code <= 48) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 text-sky-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.5 19H9a5 5 0 0 1-.5-9.98A6 6 0 0 1 19.8 11 4 4 0 0 1 17.5 19Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 text-sky-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.5 16H9a5 5 0 0 1-.5-9.98A6 6 0 0 1 19.8 8 4 4 0 0 1 17.5 16Z" />
      <path d="M10 19l-1 2M14 19l-1 2M18 19l-1 2" />
    </svg>
  );
}

export function AppTileVisual({
  packageName,
  icon,
  isBanner,
  name,
  variant = 'dock',
}: {
  packageName: string;
  icon?: string;
  isBanner?: boolean;
  name: string;
  variant?: 'dock' | 'grid' | 'mini';
}) {
  if (icon && isBanner) {
    return (
      <img
        src={icon}
        alt=""
        decoding="async"
        className="w-full h-full object-cover"
      />
    );
  }

  if (icon) {
    const imgSize =
      variant === 'mini' ? 'w-7 h-7 rounded-lg' : 'w-11 h-11 rounded-xl';
    return (
      <img
        src={icon}
        alt=""
        decoding="async"
        className={`${imgSize} object-contain shrink-0`}
      />
    );
  }

  const k = packageName.toLowerCase();
  const iconCls = variant === 'mini' ? 'w-5 h-5' : 'w-9 h-9';

  if (k === '__live_tv__') {
    return (
      <div className="flex items-center gap-2 text-white">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="7" width="18" height="13" rx="2.5" />
          <path d="M8 3l4 4 4-4" />
          <circle cx="8" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
          <path d="M12 12.5h5M12 15.5h3.5" />
        </svg>
        {variant !== 'mini' && (
          <span className="text-sm font-bold tracking-tight whitespace-nowrap">Live TV</span>
        )}
      </div>
    );
  }

  if (k.includes('youtube')) {
    return (
      <div className="flex items-center gap-1.5">
        <svg aria-hidden="true" viewBox="0 0 28 20" className={variant === 'mini' ? 'w-6 h-4' : 'w-8 h-6'}>
          <rect x="0" y="0" width="28" height="20" rx="5.5" fill="#FF0000" />
          <path d="M11.5 6l7 4-7 4V6Z" fill="#FFFFFF" />
        </svg>
        {variant !== 'mini' && (
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            YouTube
          </span>
        )}
      </div>
    );
  }

  if (k.includes('bstar') || k.includes('bili')) {
    return (
      <div className="flex items-center gap-2 text-white">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3.5" y="6.5" width="17" height="12.5" rx="3" />
          <path d="M8 3.5l2.5 3M16 3.5l-2.5 3" />
          <path d="M9 12v2M15 12v2" />
        </svg>
        {variant !== 'mini' && (
          <span className="text-sm font-bold tracking-tight whitespace-nowrap">Bstation</span>
        )}
      </div>
    );
  }

  if (k.includes('vlc')) {
    return (
      <div className="flex items-center gap-2 text-white">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={iconCls} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4l4.5 13h-9L12 4Z" />
          <path d="M6 17h12l1.5 3h-15L6 17Z" />
          <path d="M9.5 11.5h5" />
        </svg>
        {variant !== 'mini' && (
          <span className="text-sm font-bold tracking-tight whitespace-nowrap">VLC</span>
        )}
      </div>
    );
  }

  if (k.includes('vending')) {
    return (
      <div className="flex items-center gap-2 text-slate-900">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={iconCls} fill="none">
          <path d="M5 4.2v15.6c0 .7.75 1.13 1.35.78l13.2-7.8a.9.9 0 0 0 0-1.56L6.35 3.42C5.75 3.07 5 3.5 5 4.2Z" fill="#059669" />
          <path d="M5.4 3.6L14.5 12l-9.1 8.4" stroke="#ffffff" strokeWidth="1.4" />
        </svg>
        {variant !== 'mini' && (
          <span className="text-xs font-bold tracking-tight whitespace-nowrap">Play Store</span>
        )}
      </div>
    );
  }

  const initials = extractAppInitials(name);

  if (variant === 'mini') {
    return (
      <span
        className={`w-7 h-7 rounded-lg shrink-0 inline-flex items-center justify-center text-[11px] font-bold tracking-tight text-white border border-white/20 ${getFallbackSwatch(packageName).bg}`}
      >
        {initials}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2 px-2.5 max-w-full text-white">
      <span className="w-8 h-8 rounded-lg shrink-0 inline-flex items-center justify-center text-xs font-extrabold tracking-tight bg-white/15 border border-white/25">
        {initials}
      </span>
      <span className="text-xs font-bold tracking-tight truncate">
        {name}
      </span>
    </div>
  );
}

export function PinStarIcon({ filled }: { filled?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="w-3.5 h-3.5"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3l2.6 5.26 5.8.84-4.2 4.1.99 5.78L12 16.25l-5.19 2.73.99-5.78-4.2-4.1 5.8-.84L12 3Z" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
