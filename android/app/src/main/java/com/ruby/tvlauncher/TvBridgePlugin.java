package com.ruby.tvlauncher;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.net.Uri;
import android.provider.Settings;
import android.util.Xml;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import org.xmlpull.v1.XmlPullParser;

@CapacitorPlugin(name = "TvBridge")
public class TvBridgePlugin extends Plugin {

    private static final String ICON_CACHE_DIR = "tv_app_icons";
    private static final int BANNER_WIDTH = 320;
    private static final int BANNER_HEIGHT = 180;
    private static final int ICON_SIZE = 144;
    private static final int WEBP_QUALITY = 92;

    private static final class CachedIconEntry {
        final String versionKey;
        final String filePath;
        final boolean isBanner;

        CachedIconEntry(String versionKey, String filePath, boolean isBanner) {
            this.versionKey = versionKey;
            this.filePath = filePath;
            this.isBanner = isBanner;
        }
    }

    private final Map<String, CachedIconEntry> iconCache = new ConcurrentHashMap<>();

    // Semua @PluginMethod di Capacitor dijalankan berurutan di satu HandlerThread
    // bersama ("CapacitorPlugins") yang dipakai SELURUH plugin di aplikasi ini.
    // Kalau getInstalledApps() (decode/encode WebP saat cache miss) atau
    // fetchYouTubeFeed() (I/O jaringan) dijalankan langsung di situ, setiap
    // pemanggilan plugin lain yang menyusul — termasuk launchApp() saat pengguna
    // menekan OK di remote — ikut tertahan di belakang antrean yang sama.
    // bgExecutor memindahkan kerja berat itu ke thread sendiri agar thread
    // plugin Capacitor tetap bebas untuk permintaan lain.
    private final ExecutorService bgExecutor = Executors.newFixedThreadPool(3);
    // Scan daftar aplikasi diserialkan lewat lock ini: pruneStaleCache() menghapus
    // file WebP yang tidak ada di 'activeFiles' hasil scan TERAKHIR, jadi dua scan
    // yang berjalan bersamaan (mis. 'focus' dan 'visibilitychange' terpicu nyaris
    // berbarengan) bisa saling menghapus file cache yang baru saja ditulis scan lain.
    private final Object scanLock = new Object();
    private SoundPool soundPool;
    private int navClickSoundId = 0;

