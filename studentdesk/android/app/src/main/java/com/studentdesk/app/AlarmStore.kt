package com.studentdesk.app

import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

/** One planner alarm, as sent by the Student Desk web page. [at] is epoch milliseconds. */
data class PlanAlarm(
    val key: String,
    val title: String,
    val note: String,
    val category: String,
    val time: String,
    val at: Long
)

fun Intent.putAlarm(a: PlanAlarm, ring: Int): Intent {
    putExtra("key", a.key)
    putExtra("title", a.title)
    putExtra("note", a.note)
    putExtra("category", a.category)
    putExtra("time", a.time)
    putExtra("at", a.at)
    putExtra("ring", ring)
    return this
}

fun Intent.getAlarm(): PlanAlarm = PlanAlarm(
    getStringExtra("key") ?: "",
    getStringExtra("title") ?: "Alarm",
    getStringExtra("note") ?: "",
    getStringExtra("category") ?: "work",
    getStringExtra("time") ?: "",
    getLongExtra("at", 0L)
)

object AlarmStore {
    private fun prefs(c: Context) = c.getSharedPreferences("alarms", Context.MODE_PRIVATE)

    fun load(c: Context): List<PlanAlarm> {
        return try {
            val arr = JSONArray(prefs(c).getString("list", "[]") ?: "[]")
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                PlanAlarm(
                    o.getString("key"), o.optString("title"), o.optString("note"),
                    o.optString("category", "work"), o.optString("time"), o.getLong("at")
                )
            }
        } catch (e: Exception) {
            emptyList()
        }
    }

    fun save(c: Context, list: List<PlanAlarm>) {
        val arr = JSONArray()
        list.forEach { a ->
            arr.put(
                JSONObject().put("key", a.key).put("title", a.title).put("note", a.note)
                    .put("category", a.category).put("time", a.time).put("at", a.at)
            )
        }
        prefs(c).edit().putString("list", arr.toString()).apply()
    }

    /** Alarms the user pressed Stop on, so a later sync does not schedule them again. */
    fun dismissed(c: Context): Set<String> =
        prefs(c).getStringSet("dismissed", emptySet())?.toSet() ?: emptySet()

    fun dismiss(c: Context, key: String) {
        val s = dismissed(c).toMutableSet()
        if (s.size > 500) s.clear()
        s.add(key)
        prefs(c).edit().putStringSet("dismissed", s).apply()
    }
}
