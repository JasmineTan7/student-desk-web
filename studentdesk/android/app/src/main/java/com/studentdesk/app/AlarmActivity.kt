package com.studentdesk.app

import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat

/** The full-screen alarm shown over the lock screen. Closes itself when the ring ends. */
class AlarmActivity : Activity() {

    private val endReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            finish()
        }
    }

    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        build(intent)
        ContextCompat.registerReceiver(
            this, endReceiver, IntentFilter(AlarmService.ACTION_END), ContextCompat.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        build(intent)
    }

    override fun onDestroy() {
        try { unregisterReceiver(endReceiver) } catch (e: Exception) { }
        super.onDestroy()
    }

    private fun build(i: Intent) {
        val a = i.getAlarm()
        val ring = i.getIntExtra("ring", 0)
        val bg = if (a.category == "personal") Color.parseColor("#2563EB") else Color.parseColor("#D8403D")

        val root = LinearLayout(this)
        root.orientation = LinearLayout.VERTICAL
        root.gravity = Gravity.CENTER
        root.setBackgroundColor(bg)
        root.setPadding(48, 48, 48, 48)

        root.addView(label(a.time, 64f, true))
        root.addView(label(a.title, 26f, true))
        if (a.note.isNotEmpty()) root.addView(label(a.note, 18f, false))
        root.addView(label("Ring " + (ring + 1) + " of " + AlarmScheduler.MAX_RINGS, 16f, false))
        root.addView(button("Snooze 2 min") { send(AlarmService.ACTION_SNOOZE, a, ring) })
        root.addView(button("Stop") { send(AlarmService.ACTION_STOP, a, ring) })

        setContentView(root)
    }

    private fun label(text: String, size: Float, bold: Boolean): TextView {
        val t = TextView(this)
        t.text = text
        t.textSize = size
        t.setTextColor(Color.WHITE)
        t.gravity = Gravity.CENTER
        t.setPadding(0, 16, 0, 16)
        if (bold) t.setTypeface(t.typeface, Typeface.BOLD)
        return t
    }

    private fun button(text: String, onClick: () -> Unit): Button {
        val b = Button(this)
        b.text = text
        b.textSize = 20f
        b.setTextColor(Color.BLACK)
        b.setBackgroundColor(Color.WHITE)
        b.setOnClickListener { onClick() }
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 180)
        lp.topMargin = 32
        b.layoutParams = lp
        return b
    }

    private fun send(action: String, a: PlanAlarm, ring: Int) {
        startService(Intent(this, AlarmService::class.java).setAction(action).putAlarm(a, ring))
        finish()
    }
}
