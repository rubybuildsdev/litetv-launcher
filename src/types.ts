export interface InstalledApp {
  name: string;
  packageName: string;
  icon: string;
  iconPath?: string;
  isBanner?: boolean;
  versionKey?: string;
}

export interface WeatherInfo {
  temp: number;
  label: string;
  sunrise: string;
  code: number;
  city: string;
}

export interface DockEntry {
  id: string;
  name: string;
  packageName: string;
  icon: string;
  isBanner?: boolean;
  tileBg: string;
  isLiveTv?: boolean;
  isAddBtn?: boolean;
}

export type Zone = 'top' | 'content';
export type TabId = 'beranda' | 'aplikasi';
export type TopNavId = 'beranda' | 'aplikasi' | 'input' | 'wifi' | 'settings';
export type SettingsSection = 'wallpapers' | 'system';
export type WallpaperTarget = 'home' | 'lock' | 'both';

export const SYSTEM_ACTIONS = [
  { id: 'theme' as const, label: 'Tema Tampilan' },
  { id: 'screensaver' as const, label: 'Mode Jam Sekarang' },
  { id: 'settings' as const, label: 'Setelan Android TV' },
];
