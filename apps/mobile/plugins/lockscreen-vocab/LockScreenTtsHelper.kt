package com.engoats.mobile

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

object LockScreenTtsHelper {
    private var tts: TextToSpeech? = null
    private var ready = false
    private var pendingText: String? = null
    private var pendingRate: Float = 1.0f
    private var pendingPitch: Float = 1.0f

    @Synchronized
    fun speak(context: Context, text: String, rate: Float, pitch: Float) {
        if (text.isBlank()) return
        pendingText = text
        pendingRate = if (rate > 0f) rate else 1.0f
        pendingPitch = if (pitch > 0f) pitch else 1.0f

        val engine = tts
        if (engine == null) {
            ready = false
            tts = TextToSpeech(context.applicationContext) { status ->
                synchronized(this) {
                    if (status == TextToSpeech.SUCCESS) {
                        tts?.language = Locale.US
                        ready = true
                        val queued = pendingText
                        pendingText = null
                        if (!queued.isNullOrBlank()) {
                            speakNow(queued, pendingRate, pendingPitch)
                        }
                    } else {
                        ready = false
                    }
                }
            }
            return
        }

        if (ready) {
            pendingText = null
            speakNow(text, pendingRate, pendingPitch)
        }
    }

    private fun speakNow(text: String, rate: Float, pitch: Float) {
        try {
            tts?.setSpeechRate(rate)
            tts?.setPitch(pitch)
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "lockscreen_${System.currentTimeMillis()}")
        } catch (_: Throwable) {
            // Bỏ qua nếu engine TTS bận hoặc chưa sẵn sàng
        }
    }

    @Synchronized
    fun shutdown() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Throwable) {
        } finally {
            tts = null
            ready = false
            pendingText = null
        }
    }
}
