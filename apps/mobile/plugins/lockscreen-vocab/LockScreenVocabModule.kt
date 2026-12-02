package com.engoats.mobile

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class LockScreenVocabModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "LockScreenVocab"

    @ReactMethod
    fun syncWords(
        wordsJson: String,
        rate: Double,
        pitch: Double,
        hideMeaning: Boolean,
        promise: Promise,
    ) {
        try {
            LockScreenVocabStorage.saveDeck(
                reactContext,
                wordsJson,
                rate.toFloat(),
                pitch.toFloat(),
                hideMeaning,
            )
            if (LockScreenVocabStorage.isEnabled(reactContext)) {
                LockScreenVocabService.startOrRefresh(
                    reactContext,
                    LockScreenVocabService.ACTION_REFRESH,
                )
            }
            promise.resolve(true)
        } catch (e: Throwable) {
            promise.reject("SYNC_ERR", e)
        }
    }

    @ReactMethod
    fun setEnabled(enabled: Boolean, promise: Promise) {
        try {
            LockScreenVocabStorage.setEnabled(reactContext, enabled)
            if (enabled) {
                LockScreenVocabService.startOrRefresh(reactContext, LockScreenVocabService.ACTION_START)
            } else {
                LockScreenVocabService.stop(reactContext)
            }
            promise.resolve(enabled)
        } catch (e: Throwable) {
            promise.reject("TOGGLE_ERR", e)
        }
    }

    @ReactMethod
    fun isEnabled(promise: Promise) {
        promise.resolve(LockScreenVocabStorage.isEnabled(reactContext))
    }

    @ReactMethod
    fun canDrawOverlays(promise: Promise) {
        promise.resolve(Settings.canDrawOverlays(reactContext))
    }

    @ReactMethod
    fun openOverlaySettings() {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${reactContext.packageName}"),
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun showPreview() {
        val intent = Intent(reactContext, LockScreenVocabActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun consumePendingNotes(promise: Promise) {
        try {
            promise.resolve(LockScreenVocabStorage.consumePendingNotes(reactContext))
        } catch (e: Throwable) {
            promise.reject("NOTES_ERR", e)
        }
    }
}

class LockScreenVocabPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(LockScreenVocabModule(reactContext))

    override fun createViewManagers(
        reactContext: ReactApplicationContext,
    ): List<ViewManager<*, *>> = emptyList()
}
