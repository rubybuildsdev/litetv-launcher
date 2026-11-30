package com.ruby.tvlauncher;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.provider.Settings;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@CapacitorPlugin(name = "TvBridge")
public class TvBridgePlugin extends Plugin {

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Set<String> seen = new HashSet<>();
        JSArray apps = new JSArray();
        String selfPkg = getContext().getPackageName();

        Intent leanbackIntent = new Intent(Intent.ACTION_MAIN, null);
        leanbackIntent.addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER);
        collectApps(pm, pm.queryIntentActivities(leanbackIntent, 0), selfPkg, seen, apps);

        Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
        mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        collectApps(pm, pm.queryIntentActivities(mainIntent, 0), selfPkg, seen, apps);

        JSObject ret = new JSObject();
        ret.put("apps", apps);
        call.resolve(ret);
    }

    private void collectApps(
            PackageManager pm,
            List<ResolveInfo> list,
            String selfPkg,
            Set<String> seen,
            JSArray apps
    ) {
        for (ResolveInfo info : list) {
            String pkg = info.activityInfo.packageName;
            if (pkg.equals(selfPkg) || seen.contains(pkg)) continue;
            seen.add(pkg);

            Drawable banner = info.activityInfo.loadBanner(pm);
            if (banner == null && info.activityInfo.applicationInfo != null) {
                banner = pm.getApplicationBanner(info.activityInfo.applicationInfo);
            }

            boolean hasBanner = banner != null;
            String encodedImage = hasBanner
                    ? drawableToBase64(banner, 192, 108)
                    : drawableToBase64(info.loadIcon(pm), 96, 96);

            JSObject obj = new JSObject();
            obj.put("name", info.loadLabel(pm).toString());
            obj.put("packageName", pkg);
            obj.put("icon", encodedImage);
            obj.put("isBanner", hasBanner);
            apps.put(obj);
        }
    }

    private String drawableToBase64(Drawable drawable, int targetW, int targetH) {
        if (drawable == null) return "";
        try {
            Bitmap source;
            boolean createdSource = false;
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

            Bitmap scaled = Bitmap.createScaledBitmap(source, targetW, targetH, true);
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            scaled.compress(Bitmap.CompressFormat.WEBP, 82, baos);

            if (scaled != source) {
                scaled.recycle();
            }
            if (createdSource) {
                source.recycle();
            }

            return "data:image/webp;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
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
