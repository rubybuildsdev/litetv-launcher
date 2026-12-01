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

export interface YouTubeChannelPreset {
  id: string;
  name: string;
  category: string;
  defaultEnabled?: boolean;
}

export interface YouTubeFeedItem {
  id: string;
  videoId: string;
  title: string;
  channelName: string;
  channelId: string;
  thumbnail: string;
  published: string;
  url: string;
}

export interface TopNavItem {
  id: TopNavId;
  label: string;
  kind: 'tab' | 'icon';
}

export type DockActionId = 'moveLeft' | 'moveRight' | 'unpin' | 'close';

export interface DockActionOption {
  id: DockActionId;
  label: string;
  disabled?: boolean;
}

export type Zone = 'top' | 'content';
export type TabId = 'beranda' | 'aplikasi';
export type TopNavId = 'beranda' | 'aplikasi' | 'input' | 'wifi' | 'settings';
export type SettingsSection = 'wallpapers' | 'channels' | 'system';
export type WallpaperTarget = 'home' | 'lock' | 'both';

export const SYSTEM_ACTIONS = [
  { id: 'theme' as const, label: 'Tema Tampilan' },
  { id: 'sound' as const, label: 'Suara Navigasi' },
  { id: 'screensaver' as const, label: 'Mode Jam Sekarang' },
  { id: 'settings' as const, label: 'Setelan Android TV' },
];
