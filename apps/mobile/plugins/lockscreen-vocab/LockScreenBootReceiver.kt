package com.engoats.mobile

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class LockScreenBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) {
            return
        }
        if (LockScreenVocabStorage.isEnabled(context) && LockScreenVocabStorage.getWords(context).isNotEmpty()) {
            LockScreenVocabService.startOrRefresh(context, LockScreenVocabService.ACTION_START)
        }
    }
}
