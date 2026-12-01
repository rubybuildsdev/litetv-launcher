import { openTvSystem } from '../nativeBridge';
import { playSfx } from '../soundFx';
import { SETTINGS_MENU_ITEMS, WEATHER_CITY_PRESETS, type DockActionId } from '../types';
import { WALLPAPERS } from '../wallpapers';
import type { useLauncherApps } from './useLauncherApps';
import type { useTvOverlays } from './useTvOverlays';
import type { useWeather } from './useWeather';
import type { useYouTubeFeed } from './useYouTubeFeed';

export const PICKER_COLS = 4;

export type GridNavResult =
  | { kind: 'move'; nextIndex: number }
  | { kind: 'exit-top' }
  | { kind: 'none' };

export function moveGridIndex(
  currentIdx: number,
  total: number,
  cols: number,
  key: string,
  allowVertical: boolean
): GridNavResult {
  if (total <= 0) return { kind: 'none' };
  const safeCols = Math.max(cols, 1);
  if (key === 'ArrowRight') {
    return { kind: 'move', nextIndex: Math.min(currentIdx + 1, total - 1) };
  }
  if (key === 'ArrowLeft') {
    return { kind: 'move', nextIndex: Math.max(currentIdx - 1, 0) };
  }
  if (key === 'ArrowUp') {
    return currentIdx < safeCols
      ? { kind: 'exit-top' }
      : { kind: 'move', nextIndex: currentIdx - safeCols };
  }
  if (allowVertical && key === 'ArrowDown') {
    return { kind: 'move', nextIndex: Math.min(currentIdx + safeCols, total - 1) };
  }
  return { kind: 'none' };
}

export interface OverlayKeyContext {
  overlays: ReturnType<typeof useTvOverlays>;
  launcher: ReturnType<typeof useLauncherApps>;
  executeDockAction: (actionId: DockActionId) => void;
  yt: ReturnType<typeof useYouTubeFeed>;
  weather: ReturnType<typeof useWeather>;
  prefs: {
    toggleTheme: () => void;
    toggleSound: () => void;
    cycleLowRamMode: () => void;
  };
}

function exitToSettingsMain(ctx: OverlayKeyContext, backIdx: number, clearSearch = false): void {
  const { overlays, yt } = ctx;
  overlays.setSettingsView('main');
  if (clearSearch) {
    yt.setYtSearchResults([]);
    overlays.setChannelActionCol(0);
  }
  overlays.setSettingsSection('menu');
  overlays.setSettingsIdx(backIdx);
}

function handleSettingsChannelsKey(
  e: KeyboardEvent,
  key: string,
  isOk: boolean,
  ctx: OverlayKeyContext
): void {
  const { overlays, yt } = ctx;
  const savedStart = 2 + yt.ytSearchResults.length;
  const maxChIdx = 1 + yt.ytSearchResults.length + yt.allChannels.length;

  if (key === 'ArrowDown' || key === 'ArrowUp') {
    e.preventDefault();
    playSfx('move');
    overlays.setSettingsIdx((prev) =>
      key === 'ArrowDown' ? Math.min(prev + 1, maxChIdx) : Math.max(prev - 1, 0)
    );
    overlays.setChannelActionCol(0);
    return;
  }

  if ((key === 'ArrowRight' || key === 'ArrowLeft') && overlays.settingsIdx >= savedStart) {
    e.preventDefault();
    const targetCol: 0 | 1 = key === 'ArrowRight' ? 1 : 0;
    const ch = yt.allChannels[overlays.settingsIdx - savedStart];
    if (ch?.isCustom && overlays.channelActionCol !== targetCol) {
      playSfx('move');
      overlays.setChannelActionCol(targetCol);
    } else if (ch) {
      playSfx('select');
      yt.toggleChannel(ch.id);
    }
    return;
  }

  if (!isOk) return;
  e.preventDefault();
  playSfx('select');
  if (overlays.settingsIdx === 0) {
    exitToSettingsMain(ctx, 0, true);
  } else if (overlays.settingsIdx === 1) {
    overlays.channelRefs.current[1]?.click();
  } else if (overlays.settingsIdx < savedStart) {
    const res = yt.ytSearchResults[overlays.settingsIdx - 2];
    if (res) yt.handleAddResolvedChannel(res);
  } else {
    const ch = yt.allChannels[overlays.settingsIdx - savedStart];
    if (ch?.isCustom && overlays.channelActionCol === 1) {
      overlays.handleRemoveChannel(ch.id);
    } else if (ch) {
      yt.toggleChannel(ch.id);
    }
  }
}

