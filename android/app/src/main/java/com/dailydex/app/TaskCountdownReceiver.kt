package com.dailydex.app

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.util.Calendar

class TaskCountdownReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
      rescheduleAllFromStorage(context)
      return
    }

    val key = intent.getStringExtra(EXTRA_KEY) ?: return
    val title = intent.getStringExtra(EXTRA_TASK_TITLE) ?: "Task"
    val emoji = intent.getStringExtra(EXTRA_EMOJI) ?: "⏳"
    val targetTimeMs = intent.getLongExtra(EXTRA_TARGET_TIME_MS, 0L)
    val repeatType = intent.getStringExtra(EXTRA_REPEAT_TYPE) ?: REPEAT_ONCE
    val notificationId = intent.getIntExtra(EXTRA_NOTIFICATION_ID, key.hashCode())

    if (targetTimeMs <= 0L) return

    postLiveCountdownNotification(context, notificationId, title, emoji, targetTimeMs)

    if (repeatType == REPEAT_DAILY || repeatType == REPEAT_WEEKLY) {
      val nextTargetMs = computeNextTargetMs(targetTimeMs, repeatType)
      val nextTriggerMs = nextTargetMs - FIVE_MINUTES_MS
      saveEntry(context, key, notificationId, title, emoji, nextTriggerMs, nextTargetMs, repeatType)
      scheduleAlarm(context, key, notificationId, title, emoji, nextTriggerMs, nextTargetMs, repeatType)
    } else {
      removeEntry(context, key)
    }
  }

  companion object {
    const val CHANNEL_ID = "zen-live-countdown"
    const val PREFS_NAME = "zen_live_countdowns"
    const val EXTRA_KEY = "countdown_key"
    const val EXTRA_TASK_TITLE = "task_title"
    const val EXTRA_EMOJI = "emoji"
    const val EXTRA_TARGET_TIME_MS = "target_time_ms"
    const val EXTRA_REPEAT_TYPE = "repeat_type"
    const val EXTRA_NOTIFICATION_ID = "notification_id"

    const val REPEAT_ONCE = "once"
    const val REPEAT_DAILY = "daily"
    const val REPEAT_WEEKLY = "weekly"
    const val FIVE_MINUTES_MS = 5L * 60L * 1000L

    fun ensureChannel(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
          val channel = NotificationChannel(
            CHANNEL_ID,
            "Upcoming Task Countdown",
            NotificationManager.IMPORTANCE_HIGH
          ).apply {
            description = "Live 5-minute countdown before a scheduled task starts"
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setShowBadge(false)
          }
          manager.createNotificationChannel(channel)
        }
      }
    }

    fun postLiveCountdownNotification(
      context: Context,
      notificationId: Int,
      title: String,
      emoji: String,
      targetTimeMs: Long
    ) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val granted = ContextCompat.checkSelfPermission(
          context,
          Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) return
      }

      val remainingMs = targetTimeMs - System.currentTimeMillis()
      if (remainingMs <= 0L) return

      ensureChannel(context)

      val launchIntent = Intent(context, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
      }
      val contentPendingIntent = PendingIntent.getActivity(
        context,
        notificationId,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      val displayTitle = if (emoji.isNotBlank()) "$emoji $title" else title

      val builder = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle(displayTitle)
        .setContentText("Starting soon")
        .setSubText("Starts in")
        .setUsesChronometer(true)
        .setChronometerCountDown(true)
        .setWhen(targetTimeMs)
        .setShowWhen(true)
        .setTimeoutAfter(remainingMs)
        .setOnlyAlertOnce(true)
        .setAutoCancel(true)
        .setCategory(NotificationCompat.CATEGORY_REMINDER)
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setContentIntent(contentPendingIntent)

      NotificationManagerCompat.from(context).notify(notificationId, builder.build())
    }

    fun buildAlarmPendingIntent(
      context: Context,
      key: String,
      notificationId: Int,
      title: String,
      emoji: String,
      targetTimeMs: Long,
      repeatType: String
    ): PendingIntent {
      val intent = Intent(context, TaskCountdownReceiver::class.java).apply {
        putExtra(EXTRA_KEY, key)
        putExtra(EXTRA_TASK_TITLE, title)
        putExtra(EXTRA_EMOJI, emoji)
        putExtra(EXTRA_TARGET_TIME_MS, targetTimeMs)
        putExtra(EXTRA_REPEAT_TYPE, repeatType)
        putExtra(EXTRA_NOTIFICATION_ID, notificationId)
      }
      return PendingIntent.getBroadcast(
        context,
        notificationId,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    fun scheduleAlarm(
      context: Context,
      key: String,
      notificationId: Int,
      title: String,
      emoji: String,
      triggerAtMs: Long,
      targetTimeMs: Long,
      repeatType: String
    ) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val pendingIntent = buildAlarmPendingIntent(
        context,
        key,
        notificationId,
        title,
        emoji,
        targetTimeMs,
        repeatType
      )

      val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        alarmManager.canScheduleExactAlarms()
      } else {
        true
      }

      if (canExact) {
        alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      } else {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
      }
    }

    fun saveEntry(
      context: Context,
      key: String,
      notificationId: Int,
      title: String,
      emoji: String,
      triggerAtMs: Long,
      targetTimeMs: Long,
      repeatType: String
    ) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val json = JSONObject().apply {
        put("notificationId", notificationId)
        put("title", title)
        put("emoji", emoji)
        put("triggerAtMs", triggerAtMs)
        put("targetTimeMs", targetTimeMs)
        put("repeatType", repeatType)
      }
      prefs.edit().putString(key, json.toString()).apply()
    }

    fun removeEntry(context: Context, key: String) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit().remove(key).apply()
    }

    fun computeNextTargetMs(currentTargetMs: Long, repeatType: String): Long {
      val cal = Calendar.getInstance().apply { timeInMillis = currentTargetMs }
      val stepDays = if (repeatType == REPEAT_WEEKLY) 7 else 1
      val now = System.currentTimeMillis()
      do {
        cal.add(Calendar.DAY_OF_YEAR, stepDays)
      } while (cal.timeInMillis <= now)
      return cal.timeInMillis
    }

    fun rescheduleAllFromStorage(context: Context) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val now = System.currentTimeMillis()
      for ((key, value) in prefs.all) {
        val raw = value as? String ?: continue
        try {
          val json = JSONObject(raw)
          val notificationId = json.getInt("notificationId")
          val title = json.getString("title")
          val emoji = json.optString("emoji", "⏳")
          var targetTimeMs = json.getLong("targetTimeMs")
          var triggerAtMs = json.getLong("triggerAtMs")
          val repeatType = json.optString("repeatType", REPEAT_ONCE)

          if (targetTimeMs <= now) {
            if (repeatType == REPEAT_DAILY || repeatType == REPEAT_WEEKLY) {
              targetTimeMs = computeNextTargetMs(targetTimeMs, repeatType)
              triggerAtMs = targetTimeMs - FIVE_MINUTES_MS
              saveEntry(context, key, notificationId, title, emoji, triggerAtMs, targetTimeMs, repeatType)
            } else {
              removeEntry(context, key)
              continue
            }
          }

          if (triggerAtMs <= now) {
            postLiveCountdownNotification(context, notificationId, title, emoji, targetTimeMs)
          } else {
            scheduleAlarm(context, key, notificationId, title, emoji, triggerAtMs, targetTimeMs, repeatType)
          }
        } catch (_: Exception) {
          // Ignore malformed entry
        }
      }
    }
  }
}
