import type { YouTubeChannelPreset } from './types';

// Daftar preset channel YouTube keluarga.
// Untuk menambah/mengganti channel, cukup ubah atau tambahkan Channel ID (diawali "UC...") di sini.
export const YOUTUBE_CHANNEL_PRESETS: readonly YouTubeChannelPreset[] = [
  {
    id: 'UC5BMIWZe9isJXLZZWPWvBlg',
    name: 'KOMPASTV',
    category: 'Berita',
    defaultEnabled: true,
  },
  {
    id: 'UC14ZPESWWYEad62pX4q9qTw',
    name: 'CNN Indonesia',
    category: 'Berita',
    defaultEnabled: true,
  },
  {
    id: 'UC1tVU8z1Y_w21T6r3a930rQ',
    name: 'GadgetIn',
    category: 'Teknologi',
    defaultEnabled: true,
  },
  {
    id: 'UCsooa4yRKGN_zEE8iknghZA',
    name: 'TED-Ed',
    category: 'Edukasi',
    defaultEnabled: true,
  },
  {
    id: 'UCpVm7bg6pXKo1Pr6k5kxG9A',
    name: 'National Geographic',
    category: 'Dokumenter',
    defaultEnabled: false,
  },
  {
    id: 'UCSJ4gkVC6NrvII8umztf0Ow',
    name: 'Lofi Girl',
    category: 'Musik',
    defaultEnabled: false,
  },
];

export const DEFAULT_ENABLED_YT_CHANNELS: string[] = YOUTUBE_CHANNEL_PRESETS
  .filter((c) => c.defaultEnabled)
  .map((c) => c.id);
