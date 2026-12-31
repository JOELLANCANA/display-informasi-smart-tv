package com.joel.displaytv;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.JavascriptInterface;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private volatile boolean modeAdmin = false;

    // Dipanggil halaman web: true saat layar login/panel admin tampil,
    // supaya tombol arah remote tidak mengganggu pengisian formulir.
    public class JembatanTV {
        @JavascriptInterface
        public void setModeAdmin(boolean admin) { modeAdmin = admin; }

        // Versi APK yang benar-benar terpasang, untuk cek update di web.
        @JavascriptInterface
        public String getVersi() {
            try {
                return getPackageManager()
                    .getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) { return ""; }
        }

        // Buka URL unduh APK di browser/pengunduh Android. Android tetap
        // meminta konfirmasi Install sekali (tidak bisa senyap).
        @JavascriptInterface
        public void bukaUrl(String url) {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception e) { /* tidak ada browser: abaikan */ }
        }
    }
    private static final int REQ_FILE = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        sembunyiSystemUI();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        web.addJavascriptInterface(new JembatanTV(), "AndroidTV");
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = params.createIntent();
                try {
                    startActivityForResult(intent, REQ_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        web.requestFocus();
    }

    private void sembunyiSystemUI() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) sembunyiSystemUI();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(
                WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() == KeyEvent.ACTION_DOWN && !modeAdmin) {
            switch (e.getKeyCode()) {
                case KeyEvent.KEYCODE_DPAD_LEFT:
                    web.evaluateJavascript("tampil(indeks-1)", null); return true;
                case KeyEvent.KEYCODE_DPAD_RIGHT:
                    web.evaluateJavascript("tampil(indeks+1)", null); return true;
                case KeyEvent.KEYCODE_DPAD_UP:
                    web.evaluateJavascript("location.hash='admin';setMode(true)", null); return true;
                case KeyEvent.KEYCODE_DPAD_DOWN:
                    web.evaluateJavascript("location.hash='';setMode(false)", null); return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){var a=document.getElementById('admin');var l=document.getElementById('login');" +
            "if((a&&!a.classList.contains('hidden'))||(l&&!l.classList.contains('hidden'))){location.hash='';setMode(false);return 'admin';}" +
            "return 'display';})()",
            value -> { if (value != null && value.contains("display")) finish(); });
    }
}
