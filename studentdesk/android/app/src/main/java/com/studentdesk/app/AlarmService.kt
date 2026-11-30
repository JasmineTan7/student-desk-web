package com.studentdesk.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Rings one alarm: sound + vibration + full-screen notification.
 * After 90 seconds it stops and schedules the next ring in 2 minutes, up to 6 rings in total.
 */
class AlarmService : Service() {

    companion object {
        const val ACTION_RING = "com.studentdesk.app.RING"
        const val ACTION_STOP = "com.studentdesk.app.STOP"
        const val ACTION_SNOOZE = "com.studentdesk.app.SNOOZE"
        const val ACTION_END = "com.studentdesk.app.ALARM_END"
        const val CHANNEL_RING = "alarm"
        const val CHANNEL_INFO = "alarm_info"
        const val NOTIF_RING = 4242
        const val NOTIF_INFO = 4243
        private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    }

    private val handler = Handler(Looper.getMainLooper())
    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var timeout: Runnable? = null
    private var current: PlanAlarm? = null
    private var ring = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val i = intent
        if (i == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        when (i.action) {
            ACTION_RING -> startRing(i)
            ACTION_STOP -> stopFor(i.getAlarm())
            ACTION_SNOOZE -> snoozeFor(i.getAlarm())
            else -> stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        stopSound()
        stopVibration()
        wakeLock?.let { if (it.isHeld) it.release() }
        handler.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    // ---- ring / snooze / stop -------------------------------------------------

    private fun startRing(i: Intent) {
        if (current != null) finishRing(snooze = true, stopService = false)   // another alarm was still ringing

        val a = i.getAlarm()
        current = a
        ring = i.getIntExtra("ring", 0)

        createChannels()
        val n = ringNotification(a, ring)
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIF_RING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(NOTIF_RING, n)
        }
        (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIF_INFO)

        val pm = getSystemService(POWER_SERVICE) as PowerManager
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "studentdesk:alarm").apply {
            acquire(AlarmScheduler.RING_MS + 15_000L)
        }

        startSound()
        startVibration()

        val r = Runnable { finishRing(snooze = true) }   // 90 seconds up: auto-snooze
        timeout = r
        handler.postDelayed(r, AlarmScheduler.RING_MS)
    }

    private fun finishRing(snooze: Boolean, stopService: Boolean = true) {
        val a = current ?: return
        timeout?.let { handler.removeCallbacks(it) }
        timeout = null
        stopSound()
        stopVibration()
        wakeLock?.let { if (it.isHeld) it.release() }
        current = null
        sendBroadcast(Intent(ACTION_END).setPackage(packageName))

        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        if (snooze) {
            if (ring + 1 < AlarmScheduler.MAX_RINGS) {
                val next = System.currentTimeMillis() + AlarmScheduler.SNOOZE_MS
                AlarmScheduler.scheduleRing(this, a, ring + 1, next)
                val left = AlarmScheduler.MAX_RINGS - ring - 1
                nm.notify(NOTIF_INFO, infoNotification(a, "Snoozed. Rings again at " + clock(next) + " (" + left + " left)", true))
            } else {
                nm.notify(NOTIF_INFO, infoNotification(a, "Missed alarm at " + a.time, false))
            }
        }
        if (stopService) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
    }

    private fun snoozeFor(a: PlanAlarm) {
        val c = current
        if (c != null && c.key == a.key) finishRing(snooze = true)
        else if (c == null) stopSelf()
    }

    private fun stopFor(a: PlanAlarm) {
        AlarmScheduler.cancelAll(this, a)
        AlarmStore.dismiss(this, a.key)
        (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIF_INFO)
        val c = current
        if (c != null && c.key == a.key) finishRing(snooze = false)
        else if (c == null) stopSelf()
    }

    // ---- sound and vibration ---------------------------------------------------

    private fun startSound() {
        try {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            val mp = MediaPlayer()
            mp.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            mp.setDataSource(this, uri)
            mp.isLooping = true
            mp.prepare()
            mp.start()
            player = mp
        } catch (e: Exception) {
            // no sound available; vibration and screen still work
        }
    }

    private fun stopSound() {
        try { player?.stop() } catch (e: Exception) { }
        try { player?.release() } catch (e: Exception) { }
        player = null
    }

    @Suppress("DEPRECATION")
    private fun startVibration() {
        val v: Vibrator = if (Build.VERSION.SDK_INT >= 31) {
            (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        } else {
            getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
        vibrator = v
        v.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 600), 0))
    }

    private fun stopVibration() {
        vibrator?.cancel()
        vibrator = null
    }

    // ---- notifications ---------------------------------------------------------

    private fun createChannels() {
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL_RING) == null) {
            val ch = NotificationChannel(CHANNEL_RING, "Alarms", NotificationManager.IMPORTANCE_HIGH)
            ch.setSound(null, null)            // the service plays the alarm sound itself
            ch.enableVibration(false)
            ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            nm.createNotificationChannel(ch)
        }
        if (nm.getNotificationChannel(CHANNEL_INFO) == null) {
            val ch = NotificationChannel(CHANNEL_INFO, "Alarm status", NotificationManager.IMPORTANCE_LOW)
            nm.createNotificationChannel(ch)
        }
    }

    private fun actionIntent(code: Int, action: String, a: PlanAlarm): PendingIntent {
        val i = Intent(this, AlarmService::class.java).setAction(action).putAlarm(a, ring)
        return PendingIntent.getService(this, code, i, FLAGS)
    }

    private fun ringNotification(a: PlanAlarm, ring: Int): Notification {
        val open = Intent(this, AlarmActivity::class.java).putAlarm(a, ring)
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val full = PendingIntent.getActivity(this, 1, open, FLAGS)
        val text = a.time + (if (a.note.isNotEmpty()) " · " + a.note else "") +
            "  (ring " + (ring + 1) + " of " + AlarmScheduler.MAX_RINGS + ")"
        return NotificationCompat.Builder(this, CHANNEL_RING)
            .setSmallIcon(R.drawable.ic_notif)
            .setContentTitle(a.title)
            .setContentText(text)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setFullScreenIntent(full, true)
            .setContentIntent(full)
            .addAction(0, "Snooze 2 min", actionIntent(3, ACTION_SNOOZE, a))
            .addAction(0, "Stop", actionIntent(2, ACTION_STOP, a))
            .build()
    }

    private fun infoNotification(a: PlanAlarm, text: String, withCancel: Boolean): Notification {
        val b = NotificationCompat.Builder(this, CHANNEL_INFO)
            .setSmallIcon(R.drawable.ic_notif)
            .setContentTitle(a.title)
            .setContentText(text)
            .setAutoCancel(true)
        if (withCancel) b.addAction(0, "Cancel alarm", actionIntent(4, ACTION_STOP, a))
        return b.build()
    }

    private fun clock(ms: Long): String =
        SimpleDateFormat("h:mm:ss a", Locale.getDefault()).format(Date(ms))
}
