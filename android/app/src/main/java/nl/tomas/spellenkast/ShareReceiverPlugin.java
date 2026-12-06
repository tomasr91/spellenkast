package nl.tomas.spellenkast;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Geeft tekst die via het Android-deelmenu naar Quickplay is gedeeld door aan de app.
 * - getShared(): haalt een gedeelde tekst op die binnenkwam voordat de app klaar was.
 * - event "shared": tekst die binnenkomt terwijl de app al draait.
 * image = true als er een plaatje is gedeeld (de score moet dan zelf getypt worden).
 */
@CapacitorPlugin(name = "ShareReceiver")
public class ShareReceiverPlugin extends Plugin {
    private static String pending = null;
    private static boolean pendingImage = false;
    private static ShareReceiverPlugin instance = null;

    @Override
    public void load() {
        instance = this;
    }

    static void receive(String text, boolean image) {
        if (text == null) text = "";
        if (!image && text.trim().isEmpty()) return;
        pending = text;
        pendingImage = image;
        if (instance != null) {
            JSObject data = new JSObject();
            data.put("text", text);
            data.put("image", image);
            instance.notifyListeners("shared", data, true);
        }
    }

    @PluginMethod
    public void getShared(PluginCall call) {
        JSObject result = new JSObject();
        result.put("text", pending);
        result.put("image", pendingImage);
        pending = null;
        pendingImage = false;
        call.resolve(result);
    }
}
