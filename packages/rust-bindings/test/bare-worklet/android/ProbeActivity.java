package org.concordium.bareprobe;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.view.WindowManager;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

public final class ProbeActivity extends Activity {
    static {
        System.loadLibrary("bare-kit");
        System.loadLibrary("probe-host");
    }

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        // Keep ADB-launched probes in the foreground even when the phone is locked.
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        new Thread(() -> {
            try {
                int status = runProbe(copyAsset("probe.bundle"), copyAsset("initialize.frame"), copyAsset("run.frame"));
                Log.i("ConcordiumBareProbe", "Host exited with status " + status);
            } catch (IOException error) {
                Log.e("ConcordiumBareProbe", "Could not prepare the worklet fixture", error);
            } finally {
                runOnUiThread(this::finish);
            }
        }, "concordium-probe-host").start();
    }

    private String copyAsset(String name) throws IOException {
        File destination = new File(getCodeCacheDir(), name);
        try (InputStream input = getAssets().open(name)) {
            Files.copy(input, destination.toPath(), StandardCopyOption.REPLACE_EXISTING);
        }
        return destination.getAbsolutePath();
    }

    private native int runProbe(String bundle, String initialize, String run);
}
