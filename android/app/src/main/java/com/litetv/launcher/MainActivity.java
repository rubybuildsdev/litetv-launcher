package com.litetv.launcher;

import android.content.ComponentCallbacks2;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TvBridgePlugin.class);
        super.onCreate(savedInstanceState);
        tuneWebView();
    }

    private void tuneWebView() {
        WebView webView = this.bridge != null ? this.bridge.getWebView() : null;
        if (webView == null) return;

        WebSettings settings = webView.getSettings();
        settings.setGeolocationEnabled(false);
        settings.setDatabaseEnabled(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_BOUND, true);
        }
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW
                && this.bridge != null
                && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.post(() -> {
                if (!isFinishing() && !isDestroyed()) {
                    webView.clearCache(false);
                }
            });
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            int action = event.getAction();
            if (action == KeyEvent.ACTION_DOWN) {
                return true;
            }
            if (action == KeyEvent.ACTION_UP) {
                if (this.bridge != null && this.bridge.getWebView() != null) {
                    this.bridge.getWebView().post(() ->
                        this.bridge.getWebView().evaluateJavascript(
                            "window.dispatchEvent(new Event('tvBackPressed'));", null
                        )
                    );
                }
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }
}
