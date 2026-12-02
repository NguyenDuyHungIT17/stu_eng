package com.engoats.mobile

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class LockScreenVocabService : Service() {
    companion object {
        const val CHANNEL_ID = "lockscreen-vocab"
        const val NOTIFICATION_ID = 4102
        const val ACTION_START = "com.engoats.mobile.LOCKSCREEN_START"
        const val ACTION_REFRESH = "com.engoats.mobile.LOCKSCREEN_REFRESH"
        const val ACTION_STOP = "com.engoats.mobile.LOCKSCREEN_STOP"
        const val ACTION_NEXT = "com.engoats.mobile.LOCKSCREEN_NEXT"
        const val ACTION_SPEAK = "com.engoats.mobile.LOCKSCREEN_SPEAK"

        fun startOrRefresh(context: Context, action: String = ACTION_START) {
            val intent = Intent(context, LockScreenVocabService::class.java).apply {
                this.action = action
            }
            try {
                ContextCompat.startForegroundService(context, intent)
            } catch (_: Throwable) {
                // Tránh crash nếu hệ điều hành hạn chế start FGS từ nền
            }
        }

        fun stop(context: Context) {
            try {
                context.stopService(Intent(context, LockScreenVocabService::class.java))
            } catch (_: Throwable) {
            }
        }
    }

    private var lastPopupAt = 0L
    private var receiverRegistered = false

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action != Intent.ACTION_SCREEN_ON) return
            if (!LockScreenVocabStorage.isEnabled(context)) return
            val words = LockScreenVocabStorage.getWords(context)
            if (words.isEmpty()) return

            val km = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
            if (km?.isKeyguardLocked != true) return

            val moved = LockScreenVocabStorage.moveIndex(context, 1)
            updateNotification(moved?.first)

            if (!Settings.canDrawOverlays(context)) return
            val now = System.currentTimeMillis()
            if (now - lastPopupAt < 1200L) return
            lastPopupAt = now

            val activityIntent = Intent(context, LockScreenVocabActivity::class.java).apply {
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_NO_ANIMATION,
                )
            }
            try {
                context.startActivity(activityIntent)
            } catch (_: Throwable) {
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ensureChannel()
        if (!receiverRegistered) {
            ContextCompat.registerReceiver(
                this,
                screenReceiver,
                IntentFilter(Intent.ACTION_SCREEN_ON),
                ContextCompat.RECEIVER_EXPORTED,
            )
            receiverRegistered = true
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                LockScreenVocabStorage.setEnabled(this, false)
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_NEXT -> {
                val moved = LockScreenVocabStorage.moveIndex(this, 1)
                startForegroundSafe(buildNotification(moved?.first))
                return START_STICKY
            }
            ACTION_SPEAK -> {
                val cur = LockScreenVocabStorage.currentWord(this)?.first
                if (cur != null) {
                    LockScreenTtsHelper.speak(
                        this,
                        cur.text,
                        LockScreenVocabStorage.getTtsRate(this),
                        LockScreenVocabStorage.getTtsPitch(this),
                    )
                }
                startForegroundSafe(buildNotification(cur))
                return START_STICKY
            }
            else -> {
                val cur = LockScreenVocabStorage.currentWord(this)?.first
                startForegroundSafe(buildNotification(cur))
                return START_STICKY
            }
        }
    }

    override fun onDestroy() {
        if (receiverRegistered) {
            try {
                unregisterReceiver(screenReceiver)
            } catch (_: Throwable) {
            }
            receiverRegistered = false
        }
        LockScreenTtsHelper.shutdown()
        super.onDestroy()
    }

    private fun startForegroundSafe(notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun updateNotification(item: VocabItem?) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        nm.notify(NOTIFICATION_ID, buildNotification(item))
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val ch = NotificationChannel(
            CHANNEL_ID,
            "Từ vựng màn hình khóa",
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = "Hiển thị thẻ từ vựng trên màn hình khóa"
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setShowBadge(false)
        }
        nm.createNotificationChannel(ch)
    }

    private fun buildNotification(item: VocabItem?): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, LockScreenVocabActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val speakIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, LockScreenVocabService::class.java).setAction(ACTION_SPEAK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val nextIntent = PendingIntent.getService(
            this,
            2,
            Intent(this, LockScreenVocabService::class.java).setAction(ACTION_NEXT),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val title = if (item == null) {
            "Từ vựng màn hình khóa đã bật"
        } else if (item.ipa.isNotBlank()) {
            "${item.text}  [${item.ipa}]"
        } else {
            item.text
        }
        val body = if (item == null) {
            "Mở app để thêm từ vựng vào bộ thẻ của bạn"
        } else {
            "${item.meaningVi} · (${item.level})"
        }
        val bigText = if (item != null && item.example.isNotBlank()) {
            "$body\nVí dụ: ${item.example}"
        } else {
            body
        }

        val iconRes = if (applicationInfo.icon != 0) applicationInfo.icon else android.R.drawable.ic_dialog_info

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(iconRes)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openIntent)
            .addAction(0, "🔊 Đọc", speakIntent)
            .addAction(0, "Từ tiếp →", nextIntent)
            .build()
    }
}
