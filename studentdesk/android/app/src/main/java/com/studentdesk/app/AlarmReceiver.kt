package com.studentdesk.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val s = Intent(context, AlarmService::class.java)
        s.action = AlarmService.ACTION_RING
        s.putAlarm(intent.getAlarm(), intent.getIntExtra("ring", 0))
        ContextCompat.startForegroundService(context, s)
    }
}