    @Override
    public void load() {
        super.load();
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            soundPool = new SoundPool.Builder()
                    .setMaxStreams(4)
                    .setAudioAttributes(attrs)
                    .build();
            navClickSoundId = soundPool.load(getContext(), R.raw.nav_click, 1);
        } catch (Exception ignored) {
            soundPool = null;
            navClickSoundId = 0;
        }
    }

    @PluginMethod
    public void playNavSfx(PluginCall call) {
        if (soundPool != null && navClickSoundId != 0) {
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
            soundPool.play(navClickSoundId, vol, vol, 1, 0, rate);
        }
        call.resolve();
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        if (bgExecutor.isShutdown()) {
            call.reject("Plugin sedang ditutup");
            return;
        }
        try {
            bgExecutor.execute(() -> {
            synchronized (scanLock) {
                try {
                    PackageManager pm = getContext().getPackageManager();
                    File cacheDir = ensureIconCacheDir();
                    Set<String> seen = new HashSet<>();
                    Set<String> activeFiles = new HashSet<>();
                    JSArray apps = new JSArray();
                    String selfPkg = getContext().getPackageName();

                    Intent leanbackIntent = new Intent(Intent.ACTION_MAIN, null);
                    leanbackIntent.addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER);
                    collectApps(pm, pm.queryIntentActivities(leanbackIntent, 0), selfPkg, cacheDir, seen, activeFiles, apps);

                    Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
                    mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
                    collectApps(pm, pm.queryIntentActivities(mainIntent, 0), selfPkg, cacheDir, seen, activeFiles, apps);

                    pruneStaleCache(cacheDir, seen, activeFiles);

                    JSObject ret = new JSObject();
                    ret.put("apps", apps);
                    call.resolve(ret);
                } catch (Exception e) {
                    call.reject("Gagal memuat daftar aplikasi: " + e.getMessage());
                }
            }
        });
        } catch (RejectedExecutionException e) {
            call.reject("Plugin sedang ditutup");
        }
    }

    private void collectApps(
            PackageManager pm,
            List<ResolveInfo> list,
            String selfPkg,
            File cacheDir,
            Set<String> seen,
            Set<String> activeFiles,
            JSArray apps
    ) {
        for (ResolveInfo info : list) {
            String pkg = info.activityInfo.packageName;
            if (pkg.equals(selfPkg) || seen.contains(pkg)) continue;
            seen.add(pkg);

            String versionKey = resolveVersionKey(pm, pkg);
            CachedIconEntry entry = resolveCachedIcon(pm, info, pkg, versionKey, cacheDir);

            if (entry.filePath != null && !entry.filePath.isEmpty()) {
                activeFiles.add(new File(entry.filePath).getName());
            }

            JSObject obj = new JSObject();
            obj.put("name", info.loadLabel(pm).toString());
            obj.put("packageName", pkg);
            obj.put("iconPath", entry.filePath);
            obj.put("isBanner", entry.isBanner);
            obj.put("versionKey", versionKey);
            apps.put(obj);
        }
    }

    private File ensureIconCacheDir() {
        File dir = new File(getContext().getCacheDir(), ICON_CACHE_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private String sanitizeKey(String value) {
        return value.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    @SuppressWarnings("deprecation")
    private String resolveVersionKey(PackageManager pm, String pkg) {
        try {
            PackageInfo pkgInfo = pm.getPackageInfo(pkg, 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? pkgInfo.getLongVersionCode()
                    : pkgInfo.versionCode;
            return pkgInfo.lastUpdateTime + "_" + versionCode;
        } catch (Exception e) {
            return "0_0";
        }
    }

    private CachedIconEntry resolveCachedIcon(
            PackageManager pm,
            ResolveInfo info,
            String pkg,
            String versionKey,
            File cacheDir
    ) {
        // 1. Cek in-memory cache (verifikasi versi & file di disk masih ada)
        CachedIconEntry mem = iconCache.get(pkg);
        if (mem != null && versionKey.equals(mem.versionKey)) {
            if (mem.filePath.isEmpty() || new File(mem.filePath).exists()) {
                return mem;
            }
        }

        String prefix = sanitizeKey(pkg) + "_" + sanitizeKey(versionKey) + "_";
        File bannerFile = new File(cacheDir, prefix + "b2.webp");
        File iconFile = new File(cacheDir, prefix + "i2.webp");

        // 2. Cek disk cache dari sesi sebelumnya (tanpa decode/compress ulang)
        if (bannerFile.exists() && bannerFile.length() > 0) {
            CachedIconEntry disk = new CachedIconEntry(versionKey, bannerFile.getAbsolutePath(), true);
            iconCache.put(pkg, disk);
            return disk;
        }
        if (iconFile.exists() && iconFile.length() > 0) {
            CachedIconEntry disk = new CachedIconEntry(versionKey, iconFile.getAbsolutePath(), false);
            iconCache.put(pkg, disk);
            return disk;
        }

        // 3. Cache miss (app baru atau versi berubah): decode, scale, dan simpan WebP ke disk
        Drawable banner = info.activityInfo.loadBanner(pm);
        if (banner == null && info.activityInfo.applicationInfo != null) {
            banner = pm.getApplicationBanner(info.activityInfo.applicationInfo);
        }

        boolean hasBanner = banner != null;
        File targetFile = hasBanner ? bannerFile : iconFile;
        Drawable sourceDrawable = hasBanner ? banner : info.loadIcon(pm);
        int targetW = hasBanner ? BANNER_WIDTH : ICON_SIZE;
        int targetH = hasBanner ? BANNER_HEIGHT : ICON_SIZE;

        boolean saved = writeDrawableToWebpFile(sourceDrawable, targetW, targetH, targetFile);
        String resolvedPath = saved ? targetFile.getAbsolutePath() : "";

        CachedIconEntry fresh = new CachedIconEntry(versionKey, resolvedPath, hasBanner && saved);
        iconCache.put(pkg, fresh);
        return fresh;
    }

    @SuppressWarnings("deprecation")
    private boolean writeDrawableToWebpFile(Drawable drawable, int targetW, int targetH, File outFile) {
        if (drawable == null) return false;
        Bitmap source = null;
        Bitmap scaled = null;
        boolean createdSource = false;
        File tmpFile = new File(outFile.getParentFile(), outFile.getName() + ".tmp");

        try {
            if (drawable instanceof BitmapDrawable && ((BitmapDrawable) drawable).getBitmap() != null) {
                source = ((BitmapDrawable) drawable).getBitmap();
            } else {
                int w = Math.max(drawable.getIntrinsicWidth(), targetW);
                int h = Math.max(drawable.getIntrinsicHeight(), targetH);
                source = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                createdSource = true;
                Canvas canvas = new Canvas(source);
                drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
                drawable.draw(canvas);
            }

            scaled = Bitmap.createScaledBitmap(source, targetW, targetH, true);
            Bitmap.CompressFormat format = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? Bitmap.CompressFormat.WEBP_LOSSY
                    : Bitmap.CompressFormat.WEBP;

            try (FileOutputStream fos = new FileOutputStream(tmpFile)) {
                if (!scaled.compress(format, WEBP_QUALITY, fos)) {
                    tmpFile.delete();
                    return false;
                }
            }

            if (outFile.exists()) {
                outFile.delete();
            }
            if (!tmpFile.renameTo(outFile)) {
                tmpFile.delete();
                return false;
            }
            return true;
        } catch (Exception e) {
            tmpFile.delete();
            return false;
        } finally {
            if (scaled != null && scaled != source) {
                scaled.recycle();
            }
            if (createdSource && source != null) {
                source.recycle();
            }
        }
    }

    private void pruneStaleCache(File cacheDir, Set<String> installedPkgs, Set<String> activeFiles) {
        // Bersihkan entri in-memory untuk aplikasi yang sudah di-uninstall
        iconCache.keySet().retainAll(installedPkgs);

        // Bersihkan file WebP lama (versi sebelumnya atau aplikasi yang sudah dihapus)
        File[] files = cacheDir.listFiles();
        if (files == null) return;
        for (File file : files) {
            if (!activeFiles.contains(file.getName())) {
                file.delete();
            }
        }
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String pkg = call.getString("packageName");
        if (pkg == null || pkg.isEmpty()) {
            call.reject("packageName kosong");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        Intent intent = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (intent == null) {
            intent = pm.getLaunchIntentForPackage(pkg);
        }
        if (intent != null) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } else {
            call.reject("Aplikasi tidak ditemukan: " + pkg);
        }
    }

    @PluginMethod
    public void openLiveTv(PluginCall call) {
        Intent intent = new Intent("android.media.tv.action.VIEW_CHANNEL");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            PackageManager pm = getContext().getPackageManager();
            String[] candidates = {
                "com.google.android.tv",
                "com.mediatek.wwtv.tvcenter",
                "com.tcl.tv",
                "com.hisense.tv"
            };
            for (String pkg : candidates) {
                Intent fallback = pm.getLeanbackLaunchIntentForPackage(pkg);
                if (fallback == null) fallback = pm.getLaunchIntentForPackage(pkg);
                if (fallback != null) {
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(fallback);
                    call.resolve();
                    return;
                }
            }
            call.reject("Aplikasi Live TV tidak ditemukan");
        }
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String target = call.getString("target", "settings");
        try {
            Intent intent;
            if ("wifi".equals(target)) {
                intent = new Intent(Settings.ACTION_WIFI_SETTINGS);
            } else if ("input".equals(target)) {
                intent = new Intent("com.android.tv.action.VIEW_INPUTS");
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    getContext().startActivity(intent);
                    call.resolve();
                    return;
                } catch (Exception ignored) {
                    intent = new Intent(Settings.ACTION_SETTINGS);
                }
            } else {
                intent = new Intent(Settings.ACTION_SETTINGS);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            Intent fallback = new Intent(Settings.ACTION_SETTINGS);
            fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(fallback);
            call.resolve();
        }
    }

    @PluginMethod
    public void getDockSignals(PluginCall call) {
        boolean liveTvReady = false;
        int liveTvInputCount = 0;
        try {
            TvInputManager tvInputManager =
                    (TvInputManager) getContext().getSystemService(Context.TV_INPUT_SERVICE);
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
        JSObject ret = new JSObject();
        ret.put("liveTvReady", liveTvReady);
        ret.put("liveTvInputCount", liveTvInputCount);
        call.resolve(ret);
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("URL kosong");
            return;
        }
        try {
            Uri uri = Uri.parse(url);
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (url.contains("youtube.com") || url.contains("youtu.be")) {
                PackageManager pm = getContext().getPackageManager();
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
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                call.resolve();
            } catch (Exception ex) {
                call.reject("Gagal membuka URL: " + ex.getMessage());
            }
        }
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

        if (bgExecutor.isShutdown()) {
            call.reject("Plugin sedang ditutup");
            return;
        }
        try {
            bgExecutor.execute(() -> {
            try {
                List<JSObject> collected = fetchChannelsInParallel(channelIds, maxPerChannel);

                Collections.sort(collected, (a, b) -> {
                    String pa = a.getString("published", "");
                    String pb = b.getString("published", "");
                    return pb.compareTo(pa);
                });

                JSArray items = new JSArray();
                int limit = Math.min(collected.size(), 16);
                for (int i = 0; i < limit; i++) {
                    items.put(collected.get(i));
                }

                JSObject ret = new JSObject();
                ret.put("items", items);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Gagal memuat feed YouTube: " + e.getMessage());
            }
        });
        } catch (RejectedExecutionException e) {
            call.reject("Plugin sedang ditutup");
        }
    }

    // Setiap channel diambil lewat koneksi HTTP tersendiri (connect 4.5s + read 5.5s),
    // jadi kalau dijalankan berurutan, N channel bisa menahan thread sampai N*10 detik.
    // Di sini seluruh channel diambil PARALEL lewat executor terpisah (bukan bgExecutor,
    // supaya tidak berebut slot dengan scan aplikasi), dengan batas waktu total agar
    // pemanggilan plugin ini tetap selesai dalam waktu yang wajar meski satu channel lambat.
    private List<JSObject> fetchChannelsInParallel(List<String> channelIds, int maxPerChannel) {
        List<JSObject> collected = new ArrayList<>();
        if (channelIds.isEmpty()) return collected;

        ExecutorService feedExecutor = Executors.newFixedThreadPool(Math.min(channelIds.size(), 6));
        try {
            List<Callable<List<JSObject>>> tasks = new ArrayList<>();
            for (String channelId : channelIds) {
                tasks.add(() -> fetchSingleChannelRss(channelId, maxPerChannel));
            }

            List<Future<List<JSObject>>> futures = feedExecutor.invokeAll(tasks, 9, TimeUnit.SECONDS);
            for (Future<List<JSObject>> future : futures) {
                try {
                    if (future.isDone() && !future.isCancelled()) {
                        collected.addAll(future.get());
                    }
                } catch (Exception ignored) {
                    // Channel ini gagal/timeout; lanjutkan dengan hasil channel lain
                }
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            feedExecutor.shutdownNow();
        }
        return collected;
    }

    private List<JSObject> fetchSingleChannelRss(String channelId, int maxItems) {
        List<JSObject> results = new ArrayList<>();
        HttpURLConnection conn = null;
        try {
            URL url = new URL("https://www.youtube.com/feeds/videos.xml?channel_id=" + Uri.encode(channelId));
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(4500);
            conn.setReadTimeout(5500);
            conn.setRequestProperty("User-Agent", "TVKeluarga/1.0 (Android TV)");

            if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) {
                return results;
            }

            try (InputStream is = conn.getInputStream()) {
                XmlPullParser parser = Xml.newPullParser();
                parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false);
                parser.setInput(is, "UTF-8");

                boolean inEntry = false;
                boolean inAuthor = false;
                String currentTag = "";
                String videoId = "";
                String title = "";
                String published = "";
                String channelName = "";

                int eventType = parser.getEventType();
                while (eventType != XmlPullParser.END_DOCUMENT && results.size() < maxItems) {
                    if (eventType == XmlPullParser.START_TAG) {
                        currentTag = parser.getName();
                        if ("entry".equals(currentTag)) {
                            inEntry = true;
                            inAuthor = false;
                            videoId = "";
                            title = "";
                            published = "";
                            channelName = "";
                        } else if (inEntry && "author".equals(currentTag)) {
                            inAuthor = true;
                        }
                    } else if (eventType == XmlPullParser.TEXT && inEntry) {
                        String text = parser.getText();
                        if (text != null) {
                            if ("yt:videoId".equals(currentTag) || "videoId".equals(currentTag)) {
                                videoId += text;
                            } else if ("title".equals(currentTag) && !inAuthor) {
                                title += text;
                            } else if ("published".equals(currentTag)) {
                                published += text;
                            } else if ("name".equals(currentTag) && inAuthor) {
                                channelName += text;
                            }
                        }
                    } else if (eventType == XmlPullParser.END_TAG) {
                        String endTag = parser.getName();
                        if ("author".equals(endTag)) {
                            inAuthor = false;
                        } else if ("entry".equals(endTag) && inEntry) {
                            String vid = videoId.trim();
                            String ttl = title.trim();
                            String pub = published.trim();
                            String ch = channelName.trim().isEmpty() ? "YouTube" : channelName.trim();
                            if (!vid.isEmpty() && !ttl.isEmpty()) {
                                JSObject obj = new JSObject();
                                obj.put("id", channelId + ":" + vid);
                                obj.put("videoId", vid);
                                obj.put("title", ttl);
                                obj.put("channelName", ch);
                                obj.put("channelId", channelId);
                                obj.put("thumbnail", "https://i.ytimg.com/vi/" + vid + "/mqdefault.jpg");
                                obj.put("published", pub);
                                obj.put("url", "https://www.youtube.com/watch?v=" + vid);
                                results.add(obj);
                            }
                            inEntry = false;
                        }
                        currentTag = "";
                    }
                    eventType = parser.next();
                }
            }
        } catch (Exception ignored) {
            // Abaikan error jaringan/timeout agar tidak memblokir channel lain
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
        return results;
    }

    @Override
    protected void handleOnDestroy() {
        bgExecutor.shutdownNow();
        if (soundPool != null) {
            soundPool.release();
            soundPool = null;
        }
        super.handleOnDestroy();
    }
}
