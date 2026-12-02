package com.engoats.mobile

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class LockScreenVocabActivity : Activity() {
    private lateinit var clockView: TextView
    private lateinit var dateView: TextView
    private lateinit var badgeView: TextView
    private lateinit var counterView: TextView
    private lateinit var toggleMeaningBtn: TextView
    private lateinit var wordView: TextView
    private lateinit var ipaView: TextView
    private lateinit var meaningBox: LinearLayout
    private lateinit var meaningView: TextView
    private lateinit var exampleView: TextView
    private lateinit var speakBtn: TextView
    private lateinit var saveNoteBtn: TextView

    private var current: VocabItem? = null
    private var revealed = false
    private val savedIds = mutableSetOf<String>()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
        }
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.parseColor("#0F172A")
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.parseColor("#0F172A")

        setContentView(buildUi())
        renderCurrent()
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        revealed = false
        renderCurrent()
    }

    override fun onResume() {
        super.onResume()
        updateClock()
        renderCurrent()
    }

    private fun dp(v: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        v.toFloat(),
        resources.displayMetrics,
    ).toInt()

    private fun pillDrawable(bgHex: String, radiusDp: Int, strokeHex: String? = null): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setColor(Color.parseColor(bgHex))
            if (strokeHex != null) {
                setStroke(dp(1), Color.parseColor(strokeHex))
            }
        }
    }

    private fun makePillButton(
        label: String,
        bgHex: String,
        fgHex: String,
        radiusDp: Int = 14,
        onClick: () -> Unit,
    ): TextView {
        return TextView(this).apply {
            text = label
            setTextColor(Color.parseColor(fgHex))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            background = pillDrawable(bgHex, radiusDp)
            setPadding(dp(14), dp(12), dp(14), dp(12))
            setOnClickListener { onClick() }
        }
    }

    private fun buildUi(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0F172A"))
            setPadding(dp(20), dp(42), dp(20), dp(28))
        }

        // Top: clock + date + toggle hide meaning
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(0, dp(8), 0, dp(16))
        }

        clockView = TextView(this).apply {
            setTextColor(Color.parseColor("#F8FAFC"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 48f)
            typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
            gravity = Gravity.CENTER
        }
        dateView = TextView(this).apply {
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            gravity = Gravity.CENTER
        }
        toggleMeaningBtn = TextView(this).apply {
            setTextColor(Color.parseColor("#CBD5E1"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.DEFAULT_BOLD
            background = pillDrawable("#1E293B", 999, "#334155")
            setPadding(dp(12), dp(6), dp(12), dp(6))
            setOnClickListener {
                val next = !LockScreenVocabStorage.isHideMeaning(this@LockScreenVocabActivity)
                LockScreenVocabStorage.setHideMeaning(this@LockScreenVocabActivity, next)
                revealed = false
                renderCurrent()
            }
        }
        val toggleWrap = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, dp(10), 0, 0)
            addView(toggleMeaningBtn)
        }
        header.addView(clockView)
        header.addView(dateView)
        header.addView(toggleWrap)
        root.addView(header)

        // Spacer
        root.addView(
            View(this),
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f),
        )

        // Flashcard
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = pillDrawable("#1E293B", 24, "#334155")
            setPadding(dp(20), dp(20), dp(20), dp(20))
        }

        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        badgeView = TextView(this).apply {
            setTextColor(Color.parseColor("#5EEAD4"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.DEFAULT_BOLD
            background = pillDrawable("#134E4A", 999)
            setPadding(dp(10), dp(4), dp(10), dp(4))
        }
        counterView = TextView(this).apply {
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            gravity = Gravity.END
        }
        topRow.addView(badgeView)
        topRow.addView(
            counterView,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
        )
        card.addView(topRow)

        wordView = TextView(this).apply {
            setTextColor(Color.parseColor("#F8FAFC"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 26f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(0, dp(18), 0, dp(6))
        }
        ipaView = TextView(this).apply {
            setTextColor(Color.parseColor("#5EEAD4"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, dp(16))
        }
        card.addView(wordView)
        card.addView(ipaView)

        meaningBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = pillDrawable("#0F172A", 16, "#334155")
            setPadding(dp(16), dp(14), dp(16), dp(14))
            gravity = Gravity.CENTER_HORIZONTAL
            setOnClickListener {
                if (!revealed && LockScreenVocabStorage.isHideMeaning(this@LockScreenVocabActivity)) {
                    revealed = true
                    renderCurrent()
                }
            }
        }
        meaningView = TextView(this).apply {
            setTextColor(Color.parseColor("#F1F5F9"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
        }
        exampleView = TextView(this).apply {
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            gravity = Gravity.CENTER
            setPadding(0, dp(8), 0, 0)
        }
        meaningBox.addView(meaningView)
        meaningBox.addView(exampleView)
        card.addView(meaningBox)

        val actionRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(16), 0, 0)
        }
        speakBtn = makePillButton("🔊 Phát âm", "#14A38B", "#FFFFFF", 14) {
            val item = current ?: return@makePillButton
            LockScreenTtsHelper.speak(
                this,
                item.text,
                LockScreenVocabStorage.getTtsRate(this),
                LockScreenVocabStorage.getTtsPitch(this),
            )
        }
        saveNoteBtn = makePillButton("⭐ Lưu Sổ tay", "#334155", "#F8FAFC", 14) {
            val item = current ?: return@makePillButton
            LockScreenVocabStorage.addPendingNote(this, item)
            savedIds.add(item.id)
            saveNoteBtn.text = "✓ Đã lưu Sổ tay"
            saveNoteBtn.background = pillDrawable("#059669", 14)
        }
        actionRow.addView(
            speakBtn,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8)
            },
        )
        actionRow.addView(
            saveNoteBtn,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = dp(8)
            },
        )
        card.addView(actionRow)
        root.addView(card)

        // Nav row: Prev | Random | Next
        val navRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(16), 0, 0)
        }
        val prevBtn = makePillButton("‹ Trước", "#1E293B", "#E2E8F0", 14) {
            LockScreenVocabStorage.moveIndex(this, -1)
            revealed = false
            renderCurrent()
            LockScreenVocabService.startOrRefresh(this, LockScreenVocabService.ACTION_REFRESH)
        }
        val randBtn = makePillButton("🎲 Đổi từ", "#1E293B", "#5EEAD4", 14) {
            LockScreenVocabStorage.randomWord(this)
            revealed = false
            renderCurrent()
            LockScreenVocabService.startOrRefresh(this, LockScreenVocabService.ACTION_REFRESH)
        }
        val nextBtn = makePillButton("Tiếp ›", "#1E293B", "#E2E8F0", 14) {
            LockScreenVocabStorage.moveIndex(this, 1)
            revealed = false
            renderCurrent()
            LockScreenVocabService.startOrRefresh(this, LockScreenVocabService.ACTION_REFRESH)
        }
        navRow.addView(
            prevBtn,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(6)
            },
        )
        navRow.addView(
            randBtn,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = dp(3)
                marginEnd = dp(3)
            },
        )
        navRow.addView(
            nextBtn,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = dp(6)
            },
        )
        root.addView(navRow)

        root.addView(
            View(this),
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f),
        )

        val closeBtn = makePillButton("✕ Đóng để mở khóa", "#334155", "#F8FAFC", 999) {
            finish()
        }
        root.addView(closeBtn)

        return root
    }

    private fun updateSaveButtonState(item: VocabItem?) {
        if (item != null && savedIds.contains(item.id)) {
            saveNoteBtn.text = "✓ Đã lưu Sổ tay"
            saveNoteBtn.background = pillDrawable("#059669", 14)
        } else {
            saveNoteBtn.text = "⭐ Lưu Sổ tay"
            saveNoteBtn.background = pillDrawable("#334155", 14)
        }
    }

    private fun updateClock() {
        val now = Date()
        clockView.text = SimpleDateFormat("HH:mm", Locale.getDefault()).format(now)
        dateView.text = SimpleDateFormat("EEEE, dd/MM", Locale.forLanguageTag("vi-VN")).format(now)
    }

    private fun renderCurrent() {
        updateClock()
        val hideMeaning = LockScreenVocabStorage.isHideMeaning(this)
        toggleMeaningBtn.text = if (hideMeaning) "🙈 Đang ẩn nghĩa (chạm đổi)" else "👁 Đang hiện sẵn nghĩa"

        val pair = LockScreenVocabStorage.currentWord(this)
        updateSaveButtonState(pair?.first)
        if (pair == null) {
            current = null
            badgeView.text = "🐣 Từ vựng"
            counterView.text = "0 / 0"
            wordView.text = "Chưa có từ vựng"
            ipaView.visibility = View.GONE
            meaningView.text = "Hãy mở app và thêm từ vựng mới nhé!"
            exampleView.visibility = View.GONE
            return
        }

        val (item, pos) = pair
        current = item
        badgeView.text = "${item.topicTitle} · ${item.level}"
        counterView.text = "${pos.first + 1} / ${pos.second}"
        wordView.text = item.text

        if (item.ipa.isNotBlank()) {
            ipaView.text = "[${item.ipa}]"
            ipaView.visibility = View.VISIBLE
        } else {
            ipaView.visibility = View.GONE
        }

        if (hideMeaning && !revealed) {
            meaningView.text = "👁 Chạm vào khung này để xem nghĩa"
            meaningView.setTextColor(Color.parseColor("#94A3B8"))
            exampleView.visibility = View.GONE
        } else {
            meaningView.text = item.meaningVi
            meaningView.setTextColor(Color.parseColor("#F1F5F9"))
            if (item.example.isNotBlank()) {
                exampleView.text = "Ví dụ: ${item.example}"
                exampleView.visibility = View.VISIBLE
            } else {
                exampleView.visibility = View.GONE
            }
        }
    }
}
