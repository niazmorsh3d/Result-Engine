package com.nuurcodex.resultengine;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {
    private byte[] pendingSaveBytes = null;
    private String pendingSaveFilename = null;
    private boolean bridgesAttached = false;

    private final ActivityResultLauncher<Intent> createDocumentLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.StartActivityForResult(),
                    result -> {
                        byte[] bytesToWrite = pendingSaveBytes;
                        String chosenName = pendingSaveFilename;
                        pendingSaveBytes = null;
                        pendingSaveFilename = null;

                        if (result.getResultCode() == RESULT_OK
                                && result.getData() != null
                                && result.getData().getData() != null
                                && bytesToWrite != null) {
                            Uri uri = result.getData().getData();
                            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                                if (out != null) {
                                    out.write(bytesToWrite);
                                    out.flush();
                                    String label = chosenName != null ? chosenName : "ফাইল";
                                    Toast.makeText(
                                            this,
                                            "ফাইল সেভ হয়েছে: " + label,
                                            Toast.LENGTH_LONG
                                    ).show();
                                }
                            } catch (Exception e) {
                                Toast.makeText(
                                        this,
                                        "ফাইল সেভ করা যায়নি: " + e.getMessage(),
                                        Toast.LENGTH_LONG
                                ).show();
                            }
                        }
                    }
            );

    @CapacitorPlugin(name = "ResultEngineNative")
    public static class ResultEngineNativePlugin extends Plugin {
        @Override
        public void load() {
            if (getActivity() instanceof MainActivity) {
                ((MainActivity) getActivity()).attachWebViewBridges();
            }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ResultEngineNativePlugin.class);
        super.onCreate(savedInstanceState);
        attachWebViewBridges();
    }

    void attachWebViewBridges() {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null || bridgesAttached) {
            return;
        }
        bridgesAttached = true;

        webView.addJavascriptInterface(new AndroidFileSaveBridge(), "AndroidFileSave");
        webView.addJavascriptInterface(new AndroidPrintBridge(), "AndroidPrint");
        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            if (url != null && url.startsWith("data:")) {
                try {
                    int comma = url.indexOf(',');
                    if (comma > 0) {
                        String meta = url.substring(5, comma);
                        String dataPart = url.substring(comma + 1);
                        byte[] decoded = meta.contains(";base64")
                                ? Base64.decode(dataPart, Base64.DEFAULT)
                                : Uri.decode(dataPart).getBytes(StandardCharsets.UTF_8);
                        String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimetype);
                        String fname = "result_engine_download." + (ext != null ? ext : "dat");
                        String b64 = Base64.encodeToString(decoded, Base64.NO_WRAP);
                        new AndroidFileSaveBridge().saveBase64(b64, fname, mimetype);
                    }
                } catch (Exception ignored) {
                }
            }
        });
    }

    private String jsonResult(boolean ok, String path, boolean pendingPicker, String error) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("ok", ok);
            if (path != null) obj.put("path", path);
            if (pendingPicker) obj.put("pendingPicker", true);
            if (error != null) obj.put("error", error);
            return obj.toString();
        } catch (Exception e) {
            return ok ? "{\"ok\":true}" : "{\"ok\":false}";
        }
    }

    private String sanitizeFilename(String filename) {
        String clean = (filename != null ? filename.trim() : "")
                .replaceAll("[/\\\\?%*:|\"<>]", "_");
        if (clean.isEmpty()) {
            clean = "result_engine_export.dat";
        }
        return clean;
    }

    private String resolveMimeType(String filename, String requestedMime) {
        String lower = filename.toLowerCase();
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".docx")) {
            return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        }
        if (lower.endsWith(".xlsx")) {
            return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        }
        if (lower.endsWith(".csv")) return "text/csv";
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (requestedMime != null && !requestedMime.trim().isEmpty()) {
            return requestedMime.trim();
        }
        return "application/octet-stream";
    }

    private String queryDisplayName(ContentResolver resolver, Uri uri, String fallback) {
        try (Cursor cursor = resolver.query(
                uri,
                new String[]{OpenableColumns.DISPLAY_NAME},
                null,
                null,
                null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String name = cursor.getString(idx);
                    if (name != null && !name.trim().isEmpty()) {
                        return name.trim();
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }

    public class AndroidFileSaveBridge {
        @JavascriptInterface
        public String saveBase64(String base64Data, String filename, String mimeType) {
            String safeName = sanitizeFilename(filename);
            String safeMime = resolveMimeType(safeName, mimeType);

            if (base64Data == null || base64Data.isEmpty()) {
                return jsonResult(false, null, false, "ফাইলের তথ্য খালি");
            }

            String cleanBase64 = base64Data;
            int commaIdx = cleanBase64.indexOf(',');
            if (cleanBase64.startsWith("data:") && commaIdx >= 0) {
                cleanBase64 = cleanBase64.substring(commaIdx + 1);
            }

            byte[] bytes;
            try {
                bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
            } catch (Exception e) {
                return jsonResult(false, null, false, "ফাইল ডিকোড করা যায়নি");
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContentResolver();
                String subDir = Environment.DIRECTORY_DOWNLOADS + "/Result Engine";
                Uri itemUri = null;
                String usedFolder = "Downloads/Result Engine";

                String[] mimeCandidates = new String[]{safeMime, "application/octet-stream"};
                String[] pathCandidates = new String[]{subDir, Environment.DIRECTORY_DOWNLOADS};

                outer:
                for (String relPath : pathCandidates) {
                    for (String mimeTry : mimeCandidates) {
                        try {
                            ContentValues values = new ContentValues();
                            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                            values.put(MediaStore.Downloads.MIME_TYPE, mimeTry);
                            values.put(MediaStore.Downloads.RELATIVE_PATH, relPath);
                            values.put(MediaStore.Downloads.IS_PENDING, 1);
                            itemUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                            if (itemUri != null) {
                                usedFolder = relPath.equals(subDir)
                                        ? "Downloads/Result Engine"
                                        : "Downloads";
                                break outer;
                            }
                        } catch (Exception ignored) {
                            itemUri = null;
                        }
                    }
                }

                if (itemUri != null) {
                    try (OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out == null) {
                            throw new IllegalStateException("OutputStream null");
                        }
                        out.write(bytes);
                        out.flush();

                        ContentValues done = new ContentValues();
                        done.put(MediaStore.Downloads.IS_PENDING, 0);
                        resolver.update(itemUri, done, null, null);

                        String finalName = queryDisplayName(resolver, itemUri, safeName);
                        String savedPath = usedFolder + "/" + finalName;
                        runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "ফাইল সেভ হয়েছে: " + savedPath,
                                Toast.LENGTH_LONG
                        ).show());
                        return jsonResult(true, savedPath, false, null);
                    } catch (Exception e) {
                        try {
                            resolver.delete(itemUri, null, null);
                        } catch (Exception ignored) {
                        }
                    }
                }
            } else {
                if (ContextCompat.checkSelfPermission(
                        MainActivity.this,
                        Manifest.permission.WRITE_EXTERNAL_STORAGE
                ) == PackageManager.PERMISSION_GRANTED) {
                    try {
                        File dlDir = new File(
                                Environment.getExternalStoragePublicDirectory(
                                        Environment.DIRECTORY_DOWNLOADS
                                ),
                                "Result Engine"
                        );
                        if (!dlDir.exists()) {
                            dlDir.mkdirs();
                        }
                        File target = new File(dlDir, safeName);
                        int count = 1;
                        int dot = safeName.lastIndexOf('.');
                        String base = dot > 0 ? safeName.substring(0, dot) : safeName;
                        String ext = dot > 0 ? safeName.substring(dot) : "";
                        while (target.exists()) {
                            target = new File(dlDir, base + " (" + count + ")" + ext);
                            count++;
                        }
                        try (FileOutputStream fos = new FileOutputStream(target)) {
                            fos.write(bytes);
                            fos.flush();
                        }
                        MediaScannerConnection.scanFile(
                                MainActivity.this,
                                new String[]{target.getAbsolutePath()},
                                new String[]{safeMime},
                                null
                        );
                        String savedPath = "Downloads/Result Engine/" + target.getName();
                        runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "ফাইল সেভ হয়েছে: " + savedPath,
                                Toast.LENGTH_LONG
                        ).show());
                        return jsonResult(true, savedPath, false, null);
                    } catch (Exception ignored) {
                    }
                }
            }

            // Fallback: System Save As picker (no storage permission needed on any Android version)
            try {
                pendingSaveBytes = bytes;
                pendingSaveFilename = safeName;
                runOnUiThread(() -> {
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(safeMime);
                    intent.putExtra(Intent.EXTRA_TITLE, safeName);
                    createDocumentLauncher.launch(intent);
                });
                return jsonResult(true, "ফোল্ডার নির্বাচন করুন", true, null);
            } catch (Exception e) {
                return jsonResult(false, null, false, "সেভ করা যায়নি: " + e.getMessage());
            }
        }
    }

    public class AndroidPrintBridge {
        @JavascriptInterface
        public void print(final String jobTitle) {
            print(jobTitle, false);
        }

        @JavascriptInterface
        public void print(final String jobTitle, final boolean landscape) {
            runOnUiThread(() -> {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView == null) return;

                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) {
                    Toast.makeText(
                            MainActivity.this,
                            "এই ডিভাইসে PDF/প্রিন্ট সেবা চালু নেই",
                            Toast.LENGTH_LONG
                    ).show();
                    return;
                }

                String safeTitle = (jobTitle != null && !jobTitle.trim().isEmpty())
                        ? jobTitle.trim().replaceAll("[/\\\\?%*:|\"<>]", "_")
                        : "Result_Engine_Report";

                PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter(safeTitle);
                PrintAttributes.Builder attrBuilder = new PrintAttributes.Builder();
                attrBuilder.setMediaSize(
                        landscape
                                ? PrintAttributes.MediaSize.ISO_A4.asLandscape()
                                : PrintAttributes.MediaSize.ISO_A4.asPortrait()
                );
                attrBuilder.setMinMargins(PrintAttributes.Margins.NO_MARGINS);

                printManager.print(safeTitle, printAdapter, attrBuilder.build());
            });
        }
    }
}
