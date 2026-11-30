package com.ruby.tvlauncher;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name = "TvBridge")
public class TvBridgePlugin extends Plugin {

    private static final String ICON_CACHE_DIR = "tv_app_icons";
    private static final int BANNER_WIDTH = 192;
    private static final int BANNER_HEIGHT = 108;
    private static final int ICON_SIZE = 96;
    private static final int WEBP_QUALITY = 82;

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

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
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
        File bannerFile = new File(cacheDir, prefix + "b.webp");
        File iconFile = new File(cacheDir, prefix + "i.webp");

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
}
