import { Capacitor, registerPlugin } from '@capacitor/core';

export interface InstalledApp {
  name: string;
  packageName: string;
  icon: string;
}

interface TvBridgePlugin {
  getInstalledApps(): Promise<{ apps: InstalledApp[] }>;
  launchApp(options: { packageName: string }): Promise<void>;
  openLiveTv(): Promise<void>;
  openSettings(options: { target: 'settings' | 'wifi' | 'input' }): Promise<void>;
}

const TvBridge = registerPlugin<TvBridgePlugin>('TvBridge');
export const isNative = Capacitor.isNativePlatform();

export async function getInstalledApps(): Promise<InstalledApp[]> {
  if (!isNative) return [];
  try {
    const res = await TvBridge.getInstalledApps();
    return res.apps ?? [];
  } catch {
    return [];
  }
}

export async function launchPackage(packageName: string): Promise<void> {
  if (packageName === '__LIVE_TV__') {
    if (isNative) {
      await TvBridge.openLiveTv();
    } else {
      console.log('Buka Live TV');
    }
    return;
  }
  if (isNative) {
    await TvBridge.launchApp({ packageName });
  } else {
    console.log('Buka aplikasi:', packageName);
  }
}

export async function openTvSystem(target: 'settings' | 'wifi' | 'input'): Promise<void> {
  if (isNative) {
    await TvBridge.openSettings({ target });
  } else {
    console.log('Buka menu sistem:', target);
  }
}
