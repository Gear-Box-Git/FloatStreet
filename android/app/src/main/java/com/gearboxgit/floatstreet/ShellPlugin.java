package com.gearboxgit.floatstreet;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Hands a save to the player as a file, or an invitation as words. The web side is src/app/platform.ts. */
@CapacitorPlugin(name = "Shell")
public class ShellPlugin extends Plugin {

    /** A type of its own would be unknown everywhere. This one keeps our file ending as it is. */
    private static final String TYPE = "application/octet-stream";

    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent ask = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(TYPE)
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "Float Street.floatstreet"));
        try {
            startActivityForResult(call, ask, "placeChosen");
        } catch (android.content.ActivityNotFoundException e) {
            shareFile(call); // Some small systems have no file picker.
        }
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri place = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        if (place == null) {
            finish(call, false);
            return;
        }
        execute(() -> {
            // "wt" empties the file first, or a longer old copy would leave its tail behind.
            try (OutputStream out = getContext().getContentResolver().openOutputStream(place, "wt")) {
                if (out == null) throw new IOException("nowhere to write");
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                call.reject("The copy couldn’t be written.", e);
                return;
            }
            finish(call, true);
        });
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        try {
            File folder = new File(getContext().getCacheDir(), "shared");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("no folder");
            File[] old = folder.listFiles();
            if (old != null) for (File f : old) f.delete();
            File file = new File(folder, new File(call.getString("name", "Float Street.floatstreet")).getName());
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".files", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType(TYPE).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(null, uri));
            getActivity().startActivity(Intent.createChooser(send, getContext().getString(R.string.share_save)));
            finish(call, true);
        } catch (IOException | RuntimeException e) {
            call.reject("The copy couldn’t be sent.", e);
        }
    }

    /** A few words, such as an invitation, sent whichever way the player likes. */
    @PluginMethod
    public void shareText(PluginCall call) {
        try {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            getActivity().startActivity(Intent.createChooser(send, null));
            finish(call, true);
        } catch (RuntimeException e) {
            call.reject("That couldn’t be sent.", e);
        }
    }

    private static void finish(PluginCall call, boolean done) {
        JSObject out = new JSObject();
        out.put("done", done);
        call.resolve(out);
    }
}
