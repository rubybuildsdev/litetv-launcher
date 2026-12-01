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

export interface WeatherLocationConfig {
  mode: 'auto' | 'manual' | 'off';
  city: string;
  lat: number;
  lon: number;
  timezone: string;
}

export interface WeatherCityPreset {
  city: string;
  lat: number;
  lon: number;
  timezone: string;
}

export const WEATHER_CITY_PRESETS: readonly WeatherCityPreset[] = [
  { city: 'Jakarta', lat: -6.2088, lon: 106.8456, timezone: 'Asia/Jakarta' },
  { city: 'Bandung', lat: -6.9175, lon: 107.6191, timezone: 'Asia/Jakarta' },
  { city: 'Surabaya', lat: -7.2575, lon: 112.7521, timezone: 'Asia/Jakarta' },
  { city: 'Yogyakarta', lat: -7.7956, lon: 110.3695, timezone: 'Asia/Jakarta' },
  { city: 'Semarang', lat: -6.9667, lon: 110.4167, timezone: 'Asia/Jakarta' },
  { city: 'Medan', lat: 3.5952, lon: 98.6722, timezone: 'Asia/Jakarta' },
  { city: 'Palembang', lat: -2.9761, lon: 104.7754, timezone: 'Asia/Jakarta' },
  { city: 'Makassar', lat: -5.1477, lon: 119.4327, timezone: 'Asia/Makassar' },
  { city: 'Denpasar', lat: -8.6705, lon: 115.2126, timezone: 'Asia/Makassar' },
  { city: 'Balikpapan', lat: -1.2379, lon: 116.8529, timezone: 'Asia/Makassar' },
  { city: 'Singapura', lat: 1.3521, lon: 103.8198, timezone: 'Asia/Singapore' },
  { city: 'Kuala Lumpur', lat: 3.139, lon: 101.6869, timezone: 'Asia/Kuala_Lumpur' },
  { city: 'Tokyo', lat: 35.6762, lon: 139.6503, timezone: 'Asia/Tokyo' },
];

export type LowRamMode = 'auto' | 'on' | 'off';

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
  isCustom?: boolean;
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
export type SettingsView = 'main' | 'channels' | 'weather';
export type SettingsSection = 'wallpapers' | 'menu';
export type WallpaperTarget = 'home' | 'lock' | 'both';

export const SETTINGS_MENU_ITEMS = [
  { id: 'channels' as const, label: 'Channel YouTube' },
  { id: 'weather' as const, label: 'Lokasi Cuaca' },
  { id: 'theme' as const, label: 'Tema Tampilan' },
  { id: 'sound' as const, label: 'Suara Navigasi' },
  { id: 'lowRam' as const, label: 'Mode Ringan' },
  { id: 'screensaver' as const, label: 'Mode Jam' },
  { id: 'settings' as const, label: 'Setelan Android TV' },
];
