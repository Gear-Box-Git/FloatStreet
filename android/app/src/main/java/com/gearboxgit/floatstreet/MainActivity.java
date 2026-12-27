package com.gearboxgit.floatstreet;

import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private boolean pageShown = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        registerPlugin(ShellPlugin.class);
        registerPlugin(NearbyPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        fillScreen();
        if (bridge == null) return; // No WebView on this device. Capacitor shows its own notice.

        // Hold the splash until the page has drawn its own loading screen, which has the same picture.
        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    pageShown = true;
                }

                @Override
                public void onReceivedError(WebView view) {
                    pageShown = true;
                }
            }
        );
        splash.setKeepOnScreenCondition(() -> !pageShown);

        // The game closes its top panel. With nothing to close, step out as the home button would.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    bridge
                        .getWebView()
                        .evaluateJavascript("!!(window.floatStreetBack && window.floatStreetBack())", (handled) -> {
                            if (!"true".equals(handled)) moveTaskToBack(true);
                        });
                }
            }
        );
    }

    /** Edge to edge, bars hidden, a swipe shows them for a moment. Pages lay out inside env(safe-area-inset-*). */
    private void fillScreen() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams at = window.getAttributes();
            at.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(at);
        }
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    /** Dialogs and the keyboard bring the bars back. */
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) fillScreen();
    }

    // Pausing the WebView marks the page hidden, which is what stops the loop and sound and saves the game.
    // Stop, not pause: beside another app in split screen the game is still in view.
    @Override
    public void onStop() {
        if (bridge != null) bridge.getWebView().onPause();
        super.onStop();
    }

    @Override
    public void onStart() {
        super.onStart();
        if (bridge != null) bridge.getWebView().onResume();
    }
}
