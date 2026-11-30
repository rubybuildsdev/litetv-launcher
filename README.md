# TV Keluarga (`tv-launcher`)

Peluncur (launcher) **Android TV** yang ringan, bersih, dan ramah remote D-pad, dibangun dengan **React 19 + TypeScript + Vite + Tailwind CSS v4** dan dibungkus **Capacitor 8** (`com.ruby.tvlauncher`).

## Fitur Utama

- **Beranda Minimalis (Dock-Only)**: Jam & tanggal real-time mengikuti sistem TV, cuaca live (`open-meteo.com`) dengan deteksi lokasi otomatis, serta Dock kartu `16:9` dengan logo/banner terpusat.
- **Semua Aplikasi**: Menampilkan seluruh aplikasi terpasang (`LEANBACK_LAUNCHER` & `LAUNCHER`) melalui native `TvBridgePlugin`, termasuk dukungan TV Banner `16:9` (WebP) dengan cache native dan auto-refresh saat kembali ke launcher.
- **Mode Jam (Screensaver)**: Aktif otomatis setelah 3 menit idle atau manual dari Setelan, memakai font bundled **Figtree** dan efek kedalaman (*depth occlusion*) pada wallpaper lockscreen bawaan.
- **Tampilan & Setelan**: Pemilih wallpaper Beranda & Mode Jam satu baris horizontal, toggle **Tema Tampilan** (Gelap / Terang), pintasan **Mode Jam Sekarang**, dan akses langsung **Setelan Android TV**—seluruh permukaan dirancang tanpa `backdrop-filter: blur` agar tetap mulus 60fps di Android TV 11 ber-RAM terbatas.

## Kontrol Remote TV (D-Pad)

- **`←` `↑` `↓` `→`**: Navigasi antar tab, kartu Dock, grid aplikasi, dan panel Setelan.
- **`OK` / `Enter`**: Membuka aplikasi, memilih wallpaper, atau mengganti setelan.
- **Tahan `OK` (`550ms`)**: Mengatur posisi/hapus aplikasi favorit di Dock (`Geser Kiri`, `Geser Kanan`, `Hapus`), atau menyematkan/melepas aplikasi di tab **Aplikasi**.
- **`Back`**: Kembali ke Beranda atau menutup modal/Mode Jam.

## Pengembangan & Build

```bash
# Jalankan preview web (dev)
npm run dev

# Cek lint (Oxlint)
npm run lint

# Build web produksi ke dist/
npm run build

# Sinkronkan hasil build ke proyek Android
npx cap sync android
```

Setelah `npx cap sync android`, buka folder `android/` di **Android Studio** (atau jalankan Gradle wrapper) untuk membuat APK.

## Menambah Wallpaper Sendiri

Taruh file `.svg`, `.png`, `.jpg`, `.jpeg`, atau `.webp` ke folder `src/assets/wallpapers/`—aplikasi akan memuatnya otomatis dan dapat diterapkan untuk **Beranda saja**, **Mode Jam saja**, atau **Keduanya**.
