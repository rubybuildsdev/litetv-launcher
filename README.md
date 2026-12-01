# LiteTV Launcher

Launcher Android TV yang ringan dan ramah remote D-Pad untuk perangkat berspesifikasi rendah (RAM 1 sampai 2 GB) maupun TV modern. Dibangun dengan React 19, TypeScript, Vite, Tailwind CSS v4, dan Capacitor 8, dengan syarat minimal Android 7.0 (API 24).

> **Quick Start:** Download the latest APK from **Releases** (or **Actions → `litetv-launcher-apk`**), sideload it onto your Android TV via **Send Files to TV**, a USB drive, or `adb install -r litetv-launcher.apk`, then press Home and select **LiteTV**. Weather location, YouTube channels, and **Mode Ringan** can all be configured inside **Setelan** without editing code.

## Preview

| Tema gelap | Tema terang |
| :---: | :---: |
| ![Beranda tema gelap](docs/screenshots/home-dark.png) | ![Beranda tema terang](docs/screenshots/home-light.png) |
| Beranda & Dock | Beranda & Dock (terang) |
| ![Terakhir dibuka dan YouTube favorit gelap](docs/screenshots/home-feed-dark.png) | ![Terakhir dibuka dan YouTube favorit terang](docs/screenshots/home-feed-light.png) |
| Terakhir dibuka & YouTube favorit | Terakhir dibuka & YouTube favorit (terang) |
| ![Semua aplikasi dan setelan gelap](docs/screenshots/settings-dark.png) | ![Semua aplikasi dan setelan terang](docs/screenshots/settings-light.png) |
| Semua aplikasi & Setelan | Semua aplikasi & Setelan (terang) |

![Mode jam](docs/screenshots/clock-mode.png)
*Mode jam (screensaver) dengan informasi cuaca dan waktu terbit.*

## Fitur utama

Layar utama menampilkan jam dan tanggal real-time, cuaca otomatis berdasarkan lokasi, wallpaper dengan parallax halus, serta Dock 16:9 berisi pintasan Live TV dan aplikasi favorit. Saat digulir ke bawah, launcher menampilkan baris **Terakhir Dibuka** dan video terbaru dari **YouTube Favorit** lewat RSS publik YouTube tanpa login atau API key (dengan cache 30 menit, dan otomatis tersembunyi saat kosong atau offline).

Untuk daftar aplikasi, modul native (`TvBridgePlugin` dan `AppIconCache`) membaca aplikasi `LEANBACK_LAUNCHER` serta `LAUNCHER` dan menyimpan cache ikon WebP (`320×180` banner dan `144×144` ikon) di memori maupun disk agar scrolling tetap lancar. Di perangkat ber-RAM 2 GB ke bawah, **Mode Ringan** aktif otomatis berdasarkan kapasitas RAM dari `ActivityManager` untuk mematikan animasi berat, parallax, sheen loop, smooth scroll, dan BootSplash.

Tersedia juga Mode Jam (screensaver) yang aktif otomatis setelah 3 menit idle, suara navigasi lewat Android `SoundPool`, tema gelap dan terang terpisah untuk Beranda dan Mode Jam, serta pengaturan langsung dari menu **Setelan** untuk lokasi cuaca dan pencarian channel YouTube.

## Cara pasang di Android TV

### 1. Unduh APK

Ambil file `litetv-launcher.apk` dari tab **Releases** di repo ini. Jika belum ada rilis bertag, unduh dari tab **Actions**, pilih workflow **Build Android TV APK** terbaru, lalu buka bagian **Artifacts → `litetv-launcher-apk`**.

### 2. Install ke TV

Pilih salah satu cara berikut:

1. **Lewat flashdisk atau Send Files to TV (tanpa PC):** pasang aplikasi **Send Files to TV** dan **File Manager** (misalnya Cx File Explorer) di TV, kirim atau salin `litetv-launcher.apk`, lalu buka file tersebut dan izinkan instalasi dari sumber tidak dikenal.
2. **Lewat PC menggunakan ADB:** aktifkan **Opsi Developer** di TV (**Setelan → Preferensi Perangkat → Tentang**, klik **Build** 7 kali), nyalakan **USB/Network Debugging**, catat IP TV dari info Wi-Fi, lalu jalankan:
   ```bash
   adb connect <IP_TV_ANDA>:5555
   adb install -r litetv-launcher.apk
   ```

### 3. Jadikan launcher utama

Pada Android TV standar atau TV Box, tekan tombol **Home** di remote, pilih **LiteTV**, lalu pilih **Selalu**.

