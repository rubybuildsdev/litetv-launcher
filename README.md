# LiteTV Launcher (`litetv-launcher`)

Peluncur (**Android TV Launcher**) yang ringan, bersih, dan ramah remote D-Pad — dirancang khusus agar tetap responsif di **Android TV low-end (RAM 1–2 GB)** maupun TV spesifikasi tinggi. Dibangun dengan **React 19 + TypeScript + Vite + Tailwind CSS v4** dan **Capacitor 8**.

> **Quick Start (English):** Download the latest `.apk` from **Releases** (or **Actions → `litetv-launcher-apk`**), sideload it to your Android TV via **Send Files to TV**, USB drive, or `adb install -r litetv-launcher.apk`, then press Home and set **LiteTV** as your default launcher. Weather location (IP auto-detect or city list), YouTube channels (search by channel name, `@handle`, or `UC...` ID), and **Mode Ringan** (low-RAM mode) are all configurable inside **Setelan** without editing code.

## Preview

| Tema Gelap | Tema Terang |
| :---: | :---: |
| ![Beranda Tema Gelap](docs/screenshots/home-dark.png) | ![Beranda Tema Terang](docs/screenshots/home-light.png) |
| **Beranda & Dock** | **Beranda & Dock (Terang)** |
| ![Terakhir Dibuka & YouTube Favorit (Gelap)](docs/screenshots/home-feed-dark.png) | ![Terakhir Dibuka & YouTube Favorit (Terang)](docs/screenshots/home-feed-light.png) |
| **Terakhir Dibuka & YouTube Favorit** | **Terakhir Dibuka & YouTube Favorit (Terang)** |
| ![Aplikasi & Setelan (Gelap)](docs/screenshots/settings-dark.png) | ![Aplikasi & Setelan (Terang)](docs/screenshots/settings-light.png) |
| **Semua Aplikasi & Setelan** | **Semua Aplikasi & Setelan (Terang)** |

![Mode Jam (Screensaver)](docs/screenshots/clock-mode.png)
*Mode Jam (Screensaver) dengan efek depth occlusion & info cuaca.*

---

## Fitur Utama

- **Beranda Bersih & Ringan**: Jam & tanggal real-time (mengikuti zona waktu perangkat), cuaca otomatis sesuai lokasi Anda, parallax wallpaper halus, serta Dock `16:9` dengan indikator `ON AIR` Live TV dan aplikasi terakhir dibuka.
- **Scroll Bawah (Lapisan 2)**: Menampilkan baris **Terakhir Dibuka** dan **YouTube Favorit** (via RSS publik YouTube tanpa login/API key, cache 30 menit, otomatis sembunyi saat kosong/offline).
- **Semua Aplikasi**: Mendeteksi app `LEANBACK_LAUNCHER` dan `LAUNCHER` lewat modul native (`TvBridgePlugin` & `AppIconCache`) dengan cache 2 lapis (memori + disk WebP `320×180` banner & `144×144` ikon) di background thread.
- **Mode Ringan Otomatis (TV Low-End)**: Membaca kapasitas RAM asli Android (`ActivityManager`) untuk otomatis mematikan animasi berat, parallax wallpaper, sheen loop, smooth scroll, dan BootSplash pada perangkat RAM ≤ 2 GB (bisa juga diatur manual di Setelan).
- **Mode Jam (Screensaver)**: Aktif otomatis setelah 3 menit idle atau manual dari Setelan, memakai font bundled **Figtree** dan efek *depth occlusion* pada wallpaper bawaan.
- **Suara Navigasi Native (`SoundPool`)**: Respons audio rendah-latensi via Android `SoundPool` dengan fallback Web Audio di browser.
- **Bebas Edit Kode untuk Pengguna TV**:
  - **Lokasi Cuaca**: Deteksi otomatis via IP, pilih dari daftar kota, atau nonaktifkan di **Setelan → Lokasi Cuaca**.
  - **Channel YouTube**: Cari berdasarkan nama channel (mis. `GadgetIn`, `KompasTV`) atau tambah/hapus langsung di **Setelan → Channel YouTube**.
  - **Tema Gelap / Terang & Wallpaper**: Pengaturan terpisah untuk Beranda dan Mode Jam.

---

## Panduan Pasang Langsung di Android TV (Tanpa Coding)

### 1. Unduh APK
1. Buka tab **Releases** di repo GitHub ini dan unduh file `litetv-launcher.apk` *(atau ambil dari tab **Actions → build workflow terbaru → Artifacts `litetv-launcher-apk`**)*.

### 2. Pasang ke Android TV
Pilih salah satu cara paling mudah:
- **Cara A — Lewat Flashdisk / Send Files to TV (tanpa PC)**:
  1. Pasang aplikasi **Send Files to TV** dan **File Manager** (mis. Cx File Explorer / FX) di Android TV dari Play Store.
  2. Kirim `litetv-launcher.apk` dari HP ke TV (atau salin lewat flashdisk USB).
  3. Buka file APK dari File Manager di TV → izinkan **"Sumber tidak dikenal / Unknown sources"** → klik **Install**.
- **Cara B — Lewat PC/Laptop menggunakan ADB**:
  1. Di TV, buka **Setelan → Preferensi Perangkat → Tentang**, klik **Build** 7× untuk mengaktifkan *Opsi Developer*.
  2. Aktifkan **USB Debugging** / **Network Debugging** di *Opsi Developer*, lalu catat IP TV (di info Wi-Fi).
  3. Jalankan di PC:
     ```bash
     adb connect <IP_TV_ANDA>:5555
     adb install -r litetv-launcher.apk
     ```

