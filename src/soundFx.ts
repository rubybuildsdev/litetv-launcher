import navClickUrl from './assets/sfx/nav_click.wav';
import { isNative, playNativeSfx } from './nativeBridge';

export type SfxKind = 'move' | 'select' | 'back' | 'chime';

const MIN_MOVE_SFX_GAP_MS = 55;

let audioCtx: AudioContext | null = null;
let decodedBuffer: AudioBuffer | null = null;
let loadingBuffer = false;
let sfxEnabled = true;
let lastMoveSfxAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function ensureWebBuffer(ctx: AudioContext): void {
  if (decodedBuffer || loadingBuffer) return;
  loadingBuffer = true;
  void fetch(navClickUrl)
    .then((res) => res.arrayBuffer())
    .then((arr) => ctx.decodeAudioData(arr))
    .then((buf) => {
      decodedBuffer = buf;
    })
    .catch(() => {
      // Abaikan jika gagal decode di browser
    })
    .finally(() => {
      loadingBuffer = false;
    });
}

export function setSoundFxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
}

export function suspendSoundEngine(): void {
  if (audioCtx && audioCtx.state === 'running') {
    void audioCtx.suspend().catch(() => {});
  }
}

export function playSfx(kind: SfxKind): void {
  if (!sfxEnabled) return;

  if (kind === 'move') {
    const nowMs = performance.now();
    if (nowMs - lastMoveSfxAt < MIN_MOVE_SFX_GAP_MS) return;
    lastMoveSfxAt = nowMs;
  }

  // Android TV: pakai native SoundPool (<10ms latency, tanpa lag saat tahan D-Pad)
  if (isNative) {
    playNativeSfx(kind);
    return;
  }

  // Laptop / Browser preview: pakai AudioBuffer WAV yang sudah di-decode di memori
  const ctx = getAudioContext();
  if (!ctx) return;
  if (!decodedBuffer) {
    ensureWebBuffer(ctx);
    return;
  }

  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = decodedBuffer;

  let rate = 1.0;
  let vol = 0.55;
  if (kind === 'select') {
    rate = 1.16;
    vol = 0.68;
  } else if (kind === 'back') {
    rate = 0.84;
    vol = 0.52;
  } else if (kind === 'chime') {
    rate = 1.28;
    vol = 0.65;
  }

  source.playbackRate.value = rate;
  gain.gain.value = vol;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(0);
}
