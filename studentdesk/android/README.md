# Student Desk for Android

A small Android app that shows your Student Desk website and rings **real alarms** for Planner items:
full-screen over the lock screen, sound + vibration, rings 90 seconds, auto-snoozes 2 minutes,
repeats until it has rung 6 times in total (first ring + 5 repeats). Stop ends it for good.

## Build it in the cloud instead (no Android Studio, free)
1. Create a free account at github.com and make a **new private repository** (for example `student-desk-android`).
2. Upload everything inside this `student-desk-android` folder to it, **including the hidden `.github` folder** (on the repository page: Add file > Upload files, drag the folder contents in; if the `.github` folder is not picked up, use Add file > Create new file, name it `.github/workflows/build-apk.yml` and paste in the file's text).
3. Open the **Actions** tab > **Build Student Desk APK** > **Run workflow**. Wait about 5 to 8 minutes.
4. Open the finished run, scroll to **Artifacts**, download **StudentDesk-APK**, unzip it, and send `app-debug.apk` to your phone. Continue from step 5 below.

## Build it with Android Studio (about 20 minutes, first time)
1. Install **Android Studio** (free) from developer.android.com/studio.
2. In Android Studio choose **Open** and pick the `student-desk-android` folder. Let it finish "Gradle sync". Accept any "update/upgrade" prompts it offers.
3. Nothing to edit: the app asks for your Netlify address the first time it opens.
4. Menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**. When done, click **locate** to find `app-debug.apk`.
5. Copy the APK to your phone (USB, Google Drive or email) and open it. Allow "install unknown apps" when asked.
6. Open Student Desk on the phone. Enter your web app URL and access key once.
7. Grant the permission screens it opens: Notifications, **Alarms & reminders**, **Full-screen notifications**.
8. Phone Settings → Apps → Student Desk → Battery → **Unrestricted**.
9. Planner (in the app) → add an item with "Ring an alarm" ticked → Settings → **Test alarm**.

Upload the updated `index.html` to Netlify BEFORE step 6.

## How it fits together
- The web page tells the app which alarms to set (`window.AndroidAlarm.sync`).
- Android's `AlarmManager.setAlarmClock` wakes the phone at the exact time, even asleep or in Doze.
- `AlarmService` plays the alarm sound (alarm volume), vibrates, and shows a full-screen alert
  when the phone is locked or the screen is off. While you are using the phone (for example in a game),
  Android shows a banner with Snooze and Stop instead, like the Clock app.
- Alarms are set again after a phone restart.
