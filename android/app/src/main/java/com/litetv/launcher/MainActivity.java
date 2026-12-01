package com.litetv.launcher;

import android.os.Bundle;
import android.view.KeyEvent;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TvBridgePlugin.class);
        super.onCreate(savedInstanceState);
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
