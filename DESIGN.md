# Design System — TV Keluarga

## Visual World: Clean Living Room Cinema (Toshiba Android TV 11)

Antarmuka bergaya lapang (*Dock-only* tanpa Bento), memadukan jam & cuaca mengambang yang bersih dengan kartu logo/banner TV `16:9` berpusat di Dock bawah, serta Mode Jam bergaya ambient penuh.

## Color & Surface Tokens

- `--tv-canvas`: `#070a12`
- `--tv-tray`: `rgba(11, 16, 28, 0.72)` dengan border `1px solid rgba(255, 255, 255, 0.16)`
- `--tv-pill`: `rgba(14, 20, 34, 0.65)`
- `--tv-warm-amber`: `#f59e0b` (aksen Garut & penanda tersemat)

### Dock Tile Surfaces (Foto-Reference Style)
- **Native Banner (`isBanner: true`)**: Full-bleed `object-cover` banner Android TV 11.
- **YouTube fallback**: Kartu putih bersih (`#ffffff`) dengan ikon play merah YouTube di tengah.
- **Live TV**: Gradien biru kobalt (`#1d4ed8` → `#172554`) dengan emblem TV siaran putih di tengah.
- **Bstation / VLC / Play Store**: Kartu gradien/cerah bersih dengan emblem terpusat tanpa teks subjudul di dalam kartu.

## Typography & Scale (960×540 TV WebView Safe)

- **Home Clock**: `4.5rem`, `font-semibold`, `tracking-[-0.03em]`, `tabular-nums`
- **Lockscreen Clock**: `7.5rem`, `font-semibold`, `tracking-[-0.03em]`, `tabular-nums`
- **Focused Dock Label**: `12px` (`text-xs font-medium`), hanya muncul di bawah kartu yang sedang difokuskan.

## Focus & Interaction

- **Focused Card (`tv-card-focused`)**: Skala `1.06`, ring putih tegas `3px solid #ffffff` dengan shadow lembut.
- **Long-press OK (`550ms`)**: Membuka bar aksi cepat di atas Dock (`Geser Kiri`, `Geser Kanan`, `Hapus`, `Tutup`) tanpa tombol silang kecil.
- **Zero Hint Clutter**: Tidak ada footer legenda tombol di Beranda, Aplikasi, Setelan, maupun Picker; hanya satu petunjuk `"Tekan OK untuk membuka"` di Mode Jam.
