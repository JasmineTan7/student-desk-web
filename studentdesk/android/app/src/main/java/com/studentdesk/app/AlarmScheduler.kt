package com.studentdesk.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

object AlarmScheduler {
    const val RING_MS = 90_000L      // rings for 1.5 minutes
    const val SNOOZE_MS = 120_000L   // then snoozes for 2 minutes
    const val MAX_RINGS = 6          // first ring + 5 repeats

    private fun alarmManager(c: Context) = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    private fun ringIntent(c: Context, a: PlanAlarm, ring: Int): PendingIntent {
        val i = Intent(c, AlarmReceiver::class.java)
        i.data = Uri.parse("sdalarm://ring/" + Uri.encode(a.key) + "/" + ring)
        i.putAlarm(a, ring)
        return PendingIntent.getBroadcast(
            c, (a.key + "#" + ring).hashCode(), i,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    /** setAlarmClock is the same call the system Clock app uses: exact, and works in Doze. */
    fun scheduleRing(c: Context, a: PlanAlarm, ring: Int, triggerAt: Long) {
        val show = PendingIntent.getActivity(
            c, 0, Intent(c, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        try {
            alarmManager(c).setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, show), ringIntent(c, a, ring))
        } catch (e: SecurityException) {
            // Exact alarms not allowed yet. The app asks for this permission on first launch.
        }
    }

    fun cancelAll(c: Context, a: PlanAlarm) {
        val am = alarmManager(c)
        for (r in 0 until MAX_RINGS) am.cancel(ringIntent(c, a, r))
    }

    /** Called by the web page whenever the planner changes. [list] holds the alarms that should ring on this phone. */
    fun sync(c: Context, list: List<PlanAlarm>) {
        val now = System.currentTimeMillis()
        // Only cancel alarms that have not started ringing, so a ring sequence in progress is left alone.
        AlarmStore.load(c).filter { it.at > now }.forEach { cancelAll(c, it) }
        val dis = AlarmStore.dismissed(c)
        val keep = list.filter { it.at > now && it.key !in dis }
        keep.forEach { scheduleRing(c, it, 0, it.at) }
        AlarmStore.save(c, keep)
    }

    /** After a phone restart. */
    fun restore(c: Context) {
        val now = System.currentTimeMillis()
        val dis = AlarmStore.dismissed(c)
        AlarmStore.load(c).filter { it.at > now && it.key !in dis }.forEach { scheduleRing(c, it, 0, it.at) }
    }
}