function handleSettingsWeatherKey(
  e: KeyboardEvent,
  key: string,
  isOk: boolean,
  ctx: OverlayKeyContext
): void {
  const { overlays, weather } = ctx;
  const maxWIdx = 2 + WEATHER_CITY_PRESETS.length;
  const idx = overlays.settingsIdx;

  if (key === 'ArrowDown') {
    e.preventDefault();
    playSfx('move');
    if (idx === 0) {
      overlays.setSettingsIdx(1);
    } else {
      const isLastRow = idx === maxWIdx || (idx % 2 === 1 && idx + 1 === maxWIdx);
      if (!isLastRow) overlays.setSettingsIdx((prev) => Math.min(prev + 2, maxWIdx));
    }
  } else if (key === 'ArrowUp') {
    e.preventDefault();
    playSfx('move');
    if (idx === 1 || idx === 2) overlays.setSettingsIdx(0);
    else if (idx > 2) overlays.setSettingsIdx((prev) => prev - 2);
  } else if (key === 'ArrowRight') {
    e.preventDefault();
    if (idx >= 1 && idx % 2 === 1 && idx + 1 <= maxWIdx) {
      playSfx('move');
      overlays.setSettingsIdx((prev) => prev + 1);
    }
  } else if (key === 'ArrowLeft') {
    e.preventDefault();
    if (idx >= 2 && idx % 2 === 0) {
      playSfx('move');
      overlays.setSettingsIdx((prev) => prev - 1);
    }
  } else if (isOk) {
    e.preventDefault();
    playSfx('select');
    if (idx === 0) exitToSettingsMain(ctx, 1);
    else if (idx === 1) void weather.handleSelectWeatherAuto();
    else if (idx === 2) weather.handleSelectWeatherOff();
    else {
      const city = WEATHER_CITY_PRESETS[idx - 3];
      if (city) weather.handleSelectWeatherCity(city);
    }
  }
}

function handleSettingsMainKey(
  e: KeyboardEvent,
  key: string,
  isOk: boolean,
  ctx: OverlayKeyContext
): void {
  const { overlays, prefs } = ctx;
  const idx = overlays.settingsIdx;
  const isWallpapers = overlays.settingsSection === 'wallpapers';

  if (key === 'ArrowDown') {
    e.preventDefault();
    playSfx('move');
    if (isWallpapers) {
      overlays.setSettingsSection('menu');
      overlays.setSettingsIdx(0);
    } else if (idx <= 3) {
      overlays.setSettingsIdx((prev) => prev + 2);
    } else if (idx === 4 || idx === 5) {
      overlays.setSettingsIdx(6);
    }
  } else if (key === 'ArrowUp') {
    e.preventDefault();
    playSfx('move');
    if (!isWallpapers) {
      if (idx === 6) overlays.setSettingsIdx(4);
      else if (idx >= 2) overlays.setSettingsIdx((prev) => prev - 2);
      else if (WALLPAPERS.length > 0) {
        overlays.setSettingsSection('wallpapers');
        overlays.setSettingsIdx(0);
      }
    }
  } else if (key === 'ArrowRight') {
    e.preventDefault();
    if (isWallpapers) {
      overlays.setSettingsIdx((prev) => Math.min(prev + 1, WALLPAPERS.length - 1));
    } else if (idx === 0 || idx === 2 || idx === 4) {
      playSfx('move');
      overlays.setSettingsIdx((prev) => prev + 1);
    }
  } else if (key === 'ArrowLeft') {
    e.preventDefault();
    if (isWallpapers) {
      playSfx('move');
      overlays.setSettingsIdx((prev) => Math.max(prev - 1, 0));
    } else if (idx === 1 || idx === 3 || idx === 5) {
      playSfx('move');
      overlays.setSettingsIdx((prev) => prev - 1);
    }
  } else if (isOk) {
    e.preventDefault();
    if (isWallpapers && WALLPAPERS[idx]) {
      playSfx('select');
      overlays.setWpTargetIdx(2);
      overlays.setPendingWpId(WALLPAPERS[idx].id);
      return;
    }
    if (isWallpapers) return;
    const act = SETTINGS_MENU_ITEMS[idx]?.id;
    if (!act) return;
    if (act === 'channels') {
      playSfx('select');
      overlays.setSettingsView('channels');
      overlays.setSettingsIdx(1);
      overlays.setChannelActionCol(0);
    } else if (act === 'weather') {
      playSfx('select');
      overlays.setSettingsView('weather');
      overlays.setSettingsIdx(1);
    } else if (act === 'theme') {
      playSfx('select');
      prefs.toggleTheme();
    } else if (act === 'sound') {
      prefs.toggleSound();
    } else if (act === 'lowRam') {
      playSfx('select');
      prefs.cycleLowRamMode();
    } else if (act === 'screensaver') {
      playSfx('select');
      overlays.setShowSettings(false);
      overlays.setIsIdle(true);
    } else {
      playSfx('select');
      void openTvSystem(act);
    }
  }
}

