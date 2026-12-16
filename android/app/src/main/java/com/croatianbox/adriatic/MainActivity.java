package com.croatianbox.adriatic;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CroatianBoxNativePlugin.class);
        super.onCreate(savedInstanceState);

        // Ensure Android 15 / Xiaomi HyperOS edge-to-edge never overlaps top status bar / Dynamic Island or bottom gesture bar
        applySystemBarSafePadding(false);
    }

    public void applySystemBarSafePadding(boolean darkMode) {
        runOnUiThread(() -> {
            int bgColor = Color.parseColor(darkMode ? "#0B132B" : "#F4F8FB");
            getWindow().getDecorView().setBackgroundColor(bgColor);

            View rootContent = findViewById(android.R.id.content);
            if (rootContent != null) {
                rootContent.setBackgroundColor(bgColor);
                ViewCompat.setOnApplyWindowInsetsListener(rootContent, (view, windowInsets) -> {
                    Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() |
                        WindowInsetsCompat.Type.displayCutout() |
                        WindowInsetsCompat.Type.ime()
                    );
                    view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                    return WindowInsetsCompat.CONSUMED;
                });
                ViewCompat.requestApplyInsets(rootContent);
            }

            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(!darkMode);
                controller.setAppearanceLightNavigationBars(!darkMode);
            }
        });
    }
}
