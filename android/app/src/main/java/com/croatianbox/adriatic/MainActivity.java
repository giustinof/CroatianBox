package com.croatianbox.adriatic;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CroatianBoxNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