Beberapa firmware Google TV atau TV pabrikan mengunci tombol Home ke launcher bawaan. Jika TV selalu kembali ke tampilan lama, Anda bisa menonaktifkan launcher bawaan lewat ADB:

```bash
# Pilih salah satu sesuai paket launcher bawaan TV Anda:
# - com.google.android.tvlauncher (Android TV klasik)
# - com.google.android.apps.tv.launcherx (Google TV)
adb shell pm disable-user --user 0 com.google.android.tvlauncher
```

### 4. Pengaturan awal

Buka **Setelan** lewat ikon gerigi di kanan atas untuk memilih wallpaper, menyalakan atau mematikan **Mode Ringan**, mengatur **Lokasi Cuaca**, dan mencari **Channel YouTube** (misalnya `GadgetIn`, `KompasTV`, atau `Lofi Girl`). Untuk menambah aplikasi ke Dock, klik tombol `+` di ujung Dock atau tahan tombol `OK` selama 0,5 detik pada ikon di tab **Aplikasi**.

## Kontrol remote TV

- `←` `↑` `↓` `→` untuk berpindah antar tab, Dock, baris video, daftar aplikasi, dan panel Setelan.
- `OK` atau `Enter` untuk membuka aplikasi, memutar video, atau mengubah setelan.
- Tahan `OK` (550 ms) pada item Dock untuk menggeser kiri/kanan atau menghapusnya, atau pada tab **Aplikasi** untuk pin/unpin ke Dock.
- `Back` untuk menutup panel, modal, Mode Jam, atau kembali ke Beranda.

## Cara uninstall dan kembali ke launcher bawaan

Jika sebelumnya Anda menonaktifkan launcher bawaan lewat ADB, **aktifkan kembali launcher bawaan terlebih dahulu** sebelum menghapus LiteTV agar TV tidak kehilangan layar utama:

```bash
adb shell pm enable com.google.android.tvlauncher
# atau untuk Google TV:
# adb shell pm enable com.google.android.apps.tv.launcherx
```

Setelah itu, hapus LiteTV Launcher lewat **Setelan → Aplikasi → LiteTV → Uninstall** di TV, atau lewat ADB:

```bash
adb uninstall com.litetv.launcher
```

## Build lokal dan kustomisasi

Prasyarat: Node.js 20+, JDK 21, dan Android SDK.

```bash
npm install
npm run dev          # Preview web beserta proxy /yt-rss & /yt-channel
npm run lint         # Cek lint dengan Oxlint
npm run build        # Build produksi ke dist/
npx cap sync android # Sinkronkan aset web ke proyek Android
```

Untuk membuat APK secara lokal:

```bash
cd android
./gradlew assembleDebug    # APK debug, langsung bisa diinstall ke TV
./gradlew assembleRelease  # APK release (butuh signing keystore)
```

Struktur kode utama:

- `src/App.tsx`: orkestrasi utama layout dan state launcher.
- `src/hooks/`: hook per domain (`useWeather.ts`, `useYouTubeFeed.ts`, `useLauncherApps.ts`, `useSystemPrefs.ts`, `useTvOverlays.ts`) dan navigasi D-Pad (`useTvNavigation.ts`, `tvOverlayKeys.ts`, `tvContentKeys.ts`).
- `src/components/`: komponen UI (`TopNav.tsx`, `Dock.tsx`, `Clock.tsx`, `AppGrid.tsx`, `RecentAppsRow.tsx`, `YouTubeFeedRow.tsx`, `SettingsDrawer.tsx`, `SettingsChannelsView.tsx`, `SettingsWeatherView.tsx`, `FavoritePickerModal.tsx`, `BootSplash.tsx`, `AppIcons.tsx`).
- `src/nativeBridge.ts` & `src/youtubeService.ts`: bridge Capacitor dan layanan RSS/pencarian YouTube.
- `android/app/src/main/java/com/litetv/launcher/`: `MainActivity.java`, `TvBridgePlugin.java`, `AppIconCache.java`, `YouTubeScraper.java`.

Untuk kustomisasi sumber kode: taruh wallpaper baru (`.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`) ke `src/assets/wallpapers/`, atur preset channel bawaan di `YOUTUBE_CHANNEL_PRESETS` pada `src/youtubeChannels.ts`, atau ganti suara klik di `android/app/src/main/res/raw/nav_click.wav` dan `src/assets/sfx/nav_click.wav`. Workflow [build-apk.yml](.github/workflows/build-apk.yml) akan mem-build APK otomatis saat push dan melampirkannya ke GitHub Release saat ada push tag `v*` (tambahkan secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, dan `ANDROID_KEY_PASSWORD` jika ingin APK *release* tertandatangani).
