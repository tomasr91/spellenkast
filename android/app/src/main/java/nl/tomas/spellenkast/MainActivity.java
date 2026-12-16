package nl.tomas.spellenkast;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareReceiverPlugin.class);
        super.onCreate(savedInstanceState);
        // Na herstel door Android (app was op de achtergrond afgesloten) niet de oude deelopdracht opnieuw verwerken
        if (savedInstanceState == null) handleShare(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShare(intent);
    }

    private void handleShare(Intent intent) {
        if (intent == null) return;
        // Geopend vanuit 'recente apps': dat is geen nieuwe deelactie
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String type = intent.getType();
        if (Intent.ACTION_SEND.equals(intent.getAction()) && type != null
                && (type.equals("text/plain") || type.startsWith("image/"))) {
            boolean image = type.startsWith("image/");
            String text = intent.getStringExtra(Intent.EXTRA_TEXT);
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            if (text == null) text = subject;
            else if (subject != null && !text.contains(subject)) text = subject + "\n" + text;
            // Bij een plaatje kan de tekst ontbreken; dan opent het venster leeg
            ShareReceiverPlugin.receive(text == null ? "" : text, image);
            // Niet nog een keer verwerken bij draaien van het scherm e.d.
            intent.setAction(Intent.ACTION_MAIN);
        }
    }
}
