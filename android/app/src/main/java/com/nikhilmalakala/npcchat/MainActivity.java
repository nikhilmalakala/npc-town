package com.nikhilmalakala.npcchat;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;

/**
 * NPC Chatbot native shell: hosts the offline 2D anime character chat web
 * app from assets, plus a voice bridge (Android TextToSpeech +
 * SpeechRecognizer) exposed to JS as window.AndroidVoice.
 * JS callbacks go through window.__voice.
 */
public class MainActivity extends Activity {
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private static final int FILE_CHOOSER = 42;
    private static final int MIC_PERMISSION = 77;

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String pendingSpeakText = null;
    private float pendingPitch = 1.1f;
    private float pendingRate = 1.0f;
    private String pendingVoice = "";
    private String pendingGender = "neutral";

    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private boolean startListeningAfterPermission = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage: characters/chats/memory
        s.setAllowFileAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new VoiceBridge(), "AndroidVoice");
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.setType("application/json");
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                try {
                    startActivityForResult(Intent.createChooser(intent, "Import character / backup JSON"), FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
            }
        });
        setContentView(webView);
        initTts();
        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl("file:///android_asset/index.html");
        }
    }

    /* ---------------- Text to speech ---------------- */

    private void initTts() {
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (ttsReady) {
                try { tts.setLanguage(Locale.getDefault()); } catch (Exception ignored) {}
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { jsCallback("onSpeakStart", null); }
                    @Override public void onDone(String id) { jsCallback("onSpeakDone", null); }
                    @Override public void onError(String id) { jsCallback("onSpeakDone", null); }
                });
                if (pendingSpeakText != null) {
                    String text = pendingSpeakText;
                    pendingSpeakText = null;
                    speakNow(text, pendingPitch, pendingRate, pendingVoice, pendingGender);
                }
            }
        });
    }

    private void speakNow(final String text, float pitch, float rate, String voiceName, String gender) {
        runOnUiThread(() -> {
            if (tts == null) return;
            if (!ttsReady) {
                pendingSpeakText = text;
                pendingPitch = pitch;
                pendingRate = rate;
                pendingVoice = voiceName;
                pendingGender = gender;
                return;
            }
            try {
                tts.setPitch(pitch);
                tts.setSpeechRate(rate);
                if (Build.VERSION.SDK_INT >= 21) {
                    Voice chosen = pickVoice(voiceName, gender);
                    if (chosen != null) tts.setVoice(chosen);
                }
                Bundle params = new Bundle();
                params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, "npc-reply");
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "npc-reply");
            } catch (Exception e) {
                jsCallback("onSpeakDone", null);
            }
        });
    }

    /** Pick explicit voice, else a gender-matching English voice if the engine has one. */
    private Voice pickVoice(String voiceName, String gender) {
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null) return null;
            if (voiceName != null && !voiceName.isEmpty()) {
                for (Voice v : voices) if (v.getName().equals(voiceName)) return v;
            }
            if (gender == null || gender.equals("neutral")) return null;
            boolean wantFemale = gender.equals("female");
            Voice best = null; int bestScore = -1;
            for (Voice v : voices) {
                String name = v.getName() == null ? "" : v.getName().toLowerCase(Locale.US);
                String feats = "";
                try { if (v.getFeatures() != null) feats = v.getFeatures().toString().toLowerCase(Locale.US); } catch (Exception ignored) {}
                String hay = name + " " + feats;
                boolean female = hay.contains("female") || hay.contains("zira") || hay.contains("heera")
                        || hay.contains("veena") || hay.contains("priya") || hay.contains("kalpana")
                        || hay.contains("-ene-") || hay.contains("-sfg-") || hay.contains("-tpf-")
                        || hay.contains("-afs-") || hay.contains("samantha") || hay.contains("karen");
                boolean male = !female && (hay.contains("male") || hay.contains("david") || hay.contains("daniel")
                        || hay.contains("ravi") || hay.contains("prabhat") || hay.contains("rishi")
                        || hay.contains("-enc-") || hay.contains("-iom-") || hay.contains("-tpc-")
                        || hay.contains("-ahc-") || hay.contains("george") || hay.contains("ryan"));
                if (wantFemale ? !female : !male) continue;
                int score = 0;
                if (v.getLocale() != null) {
                    String tag = v.getLocale().toLanguageTag().toLowerCase(Locale.US);
                    if (tag.startsWith("en-in")) score += 40;
                    else if (tag.startsWith("en")) score += 25;
                }
                if (name.contains("local")) score += 5;
                try { score += Math.max(0, 5 - v.getLatency() / 200); } catch (Exception ignored) {}
                if (score > bestScore) { bestScore = score; best = v; }
            }
            return best;
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------------- Speech recognition ---------------- */

    private boolean hasMicPermission() {
        return Build.VERSION.SDK_INT < 23
                || checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void startListeningNow() {
        runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                jsCallback("onError", "Speech recognition isn't available on this phone (it usually needs Google voice services). You can still type, and voice replies still work.");
                return;
            }
            try {
                if (recognizer == null) {
                    recognizer = SpeechRecognizer.createSpeechRecognizer(this);
                    recognizer.setRecognitionListener(new RecognitionListener() {
                        @Override public void onReadyForSpeech(Bundle p) { jsCallback("onState", "listening"); }
                        @Override public void onBeginningOfSpeech() { jsCallback("onState", "listening"); }
                        @Override public void onRmsChanged(float v) {}
                        @Override public void onBufferReceived(byte[] b) {}
                        @Override public void onEndOfSpeech() {}
                        @Override public void onError(int error) {
                            listening = false;
                            jsCallback("onState", "idle");
                            String msg;
                            switch (error) {
                                case SpeechRecognizer.ERROR_NO_MATCH:
                                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                                    msg = "Didn't catch that — tap the mic and try again.";
                                    break;
                                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                                    msg = "Microphone permission denied — allow it in Android Settings > Apps > NPC Chatbot > Permissions.";
                                    break;
                                case SpeechRecognizer.ERROR_NETWORK:
                                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                                    msg = "Speech recognition needs internet on this phone. Check your connection, or type instead.";
                                    break;
                                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                                    msg = "Mic is busy — wait a second and tap again.";
                                    break;
                                case SpeechRecognizer.ERROR_CLIENT:
                                    msg = null; // user stopped it
                                    break;
                                default:
                                    msg = "Speech recognition error (" + error + ") — try again.";
                            }
                            if (msg != null) jsCallback("onError", msg);
                        }
                        @Override public void onResults(Bundle results) {
                            listening = false;
                            ArrayList<String> matches =
                                    results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                            jsCallback("onResult", matches != null && !matches.isEmpty() ? matches.get(0) : "");
                        }
                        @Override public void onPartialResults(Bundle partial) {
                            ArrayList<String> matches =
                                    partial.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                            if (matches != null && !matches.isEmpty()) jsCallback("onPartial", matches.get(0));
                        }
                        @Override public void onEvent(int type, Bundle params) {}
                    });
                }
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                recognizer.startListening(intent);
                listening = true;
                jsCallback("onState", "listening");
            } catch (Exception e) {
                listening = false;
                jsCallback("onError", "Couldn't start the microphone — try again.");
            }
        });
    }

    private void jsCallback(String method, String arg) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String call = arg == null
                    ? "window.__voice&&window.__voice." + method + "()"
                    : "window.__voice&&window.__voice." + method + "(" + JSONObject.quote(arg) + ")";
            webView.evaluateJavascript(call, null);
        });
    }

    /** JS bridge: window.AndroidVoice */
    public class VoiceBridge {
        @JavascriptInterface
        public void speak(String text, double pitch, double rate, String voiceName) {
            speakNow(text, (float) pitch, (float) rate, voiceName, "neutral");
        }

        @JavascriptInterface
        public void speak(String text, double pitch, double rate, String voiceName, String gender) {
            speakNow(text, (float) pitch, (float) rate, voiceName, gender);
        }

        @JavascriptInterface
        public void stopSpeaking() {
            runOnUiThread(() -> { if (tts != null) tts.stop(); });
        }

        @JavascriptInterface
        public String startListening() {
            if (!hasMicPermission()) {
                startListeningAfterPermission = true;
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 23) {
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_PERMISSION);
                    }
                });
                return "permission";
            }
            startListeningNow();
            return "ok";
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> {
                if (recognizer != null && listening) {
                    try { recognizer.stopListening(); } catch (Exception ignored) {}
                }
                listening = false;
            });
        }

        @JavascriptInterface
        public String getVoices() {
            JSONArray arr = new JSONArray();
            try {
                if (tts != null && ttsReady && Build.VERSION.SDK_INT >= 21) {
                    Set<Voice> voices = tts.getVoices();
                    if (voices != null) {
                        String lang = Locale.getDefault().getLanguage();
                        for (Voice v : voices) {
                            if (v.getLocale() != null && v.getLocale().getLanguage().startsWith(lang)) {
                                arr.put(v.getName());
                            }
                        }
                        if (arr.length() == 0) {
                            for (Voice v : voices) arr.put(v.getName());
                        }
                    }
                }
            } catch (Exception ignored) {}
            return arr.toString();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == MIC_PERMISSION) {
            boolean granted = grantResults.length > 0
                    && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted && startListeningAfterPermission) {
                startListeningNow();
            } else if (!granted) {
                jsCallback("onError", "Microphone permission denied — allow it to talk to your character by voice. Typing still works.");
            }
            startListeningAfterPermission = false;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        // Close the top in-app panel (Quest Log/Bag/feed/dialogue/modal) first.
        webView.evaluateJavascript(
            "window.__npcTownBack ? String(window.__npcTownBack()) : 'false'",
            value -> {
                if (value != null && value.contains("true")) return;
                if (webView.canGoBack()) webView.goBack();
                else MainActivity.super.onBackPressed();
            });
    }

    @Override
    protected void onDestroy() {
        if (recognizer != null) {
            try { recognizer.destroy(); } catch (Exception ignored) {}
        }
        if (tts != null) {
            try { tts.stop(); tts.shutdown(); } catch (Exception ignored) {}
        }
        super.onDestroy();
    }
}
