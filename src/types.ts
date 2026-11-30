export interface InstalledApp {
  packageName: string;
  label: string;
  icon?: string;
}

export interface DockApp {
  id: string;
  label: string;
  subtitle: string;
  packageNames: string[];
  accentBg: string;
  textColor: string;
  kind: 'livetv' | 'youtube' | 'bstation' | 'vlc' | 'playstore';
}

export interface WeatherData {
  temperature: number;
  condition: string;
  sunrise: string;
  city: string;
  updatedAt: number;
}

export type FocusZone = 'top' | 'bento' | 'dock' | 'drawer';
