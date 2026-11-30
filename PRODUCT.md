# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Keluarga di ruang tamu (orang tua dan anak-anak) yang mengoperasikan **Toshiba Android TV 11** (`REFPLUSHISENSE2KT56`) menggunakan remote D-pad dari jarak pandang 2–3 meter.

## Product Purpose

**TV Keluarga** (`com.ruby.tvlauncher`) adalah peluncur Android TV ringan, bersih, dan instan untuk membuka Live TV dan aplikasi streaming favorit dalam 1–2 klik tanpa antarmuka penuh sesak maupun petunjuk teks yang berlebihan.

## Positioning

Launcher ruang keluarga bergaya lapang (Dock-only) yang dioptimalkan khusus untuk hardware Android TV 11 ber-RAM terbatas: menampilkan jam & cuaca mengambang di atas wallpaper, kartu logo/banner TV `16:9` yang bersih di Dock, dan Mode Jam layar penuh yang tenang.

## Operating Context

- Perangkat target: **Toshiba TV (Android TV 11, Kernel 4.19.116+)** pada WebView Capacitor landscape (`16:9`).
- Kontrol utama via remote TV D-pad (`ArrowUp/Down/Left/Right`, `Enter`/OK, tahan OK `550ms` untuk atur favorit, `Back`).
- Kinerja 60fps tanpa `backdrop-filter: blur`, menggunakan aset vektor/SVG ringan serta TV Banner WebP (`192×108`) dari `TvBridgePlugin`.
- Bahasa antarmuka: Bahasa Indonesia yang ringkas, tanpa bar petunjuk tombol yang ramai.

## Capabilities and Constraints

- **Tab Beranda**: Jam besar (`tabular-nums`), tanggal (`hari, tanggal bulan`), dan cuaca lokal mengambang bebas di atas wallpaper, dengan Dock `16:9` bersih di bagian bawah (kartu logo/banner terpusat + label hanya di bawah kartu yang aktif).
- **Tab Aplikasi**: Grid aplikasi terpasang (`getInstalledApps()`) mendukung Android TV Banner (`isBanner`) dan ikon standar dengan penanda favorit Dock.
- **Manajemen Favorit Dock**: Tambah/hapus melalui tombol `+` atau tahan OK (`550ms`) pada item Dock (Geser Kiri, Geser Kanan, Hapus dari Dock).
- **Akses Sistem & Tema TV**: Shortcut `Input`, `Wi-Fi`, dan `Setelan` (Wallpaper Beranda, Wallpaper Mode Jam, **Tema Tampilan Gelap & Terang (`tv-light`)**, Mode Jam Sekarang, Setelan Sistem Android TV).
- **Mode Jam / Screensaver**: Otomatis aktif setelah 3 menit idle; menampilkan tanggal, jam besar (`11rem`, Figtree) di tengah dengan *depth occlusion*, cuaca lokal, waktu terbit, dan satu teks ringkas `"Tekan OK untuk membuka"`.

## Brand Commitments

- Nama aplikasi di perangkat: **TV Keluarga** (`com.ruby.tvlauncher`).
- Bebas `backdrop-filter: blur` dan bebas clutter petunjuk tombol di layar utama/modal.

## Product Principles

1. **Bersih & Lapang**: Tanpa bento ramai dan tanpa bar petunjuk berlebihan; biarkan wallpaper, jam, dan logo aplikasi berbicara.
2. **Standar Android TV Asli**: Prioritaskan TV Banner `16:9` bawaan aplikasi di Toshiba Android TV 11 dengan fallback visual yang konsisten.
3. **Ringan untuk TV 11**: Asset WebP terkompresi dengan cache native, `Bitmap.recycle()`, dan transisi GPU `transform` saja.
