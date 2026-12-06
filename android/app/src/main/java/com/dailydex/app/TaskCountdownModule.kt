package com.dailydex.app

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject

class TaskCountdownModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "TaskCountdownModule"

  @ReactMethod
  fun scheduleCountdown(
    key: String,
    title: String,
    emoji: String,
    triggerAtMs: Double,
    targetTimeMs: Double,
    repeatType: String,
    promise: Promise
  ) {
    try {
      val context = reactContext.applicationContext
      val triggerMs = triggerAtMs.toLong()
      val targetMs = targetTimeMs.toLong()
      val notificationId = (key.hashCode() and 0x7FFFFFFF).coerceAtLeast(1000)

      if (targetMs <= System.currentTimeMillis()) {
        promise.resolve(false)
        return
      }

      TaskCountdownReceiver.saveEntry(
        context,
        key,
        notificationId,
        title,
        emoji,
        triggerMs,
        targetMs,
        repeatType
      )

      if (triggerMs <= System.currentTimeMillis()) {
        // Already inside the 5-minute window: show live countdown immediately
        TaskCountdownReceiver.postLiveCountdownNotification(
          context,
          notificationId,
          title,
          emoji,
          targetMs
        )
        if (repeatType == TaskCountdownReceiver.REPEAT_DAILY ||
          repeatType == TaskCountdownReceiver.REPEAT_WEEKLY
        ) {
          val nextTargetMs = TaskCountdownReceiver.computeNextTargetMs(targetMs, repeatType)
          val nextTriggerMs = nextTargetMs - TaskCountdownReceiver.FIVE_MINUTES_MS
          TaskCountdownReceiver.saveEntry(
            context,
            key,
            notificationId,
            title,
            emoji,
            nextTriggerMs,
            nextTargetMs,
            repeatType
          )
          TaskCountdownReceiver.scheduleAlarm(
            context,
            key,
            notificationId,
            title,
            emoji,
            nextTriggerMs,
            nextTargetMs,
            repeatType
          )
        }
      } else {
        TaskCountdownReceiver.scheduleAlarm(
          context,
          key,
          notificationId,
          title,
          emoji,
          triggerMs,
          targetMs,
          repeatType
        )
      }

      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("COUNTDOWN_SCHEDULE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun cancelAllCountdowns(promise: Promise) {
    try {
      val context = reactContext.applicationContext
      val prefs = context.getSharedPreferences(TaskCountdownReceiver.PREFS_NAME, Context.MODE_PRIVATE)
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

      for ((key, value) in prefs.all) {
        val raw = value as? String ?: continue
        try {
          val json = JSONObject(raw)
          val notificationId = json.getInt("notificationId")
          val intent = Intent(context, TaskCountdownReceiver::class.java)
          val existing = PendingIntent.getBroadcast(
            context,
            notificationId,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
          )
          if (existing != null) {
            alarmManager.cancel(existing)
            existing.cancel()
          }
          notificationManager.cancel(notificationId)
        } catch (_: Exception) {
          // Ignore malformed entry
        }
      }

      prefs.edit().clear().apply()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("COUNTDOWN_CANCEL_ERROR", e.message, e)
    }
  }
}
