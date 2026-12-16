package com.croatianbox.adriatic;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Binder;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Foreground MediaPlayback Service powering:
 * 1. Native Android Croatian (hr-HR) & Italian (it-IT) Text-to-Speech (works with screen OFF!)
 * 2. Real Spotify-Style MediaSessionCompat + MediaStyle Notification ->
 *    Activates Xiaomi 17T Pro HyperOS Dynamic Island (collapsed waveform pill + expanded card) & Lockscreen Podcast Player!
 */
public class CroatianBoxMediaService extends Service implements TextToSpeech.OnInitListener {

    public static final String CHANNEL_MEDIA_ID = "croatianbox_media_playback_v2";
    public static final int MEDIA_NOTIFICATION_ID = 8801;

    public static final String ACTION_MEDIA_PLAY = "com.croatianbox.adriatic.ACTION_PLAY";
    public static final String ACTION_MEDIA_PAUSE = "com.croatianbox.adriatic.ACTION_PAUSE";
    public static final String ACTION_MEDIA_PREV = "com.croatianbox.adriatic.ACTION_PREV";
    public static final String ACTION_MEDIA_NEXT = "com.croatianbox.adriatic.ACTION_NEXT";
    public static final String ACTION_MEDIA_STOP = "com.croatianbox.adriatic.ACTION_STOP";

    public interface UtteranceDoneCallback {
        void onDone(String utteranceId);
    }

    public interface MediaControlListener {
        void onMediaAction(String action, long seekPosMs);
    }

    private final IBinder binder = new LocalBinder();
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private Runnable pendingFirstSpeak = null;
    private final Map<String, UtteranceDoneCallback> callbacks = new ConcurrentHashMap<>();

    private MediaSessionCompat mediaSession;
    private MediaControlListener controlListener;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;

    // Continuous micro-carrier AudioTrack so HyperOS keeps the Dynamic Island waveform active between TTS phrases
    private AudioTrack carrierTrack;
    private Thread carrierThread;
    private volatile boolean carrierRunning = false;

    private String currentTitle = "CroatianBox Podcast";
    private String currentArtist = "Dubro Coach · Croato + Italiano";
    private String currentMood = "sunglasses";
    private long currentPosMs = 0L;
    private long currentDurationMs = 240000L;
    private boolean currentIsPlaying = false;

    public class LocalBinder extends Binder {
        public CroatianBoxMediaService getService() {
            return CroatianBoxMediaService.this;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createMediaChannel();
        initTts();
        initMediaSession();
    }

    private void createMediaChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_MEDIA_ID,
                "CroatianBox Podcast & Dynamic Island",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Player Podcast stile Spotify su Schermata di Blocco e Dynamic Island HyperOS");
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void initTts() {
        tts = new TextToSpeech(getApplicationContext(), this);
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            ttsReady = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                tts.setAudioAttributes(attrs);
            }
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {}

                @Override
                public void onDone(String utteranceId) {
                    finishCallback(utteranceId);
                }

                @Override
                public void onError(String utteranceId) {
                    finishCallback(utteranceId);
                }

