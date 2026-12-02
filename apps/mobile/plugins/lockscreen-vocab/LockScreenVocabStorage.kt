package com.engoats.mobile

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class VocabItem(
    val id: String,
    val text: String,
    val ipa: String,
    val meaningVi: String,
    val example: String,
    val level: String,
    val topicTitle: String,
)

object LockScreenVocabStorage {
    private const val PREFS_NAME = "lockscreen_vocab_prefs"
    private const val KEY_WORDS_JSON = "words_json"
    private const val KEY_INDEX = "word_index"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_HIDE_MEANING = "hide_meaning"
    private const val KEY_TTS_RATE = "tts_rate"
    private const val KEY_TTS_PITCH = "tts_pitch"
    private const val KEY_PENDING_NOTES = "pending_notes"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun isEnabled(context: Context): Boolean = prefs(context).getBoolean(KEY_ENABLED, false)

    fun setEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_ENABLED, enabled).apply()
    }

    fun isHideMeaning(context: Context): Boolean = prefs(context).getBoolean(KEY_HIDE_MEANING, false)

    fun setHideMeaning(context: Context, hide: Boolean) {
        prefs(context).edit().putBoolean(KEY_HIDE_MEANING, hide).apply()
    }

    fun getTtsRate(context: Context): Float = prefs(context).getFloat(KEY_TTS_RATE, 1.0f)

    fun getTtsPitch(context: Context): Float = prefs(context).getFloat(KEY_TTS_PITCH, 1.0f)

    fun saveDeck(
        context: Context,
        wordsJson: String,
        rate: Float,
        pitch: Float,
        hideMeaning: Boolean,
    ) {
        val currentWords = parseWords(wordsJson)
        val p = prefs(context)
        val prevIdx = p.getInt(KEY_INDEX, 0)
        val safeIdx = if (currentWords.isEmpty()) 0 else prevIdx.coerceIn(0, currentWords.size - 1)
        p.edit()
            .putString(KEY_WORDS_JSON, wordsJson)
            .putInt(KEY_INDEX, safeIdx)
            .putFloat(KEY_TTS_RATE, if (rate > 0f) rate else 1.0f)
            .putFloat(KEY_TTS_PITCH, if (pitch > 0f) pitch else 1.0f)
            .putBoolean(KEY_HIDE_MEANING, hideMeaning)
            .apply()
    }

    fun getWords(context: Context): List<VocabItem> {
        val raw = prefs(context).getString(KEY_WORDS_JSON, "[]") ?: "[]"
        return parseWords(raw)
    }

    fun getIndex(context: Context, total: Int): Int {
        if (total <= 0) return 0
        val idx = prefs(context).getInt(KEY_INDEX, 0)
        return ((idx % total) + total) % total
    }

    fun currentWord(context: Context): Pair<VocabItem, Pair<Int, Int>>? {
        val words = getWords(context)
        if (words.isEmpty()) return null
        val idx = getIndex(context, words.size)
        return words[idx] to (idx to words.size)
    }

    fun moveIndex(context: Context, delta: Int): Pair<VocabItem, Pair<Int, Int>>? {
        val words = getWords(context)
        if (words.isEmpty()) return null
        val next = ((getIndex(context, words.size) + delta) % words.size + words.size) % words.size
        prefs(context).edit().putInt(KEY_INDEX, next).apply()
        return words[next] to (next to words.size)
    }

    fun randomWord(context: Context): Pair<VocabItem, Pair<Int, Int>>? {
        val words = getWords(context)
        if (words.isEmpty()) return null
        val cur = getIndex(context, words.size)
        var next = (0 until words.size).random()
        if (words.size > 1 && next == cur) {
            next = (cur + 1) % words.size
        }
        prefs(context).edit().putInt(KEY_INDEX, next).apply()
        return words[next] to (next to words.size)
    }

    fun addPendingNote(context: Context, item: VocabItem): Boolean {
        val p = prefs(context)
        val raw = p.getString(KEY_PENDING_NOTES, "[]") ?: "[]"
        val arr = try {
            JSONArray(raw)
        } catch (_: Throwable) {
            JSONArray()
        }
        for (i in 0 until arr.length()) {
            if (arr.optJSONObject(i)?.optString("id") == item.id) {
                return false
            }
        }
        val obj = JSONObject().apply {
            put("id", item.id)
            put("text", item.text)
            put("ipa", item.ipa)
            put("meaningVi", item.meaningVi)
            put("example", item.example)
        }
        arr.put(obj)
        p.edit().putString(KEY_PENDING_NOTES, arr.toString()).apply()
        return true
    }

    fun consumePendingNotes(context: Context): String {
        val p = prefs(context)
        val raw = p.getString(KEY_PENDING_NOTES, "[]") ?: "[]"
        p.edit().putString(KEY_PENDING_NOTES, "[]").apply()
        return raw
    }

    private fun parseWords(raw: String): List<VocabItem> {
        return try {
            val arr = JSONArray(raw)
            val list = ArrayList<VocabItem>(arr.length())
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                val text = o.optString("text").trim()
                val meaningVi = o.optString("meaningVi").trim()
                if (text.isEmpty() || meaningVi.isEmpty()) continue
                list.add(
                    VocabItem(
                        id = o.optString("id"),
                        text = text,
                        ipa = o.optString("ipa"),
                        meaningVi = meaningVi,
                        example = o.optString("example"),
                        level = o.optString("level", "A1"),
                        topicTitle = o.optString("topicTitle", "Từ vựng"),
                    ),
                )
            }
            list
        } catch (_: Throwable) {
            emptyList()
        }
    }
}