export function handleOverlayKeyDown(
  e: KeyboardEvent,
  key: string,
  isOk: boolean,
  isBack: boolean,
  ctx: OverlayKeyContext
): boolean {
  const { overlays, launcher } = ctx;

  if (overlays.isIdle) {
    if (isOk || isBack) {
      e.preventDefault();
      playSfx(isOk ? 'select' : 'back');
      overlays.setIsIdle(false);
    }
    return true;
  }

  if (launcher.dockActionTarget) {
    if (isBack) {
      e.preventDefault();
      launcher.setDockActionTarget(null);
    } else if (key === 'ArrowRight' || key === 'ArrowDown') {
      e.preventDefault();
      launcher.setDockActionIdx((prev) =>
        Math.min(prev + 1, launcher.dockActionOptions.length - 1)
      );
    } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
      e.preventDefault();
      launcher.setDockActionIdx((prev) => Math.max(prev - 1, 0));
    } else if (isOk) {
      e.preventDefault();
      const opt = launcher.dockActionOptions[launcher.dockActionIdx];
      if (opt && !opt.disabled) ctx.executeDockAction(opt.id);
    }
    return true;
  }

  if (overlays.showFavPicker) {
    if (isBack) {
      e.preventDefault();
      overlays.setShowFavPicker(false);
      return true;
    }
    const pickerMove = moveGridIndex(
      overlays.pickerIdx,
      launcher.allAppsList.length,
      PICKER_COLS,
      key,
      true
    );
    if (pickerMove.kind === 'move') {
      e.preventDefault();
      overlays.setPickerIdx(pickerMove.nextIndex);
    } else if (pickerMove.kind === 'exit-top') {
      e.preventDefault();
    } else if (isOk) {
      e.preventDefault();
      const target = launcher.allAppsList[overlays.pickerIdx];
      if (target) launcher.toggleFavoritePkg(target.packageName);
    }
    return true;
  }

  if (!overlays.showSettings) return false;

  if (overlays.pendingWpId) {
    if (isBack) {
      e.preventDefault();
      overlays.setPendingWpId(null);
    } else if (key === 'ArrowRight') {
      e.preventDefault();
      overlays.setWpTargetIdx((prev) => Math.min(prev + 1, 2));
    } else if (key === 'ArrowLeft') {
      e.preventDefault();
      overlays.setWpTargetIdx((prev) => Math.max(prev - 1, 0));
    } else if (isOk) {
      e.preventDefault();
      const target = (['home', 'lock', 'both'] as const)[overlays.wpTargetIdx] ?? 'both';
      overlays.applyWallpaper(overlays.pendingWpId, target);
    }
    return true;
  }

  if (isBack) {
    e.preventDefault();
    playSfx('back');
    if (overlays.settingsView !== 'main') {
      exitToSettingsMain(ctx, overlays.settingsView === 'weather' ? 1 : 0, true);
    } else {
      overlays.setShowSettings(false);
    }
    return true;
  }

  if (overlays.settingsView === 'channels') handleSettingsChannelsKey(e, key, isOk, ctx);
  else if (overlays.settingsView === 'weather') handleSettingsWeatherKey(e, key, isOk, ctx);
  else handleSettingsMainKey(e, key, isOk, ctx);
  return true;
}
