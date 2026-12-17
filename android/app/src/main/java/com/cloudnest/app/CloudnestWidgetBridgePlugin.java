package com.cloudnest.app;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "CloudnestWidgetBridge")
public class CloudnestWidgetBridgePlugin extends Plugin {
    private static final String OTA_PREFS = "CloudnestOtaPrefs";
    private static final int PERM_REQUEST_CODE = 1904;
    private static final ExecutorService OTA_EXECUTOR = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void syncWidgetData(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(
                CloudnestWidgetHelper.PREFS_NAME,
                Context.MODE_PRIVATE
        );

        SharedPreferences.Editor ed = prefs.edit();
        ed.putString("latestPlace", call.getString("latestPlace", "Cloudnest"));
        ed.putString("latestArea", call.getString("latestArea", ""));
        ed.putString("latestDateTime", call.getString("latestDateTime", ""));
        ed.putString("latestFoods", call.getString("latestFoods", ""));
        ed.putString("pinnedNote", call.getString("pinnedNote", "Our memory nest"));
        ed.putString("houseMood", call.getString("houseMood", "playing"));
        ed.putInt("totalDates", call.getInt("totalDates", 0));
        ed.putInt("totalPhotos", call.getInt("totalPhotos", 0));
        String datesJson = call.getString("datesJson", "[]");
        ed.putString("datesJson", datesJson);
        ed.apply();

        String thumbBase64 = call.getString("thumbBase64");
        if (thumbBase64 != null && !thumbBase64.isEmpty()) {
            try {
                byte[] bytes = Base64.decode(thumbBase64, Base64.DEFAULT);
                File out = new File(ctx.getFilesDir(), "widget_thumb.jpg");
                try (FileOutputStream fos = new FileOutputStream(out)) {
                    fos.write(bytes);
                }
            } catch (Exception ignored) {}
        }

        CloudnestWidgetHelper.updateAllWidgets(ctx);
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    /**
     * Automatically requests camera + gallery/storage permissions so capturing photos
     * and auto-saving to Pictures/Cloudnest works smoothly on all Android versions.
     */
    @PluginMethod
    public void requestAppPermissions(PluginCall call) {
        Activity activity = getActivity();
        Context ctx = getContext();
        if (activity == null) {
            JSObject ret = new JSObject();
            ret.put("requested", false);
            call.resolve(ret);
            return;
        }

        List<String> needed = new ArrayList<>();
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.CAMERA);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_IMAGES)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_MEDIA_IMAGES);
            }
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.POST_NOTIFICATIONS);
            }
        } else {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
            if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.Q &&
                    ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                            != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }
        }

        if (!needed.isEmpty()) {
            ActivityCompat.requestPermissions(
                    activity,
                    needed.toArray(new String[0]),
                    PERM_REQUEST_CODE
            );
        }

        JSObject ret = new JSObject();
        ret.put("requested", !needed.isEmpty());
        ret.put("missingCount", needed.size());
        call.resolve(ret);
    }

    /**
     * Automatically creates the public "Pictures/Cloudnest" album folder on the user's phone
     * and writes the JPEG file there via MediaStore so it appears immediately in their Gallery.
     */
    @PluginMethod
    public void savePhotoToCloudnestFolder(PluginCall call) {
        String fileName = call.getString("fileName", "Cloudnest.jpg");
        String base64Data = call.getString("base64Data", "");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Missing image data");
            return;
        }

        byte[] bytes;
        try {
            bytes = Base64.decode(base64Data, Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Invalid base64 image data");
            return;
        }

        Context ctx = getContext();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = ctx.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, fileName);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                values.put(
                        MediaStore.Images.Media.RELATIVE_PATH,
                        Environment.DIRECTORY_PICTURES + File.separator + "Cloudnest"
                );
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Could not create MediaStore entry");
                    return;
                }
                try (OutputStream os = resolver.openOutputStream(uri)) {
                    if (os == null) {
                        call.reject("Could not open output stream");
                        return;
                    }
                    os.write(bytes);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(uri, values, null, null);

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("folder", "Pictures/Cloudnest");
                ret.put("uri", uri.toString());
                call.resolve(ret);
                return;
            }

            // Legacy Android 7-9 fallback
            File picturesDir = Environment.getExternalStoragePublicDirectory(
                    Environment.DIRECTORY_PICTURES
            );
            File cloudnestDir = new File(picturesDir, "Cloudnest");
            if (!cloudnestDir.exists()) {
                cloudnestDir.mkdirs();
            }
            File target = new File(cloudnestDir, fileName);
            try (FileOutputStream fos = new FileOutputStream(target)) {
                fos.write(bytes);
            }
            MediaScannerConnection.scanFile(
                    ctx,
                    new String[] { target.getAbsolutePath() },
                    new String[] { "image/jpeg" },
                    null
            );

            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("folder", "Pictures/Cloudnest");
            ret.put("path", target.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to save to Pictures/Cloudnest: " + e.getMessage());
        }
    }

    /**
     * Reports current APK versionCode/versionName and active OTA WebView bundle buildId.
     */
    @PluginMethod
    public void getInstalledBundleInfo(PluginCall call) {
        Context ctx = getContext();
        long versionCode = 1;
        String versionName = "1.0";
        try {
            PackageInfo pInfo = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            versionName = pInfo.versionName != null ? pInfo.versionName : "1.0";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                versionCode = pInfo.getLongVersionCode();
            } else {
                @SuppressWarnings("deprecation")
                long legacy = pInfo.versionCode;
                versionCode = legacy;
            }
        } catch (Exception ignored) {}

        SharedPreferences otaPrefs = ctx.getSharedPreferences(OTA_PREFS, Context.MODE_PRIVATE);
        SharedPreferences wvPrefs = ctx.getSharedPreferences(
                com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME,
                Activity.MODE_PRIVATE
        );
        String activePath = wvPrefs.getString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, "");
        String otaBuildId = "";
        if (activePath != null && !activePath.isEmpty() && new File(activePath, "index.html").exists()) {
            otaBuildId = otaPrefs.getString("otaBuildId", "");
        }

        JSObject ret = new JSObject();
        ret.put("nativeVersionCode", versionCode);
        ret.put("nativeVersionName", versionName);
        ret.put("otaBuildId", otaBuildId);
        ret.put("activeServerPath", activePath != null ? activePath : "");
        call.resolve(ret);
    }

    /**
     * Downloads a zipped Vite bundle (from GitHub Releases or CDN), safely extracts it into
     * internal app storage, persists Capacitor's CAP_SERVER_PATH, and hot-reloads the WebView.
     */
    @PluginMethod
    public void applyOtaBundle(PluginCall call) {
        String bundleUrl = call.getString("bundleUrl", "");
        String buildId = call.getString("buildId", "");
        if (bundleUrl == null || !bundleUrl.startsWith("https://")) {
            call.reject("Invalid HTTPS bundleUrl");
            return;
        }
        String safeId = (buildId != null ? buildId : "ota").replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeId.isEmpty()) safeId = "ota_" + System.currentTimeMillis();

        Context ctx = getContext();
        final String finalSafeId = safeId;

        OTA_EXECUTOR.execute(() -> {
            File otaRoot = new File(ctx.getFilesDir(), "cloudnest_ota");
            File stageDir = new File(otaRoot, finalSafeId + "_tmp");
            File targetDir = new File(otaRoot, finalSafeId);
            try {
                if (!otaRoot.exists()) otaRoot.mkdirs();
                deleteRecursively(stageDir);
                stageDir.mkdirs();

                byte[] zipBytes = downloadBytesWithRedirects(bundleUrl, 6);
                extractZipSafely(zipBytes, stageDir);

                File webRoot = resolveWebRoot(stageDir);
                if (webRoot == null || !new File(webRoot, "index.html").exists()) {
                    throw new IllegalStateException("Bundle archive is missing index.html");
                }

                deleteRecursively(targetDir);
                if (!webRoot.renameTo(targetDir)) {
                    throw new IllegalStateException("Could not finalize OTA directory");
                }
                if (!webRoot.equals(stageDir)) {
                    deleteRecursively(stageDir);
                }

                // Prune older OTA bundle folders to keep storage tidy
                File[] children = otaRoot.listFiles();
                if (children != null) {
                    for (File child : children) {
                        if (!child.getName().equals(finalSafeId)) {
                            deleteRecursively(child);
                        }
                    }
                }

                String resolvedPath = targetDir.getAbsolutePath();
                SharedPreferences wvPrefs = ctx.getSharedPreferences(
                        com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME,
                        Activity.MODE_PRIVATE
                );
                wvPrefs.edit()
                        .putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, resolvedPath)
                        .apply();

                SharedPreferences otaPrefs = ctx.getSharedPreferences(OTA_PREFS, Context.MODE_PRIVATE);
                otaPrefs.edit()
                        .putString("otaBuildId", buildId != null ? buildId : finalSafeId)
                        .apply();

                new Handler(Looper.getMainLooper()).post(() -> {
                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("buildId", buildId != null ? buildId : finalSafeId);
                    ret.put("path", resolvedPath);
                    call.resolve(ret);
                    if (getBridge() != null) {
                        getBridge().setServerBasePath(resolvedPath);
                    }
                });
            } catch (Exception e) {
                deleteRecursively(stageDir);
                new Handler(Looper.getMainLooper()).post(() ->
                        call.reject("OTA update failed: " + e.getMessage())
                );
            }
        });
    }

    private static String downloadTextWithRedirects(String rawUrl, int maxHops) throws Exception {
        byte[] bytes = downloadBytesWithRedirects(rawUrl, maxHops);
        return new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
    }

    @PluginMethod
    public void fetchUrlText(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Invalid HTTPS URL");
            return;
        }
        OTA_EXECUTOR.execute(() -> {
            try {
                String body = downloadTextWithRedirects(url, 6);
                new Handler(Looper.getMainLooper()).post(() -> {
                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("body", body);
                    call.resolve(ret);
                });
            } catch (Exception e) {
                new Handler(Looper.getMainLooper()).post(() ->
                        call.reject("Fetch failed: " + e.getMessage())
                );
            }
        });
    }

    private static byte[] downloadBytesWithRedirects(String rawUrl, int maxHops) throws Exception {
        String current = rawUrl;
        for (int hop = 0; hop < maxHops; hop++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "Cloudnest-Android-OTA");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == 307
                    || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) {
                    throw new IllegalStateException("Redirect without Location header");
                }
                current = new URL(new URL(current), loc).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new IllegalStateException("HTTP " + code + " downloading bundle");
            }
            try (InputStream is = new BufferedInputStream(conn.getInputStream());
                 ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[16384];
                int n;
                while ((n = is.read(buf)) != -1) {
                    baos.write(buf, 0, n);
                }
                return baos.toByteArray();
            } finally {
                conn.disconnect();
            }
        }
        throw new IllegalStateException("Too many redirects downloading bundle");
    }

    private static void extractZipSafely(byte[] zipBytes, File destRoot) throws Exception {
        String rootCanonical = destRoot.getCanonicalPath() + File.separator;
        try (ZipInputStream zis = new ZipInputStream(new java.io.ByteArrayInputStream(zipBytes))) {
            ZipEntry entry;
            byte[] buffer = new byte[16384];
            while ((entry = zis.getNextEntry()) != null) {
                File outFile = new File(destRoot, entry.getName());
                String outCanonical = outFile.getCanonicalPath();
                if (!outCanonical.startsWith(rootCanonical) && !outCanonical.equals(destRoot.getCanonicalPath())) {
                    throw new SecurityException("Blocked unsafe ZIP path: " + entry.getName());
                }
                if (entry.isDirectory()) {
                    outFile.mkdirs();
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) parent.mkdirs();
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int len;
                        while ((len = zis.read(buffer)) > 0) {
                            fos.write(buffer, 0, len);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private static File resolveWebRoot(File stageDir) {
        if (new File(stageDir, "index.html").exists()) return stageDir;
        File distSub = new File(stageDir, "dist");
        if (new File(distSub, "index.html").exists()) return distSub;
        File[] list = stageDir.listFiles();
        if (list != null) {
            for (File f : list) {
                if (f.isDirectory() && new File(f, "index.html").exists()) return f;
            }
        }
        return null;
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) {
            for (File c : children) {
                deleteRecursively(c);
            }
        }
        file.delete();
    }
}