### 3. Jadikan Launcher Utama (Tombol Home)
- **Pada Android TV standar / TV Box**: Tekan tombol **Home** di remote → pilih **LiteTV** → pilih **Selalu (Always)**.
- **Jika Google TV / Android TV bawaan tetap kembali ke launcher lama**: Beberapa firmware TV mengunci launcher pabrik. Anda bisa menonaktifkannya lewat ADB (bisa dikembalikan kapan saja):
  ```bash
  # Cek paket launcher bawaan (biasanya salah satu di bawah):
  # - com.google.android.tvlauncher (Android TV klasik)
  # - com.google.android.apps.tv.launcherx (Google TV)
  adb shell pm disable-user --user 0 com.google.android.tvlauncher
  ```
  *Untuk mengembalikan launcher bawaan suatu saat:*
  ```bash
  adb shell pm enable com.google.android.tvlauncher
  ```

### 4. Tips Pengaturan Awal di TV
1. Buka **Setelan** (ikon gerigi kanan atas):
   - **Wallpaper**: Pilih wallpaper Beranda dan Mode Jam.
   - **Channel YouTube**: Buka **Channel YouTube**, ketik nama channel yang Anda sukai (contoh: `GadgetIn`, `KompasTV`, `Lofi Girl`) → **Cari** → pilih dari hasil pencarian.
   - **Mode Ringan**: Biarkan **Otomatis** (`Auto (Aktif)` di TV RAM ≤ 2 GB), atau ubah ke **Aktif** jika TV masih terasa berat.
   - **Lokasi Cuaca**: Buka **Lokasi Cuaca**, pilih **Deteksi Otomatis**, pilih kota dari daftar, atau **Matikan Cuaca**.
2. Di layar utama, klik tombol **`+`** di ujung Dock (atau **tahan tombol OK 0,5 detik** di tab Aplikasi) untuk menyematkan aplikasi favorit ke Dock.

---

## Kontrol Remote TV (D-Pad)

- **`←` `↑` `↓` `→`**: Navigasi antar tab, Dock, baris Terakhir Dibuka & YouTube Favorit, grid aplikasi, dan Setelan.
- **`OK` / `Enter`**: Membuka aplikasi atau video YouTube, memilih wallpaper, atau mengubah setelan.
- **Tahan `OK` (`550ms`)**: Mengatur posisi/hapus item Dock (**Geser Kiri**, **Geser Kanan**, **Hapus**), atau pin/unpin di tab **Aplikasi**.
- **`Back`**: Menutup input/dropdown/modal/Mode Jam atau kembali ke Beranda.

---

## Panduan Developer & Build Lokal

**Prasyarat**: Node.js 20+, JDK 21, dan Android SDK (untuk build APK).

```bash
# 1. Install dependensi
npm install

# 2. Preview web di browser (lengkap dengan proxy /yt-rss & /yt-channel)
npm run dev

# 3. Cek lint (Oxlint) & build produksi
npm run lint
npm run build

# 4. Sinkronkan ke proyek Android
npx cap sync android
```

Untuk membuat APK secara lokal:
```bash
cd android
# Build debug APK (langsung bisa diinstall ke TV)
./gradlew assembleDebug

# Atau build release APK (butuh signing keystore)
./gradlew assembleRelease
```

### Struktur Proyek
- `src/App.tsx`: Orchestrator utama launcher dan komposisi state/layout.
- `src/hooks/`: Hook per domain (`useWeather.ts`, `useYouTubeFeed.ts`, `useLauncherApps.ts`, `useSystemPrefs.ts`, `useTvOverlays.ts`) dan navigasi remote D-Pad (`useTvNavigation.ts`, `tvOverlayKeys.ts`, `tvContentKeys.ts`).
- `src/components/`: Komponen UI (`TopNav.tsx`, `Dock.tsx`, `Clock.tsx`, `AppGrid.tsx`, `RecentAppsRow.tsx`, `YouTubeFeedRow.tsx`, `SettingsDrawer.tsx`, `SettingsChannelsView.tsx`, `SettingsWeatherView.tsx`, `FavoritePickerModal.tsx`, `BootSplash.tsx`, `AppIcons.tsx`).
- `src/nativeBridge.ts` & `src/youtubeService.ts`: Bridge Capacitor + cache aplikasi, serta pencarian channel dan feed RSS YouTube.
- `android/app/src/main/java/com/litetv/launcher/`: `MainActivity.java`, `TvBridgePlugin.java`, `AppIconCache.java`, `YouTubeScraper.java`.

### Kustomisasi Sumber Kode
- **Wallpaper**: Taruh file `.svg`, `.png`, `.jpg`, `.jpeg`, atau `.webp` ke `src/assets/wallpapers/` — otomatis muncul di Setelan.
- **Preset Channel Bawaan**: Isi array `YOUTUBE_CHANNEL_PRESETS` di `src/youtubeChannels.ts` (format `UC...`).
- **Suara Navigasi**: Ganti `android/app/src/main/res/raw/nav_click.wav` dan `src/assets/sfx/nav_click.wav`.
- **Rilis Otomatis via GitHub Actions**: Workflow [build-apk.yml](.github/workflows/build-apk.yml) otomatis mem-build APK saat push/tag `v*`. Untuk APK *release* tertandatangani, tambahkan repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, dan `ANDROID_KEY_PASSWORD` (jika kosong, workflow otomatis fallback ke `assembleDebug` yang tetap bisa langsung diinstall).
