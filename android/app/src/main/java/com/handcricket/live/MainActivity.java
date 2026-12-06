package com.handcricket.live;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeSystemPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
