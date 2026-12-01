import type { YouTubeChannelPreset } from './types';

// Daftar preset channel YouTube keluarga.
// Untuk menambah/mengganti channel, cukup ubah atau tambahkan Channel ID (diawali "UC...") di sini.
export const YOUTUBE_CHANNEL_PRESETS: readonly YouTubeChannelPreset[] = [
  {
    id: 'UCPotnGNahFjLWjfsq4KYvuQ',
    name: 'Relaxation Film',
    category: 'Dokumenter',
    defaultEnabled: true,
  },
  {
    id: 'UC5CuSY0WvYaXrSOs7RdWCAw',
    name: 'Hristov',
    category: 'Sport',
    defaultEnabled: true,
  },
  {
    id: 'UC1dI4tO13ApuSX0QeX8pHng',
    name: 'GadgetIn',
    category: 'Teknologi',
    defaultEnabled: true,
  },
  {
    id: 'UC0wcInYT2CjmiQdc_9vXBrA',
    name: 'Olandrys',
    category: 'Music',
    defaultEnabled: true,
  },
];

export const DEFAULT_ENABLED_YT_CHANNELS: string[] = YOUTUBE_CHANNEL_PRESETS
  .filter((c) => c.defaultEnabled)
  .map((c) => c.id);
