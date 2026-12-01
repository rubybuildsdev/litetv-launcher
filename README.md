# TV Keluarga (`tv-launcher`)

Peluncur (launcher) **Android TV** yang ringan, bersih, dan ramah remote D-pad—dibangun dengan **React 19 + TypeScript + Vite + Tailwind CSS v4** dan dibungkus **Capacitor 8** (`com.ruby.tvlauncher`).

## Fitur Utama

- **Beranda 2-Lapis yang Hidup**:
  - **Layar Utama**: Jam & tanggal real-time dengan subtitle berotasi (cuaca **Garut** live dari `open-meteo.com`, aplikasi terakhir dibuka, hari/minggu ke-N, dan sapaan waktu), tekstur suasana wallpaper sesuai waktu (pagi/siang/sore/malam), parallax wallpaper halus, serta Dock `16:9` dengan glow reaktif dan badge dinamis (`ON AIR` Live TV & indikator terakhir dibuka).
  - **Scroll Bawah**: Geser mulus ke baris **Terakhir Dibuka** (riwayat lokal) dan **YouTube Favorit** (video terbaru dari channel pilihan via RSS publik—tanpa login/API key, cache 30 menit, otomatis sembunyi saat offline).
- **Semua Aplikasi**: Menampilkan seluruh aplikasi terpasang (`LEANBACK_LAUNCHER` & `LAUNCHER`) melalui `TvBridgePlugin` native dengan cache 2 lapis (in-memory + disk WebP `320×180` untuk banner & `144×144` untuk ikon) yang berjalan di background thread agar navigasi tetap mulus.
- **Mode Jam (Screensaver)**: Aktif otomatis setelah 3 menit idle atau manual dari Setelan, memakai font bundled **Figtree** (`11rem`) dan efek kedalaman (*depth occlusion*) pada wallpaper bawaan.
- **Suara Navigasi Native (`SoundPool`)**: Umpan balik suara klik/navigasi rendah-latensi via **Android `SoundPool`** (`res/raw/nav_click.wav`) dengan fallback Web Audio di browser, plus scroll adaptif saat menahan D-pad.
- **Tampilan & Setelan**: Pemilih wallpaper Beranda & Mode Jam (dengan pemuatan thumbnail bertahap agar bebas lag), dropdown **Channel YouTube Beranda**, toggle **Tema Tampilan** (Gelap / Terang yang menyatu), toggle **Suara Navigasi**, pintasan **Mode Jam Sekarang**, dan akses **Setelan Android TV**—seluruh UI dirancang tanpa `backdrop-filter: blur` agar enteng 60fps di Android TV 11.

## Kontrol Remote TV (D-Pad)

- **`←` `↑` `↓` `→`**: Navigasi antar tab, kartu Dock, baris Terakhir Dibuka & YouTube Favorit, grid aplikasi, serta panel Setelan (tahan D-pad otomatis mengaktifkan scroll cepat).
- **`OK` / `Enter`**: Membuka aplikasi atau video YouTube, memilih wallpaper, atau mengganti setelan.
- **Tahan `OK` (`550ms`)**: Mengatur posisi/hapus aplikasi favorit di Dock (`Geser Kiri`, `Geser Kanan`, `Hapus`), atau menyematkan/melepas aplikasi di tab **Aplikasi**.
- **`Back`**: Menutup dropdown/modal/Mode Jam atau kembali ke Beranda.

## Pengembangan & Build

```bash
# Jalankan preview web (termasuk proxy /yt-rss untuk RSS YouTube)
npm run dev

# Cek lint (Oxlint)
npm run lint

# Build web produksi ke dist/
npm run build

# Sinkronkan hasil build & aset native ke proyek Android
npx cap sync android
```

Setelah `npx cap sync android`, buka folder `android/` di **Android Studio** (atau jalankan Gradle wrapper `gradlew assembleRelease`) untuk membuat APK.

## Kustomisasi Cepat

- **Tambah Wallpaper Sendiri**: Taruh file `.svg`, `.png`, `.jpg`, `.jpeg`, atau `.webp` ke folder `src/assets/wallpapers/`—otomatis muncul di Setelan dan dapat diterapkan untuk **Beranda saja**, **Mode Jam saja**, atau **Keduanya**.
- **Atur Daftar Channel YouTube**: Edit daftar preset Channel ID (`UC...`) di `src/youtubeChannels.ts`, lalu aktifkan/matikan channel yang diinginkan langsung dari dropdown **Channel YouTube Beranda** di Setelan.
- **Ganti Suara Navigasi**: Ganti file `android/app/src/main/res/raw/nav_click.wav` dan `src/assets/sfx/nav_click.wav` dengan sampel WAV mono pendek (~0,2 detik).