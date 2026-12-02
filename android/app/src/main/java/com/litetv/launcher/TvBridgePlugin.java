package com.litetv.launcher;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.Uri;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "TvBridge")
public class TvBridgePlugin extends Plugin {

    // Semua @PluginMethod di Capacitor dijalankan berurutan di satu HandlerThread
    // bersama ("CapacitorPlugins") yang dipakai SELURUH plugin di aplikasi ini.
    // Kalau getInstalledApps() (decode/encode WebP saat cache miss) atau
    // fetchYouTubeFeed() (I/O jaringan) dijalankan langsung di situ, setiap
    // pemanggilan plugin lain yang menyusul — termasuk launchApp() saat pengguna
    // menekan OK di remote — ikut tertahan di belakang antrean yang sama.
    // bgExecutor memindahkan kerja berat itu ke thread sendiri agar thread
    // plugin Capacitor tetap bebas untuk permintaan lain.
    private static final int ICON_THREADS_DEFAULT = 4;
    private static final int ICON_THREADS_LOW_RAM = 2;
    private static final long LOW_RAM_THRESHOLD_BYTES = 2_300_000_000L;

    private final ExecutorService bgExecutor = newIdleTimeoutPool(3);
    private final ExecutorService feedExecutor = newIdleTimeoutPool(4);
    private final Object iconExecutorLock = new Object();
    private ExecutorService iconExecutor;
    private boolean iconExecutorDestroyed = false;
    private final AppIconCache appIconCache = new AppIconCache();
    private final YouTubeScraper youtubeScraper = new YouTubeScraper();
    private final Object soundLock = new Object();
    private SoundPool soundPool;
    private int navClickSoundId = 0;
    private boolean soundInitAttempted = false;

    private static final class RamStatus {
        final boolean isLowRam;
        final long totalRamMb;

        RamStatus(boolean isLowRam, long totalRamMb) {
            this.isLowRam = isLowRam;
            this.totalRamMb = totalRamMb;
        }
    }

