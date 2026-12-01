# Design System — LiteTV Launcher

## Visual World: Clean Living Room Cinema (Android TV)

Antarmuka bergaya lapang (*Dock-only* di Lapisan 1 + baris konten opsional saat scroll bawah), memadukan jam & cuaca mengambang yang bersih dengan kartu logo/banner TV `16:9` berpusat di Dock bawah, serta Mode Jam bergaya ambient penuh. Mendukung **Tema Gelap** (default) dan **Tema Terang** (`.tv-light`) yang bisa diganti langsung dari Setelan.

## Color & Surface Tokens

### Tema Gelap (`:root`, Default)

- `--tv-canvas`: `#070a12`
- `--tv-text`: `#f8fafc`
- `--tv-text-muted`: `rgba(248, 250, 252, 0.66)`
- `--tv-surface-subtle`: `rgba(255, 255, 255, 0.08)`
- `--tv-divider`: `rgba(255, 255, 255, 0.1)`
- `--tv-backdrop`: `rgba(0, 0, 0, 0.68)`
- `--tv-focus-bg`: `#ffffff` / `--tv-focus-text`: `#070a12`
- `--tv-focus-ring`: `rgba(255, 255, 255, 0.92)`
- `--tv-badge-bg`: `rgba(255, 255, 255, 0.14)`
- `--tv-badge-active-bg`: `rgba(255, 255, 255, 0.92)` / `--tv-badge-active-text`: `#070a12`
- `--tv-warm-amber`: `#f59e0b` (aksen penanda tersemat di Dock)
- **Surfaces (`.tv-pill`, `.tv-tray`, `.tv-drawer-panel`)**: Gradien gelap berlapis (`#141d31` → `#070b15`) dengan border tipis dan shadow tunggal tanpa `backdrop-filter: blur`.

### Tema Terang (`.tv-light`)

Diaktifkan pada kontainer utama saat pengguna memilih mode terang di Setelan (`localStorage: tv_theme_mode = 'light'`). Seluruh token warna otomatis beralih agar tetap terbaca di ruang tamu terang:

- `--tv-canvas`: `#e4ebf5`
- `--tv-text`: `#0f172a`
- `--tv-text-muted`: `rgba(15, 23, 42, 0.64)`
- `--tv-surface-subtle`: `rgba(15, 23, 42, 0.06)`
- `--tv-divider`: `rgba(15, 23, 42, 0.1)`
- `--tv-backdrop`: `rgba(15, 23, 42, 0.36)`
- `--tv-focus-bg`: `#0f172a` / `--tv-focus-text`: `#f8fafc`
- `--tv-focus-ring`: `rgba(15, 23, 42, 0.92)`
- `--tv-badge-bg`: `rgba(15, 23, 42, 0.08)`
- `--tv-badge-active-bg`: `#0f172a` / `--tv-badge-active-text`: `#f8fafc`
- **Surfaces (`.tv-light .tv-pill`, `.tv-light .tv-tray`, `.tv-light .tv-drawer-panel`)**: Gradien putih-es lembut (`#ffffff` → `#e2e9f4` / `#dde6f3`) dengan highlight atas `#ffffff` dan bayangan navy tipis.

### Dock & Grid Tile Surfaces

- **Native Banner (`isBanner: true`)**: Full-bleed `object-cover` banner Android TV (di-cache WebP `320×180` di sisi native).
- **Native Icon (`isBanner: false`)**: Ikon aplikasi terpusat (`w-11 h-11 rounded-xl`, cache WebP `144×144`) di atas permukaan kartu.
- **Branded Fallback**: Kartu khusus untuk Live TV (gradien biru kobalt), YouTube (putih bersih + ikon play merah), Bstation, VLC, dan Play Store.
- **Generic Fallback**: Warna latar gradien dan *ambient focus glow* diturunkan secara deterministik dari hash `packageName` (`src/appTheme.ts`, palet 8 warna gelap-kontras), dengan emblem monogram 2 huruf terbingkai.

## Low-End TV Performance Rules (`.tv-low-ram`)

Saat perangkat terdeteksi low-RAM (native `ActivityManager.isLowRamDevice()` / total RAM ≤ 2,3 GB, atau Mode Ringan diaktifkan manual):
- Menonaktifkan `BootSplash`, animasi `.tv-aurora`, parallax `.tv-wallpaper`, `.tv-card-focused::after` sheen loop, `.tv-stagger-in`, `.tv-colon-pulse`, dan smooth scroll agar navigasi tetap instan tanpa frame drop.
- Animasi kartu `.tv-card` hanya mentransisikan `transform` dan `opacity` (tanpa transisi `box-shadow` atau gradient `background`).

## Typography & Scale (TV WebView Safe)

- **Home Clock**: `4.5rem`, `leading-[0.95]`, `font-semibold`, `tracking-[-0.03em]`, `tabular-nums`
- **Lockscreen Clock (Mode Jam)**: `11rem`, `leading-[0.88]`, `font-extrabold`, `tracking-[-0.02em]`, `tabular-nums` (font bundled **Figtree**, `.font-lock-display`)
- **Focused Dock Label**: `12px` (`text-xs font-medium`), hanya muncul di bawah kartu yang sedang difokuskan.

## Focus & Interaction

- **Focused Card (`tv-card-focused`)**: Skala `1.1`, naik `-5px`, ring fokus tegas `3px solid var(--tv-focus-ring)`.
- **Long-press OK (`550ms`)**: Membuka bar aksi cepat di atas Dock (`Geser Kiri`, `Geser Kanan`, `Hapus`, `Tutup`) tanpa tombol silang kecil.
- **Zero Hint Clutter**: Tidak ada footer legenda tombol di Beranda, Aplikasi, Setelan, maupun Picker; hanya satu petunjuk `"Tekan OK untuk membuka"` di Mode Jam.
