# Product

<!-- impeccable:product-schema 1 -->

## Platform

android (Android TV / Google TV / Android TV Box)

## Users

Keluarga di ruang tamu (orang tua dan anak-anak) yang mengoperasikan **Android TV (termasuk perangkat low-end RAM 1–2 GB)** menggunakan remote D-Pad dari jarak pandang 2–3 meter.

## Product Purpose

**TV Keluarga** (`com.ruby.tvlauncher`) adalah peluncur Android TV ringan, bersih, dan instan untuk membuka Live TV, aplikasi streaming favorit, dan video YouTube pilihan dalam 1–2 klik tanpa antarmuka penuh sesak.

## Positioning

Launcher ruang keluarga bergaya lapang (Dock-only di layar utama + Lapisan 2 saat scroll bawah) yang dioptimalkan untuk hardware Android TV ber-RAM terbatas: menampilkan jam & cuaca lokal mengambang di atas wallpaper, kartu logo/banner TV `16:9` yang bersih di Dock, baris Terakhir Dibuka & YouTube Favorit saat scroll bawah, serta Mode Jam layar penuh yang tenang.

## Operating Context

- Perangkat target: **Android TV / Android TV Box (API 24+, termasuk Android TV 11 RAM 1–2 GB)** pada WebView Capacitor landscape (`16:9`).
- Kontrol utama via remote TV D-Pad (`ArrowUp/Down/Left/Right`, `Enter`/OK, tahan OK `550ms` untuk atur favorit, `Back`).
- Kinerja 60fps tanpa `backdrop-filter: blur`, menggunakan aset vektor/SVG ringan serta TV Banner WebP (`320×180`) dan ikon (`144×144`) dari `TvBridgePlugin`.
- Deteksi RAM perangkat asli melalui `ActivityManager` untuk mengaktifkan **Mode Ringan** (mematikan animasi berat, parallax wallpaper, sheen loop, smooth scroll, dan BootSplash).
- Bahasa antarmuka: Bahasa Indonesia yang ringkas, tanpa bar petunjuk tombol yang ramai.

## Capabilities and Constraints

- **Tab Beranda (2-Lapis)**:
  - Lapisan 1: Jam besar (`tabular-nums`), tanggal lokal, subtitle rotasi (cuaca lokal, aplikasi terakhir dibuka, kalender, sapaan waktu), dan Dock `16:9` bersih dengan label hanya di bawah kartu aktif.
  - Lapisan 2 (Scroll Bawah): Baris **Terakhir Dibuka** dan **YouTube Favorit** (via RSS publik, tanpa login/API key).
- **Tab Aplikasi**: Grid aplikasi terpasang (`getInstalledApps()`) mendukung Android TV Banner (`isBanner`) dan ikon standar dengan penanda favorit Dock.
- **Manajemen Favorit Dock**: Tambah/hapus melalui tombol `+` atau tahan OK (`550ms`) pada item Dock (Geser Kiri, Geser Kanan, Hapus dari Dock).
- **Setelan Lengkap Tanpa Edit Kode**: Wallpaper Beranda & Mode Jam, cari/tambah/hapus/toggle Channel YouTube berdasarkan nama channel, Tema Gelap/Terang, Suara Navigasi (`SoundPool`), Mode Ringan (`Otomatis / Aktif / Mati`), Lokasi Cuaca (Deteksi IP Otomatis, daftar kota, atau Mati), Mode Jam Sekarang, dan pintasan Setelan Android TV.
- **Mode Jam / Screensaver**: Otomatis aktif setelah 3 menit idle; menampilkan tanggal, jam besar (`11rem`, Figtree) dengan *depth occlusion*, cuaca lokal & waktu terbit, dan satu petunjuk `"Tekan OK untuk membuka"`.

## Brand Commitments

- Nama aplikasi di perangkat: **TV Keluarga** (`com.ruby.tvlauncher`).
- Bebas `backdrop-filter: blur` dan bebas clutter petunjuk tombol di layar utama/modal.

## Product Principles

1. **Bersih & Lapang**: Tanpa bento ramai dan tanpa bar petunjuk berlebihan; biarkan wallpaper, jam, dan logo aplikasi berbicara.
2. **Ringan untuk TV Low-End**: Asset WebP terkompresi dengan cache native, `Bitmap.recycle()`, transisi GPU `transform` saja, dan Mode Ringan otomatis pada perangkat RAM ≤ 2 GB.
3. **Siap Pakai Untuk Semua Orang**: Tidak ada lokasi atau channel pribadi yang di-hardcode; siap dipasang langsung lewat APK.
