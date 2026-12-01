import type { YouTubeChannelPreset } from './types';

// Preset bawaan dikosongkan agar launcher langsung bersih untuk semua pengguna.
// Pengguna bisa menambah channel sendiri langsung dari Setelan -> Channel YouTube Beranda,
// atau developer dapat mengisi preset bawaan di sini dengan format Channel ID ("UC...").
// Contoh:
//   { id: 'UC1dI4tO13ApuSX0QeX8pHng', name: 'GadgetIn', category: 'Teknologi', defaultEnabled: true }
export const YOUTUBE_CHANNEL_PRESETS: readonly YouTubeChannelPreset[] = [];

export const DEFAULT_ENABLED_YT_CHANNELS: string[] = YOUTUBE_CHANNEL_PRESETS
  .filter((c) => c.defaultEnabled)
  .map((c) => c.id);
