package com.studentdesk.app

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.pm.PackageManager
import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.widget.Toast
import java.io.File
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

/** What the Student Desk web page can call, as window.AndroidAlarm. */
class AlarmBridge(private val act: MainActivity) {

    /** Receives the list of alarms that should ring on this phone. */
    @JavascriptInterface
    fun sync(json: String) {
        try {
            val arr = JSONArray(json)
            val list = (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                PlanAlarm(
                    o.getString("key"), o.optString("title"), o.optString("note"),
                    o.optString("category", "work"), o.optString("time"), o.getLong("at")
                )
            }
            AlarmScheduler.sync(act.applicationContext, list)
        } catch (e: Exception) {
            // ignore malformed data
        }
    }

    /** A test alarm in 5 seconds. */
    @JavascriptInterface
    fun test() {
        val now = System.currentTimeMillis()
        val a = PlanAlarm("test" + now, "Test alarm", "Student Desk", "work", "Now", now + 5000)
        AlarmScheduler.scheduleRing(act.applicationContext, a, 0, a.at)
    }

    @JavascriptInterface
    fun requestPermissions() {
        act.runOnUiThread { act.fixPermissions() }
    }

    @JavascriptInterface
    fun status(): String {
        val notif = Build.VERSION.SDK_INT < 33 ||
            act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        val exact = Build.VERSION.SDK_INT < 31 ||
            act.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()
        val full = Build.VERSION.SDK_INT < 34 ||
            act.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
        return JSONObject().put("notif", notif).put("exact", exact).put("fullscreen", full)
            .put("ok", notif && exact && full).toString()
    }

    /** Saves a PDF / ZIP made by the page into the phone's Downloads/Student Desk folder. */
    @JavascriptInterface
    fun saveFile(name: String, mime: String, b64: String): Boolean {
        return try {
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            val where: String
            if (Build.VERSION.SDK_INT >= 29) {
                val v = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, "Download/Student Desk")
                }
                val uri = act.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: return false
                act.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                where = "Downloads/Student Desk"
            } else {
                val dir = act.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: return false
                File(dir, name).writeBytes(bytes)
                where = "this app's Downloads folder"
            }
            act.runOnUiThread { Toast.makeText(act, "Saved to $where: $name", Toast.LENGTH_LONG).show() }
            true
        } catch (e: Exception) {
            false
        }
    }
}