    private static ExecutorService newIdleTimeoutPool(int maxThreads) {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
                maxThreads,
                maxThreads,
                30L,
                TimeUnit.SECONDS,
                new LinkedBlockingQueue<>()
        );
        pool.allowCoreThreadTimeOut(true);
        return pool;
    }

    private static RamStatus readRamStatus(Context ctx) {
        boolean isLowRam = false;
        long totalRamMb = 0;
        if (ctx != null) {
            try {
                ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
                if (am != null) {
                    isLowRam = am.isLowRamDevice();
                    ActivityManager.MemoryInfo memInfo = new ActivityManager.MemoryInfo();
                    am.getMemoryInfo(memInfo);
                    if (memInfo.totalMem > 0) {
                        totalRamMb = memInfo.totalMem / (1024L * 1024L);
                        // Perangkat Android TV RAM 1-2 GB tidak selalu punya flag ro.config.low_ram
                        if (memInfo.totalMem <= LOW_RAM_THRESHOLD_BYTES) {
                            isLowRam = true;
                        }
                    }
                }
            } catch (Exception ignored) {
                // Abaikan jika gagal membaca kapasitas memori perangkat
            }
        }
        return new RamStatus(isLowRam, totalRamMb);
    }

    static boolean isLowRamDevice(Context ctx) {
        return readRamStatus(ctx).isLowRam;
    }

    private ExecutorService getIconExecutor(Context ctx) {
        synchronized (iconExecutorLock) {
            if (iconExecutorDestroyed) {
                return null;
            }
            if (iconExecutor == null) {
                int threads = isLowRamDevice(ctx) ? ICON_THREADS_LOW_RAM : ICON_THREADS_DEFAULT;
                iconExecutor = newIdleTimeoutPool(threads);
            }
            return iconExecutor;
        }
    }

    private void initSoundPoolLocked() {
        Context ctx = getContext();
        if (ctx == null) return;
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            soundPool = new SoundPool.Builder()
                    .setMaxStreams(4)
                    .setAudioAttributes(attrs)
                    .build();
            navClickSoundId = soundPool.load(ctx, R.raw.nav_click, 1);
        } catch (Exception ignored) {
            if (soundPool != null) {
                soundPool.release();
            }
            soundPool = null;
            navClickSoundId = 0;
        }
    }

    @PluginMethod
    public void playNavSfx(PluginCall call) {
        String kind = call.getString("kind", "move");
        float rate = 1.0f;
        float vol = 0.55f;
        if ("select".equals(kind)) {
            rate = 1.16f;
            vol = 0.68f;
        } else if ("back".equals(kind)) {
            rate = 0.84f;
            vol = 0.52f;
        } else if ("chime".equals(kind)) {
            rate = 1.28f;
            vol = 0.65f;
        }
        synchronized (soundLock) {
            if (!soundInitAttempted) {
                soundInitAttempted = true;
                initSoundPoolLocked();
            }
            if (soundPool != null && navClickSoundId != 0) {
                soundPool.play(navClickSoundId, vol, vol, 1, 0, rate);
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        if (requireContext(call) == null) return;
        runOnBg(call, () -> {
            Context ctx = requireContext(call);
            if (ctx == null) return;
            ExecutorService executor = getIconExecutor(ctx);
            if (executor == null) {
                call.reject("Plugin sedang ditutup");
                return;
            }
            try {
                JSArray apps = appIconCache.loadInstalledApps(ctx, executor);
                JSObject ret = new JSObject();
                ret.put("apps", apps);
                call.resolve(ret);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                call.reject("Gagal memuat daftar aplikasi: " + e.getMessage());
            } catch (Exception e) {
                call.reject("Gagal memuat daftar aplikasi: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String pkg = call.getString("packageName");
        if (pkg == null || pkg.isEmpty()) {
            call.reject("packageName kosong");
            return;
        }
        Context ctx = requireContext(call);
        if (ctx == null) return;
        Intent intent = resolveLaunchIntent(ctx.getPackageManager(), pkg);
        if (intent != null) {
            ctx.startActivity(intent);
            call.resolve();
        } else {
            call.reject("Aplikasi tidak ditemukan: " + pkg);
        }
    }

    @PluginMethod
    public void openLiveTv(PluginCall call) {
        Context ctx = requireContext(call);
        if (ctx == null) return;
        Intent intent = new Intent("android.media.tv.action.VIEW_CHANNEL");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            PackageManager pm = ctx.getPackageManager();
            String[] candidates = {
                "com.google.android.tv",
                "com.mediatek.wwtv.tvcenter",
                "com.tcl.tv",
                "com.hisense.tv"
            };
            for (String pkg : candidates) {
                Intent fallback = resolveLaunchIntent(pm, pkg);
                if (fallback != null) {
                    try {
                        ctx.startActivity(fallback);
                        call.resolve();
                        return;
                    } catch (Exception ignored) {
                        // Coba kandidat aplikasi Live TV berikutnya
                    }
                }
            }
            call.reject("Aplikasi Live TV tidak ditemukan");
        }
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context ctx = requireContext(call);
        if (ctx == null) return;
        String target = call.getString("target", "settings");
        try {
            Intent intent;
            if ("wifi".equals(target)) {
                intent = new Intent(Settings.ACTION_WIFI_SETTINGS);
            } else if ("input".equals(target)) {
                intent = new Intent("com.android.tv.action.VIEW_INPUTS");
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    ctx.startActivity(intent);
                    call.resolve();
                    return;
                } catch (Exception ignored) {
                    intent = new Intent(Settings.ACTION_SETTINGS);
                }
            } else {
                intent = new Intent(Settings.ACTION_SETTINGS);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve();
            } catch (Exception ex) {
                call.reject("Gagal membuka pengaturan: " + ex.getMessage());
            }
        }
    }

    @PluginMethod
    public void getDockSignals(PluginCall call) {
        boolean liveTvReady = false;
        int liveTvInputCount = 0;
        Context ctx = getContext();
        if (ctx != null) {
            try {
                TvInputManager tvInputManager =
                        (TvInputManager) ctx.getSystemService(Context.TV_INPUT_SERVICE);
                if (tvInputManager != null) {
                    List<TvInputInfo> inputs = tvInputManager.getTvInputList();
                    if (inputs != null) {
                        liveTvInputCount = inputs.size();
                        liveTvReady = liveTvInputCount > 0;
                    }
                }
            } catch (Exception ignored) {
                liveTvReady = false;
                liveTvInputCount = 0;
            }
        }
        RamStatus ramStatus = readRamStatus(ctx);
        JSObject ret = new JSObject();
        ret.put("liveTvReady", liveTvReady);
        ret.put("liveTvInputCount", liveTvInputCount);
        ret.put("isLowRam", ramStatus.isLowRam);
        ret.put("totalRamMb", ramStatus.totalRamMb);
        call.resolve(ret);
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("URL kosong");
            return;
        }
        Context ctx = requireContext(call);
        if (ctx == null) return;
        try {
            Uri uri = Uri.parse(url);
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (url.contains("youtube.com") || url.contains("youtu.be")) {
                PackageManager pm = ctx.getPackageManager();
                String[] ytPkgs = {
                    "com.google.android.youtube.tv",
                    "com.google.android.youtube"
                };
                for (String ytPkg : ytPkgs) {
                    if (pm.getLeanbackLaunchIntentForPackage(ytPkg) != null
                            || pm.getLaunchIntentForPackage(ytPkg) != null) {
                        intent.setPackage(ytPkg);
                        break;
                    }
                }
            }
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve();
            } catch (Exception ex) {
                call.reject("Gagal membuka URL: " + ex.getMessage());
            }
        }
    }

    @PluginMethod
    public void searchYouTubeChannels(PluginCall call) {
        String raw = call.getString("query", "");
        String trimmed = raw != null ? raw.trim() : "";
        if (trimmed.isEmpty()) {
            call.reject("Ketik nama channel YouTube");
            return;
        }
        runOnBg(call, () -> {
            try {
                JSArray channels = youtubeScraper.searchChannels(trimmed);
                JSObject ret = new JSObject();
                ret.put("channels", channels);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Gagal mencari channel: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void fetchYouTubeFeed(PluginCall call) {
        JSArray idsArr = call.getArray("channelIds");
        int maxPerChannel = call.getInt("maxPerChannel", 4);
        List<String> channelIds = new ArrayList<>();
        if (idsArr != null) {
            for (int i = 0; i < idsArr.length(); i++) {
                String channelId = idsArr.optString(i, "").trim();
                if (!channelId.isEmpty()) channelIds.add(channelId);
            }
        }

        runOnBg(call, () -> {
            try {
                JSArray items = youtubeScraper.fetchFeed(channelIds, maxPerChannel, feedExecutor);
                JSObject ret = new JSObject();
                ret.put("items", items);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Gagal memuat feed YouTube: " + e.getMessage());
            }
        });
    }

    private Context requireContext(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context tidak tersedia");
        }
        return ctx;
    }

    private void runOnBg(PluginCall call, Runnable task) {
        if (bgExecutor.isShutdown()) {
            call.reject("Plugin sedang ditutup");
            return;
        }
        try {
            bgExecutor.execute(task);
        } catch (RejectedExecutionException e) {
            call.reject("Plugin sedang ditutup");
        }
    }

    private Intent resolveLaunchIntent(PackageManager pm, String pkg) {
        Intent intent = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (intent == null) {
            intent = pm.getLaunchIntentForPackage(pkg);
        }
        if (intent != null) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        }
        return intent;
    }

    @Override
    protected void handleOnDestroy() {
        bgExecutor.shutdownNow();
        feedExecutor.shutdownNow();
        synchronized (iconExecutorLock) {
            iconExecutorDestroyed = true;
            if (iconExecutor != null) {
                iconExecutor.shutdownNow();
            }
        }
        synchronized (soundLock) {
            soundInitAttempted = true;
            if (soundPool != null) {
                soundPool.release();
                soundPool = null;
                navClickSoundId = 0;
            }
        }
        super.handleOnDestroy();
    }
}
