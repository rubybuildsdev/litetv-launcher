package com.litetv.launcher;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;

class AppIconCache {

    private static final String TAG = "AppIconCache";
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

    private static final class PendingApp {
        final ResolveInfo info;
        final String pkg;
        final String versionKey;
        CachedIconEntry cached;
        Future<CachedIconEntry> future;

        PendingApp(ResolveInfo info, String pkg, String versionKey) {
            this.info = info;
            this.pkg = pkg;
            this.versionKey = versionKey;
        }
    }

    private final Map<String, CachedIconEntry> iconCache = new ConcurrentHashMap<>();
    // Scan daftar aplikasi diserialkan lewat lock ini: pruneStaleCache() menghapus
    // file WebP yang tidak ada di 'activeFiles' hasil scan TERAKHIR, jadi dua scan
    // yang berjalan bersamaan (mis. 'focus' dan 'visibilitychange' terpicu nyaris
    // berbarengan) bisa saling menghapus file cache yang baru saja ditulis scan lain.
    private final Object scanLock = new Object();

    JSArray loadInstalledApps(Context context, ExecutorService iconExecutor) throws Exception {
        synchronized (scanLock) {
            PackageManager pm = context.getPackageManager();
            File cacheDir = ensureIconCacheDir(context);
            Set<String> seen = new HashSet<>();
            Set<String> activeFiles = new HashSet<>();
            List<PendingApp> pending = new ArrayList<>();
            String selfPkg = context.getPackageName();

            Intent leanbackIntent = new Intent(Intent.ACTION_MAIN, null);
            leanbackIntent.addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER);
            collectUniqueApps(pm, pm.queryIntentActivities(leanbackIntent, 0), selfPkg, seen, pending);

            Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
            mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            collectUniqueApps(pm, pm.queryIntentActivities(mainIntent, 0), selfPkg, seen, pending);

            // Parallelize only cache-miss WebP generation across iconExecutor (never bgExecutor or feedExecutor).
            for (PendingApp item : pending) {
                item.cached = findCachedIcon(item.pkg, item.versionKey, cacheDir);
                if (item.cached == null) {
                    if (iconExecutor != null && !iconExecutor.isShutdown()) {
                        try {
                            item.future = iconExecutor.submit(() ->
                                    encodeAndCacheIcon(pm, item.info, item.pkg, item.versionKey, cacheDir));
                        } catch (RejectedExecutionException ignored) {
                            // Fall back to synchronous encoding below.
                        }
                    }
                    if (item.future == null) {
                        item.cached = encodeAndCacheIconSafely(pm, item.info, item.pkg, item.versionKey, cacheDir);
                    }
                }
            }

            JSArray apps = new JSArray();
            for (PendingApp item : pending) {
                CachedIconEntry entry = item.cached;
                if (entry == null && item.future != null) {
                    try {
                        entry = item.future.get();
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        throw e;
                    } catch (ExecutionException | RuntimeException e) {
                        Log.w(TAG, "Gagal memuat ikon untuk " + item.pkg, e);
                        entry = new CachedIconEntry(item.versionKey, "", false);
                    }
                }
                if (entry == null) {
                    entry = new CachedIconEntry(item.versionKey, "", false);
                }
                if (entry.filePath != null && !entry.filePath.isEmpty()) {
                    activeFiles.add(new File(entry.filePath).getName());
                }
                JSObject obj = new JSObject();
                obj.put("name", item.info.loadLabel(pm).toString());
                obj.put("packageName", item.pkg);
                obj.put("iconPath", entry.filePath);
                obj.put("isBanner", entry.isBanner);
                obj.put("versionKey", item.versionKey);
                apps.put(obj);
            }

            pruneStaleCache(cacheDir, seen, activeFiles);
            return apps;
        }
    }

    private CachedIconEntry encodeAndCacheIconSafely(
            PackageManager pm,
            ResolveInfo info,
            String pkg,
            String versionKey,
            File cacheDir
    ) {
        try {
            return encodeAndCacheIcon(pm, info, pkg, versionKey, cacheDir);
        } catch (RuntimeException e) {
            Log.w(TAG, "Gagal memproses ikon untuk " + pkg, e);
            return new CachedIconEntry(versionKey, "", false);
        }
    }

    private void collectUniqueApps(
            PackageManager pm,
            List<ResolveInfo> list,
            String selfPkg,
            Set<String> seen,
            List<PendingApp> out
    ) {
        for (ResolveInfo info : list) {
            String pkg = info.activityInfo.packageName;
            if (pkg.equals(selfPkg) || seen.contains(pkg)) continue;
            seen.add(pkg);
            out.add(new PendingApp(info, pkg, resolveVersionKey(pm, pkg)));
        }
    }

    private File ensureIconCacheDir(Context context) {
        File dir = new File(context.getCacheDir(), ICON_CACHE_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private String sanitizeKey(String value) {
        return value.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String iconCachePrefix(String pkg, String versionKey) {
        return sanitizeKey(pkg) + "_" + sanitizeKey(versionKey) + "_";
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

    private CachedIconEntry findCachedIcon(String pkg, String versionKey, File cacheDir) {
        // 1. Cek in-memory cache (verifikasi versi & file di disk masih ada)
        CachedIconEntry mem = iconCache.get(pkg);
        if (mem != null && versionKey.equals(mem.versionKey)) {
            if (mem.filePath.isEmpty() || new File(mem.filePath).exists()) {
                return mem;
            }
        }

        String prefix = iconCachePrefix(pkg, versionKey);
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

        return null;
    }

    private CachedIconEntry encodeAndCacheIcon(
            PackageManager pm,
            ResolveInfo info,
            String pkg,
            String versionKey,
            File cacheDir
    ) {
        String prefix = iconCachePrefix(pkg, versionKey);
        File bannerFile = new File(cacheDir, prefix + "b2.webp");
        File iconFile = new File(cacheDir, prefix + "i2.webp");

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
        if (drawable == null || targetW <= 0 || targetH <= 0) return false;
        Bitmap source = null;
        Bitmap ownedBitmap = null;
        File tmpFile = new File(outFile.getParentFile(), outFile.getName() + ".tmp");

        try {
            Bitmap targetBitmap;
            if (drawable instanceof BitmapDrawable && ((BitmapDrawable) drawable).getBitmap() != null) {
                source = ((BitmapDrawable) drawable).getBitmap();
                if (source.isRecycled()) {
                    return false;
                }
                if (source.getWidth() == targetW && source.getHeight() == targetH) {
                    targetBitmap = source;
                } else {
                    ownedBitmap = Bitmap.createScaledBitmap(source, targetW, targetH, true);
                    targetBitmap = ownedBitmap;
                }
            } else {
                ownedBitmap = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888);
                Canvas canvas = new Canvas(ownedBitmap);
                drawable.setBounds(0, 0, targetW, targetH);
                drawable.draw(canvas);
                targetBitmap = ownedBitmap;
            }

            Bitmap.CompressFormat format = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? Bitmap.CompressFormat.WEBP_LOSSY
                    : Bitmap.CompressFormat.WEBP;

            try (FileOutputStream fos = new FileOutputStream(tmpFile)) {
                if (!targetBitmap.compress(format, WEBP_QUALITY, fos)) {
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
            if (ownedBitmap != null && ownedBitmap != source) {
                ownedBitmap.recycle();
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
}
