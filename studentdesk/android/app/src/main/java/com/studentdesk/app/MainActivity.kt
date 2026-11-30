package com.studentdesk.app

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.app.AlertDialog
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.MediaStore
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import androidx.core.content.FileProvider
import java.io.File
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast

class MainActivity : Activity() {

    private lateinit var web: WebView
    private var appUrl: String = ""
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var camUri: Uri? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(AlarmBridge(this), "AndroidAlarm")
        // Receipt upload: lets the page open the camera or the file picker
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(w: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                val pick = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "application/pdf"))
                }
                val cam = try {
                    val dir = File(cacheDir, "shots").apply { mkdirs() }
                    val f = File.createTempFile("receipt_", ".jpg", dir)
                    camUri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
                    Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, camUri)
                } catch (e: Exception) { null }
                val chooser = Intent(Intent.ACTION_CHOOSER)
                    .putExtra(Intent.EXTRA_INTENT, pick)
                    .putExtra(Intent.EXTRA_TITLE, "Add receipt")
                if (cam != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(cam))
                return try {
                    startActivityForResult(chooser, 77)
                    true
                } catch (e: Exception) {
                    fileCb = null
                    cb.onReceiveValue(null)
                    false
                }
            }
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host ?: ""
                if (appUrl.isNotEmpty() && host == (Uri.parse(appUrl).host ?: "")) return false
                startActivity(Intent(Intent.ACTION_VIEW, request.url))   // other sites open in the browser
                return true
            }
        }

        val saved = savedUrl()
        if (saved == null) {
            askUrl()
        } else {
            appUrl = saved
            if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(saved)
        }

        val p = getSharedPreferences("app", MODE_PRIVATE)
        if (!p.getBoolean("asked", false)) {
            p.edit().putBoolean("asked", true).apply()
            fixPermissions()
        }
    }

    /** The address saved on first launch, or the one written in Config.kt if it was filled in. */
    private fun savedUrl(): String? {
        val saved = getSharedPreferences("app", MODE_PRIVATE).getString("url", null)
        if (!saved.isNullOrEmpty()) return saved
        return if (Config.APP_URL.contains("YOUR-SITE-NAME")) null else Config.APP_URL
    }

    /** First launch: ask for the Netlify address once. */
    private fun askUrl() {
        val input = EditText(this)
        input.hint = "https://your-name.netlify.app"
        input.inputType = InputType.TYPE_TEXT_VARIATION_URI
        AlertDialog.Builder(this)
            .setTitle("Student Desk address")
            .setMessage("Type your Netlify site address.")
            .setView(input)
            .setCancelable(false)
            .setPositiveButton("Open") { _, _ ->
                var u = input.text.toString().trim()
                if (u.isEmpty()) {
                    askUrl()
                } else {
                    if (!u.startsWith("http")) u = "https://$u"
                    if (!u.endsWith("/")) u += "/"
                    getSharedPreferences("app", MODE_PRIVATE).edit().putString("url", u).apply()
                    appUrl = u
                    web.loadUrl(u)
                }
            }
            .show()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    /** Walks through the permissions an alarm needs, one screen at a time. Call again after each one. */
    fun fixPermissions() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
            return
        }
        if (Build.VERSION.SDK_INT >= 31 && !getSystemService(AlarmManager::class.java).canScheduleExactAlarms()) {
            startActivity(
                Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName"))
            )
            return
        }
        if (Build.VERSION.SDK_INT >= 34 && !getSystemService(NotificationManager::class.java).canUseFullScreenIntent()) {
            startActivity(
                Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$packageName"))
            )
            return
        }
        Toast.makeText(this, "Alarm permissions are all set", Toast.LENGTH_SHORT).show()
    }

    @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == 77) {
            val cb = fileCb
            fileCb = null
            var out: Array<Uri>? = null
            if (resultCode == RESULT_OK) {
                val picked = data?.data
                out = if (picked != null) arrayOf(picked) else camUri?.let { arrayOf(it) }
            }
            cb?.onReceiveValue(out)
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        fixPermissions()
    }
}
