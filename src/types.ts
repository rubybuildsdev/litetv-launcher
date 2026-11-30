export interface InstalledApp {
  name: string;
  packageName: string;
  icon: string;
  isBanner?: boolean;
}

export interface WeatherInfo {
  temp: number;
  label: string;
  sunrise: string;
  code: number;
  city: string;
}

export interface WeatherCity {
  name: string;
  lat: number;
  lon: number;
}

export const WEATHER_CITIES: WeatherCity[] = [
  { name: 'Garut', lat: -7.2279, lon: 107.9087 },
  { name: 'Bandung', lat: -6.9175, lon: 107.6191 },
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'Bogor', lat: -6.5971, lon: 106.806 },
  { name: 'Cirebon', lat: -6.732, lon: 108.5523 },
  { name: 'Semarang', lat: -6.9667, lon: 110.4167 },
  { name: 'Yogyakarta', lat: -7.7956, lon: 110.3695 },
  { name: 'Surabaya', lat: -7.2575, lon: 112.7521 },
  { name: 'Denpasar', lat: -8.6705, lon: 115.2126 },
  { name: 'Medan', lat: 3.5952, lon: 98.6722 },
  { name: 'Makassar', lat: -5.1477, lon: 119.4327 },
];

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
  {
    id: 'weatherCity' as const,
    label: 'Kota Cuaca',
    description: 'Tekan OK atau ← → untuk mengganti kota',
  },
  {
    id: 'glassBlur' as const,
    label: 'Efek Kaca (Blur)',
    description: 'Aktifkan jika TV tetap mulus saat menggeser Dock',
  },
  {
    id: 'screensaver' as const,
    label: 'Tampilkan Mode Jam Sekarang',
    description: 'Beralih ke layar jam & cuaca sekarang',
  },
  {
    id: 'settings' as const,
    label: 'Setelan Sistem Android TV',
    description: 'Jaringan, akun, penyimpanan, dan tampilan Toshiba TV',
  },
];