                @Override
                public void onStop(String utteranceId, boolean interrupted) {
                    finishCallback(utteranceId);
                }
            });

            if (pendingFirstSpeak != null) {
                Runnable r = pendingFirstSpeak;
                pendingFirstSpeak = null;
                r.run();
            }
        }
    }

    private void finishCallback(String id) {
        if (id == null) return;
        UtteranceDoneCallback cb = callbacks.remove(id);
        if (cb != null) {
            cb.onDone(id);
        }
    }

    public void setMediaControlListener(MediaControlListener listener) {
        this.controlListener = listener;
    }

    private void initMediaSession() {
        mediaSession = new MediaSessionCompat(this, "CroatianBoxPodcastSession");
        mediaSession.setFlags(
            MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS |
            MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
        );
        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                dispatchControl("play", -1L);
            }

            @Override
            public void onPause() {
                dispatchControl("pause", -1L);
            }

            @Override
            public void onSkipToPrevious() {
                dispatchControl("rewind10", -1L);
            }

            @Override
            public void onSkipToNext() {
                dispatchControl("next", -1L);
            }

            @Override
            public void onRewind() {
                dispatchControl("rewind10", -1L);
            }

            @Override
            public void onFastForward() {
                dispatchControl("forward10", -1L);
            }

            @Override
            public void onSeekTo(long pos) {
                currentPosMs = pos;
                updateMediaSessionAndNotification(currentTitle, currentArtist, currentPosMs, currentDurationMs, currentIsPlaying, currentMood);
                dispatchControl("seek", pos);
            }

            @Override
            public void onStop() {
                dispatchControl("stop", -1L);
                stopMediaSessionForeground();
            }
        });
    }

    private void dispatchControl(String action, long seekPosMs) {
        if (controlListener != null) {
            controlListener.onMediaAction(action, seekPosMs);
        }
    }

    private void requestMediaAudioFocus() {
        if (audioManager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (focusRequest == null) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(attrs)
                    .setAcceptsDelayedFocusGain(true)
                    .setOnAudioFocusChangeListener(focusChange -> {})
                    .build();
            }
            audioManager.requestAudioFocus(focusRequest);
        } else {
            audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }
    }

    private synchronized void startCarrierAudio() {
        if (carrierRunning) return;
        carrierRunning = true;
        carrierThread = new Thread(() -> {
            int sampleRate = 16000;
            int minBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            );
            int bufSize = Math.max(minBuf, 4096);
            try {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
                AudioFormat format = new AudioFormat.Builder()
                    .setSampleRate(sampleRate)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build();
                carrierTrack = new AudioTrack(attrs, format, bufSize, AudioTrack.MODE_STREAM, AudioManager.AUDIO_SESSION_ID_GENERATE);
                short[] pcm = new short[1024];
                for (int i = 0; i < pcm.length; i++) {
                    pcm[i] = (short) ((i % 2 == 0) ? 1 : -1);
                }
                carrierTrack.play();
                while (carrierRunning) {
                    carrierTrack.write(pcm, 0, pcm.length);
                }
            } catch (Exception ignored) {
            } finally {
                if (carrierTrack != null) {
                    try {
                        carrierTrack.stop();
                        carrierTrack.release();
                    } catch (Exception ignored) {}
                    carrierTrack = null;
                }
            }
        }, "CroatianBoxDynamicIslandCarrier");
        carrierThread.start();
    }

    private synchronized void stopCarrierAudio() {
        carrierRunning = false;
        if (carrierThread != null) {
            carrierThread.interrupt();
            carrierThread = null;
        }
    }

    public void speak(String utteranceId, String text, String langTag, float rate, UtteranceDoneCallback cb) {
        if (text == null || text.trim().isEmpty()) {
            if (cb != null) cb.onDone(utteranceId);
            return;
        }
        Runnable task = () -> {
            if (tts == null) {
                if (cb != null) cb.onDone(utteranceId);
                return;
            }
            requestMediaAudioFocus();
            configureTtsLocale(langTag);
            tts.setSpeechRate(Math.max(0.60f, Math.min(1.45f, rate)));
            if (cb != null) {
                callbacks.put(utteranceId, cb);
            }
            Bundle params = new Bundle();
            params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
            int res = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
            if (res == TextToSpeech.ERROR) {
                finishCallback(utteranceId);
            }
        };

        if (!ttsReady) {
            pendingFirstSpeak = task;
        } else {
            task.run();
        }
    }

    public void stopSpeakingOnly() {
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {}
        }
        for (String id : callbacks.keySet()) {
            finishCallback(id);
        }
    }

    private void configureTtsLocale(String langTag) {
        if (tts == null) return;
        if (langTag != null && langTag.toLowerCase().startsWith("it")) {
            tts.setLanguage(Locale.ITALY);
            return;
        }
        Locale[] candidates = new Locale[] {
            Locale.forLanguageTag("hr-HR"),
            new Locale("hr"),
            Locale.forLanguageTag("sr-RS"),
            Locale.forLanguageTag("bs-BA")
        };
        for (Locale loc : candidates) {
            int avail = tts.isLanguageAvailable(loc);
            if (avail >= TextToSpeech.LANG_AVAILABLE) {
                tts.setLanguage(loc);
                return;
            }
        }
        tts.setLanguage(Locale.forLanguageTag("hr-HR"));
    }

    public void updateMediaSessionAndNotification(
        String title,
        String artist,
        long posMs,
        long durationMs,
        boolean isPlaying,
        String mood
    ) {
        this.currentTitle = (title != null && !title.isEmpty()) ? title : "CroatianBox Podcast";
        this.currentArtist = (artist != null && !artist.isEmpty()) ? artist : "Dubro Coach · Croato + Italiano";
        this.currentPosMs = Math.max(0L, posMs);
        this.currentDurationMs = Math.max(1000L, durationMs);
        this.currentIsPlaying = isPlaying;
        this.currentMood = (mood != null && !mood.isEmpty()) ? mood : "sunglasses";

        if (isPlaying) {
            requestMediaAudioFocus();
            startCarrierAudio();
        } else {
            stopCarrierAudio();
        }

        mediaSession.setActive(true);

        Bitmap coverBmp = DubroArtRenderer.createDubroPodcastCoverArt(512, this.currentMood);

        MediaMetadataCompat metadata = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, this.currentTitle)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, this.currentArtist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "CroatianBox AI Podcast")
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, this.currentDurationMs)
            .putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, coverBmp)
            .putBitmap(MediaMetadataCompat.METADATA_KEY_ART, coverBmp)
            .putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, coverBmp)
            .build();
        mediaSession.setMetadata(metadata);

        long actions =
            PlaybackStateCompat.ACTION_PLAY |
            PlaybackStateCompat.ACTION_PAUSE |
            PlaybackStateCompat.ACTION_PLAY_PAUSE |
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS |
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT |
            PlaybackStateCompat.ACTION_SEEK_TO |
            PlaybackStateCompat.ACTION_STOP;

        PlaybackStateCompat state = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                this.currentPosMs,
                isPlaying ? 1.0f : 0.0f
            )
            .build();
        mediaSession.setPlaybackState(state);

        Notification notification = buildSpotifyStyleMediaNotification(coverBmp, isPlaying);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceCompat.startForeground(
                this,
                MEDIA_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(MEDIA_NOTIFICATION_ID, notification);
        }
    }

    private Notification buildSpotifyStyleMediaNotification(Bitmap coverBmp, boolean isPlaying) {
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(
            this,
            200,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent prevPi = buildServiceActionPi(ACTION_MEDIA_PREV, 201);
        PendingIntent playPausePi = buildServiceActionPi(isPlaying ? ACTION_MEDIA_PAUSE : ACTION_MEDIA_PLAY, 202);
        PendingIntent nextPi = buildServiceActionPi(ACTION_MEDIA_NEXT, 203);

        androidx.media.app.NotificationCompat.MediaStyle mediaStyle =
            new androidx.media.app.NotificationCompat.MediaStyle()
                .setMediaSession(mediaSession.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2);

        return new NotificationCompat.Builder(this, CHANNEL_MEDIA_ID)
            .setSmallIcon(R.drawable.ic_stat_croatianbox)
            .setLargeIcon(coverBmp)
            .setContentTitle(this.currentTitle)
            .setContentText(this.currentArtist)
            .setSubText("CroatianBox")
            .setContentIntent(contentPi)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setOngoing(isPlaying)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setColor(Color.parseColor("#028090"))
            .setColorized(true)
            .addAction(android.R.drawable.ic_media_previous, "-10s", prevPi)
            .addAction(
                isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                isPlaying ? "Pausa" : "Play",
                playPausePi
            )
            .addAction(android.R.drawable.ic_media_next, "Avanti", nextPi)
            .setStyle(mediaStyle)
            .build();
    }

    private PendingIntent buildServiceActionPi(String action, int reqCode) {
        Intent i = new Intent(this, CroatianBoxMediaService.class);
        i.setAction(action);
        return PendingIntent.getService(
            this,
            reqCode,
            i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public void stopMediaSessionForeground() {
        stopCarrierAudio();
        stopSpeakingOnly();
        if (mediaSession != null) {
            PlaybackStateCompat stopped = new PlaybackStateCompat.Builder()
                .setState(PlaybackStateCompat.STATE_STOPPED, 0L, 0f)
                .build();
            mediaSession.setPlaybackState(stopped);
            mediaSession.setActive(false);
        }
        stopForeground(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.getAction() != null) {
            String act = intent.getAction();
            if (ACTION_MEDIA_PLAY.equals(act)) {
                dispatchControl("play", -1L);
            } else if (ACTION_MEDIA_PAUSE.equals(act)) {
                dispatchControl("pause", -1L);
            } else if (ACTION_MEDIA_PREV.equals(act)) {
                dispatchControl("rewind10", -1L);
            } else if (ACTION_MEDIA_NEXT.equals(act)) {
                dispatchControl("next", -1L);
            } else if (ACTION_MEDIA_STOP.equals(act)) {
                dispatchControl("stop", -1L);
                stopMediaSessionForeground();
            }
        }
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return binder;
    }

    @Override
    public void onDestroy() {
        stopCarrierAudio();
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (mediaSession != null) {
            mediaSession.release();
        }
        super.onDestroy();
    }
}
