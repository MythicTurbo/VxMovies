package dev.mythic.vxmovies

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.Dialog
import android.app.PendingIntent
import android.app.UiModeManager
import android.content.ComponentCallbacks2
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.os.SystemClock
import android.provider.Settings
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ServiceWorkerClient
import android.webkit.ServiceWorkerController
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.text.InputType
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.roundToInt
import org.json.JSONObject

class MainActivity : Activity() {

    private companion object {
        const val SITE = "cinejoy.pk"
        const val HOME = "https://$SITE/"
        const val BG = 0xFF0B0B0F.toInt()

        /** True once the page shows real content: three loaded pictures, a video, or a search box. */
        const val READY_JS = "(function(){try{if(document.querySelector('video'))return true;" +
            "var im=document.images,n=0;for(var i=0;i<im.length;i++){var m=im[i],r=m.getBoundingClientRect();" +
            "if(r.width>=80&&r.height>=60&&r.bottom>0&&r.top<innerHeight&&m.complete&&m.naturalWidth>0&&++n>=3)return true}" +
            "var f=document.querySelector('input:not([type=hidden])');" +
            "return !!(f&&f.getBoundingClientRect().width>0&&document.body.innerText.length>40)}catch(e){return true}})()"
        const val ACCENT = 0xFFFF3D2E.toInt()
        const val SEEK_SECONDS = 10
        const val RELEASES_API = "https://api.github.com/repos/MythicTurbo/VxMovies/releases/latest"
        const val ACTION_INSTALLED = "dev.mythic.vxmovies.INSTALLED"
        const val DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

        // Scrolls whatever is under the pointer: the nearest scrollable box, or else the page.
        const val SCROLL_JS = """(function(x,y,dx,dy){var e=document.elementFromPoint(x,y);
while(e&&e!==document.body&&e!==document.documentElement){var s=getComputedStyle(e);
if((dy&&e.scrollHeight>e.clientHeight+1&&/(auto|scroll)/.test(s.overflowY))||(dx&&e.scrollWidth>e.clientWidth+1&&/(auto|scroll)/.test(s.overflowX))){e.scrollBy(dx,dy);return}
e=e.parentElement}window.scrollBy(dx,dy)})"""

        // Plays, pauses or seeks the biggest video on the page (or in a same-site frame).
        // Answers "none", or "play|pause|seek,<time>,<duration>".
        const val VIDEO_JS = """(function(a,n){var vs=[];
function collect(d){try{var l=d.querySelectorAll('video');for(var i=0;i<l.length;i++)vs.push(l[i]);
var f=d.querySelectorAll('iframe');for(var j=0;j<f.length;j++){try{if(f[j].contentDocument)collect(f[j].contentDocument)}catch(e){}}}catch(e){}}
collect(document);var v=null,best=-1;
for(var i=0;i<vs.length;i++){var r=vs[i].getBoundingClientRect(),z=r.width*r.height+(vs[i].paused?0:1e9);if(z>best){best=z;v=vs[i]}}
if(!v)return 'none';var k;
if(a==='toggle'){if(v.paused){v.play();k='play'}else{v.pause();k='pause'}}
else{var end=isFinite(v.duration)?v.duration-1:1e9;v.currentTime=Math.max(0,Math.min(end,v.currentTime+n));k='seek'}
return k+','+v.currentTime+','+v.duration})"""

        val OFFLINE_PAGE = """
            <!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
            <style>body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
            background:#0b0b0f;color:#eee;font:22px system-ui,sans-serif;text-align:center}
            p{color:#999;margin:10px 0 30px;font-size:18px}
            button{background:#ff3d2e;color:#fff;border:0;border-radius:10px;padding:16px 40px;font:inherit}</style>
            </head><body><b>Can't load the site</b><p>Check the Fire TV's internet connection, then try again.</p>
            <button onclick="location.href='$HOME'">Try again</button></body></html>
        """.trimIndent()
    }

    private lateinit var stage: FrameLayout
    private lateinit var web: WebView
    private lateinit var fullscreenHolder: FrameLayout
    private lateinit var cursor: CursorView
    private lateinit var hint: TextView
    private lateinit var progress: View
    private var splash: WebView? = null
    private val splashAt = SystemClock.uptimeMillis()
    private val endSplash = Runnable { hideSplash() }
    private var splashWaiting = false
    private var webGone = false
    private var lastUpdateCheck = 0L

    private val prefs by lazy { getSharedPreferences("app", MODE_PRIVATE) }
    // The VxMovies look (logos, name, colours), shared with the Windows app; see skin/skin.src.js.
    private val skinJs by lazy { assets.open("skin.js").bufferedReader().use { it.readText() } }
    // TV remote navigation: arrows move a red highlight between buttons and posters (assets/tvnav.js).
    private val navJs by lazy { assets.open("tvnav.js").bufferedReader().use { it.readText() } }
    // Fire TV and other TVs get remote navigation; phones and tablets are plain touch.
    private val isTv by lazy {
        (getSystemService(UI_MODE_SERVICE) as UiModeManager).currentModeType == Configuration.UI_MODE_TYPE_TELEVISION ||
            !packageManager.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)
    }
    private val density by lazy { resources.displayMetrics.density }
    private val roomy by lazy {
        val am = getSystemService(ACTIVITY_SERVICE) as ActivityManager
        val info = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        !am.isLowRamDevice && info.totalMem > 1_600_000_000L
    }
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null
    private var lastBack = 0L
    private var forgetHistory = false // Back left the player for Home: clear the trail once Home is up
    private var centerDownAt = 0L
    private var lastBlocked: Uri? = null
    // On TVs: false = arrows move the highlight (default), true = arrows move a mouse pointer.
    private var pointer = false
    // The mouse pointer has hovered over the page and the WebView still thinks a mouse is resting there.
    private var mouseOnPage = false
    private var navBusy = false

    private val hideCursor = Runnable { cursor.fade(false) }
    // Invisible (not just transparent) once faded, so it never swallows taps on phones.
    private val hideHint = Runnable {
        hint.animate().alpha(0f).setDuration(300).withEndAction { hint.visibility = View.INVISIBLE }.start()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // With ADB debugging switched on in the device's developer options (and only then), the page
        // can be inspected from a computer's Chrome (chrome://inspect), to find out why something
        // misbehaves on one Firestick. Off for everyone else.
        val adbOn = try { Settings.Global.getInt(contentResolver, Settings.Global.ADB_ENABLED, 0) == 1 } catch (e: Exception) { false }
        WebView.setWebContentsDebuggingEnabled(adbOn)
        web = WebView(this)
        web.setBackgroundColor(BG)
        fullscreenHolder = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            visibility = View.GONE
        }
        stage = FrameLayout(this)
        stage.addView(web, fill())
        stage.addView(fullscreenHolder, fill())

        cursor = CursorView(this)
        progress = View(this).apply {
            setBackgroundColor(ACCENT)
            pivotX = 0f
            scaleX = 0f
        }
        hint = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            gravity = Gravity.CENTER
            setPadding(dp(18), dp(10), dp(18), dp(10))
            background = GradientDrawable().apply {
                setColor(0xDD111118.toInt())
                cornerRadius = dp(12).toFloat()
            }
            alpha = 0f
            visibility = View.INVISIBLE
        }

        val root = FrameLayout(this)
        root.addView(stage, fill())
        // The animated VxMovies loading screen, until the site has drawn its first page.
        splash = WebView(this).apply {
            setBackgroundColor(BG)
            isFocusable = false
            isVerticalScrollBarEnabled = false
            webViewClient = object : WebViewClient() {
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    if (splash === view) { splash = null; maybeCheckForUpdate() }
                    (view.parent as? ViewGroup)?.removeView(view)
                    view.destroy()
                    return true
                }
            }
            loadUrl("file:///android_asset/loading.html")
        }
        root.addView(splash, fill())
        stage.postDelayed(endSplash, 25000)
        root.addView(progress, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP))
        root.addView(hint, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.TOP or Gravity.CENTER_HORIZONTAL
        ).apply { topMargin = dp(28) })
        root.addView(cursor, fill())
        setContentView(root)
        AdBlock.load(this)
        pointer = isTv && prefs.getBoolean("pointer", false)
        if (isTv && !pointer) cursor.visibility = View.GONE
        if (isTv && !prefs.getBoolean("navHint", false)) {
            prefs.edit().putBoolean("navHint", true).apply()
            hint.postDelayed({ showHint("Arrows move, the middle button opens\nLeft at the edge or the Menu button: pages and settings") }, 2500)
        }
        if (!isTv) {
            cursor.visibility = View.GONE
            // Phones have no Menu button: tapping a "blocked" notice opens the menu instead.
            hint.setOnClickListener { if (hint.alpha > 0.1f) showMenu() }
        }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            loadWithOverviewMode = true
            useWideViewPort = true
            // Pop-ups are caught in onCreateWindow below: links to the site open here, ads are dropped.
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            textZoom = prefs.getInt("textZoom", 100)
            if (prefs.getBoolean("desktop", isTv)) userAgentString = DESKTOP_UA
            // Draw the page just past the screen edges ahead of time, so scrolling doesn't stutter. It
            // costs memory, so only on devices with room to spare (not 1 GB Firesticks).
            if (Build.VERSION.SDK_INT >= 23 && roomy) offscreenPreRaster = true
        }
        // No scroll bars to fade in and out on every move.
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)

        // Run the skin before each page draws, so the site's own logo and colours never show.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, skinJs, setOf("https://$SITE", "https://*.$SITE"))
            if (isTv) WebViewCompat.addDocumentStartJavaScript(web, navJs, setOf("*"))
        }
        // The site's service worker fetches some files itself; give those the same treatment.
        if (Build.VERSION.SDK_INT >= 24) {
            ServiceWorkerController.getInstance().setServiceWorkerClient(object : ServiceWorkerClient() {
                override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? =
                    intercept(request.url)
            })
        }

        web.webViewClient = object : WebViewClient() {
            // On a Firestick short of memory, Android can shut down the engine that draws the page.
            // Unhandled, that closes the whole app; instead, start the screen again on the same page.
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                webGone = true
                (view.parent as? ViewGroup)?.removeView(view)
                view.destroy()
                if (!isFinishing) recreate()
                return true
            }

            // The site changes page without reloading: remember each one, so a restart reopens it.
            override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
                if (isSite(Uri.parse(url))) prefs.edit().putString("last", url).apply()
                // Back from the player went Home: forget the pages before, so the next Back doesn't
                // walk back into the last show.
                if (forgetHistory && (Uri.parse(url).path ?: "/") == "/") {
                    forgetHistory = false
                    view.clearHistory()
                }
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.isForMainFrame && blockNavigation(request.url)

            @Suppress("OVERRIDE_DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean =
                blockNavigation(Uri.parse(url))

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                intercept(request.url)

            // Older WebViews can't run the skin at document start: apply it as soon as the page shows.
            override fun onPageCommitVisible(view: WebView, url: String) {
                applySkin(view, url)
            }

            override fun onPageFinished(view: WebView, url: String) {
                applySkin(view, url)
                if (splash != null && !splashWaiting) {
                    splashWaiting = true
                    waitForContent(SystemClock.uptimeMillis())
                }
                if (isSite(Uri.parse(url))) prefs.edit().putString("last", url).apply()
            }

            @Suppress("OVERRIDE_DEPRECATION")
            override fun onReceivedError(view: WebView, errorCode: Int, description: String?, failingUrl: String?) {
                view.loadDataWithBaseURL(null, OFFLINE_PAGE, "text/html", "utf-8", null)
                stage.removeCallbacks(endSplash)
                hideSplash()
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                if (splash != null) return
                progress.animate().cancel()
                if (newProgress >= 100) {
                    progress.scaleX = 1f
                    progress.animate().alpha(0f).setDuration(300).start()
                } else {
                    progress.alpha = 1f
                    progress.scaleX = newProgress / 100f
                }
            }

            override fun onShowCustomView(view: View, callback: WebChromeClient.CustomViewCallback) {
                if (customView != null) {
                    callback.onCustomViewHidden()
                    return
                }
                customView = view
                customCallback = callback
                fullscreenHolder.addView(view, fill())
                fullscreenHolder.visibility = View.VISIBLE
                cursor.fade(false)
                if (!isTv) {
                    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    immersive(true)
                }
            }

            override fun onHideCustomView() {
                leaveFullscreen()
            }

            // No grey play-button poster on videos that haven't started yet.
            override fun getDefaultVideoPoster(): Bitmap = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)

            override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
                // Hand the page a throwaway WebView, read the first address it tries to open, then decide.
                val probe = WebView(this@MainActivity)
                var done = false
                fun decide(uri: Uri) {
                    if (done || uri.scheme == "about" || uri.scheme == null) return
                    done = true
                    if (isAllowed(uri)) web.loadUrl(uri.toString()) else showHint("Blocked a pop-up")
                    probe.post { probe.destroy() }
                }
                probe.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                        decide(request.url)
                        return true
                    }

                    @Suppress("OVERRIDE_DEPRECATION")
                    override fun shouldOverrideUrlLoading(v: WebView, url: String): Boolean {
                        decide(Uri.parse(url))
                        return true
                    }

                    override fun onPageStarted(v: WebView, url: String, favicon: Bitmap?) {
                        v.stopLoading()
                        decide(Uri.parse(url))
                    }

                    override fun onRenderProcessGone(v: WebView, detail: RenderProcessGoneDetail): Boolean {
                        done = true
                        v.destroy()
                        return true
                    }
                }
                (resultMsg.obj as WebView.WebViewTransport).webView = probe
                resultMsg.sendToTarget()
                return true
            }
        }

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState)
        } else {
            // Reopen the last page, unless it was the player: opening the app shouldn't drop you
            // back into a show. Home has the Continue watching card for that.
            val last = prefs.getString("last", null)?.let { Uri.parse(it) }
            val reopen = last != null && isSite(last) && (last.path ?: "").startsWith("/watch/").not()
            web.loadUrl(if (reopen) last.toString() else HOME)
        }
        if (isTv) scheduleHide()
    }

    // ---------- skin and blocking ----------

    private fun applySkin(view: WebView, url: String) {
        // Both scripts do nothing if they're already running.
        if (isSite(Uri.parse(url))) view.evaluateJavascript(skinJs, null)
        if (isTv) {
            view.evaluateJavascript(navJs, null)
            if (pointer) view.evaluateJavascript("window.__vxNav&&__vxNav.show(false)", null)
        }
    }

    /** Our logos in place of the site's, and empty answers for ads and the site's Christmas files. */
    private fun intercept(url: Uri): WebResourceResponse? {
        val host = url.host ?: return null
        val file = url.lastPathSegment?.lowercase() ?: ""
        if (isSite(url) && (url.path ?: "").startsWith("/brand/") && file.endsWith(".svg")) {
            val logo = if ("wordmark" in file) "wordmark.svg" else "logomark.svg"
            return WebResourceResponse("image/svg+xml", "utf-8", assets.open(logo))
        }
        val christmas = file.startsWith("xmas.") || file.startsWith("xmas-")
        if (!christmas && !AdBlock.blocks(host)) return null
        val type = when {
            file.endsWith(".css") -> "text/css"
            file.endsWith(".js") -> "application/javascript"
            else -> "text/plain"
        }
        return WebResourceResponse(type, "utf-8", ByteArrayInputStream(ByteArray(0)))
    }

    @Suppress("DEPRECATION")
    private fun immersive(on: Boolean) {
        window.decorView.systemUiVisibility = if (on) {
            View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        } else 0
    }

    // ---------- navigation rules ----------

    private fun isSite(uri: Uri): Boolean {
        val host = uri.host ?: return false
        return host == SITE || host.endsWith(".$SITE")
    }

    private fun isAllowed(uri: Uri): Boolean {
        if (uri.scheme != "http" && uri.scheme != "https") return false
        val host = uri.host ?: return false
        return isSite(uri) || host in prefs.getStringSet("allowed", emptySet())!!
    }

    /** True when a main-page navigation should be stopped: ads that redirect the page, app links, other sites. */
    private fun blockNavigation(uri: Uri): Boolean {
        if (isAllowed(uri)) return false
        if (uri.scheme == "http" || uri.scheme == "https") {
            lastBlocked = uri
            showHint("Blocked a redirect to ${uri.host}\n" + if (isTv) "Menu button to allow it" else "Tap here to allow it")
        } else {
            showHint("Blocked a redirect")
        }
        return true
    }

    // ---------- remote control ----------

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val down = event.action == KeyEvent.ACTION_DOWN
        val pointerKey = event.keyCode in intArrayOf(
            KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER
        )
        // On phones arrows and Enter (from a keyboard) go to the page as usual.
        if (!isTv && pointerKey) return super.dispatchKeyEvent(event)
        when (event.keyCode) {
            KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN,
            KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT -> {
                if (down) { if (pointer) onArrow(event) else navMove(event) }
                return true
            }
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER -> {
                if (pointer) onSelect(down, event) else if (down && event.repeatCount == 0) navSelect()
                return true
            }
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE -> {
                if (down && event.repeatCount == 0) video("toggle", 0)
                return true
            }
            KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> {
                if (down) holdSeek(1, event)
                return true
            }
            KeyEvent.KEYCODE_MEDIA_REWIND -> {
                if (down) holdSeek(-1, event)
                return true
            }
            KeyEvent.KEYCODE_MENU -> {
                if (!down) showMenu()
                return true
            }
            KeyEvent.KEYCODE_BACK -> {
                if (!down) { if (pointer) onBack() else navBack() }
                return true
            }
        }
        return super.dispatchKeyEvent(event)
    }

    // ---------- remote navigation (the red highlight) ----------

    private fun navMove(e: KeyEvent) {
        // Holding a direction: skip repeats while the page is still working on the last move.
        if (navBusy && e.repeatCount > 0) return
        val dir = when (e.keyCode) {
            KeyEvent.KEYCODE_DPAD_LEFT -> "left"
            KeyEvent.KEYCODE_DPAD_RIGHT -> "right"
            KeyEvent.KEYCODE_DPAD_UP -> "up"
            else -> "down"
        }
        // A mouse left resting on the page (from the pointer mode) would open the site's preview cards
        // as rows scroll underneath it: send it away first.
        if (mouseOnPage) parkMouse()
        navBusy = true
        web.evaluateJavascript("window.__vxNav?__vxNav.move('$dir',${e.repeatCount > 0}):'none'") { raw ->
            navBusy = false
            when (raw?.trim('"')) {
                "seek-" -> holdSeek(-1, e)
                "seek+" -> holdSeek(1, e)
                // Left past the left edge opens the menu, like the side menu in other TV apps.
                "edge" -> if (dir == "left" && e.repeatCount == 0) showMenu()
                // A page without the script (an error page, or a player on another site): scroll it.
                "none", null -> {
                    val dy = when (dir) { "up" -> -1; "down" -> 1; else -> 0 }
                    if (dy != 0) scrollAt(web.width / 2f, web.height / 2f, 0f, dy * web.height * 0.5f)
                    else if (customView != null) video("seek", if (dir == "left") -SEEK_SECONDS else SEEK_SECONDS)
                }
            }
        }
    }

    private fun navSelect() {
        web.evaluateJavascript("window.__vxNav?__vxNav.select():'none'") { raw ->
            val r = raw?.trim('"') ?: return@evaluateJavascript
            when {
                r == "toggle" -> video("toggle", 0)
                r == "none" && customView != null -> video("toggle", 0)
                // Text boxes and players get a real tap, so the keyboard opens and players react.
                r.contains(',') -> {
                    val parts = r.split(',')
                    val fx = parts[0].toFloatOrNull() ?: return@evaluateJavascript
                    val fy = parts.getOrNull(1)?.toFloatOrNull() ?: return@evaluateJavascript
                    tapAt(fx * web.width, fy * web.height)
                }
            }
        }
    }

    /** Back closes a pop-up or the player's controls first, then does the usual. */
    private fun navBack() {
        web.evaluateJavascript("window.__vxNav?__vxNav.back():'no'") { raw ->
            when (raw?.trim('"')) {
                "handled" -> {}
                // A hover card is open (the site's preview of a poster): the mouse leaving closes it.
                "unhover" -> parkMouse()
                else -> onBack()
            }
        }
    }

    private fun tapAt(x: Float, y: Float) {
        val downTime = SystemClock.uptimeMillis()
        for (action in intArrayOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
            val ev = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, x, y, 0)
            ev.source = InputDevice.SOURCE_TOUCHSCREEN
            web.dispatchTouchEvent(ev)
            ev.recycle()
        }
    }

    private fun setPointer(on: Boolean) {
        pointer = on
        prefs.edit().putBoolean("pointer", on).apply()
        web.evaluateJavascript("window.__vxNav&&__vxNav.show(${!on})", null)
        if (on) {
            cursor.visibility = View.VISIBLE
            wakeCursor()
            showHint("Mouse pointer on: arrows move it, the middle button clicks")
        } else {
            parkMouse()
            cursor.fade(false)
            cursor.visibility = View.GONE
            showHint("Arrows move between items, the middle button opens")
        }
    }

    // ---------- mouse pointer (optional on TVs) ----------

    private fun onArrow(e: KeyEvent) {
        val dx = when (e.keyCode) { KeyEvent.KEYCODE_DPAD_LEFT -> -1; KeyEvent.KEYCODE_DPAD_RIGHT -> 1; else -> 0 }
        val dy = when (e.keyCode) { KeyEvent.KEYCODE_DPAD_UP -> -1; KeyEvent.KEYCODE_DPAD_DOWN -> 1; else -> 0 }

        // Watching full screen with the pointer hidden: left and right skip, up and down bring the pointer back.
        if (customView != null && !cursor.shown) {
            if (dx != 0) video("seek", dx * SEEK_SECONDS) else wakeCursor()
            return
        }
        wakeCursor()

        // Holding a direction speeds the pointer up.
        val speed = dp(5) * (1f + minOf(e.repeatCount, 14) * 0.45f)
        val w = cursor.width - 1f
        val h = cursor.height - 1f
        val nx = cursor.cx + dx * speed
        val ny = cursor.cy + dy * speed
        val x = nx.coerceIn(0f, w)
        val y = ny.coerceIn(0f, h)
        // Pushing against an edge scrolls the page instead.
        if (nx != x || ny != y) {
            scrollAt(x, y, if (nx != x) dx * speed * 4 else 0f, if (ny != y) dy * speed * 4 else 0f)
        }
        cursor.moveTo(x, y)
        hover(x, y)
    }

    private fun onSelect(down: Boolean, e: KeyEvent) {
        if (customView != null && !cursor.shown) {
            if (down && e.repeatCount == 0) video("toggle", 0)
            return
        }
        if (down && e.repeatCount == 0) {
            wakeCursor()
            centerDownAt = SystemClock.uptimeMillis()
            touch(MotionEvent.ACTION_DOWN, centerDownAt)
            cursor.press(true)
        } else if (!down && centerDownAt != 0L) {
            touch(MotionEvent.ACTION_UP, centerDownAt)
            centerDownAt = 0L
            cursor.press(false)
            wakeCursor()
        }
    }

    private fun onBack() {
        if (customView != null) {
            leaveFullscreen()
            return
        }
        // In the player, Back goes Home (not to the episode or film watched before this one).
        val watching = web.url?.let { Uri.parse(it) }
        if (watching != null && isSite(watching) && (watching.path ?: "").startsWith("/watch/")) {
            forgetHistory = true
            web.loadUrl(HOME)
            return
        }
        if (web.canGoBack()) {
            web.goBack()
            return
        }
        // Opened straight onto a film or show (the app reopens where you left off): Back goes Home
        // first, rather than offering to exit.
        val here = web.url?.let { Uri.parse(it) }
        if (here != null && isSite(here) && (here.path ?: "/") != "/") {
            web.loadUrl(HOME)
            return
        }
        val now = SystemClock.uptimeMillis()
        if (now - lastBack < 2000) {
            finish()
        } else {
            lastBack = now
            showHint("Press Back again to exit")
        }
    }

    private fun wakeCursor() {
        if (!isTv || !pointer) return
        cursor.fade(true)
        cursor.removeCallbacks(hideCursor)
        cursor.postDelayed(hideCursor, if (customView != null) 3000L else 8000L)
    }

    private fun scheduleHide() {
        cursor.removeCallbacks(hideCursor)
        cursor.postDelayed(hideCursor, 8000L)
    }

    /** A tap at the pointer, sent to whatever is showing: the page or the full-screen player. */
    private fun touch(action: Int, downTime: Long) {
        val ev = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, cursor.cx, cursor.cy, 0)
        ev.source = InputDevice.SOURCE_TOUCHSCREEN
        stage.dispatchTouchEvent(ev)
        ev.recycle()
    }

    /**
     * Takes the mouse off the page: up to the top edge (off any poster), then out of the window, so the
     * WebView stops treating a spot on the page as hovered.
     */
    private fun parkMouse() {
        mouseOnPage = false
        val x = web.width / 2f
        mouseEvent(MotionEvent.ACTION_HOVER_MOVE, x, 1f)
        mouseEvent(MotionEvent.ACTION_HOVER_EXIT, x, 1f)
    }

    private fun mouseEvent(action: Int, x: Float, y: Float) {
        val props = arrayOf(MotionEvent.PointerProperties().apply {
            id = 0
            toolType = MotionEvent.TOOL_TYPE_MOUSE
        })
        val coords = arrayOf(MotionEvent.PointerCoords().apply {
            this.x = x
            this.y = y
        })
        val now = SystemClock.uptimeMillis()
        val ev = MotionEvent.obtain(now, now, action, 1, props, coords, 0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_MOUSE, 0)
        stage.dispatchGenericMotionEvent(ev)
        ev.recycle()
    }

    /** Mouse-style hover, so players show their controls and menus open on hover. */
    private fun hover(x: Float, y: Float) {
        mouseOnPage = true
        val props = arrayOf(MotionEvent.PointerProperties().apply {
            id = 0
            toolType = MotionEvent.TOOL_TYPE_MOUSE
        })
        val coords = arrayOf(MotionEvent.PointerCoords().apply {
            this.x = x
            this.y = y
        })
        val now = SystemClock.uptimeMillis()
        val ev = MotionEvent.obtain(
            now, now, MotionEvent.ACTION_HOVER_MOVE, 1, props, coords,
            0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_MOUSE, 0
        )
        stage.dispatchGenericMotionEvent(ev)
        ev.recycle()
    }

    @Suppress("DEPRECATION")
    private fun scrollAt(x: Float, y: Float, dx: Float, dy: Float) {
        if (customView != null) return
        val s = web.scale.takeIf { it > 0f } ?: density
        val js = "$SCROLL_JS(${(x / s).roundToInt()},${(y / s).roundToInt()},${(dx / s).roundToInt()},${(dy / s).roundToInt()})"
        web.evaluateJavascript(js, null)
    }

    // ---------- video ----------

    private var seekRun = 0
    private var seekHeldSince = 0L
    private var lastSeekAt = 0L

    /**
     * Skipping with the remote. A press skips 10 seconds; holding speeds up: 30-second steps after
     * a second, then a minute at a time. The bubble shows the total jump and where it lands.
     */
    private fun holdSeek(dir: Int, e: KeyEvent) {
        val now = SystemClock.uptimeMillis()
        if (e.repeatCount == 0) { seekRun = 0; seekHeldSince = now }
        else if (now - lastSeekAt < 180) return
        lastSeekAt = now
        val held = now - seekHeldSince
        val step = dir * when { held < 1200 -> SEEK_SECONDS; held < 3500 -> 30; else -> 60 }
        seekRun += step
        video("seek", step, seekRun)
    }

    private fun video(action: String, seconds: Int, run: Int? = null) {
        web.evaluateJavascript("$VIDEO_JS('$action',$seconds)") { raw ->
            val parts = (raw ?: "").trim('"').split(',')
            if (parts.size < 3) {
                // The player lives somewhere the page script can't reach: press its own keyboard keys instead.
                val key = when {
                    action == "toggle" -> KeyEvent.KEYCODE_SPACE
                    seconds > 0 -> KeyEvent.KEYCODE_DPAD_RIGHT
                    else -> KeyEvent.KEYCODE_DPAD_LEFT
                }
                web.requestFocus()
                web.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, key))
                web.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, key))
                return@evaluateJavascript
            }
            val time = clock(parts[1].toDoubleOrNull())
            val total = clock(parts[2].toDoubleOrNull())
            val label = when (parts[0]) {
                "play" -> "Playing"
                "pause" -> "Paused"
                else -> (if ((run ?: seconds) >= 0) "+" else "-") + clock(Math.abs(run ?: seconds).toDouble())
            }
            showHint(if (parts[0] == "seek") "$label   \u2192  $time / $total" else "$label   $time / $total")
        }
    }

    private fun clock(seconds: Double?): String {
        if (seconds == null || seconds.isNaN() || seconds.isInfinite()) return "--:--"
        val t = seconds.toLong()
        val h = t / 3600
        val m = t % 3600 / 60
        val s = t % 60
        return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
    }

    private fun leaveFullscreen() {
        val view = customView ?: return
        customView = null
        fullscreenHolder.removeView(view)
        fullscreenHolder.visibility = View.GONE
        customCallback?.onCustomViewHidden()
        customCallback = null
        if (!isTv) {
            immersive(false)
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
    }

    // ---------- menu ----------

    private var menu: Dialog? = null

    private class MenuItem(val label: String, val current: Boolean = false, val action: () -> Unit)

    /** The VxMovies menu: a panel that slides in from the left, with the site's pages and app options. */
    private fun showMenu() {
        if (menu?.isShowing == true) return
        val desktop = prefs.getBoolean("desktop", isTv)
        val url = web.url?.let { Uri.parse(it) }
        val path = if (url != null && isSite(url)) url.path ?: "/" else ""
        val browse = listOf(
            MenuItem("Home", path == "/") { goTo("/") },
            MenuItem("Movies", path.startsWith("/movies")) { goTo("/movies") },
            MenuItem("Series", path.startsWith("/series")) { goTo("/series") },
            MenuItem("My List", path.startsWith("/lists")) { goTo("/lists") },
            MenuItem("Account and settings") { goTo("you") },
            MenuItem("Watch party") { web.evaluateJavascript("window.__vxParty&&__vxParty.open()", null) }
        )
        val app = mutableListOf(
            MenuItem("Reload") { web.reload() },
            MenuItem("Bigger text") { setTextZoom(web.settings.textZoom + 15) },
            MenuItem("Smaller text") { setTextZoom(web.settings.textZoom - 15) },
            MenuItem(if (desktop) "Use the phone layout" else "Use the computer layout") {
                prefs.edit().putBoolean("desktop", !desktop).apply()
                web.settings.userAgentString = if (desktop) null else DESKTOP_UA
                web.reload()
            }
        )
        if (isTv) app.add(MenuItem(if (pointer) "Use the remote highlight" else "Use a mouse pointer") { setPointer(!pointer) })
        lastBlocked?.let { blocked ->
            app.add(MenuItem("Allow ${blocked.host} and open it") {
                val allowed = HashSet(prefs.getStringSet("allowed", emptySet())!!)
                blocked.host?.let { allowed.add(it) }
                prefs.edit().putStringSet("allowed", allowed).apply()
                lastBlocked = null
                web.loadUrl(blocked.toString())
            })
        }
        app.add(MenuItem("Exit") { finish() })

        val dialog = Dialog(this, android.R.style.Theme_Translucent_NoTitleBar)
        val list = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(26), dp(16), dp(22))
        }

        // Header: the logo and the name, "Vx" in red.
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), 0, 0, dp(18))
        }
        header.addView(ImageView(this).apply { setImageResource(R.drawable.ic_launcher_foreground) },
            LinearLayout.LayoutParams(dp(52), dp(52)).apply { marginStart = -dp(8) })
        header.addView(TextView(this).apply {
            text = SpannableString("VxMovies").apply {
                setSpan(ForegroundColorSpan(ACCENT), 0, 2, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        })
        list.addView(header)

        // A search box at the top, like the big TV apps: OK opens the keyboard, and the keyboard's
        // search key shows the results.
        val box = EditText(this).apply {
            hint = "Search films and shows"
            setHintTextColor(0x80FFFFFF.toInt())
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            isSingleLine = true
            inputType = InputType.TYPE_CLASS_TEXT
            imeOptions = EditorInfo.IME_ACTION_SEARCH or EditorInfo.IME_FLAG_NO_EXTRACT_UI
            // Just moving onto it with the arrows doesn't pop the keyboard up; OK does.
            setShowSoftInputOnFocus(false)
            setPadding(dp(14), dp(11), dp(14), dp(11))
            compoundDrawablePadding = dp(10)
            val icon = resources.getDrawable(android.R.drawable.ic_menu_search, theme).mutate().apply {
                setTint(0xB3FFFFFF.toInt())
                setBounds(0, 0, dp(20), dp(20))
            }
            setCompoundDrawablesRelative(icon, null, null, null)
            background = searchBoxBackground()
            if (path.startsWith("/search")) web.url?.let { Uri.parse(it).getQueryParameter("q") }?.let { setText(it); setSelection(it.length) }
            setOnClickListener {
                requestFocus()
                (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).showSoftInput(this, 0)
            }
            setOnEditorActionListener { v, action, ev ->
                val enter = ev?.keyCode == KeyEvent.KEYCODE_ENTER && ev.action == KeyEvent.ACTION_DOWN
                if (action == EditorInfo.IME_ACTION_SEARCH || action == EditorInfo.IME_ACTION_DONE || enter) {
                    (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(v.windowToken, 0)
                    dialog.dismiss()
                    searchFor(v.text.toString().trim())
                    true
                } else false
            }
        }
        list.addView(box, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            .apply { bottomMargin = dp(8) })

        var first: View? = null
        var currentRow: View? = null
        fun section(title: String, items: List<MenuItem>) {
            list.addView(TextView(this).apply {
                text = title.uppercase()
                setTextColor(0x73FFFFFF)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                letterSpacing = 0.14f
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                setPadding(dp(14), dp(10), 0, dp(6))
            })
            for (item in items) {
                val row = TextView(this).apply {
                    text = item.label
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                    typeface = Typeface.create(if (item.current) "sans-serif-medium" else "sans-serif", Typeface.NORMAL)
                    setTextColor(ColorStateList(
                        arrayOf(intArrayOf(android.R.attr.state_focused), intArrayOf(android.R.attr.state_pressed), intArrayOf()),
                        intArrayOf(Color.WHITE, Color.WHITE, if (item.current) 0xFFFF6B5E.toInt() else 0xC8FFFFFF.toInt())
                    ))
                    setPadding(dp(14), dp(10), dp(14), dp(10))
                    isFocusable = true
                    isClickable = true
                    background = menuRowBackground()
                    setOnClickListener {
                        dialog.dismiss()
                        item.action()
                    }
                }
                list.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                    .apply { bottomMargin = dp(2) })
                if (first == null) first = row
                if (item.current) currentRow = row
            }
        }
        section("Browse", browse)
        section("App", app)

        val panelWidth = dp(300)
        val panel = FrameLayout(this).apply {
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(0xFA16161C.toInt(), 0xFA0B0B0F.toInt()))
            addView(ScrollView(this@MainActivity).apply {
                isVerticalScrollBarEnabled = false
                addView(list)
            }, fill())
            // A faint line down the right edge.
            addView(View(this@MainActivity).apply { setBackgroundColor(0x14FFFFFF) },
                FrameLayout.LayoutParams(dp(1), ViewGroup.LayoutParams.MATCH_PARENT, Gravity.END))
        }
        dialog.setContentView(panel)
        dialog.window?.apply {
            setLayout(panelWidth, ViewGroup.LayoutParams.MATCH_PARENT)
            setGravity(Gravity.START)
            addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
            setDimAmount(0.6f)
            setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)
        }
        // Right or the Menu button again closes it, as Back does.
        dialog.setOnKeyListener { _, code, ev ->
            when {
                // (Not while typing in the search box, where Right moves along the words.)
                code == KeyEvent.KEYCODE_DPAD_RIGHT && ev.action == KeyEvent.ACTION_DOWN &&
                    !(box.hasFocus() && box.text.isNotEmpty()) -> { dialog.dismiss(); true }
                code == KeyEvent.KEYCODE_MENU && ev.action == KeyEvent.ACTION_UP -> { dialog.dismiss(); true }
                else -> false
            }
        }
        dialog.setOnDismissListener { menu = null }
        menu = dialog
        dialog.show()
        panel.translationX = -panelWidth.toFloat()
        panel.animate().translationX(0f).setDuration(220).setInterpolator(DecelerateInterpolator()).start()
        (currentRow ?: first)?.requestFocus()
    }

    /** The menu's search box: a soft grey pill, with the red highlight when it's picked. */
    private fun searchBoxBackground() = StateListDrawable().apply {
        val on = GradientDrawable().apply {
            cornerRadius = dp(24).toFloat()
            setColor(0x33FF3D2E)
            setStroke(dp(2), ACCENT)
        }
        addState(intArrayOf(android.R.attr.state_focused), on)
        addState(intArrayOf(), GradientDrawable().apply {
            cornerRadius = dp(24).toFloat()
            setColor(0x14FFFFFF)
            setStroke(dp(1), 0x1FFFFFFF)
        })
    }

    /**
     * Shows the results for a search from the menu. The site searches as you type in its own box,
     * so this fills that in (opening the search page first if needed); a full load is the fallback.
     */
    private fun searchFor(q: String) {
        if (q.isEmpty()) { goTo("search"); return }
        val url = "https://$SITE/search?q=" + Uri.encode(q)
        if (web.url?.let { isSite(Uri.parse(it)) } != true) { web.loadUrl(url); return }
        val js = "(function(q){var set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;" +
            "function fill(){var i=document.querySelector('input[placeholder^=\"Search\"]');if(!i)return false;" +
            "set.call(i,q);i.dispatchEvent(new Event('input',{bubbles:true}));i.blur();return true}" +
            "if(location.pathname.indexOf('/search')===0&&fill())return 'ok';" +
            "var b=document.querySelector('.mobile-nav-bar button:not([aria-label])');if(!b)return 'none';b.click();" +
            "var n=0,t=setInterval(function(){if(fill()||++n>60)clearInterval(t)},100);return 'ok'})(" + JSONObject.quote(q) + ")"
        web.evaluateJavascript(js) { raw -> if (raw?.trim('"') != "ok") web.loadUrl(url) }
    }

    /** A rounded red highlight for the menu row that's selected. */
    private fun menuRowBackground() = StateListDrawable().apply {
        val on = GradientDrawable().apply {
            cornerRadius = dp(12).toFloat()
            setColor(0x33FF3D2E)
            setStroke(dp(2), ACCENT)
        }
        addState(intArrayOf(android.R.attr.state_focused), on)
        addState(intArrayOf(android.R.attr.state_pressed), on)
        addState(intArrayOf(), GradientDrawable().apply { cornerRadius = dp(12).toFloat(); setColor(Color.TRANSPARENT) })
    }

    /**
     * Opens one of the site's pages. The site's own tab bar (hidden on the TV) does it instantly,
     * without a reload; "search" and "you" are buttons there rather than links.
     */
    private fun goTo(where: String) {
        val js = "(function(w){var b=document.querySelector('.mobile-nav-bar'),t=null;" +
            "if(w==='search')t=b&&b.querySelector('button:not([aria-label])');" +
            "else if(w==='you')t=b&&b.querySelector('button[aria-label=\"You\"]');" +
            "else t=(b&&b.querySelector('a[href=\"'+w+'\"]'))||document.querySelector('a[href=\"'+w+'\"]');" +
            "if(t){t.click();return 'ok'}return 'none'})('$where')"
        val onSite = web.url?.let { isSite(Uri.parse(it)) } == true
        if (!onSite) { web.loadUrl(if (where.startsWith("/")) "https://$SITE$where" else HOME); return }
        web.evaluateJavascript(js) { raw ->
            if (raw?.trim('"') == "ok") return@evaluateJavascript
            when (where) {
                "search" -> web.loadUrl("https://$SITE/search")
                "you" -> showHint("Account and settings aren't on this page")
                else -> web.loadUrl("https://$SITE$where")
            }
        }
    }

    private fun setTextZoom(zoom: Int) {
        val z = zoom.coerceIn(70, 200)
        web.settings.textZoom = z
        prefs.edit().putInt("textZoom", z).apply()
        showHint("Text size $z%")
    }

    // ---------- helpers ----------

    private fun showHint(text: String) {
        hint.text = text
        hint.visibility = View.VISIBLE
        hint.animate().cancel()
        hint.alpha = 1f
        hint.removeCallbacks(hideHint)
        hint.postDelayed(hideHint, 2000)
    }

    private fun dp(v: Int) = (v * density).roundToInt()

    /**
     * The page file arriving isn't the page being ready: the site then builds itself and loads its
     * posters. Keep the loading screen up until pictures are actually showing (or 12 seconds pass).
     */
    private fun waitForContent(since: Long) {
        if (splash == null) return
        web.evaluateJavascript(READY_JS) { raw ->
            val now = SystemClock.uptimeMillis()
            if (raw == "true" || now - since > 12000) {
                // Give the logo animation time to play its entrance, then a moment for the page to settle.
                stage.removeCallbacks(endSplash)
                stage.postDelayed(endSplash, maxOf(350L, 2200L - (now - splashAt)))
            } else {
                stage.postDelayed({ waitForContent(since) }, 300)
            }
        }
    }

    // ---------- updates ----------

    private class Update(val version: String, val apk: String)

    private var pendingUpdate: Update? = null
    private var installWaiting = false
    private var updateDialog: Dialog? = null
    private var updateText: TextView? = null

    private fun currentVersion(): String =
        try { packageManager.getPackageInfo(packageName, 0).versionName ?: "0" } catch (e: Exception) { "0" }

    private fun newer(a: String, b: String): Boolean {
        val x = a.split('.').map { it.toIntOrNull() ?: 0 }
        val y = b.split('.').map { it.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(x.size, y.size)) {
            val d = x.getOrElse(i) { 0 } - y.getOrElse(i) { 0 }
            if (d != 0) return d > 0
        }
        return false
    }

    /**
     * Checks for a newer VxMovies each time the app is opened. TVs and phones keep the app running in
     * the background, so opening it from the home screen only resumes it: the check runs on resume too,
     * at most every 10 minutes, and never while the update box is already up.
     */
    private fun maybeCheckForUpdate() {
        val now = SystemClock.uptimeMillis()
        if (updateDialog != null || installWaiting || (lastUpdateCheck != 0L && now - lastUpdateCheck < 10 * 60 * 1000)) return
        lastUpdateCheck = now
        stage.postDelayed({ if (!isFinishing && updateDialog == null) checkForUpdate() }, 2500)
    }

    /** Asks GitHub whether there's a newer VxMovies, and offers it. */
    private fun checkForUpdate() {
        Thread {
            try {
                val conn = URL(RELEASES_API).openConnection() as HttpURLConnection
                conn.connectTimeout = 8000
                conn.readTimeout = 8000
                conn.setRequestProperty("Accept", "application/vnd.github+json")
                conn.setRequestProperty("User-Agent", "VxMovies")
                val json = JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
                val version = json.getString("tag_name").removePrefix("v")
                val assets = json.getJSONArray("assets")
                var apk: String? = null
                for (i in 0 until assets.length()) {
                    val a = assets.getJSONObject(i)
                    if (a.getString("name").endsWith(".apk")) apk = a.getString("browser_download_url")
                }
                if (apk != null && newer(version, currentVersion())) {
                    val update = Update(version, apk)
                    runOnUiThread { if (!isFinishing) offerUpdate(update) }
                }
            } catch (e: Exception) {
                // No internet or GitHub unreachable: try again the next time the app is opened.
                runOnUiThread { lastUpdateCheck = 0L }
            }
        }.start()
    }

    private fun offerUpdate(update: Update) {
        if (updateDialog != null) return
        pendingUpdate = update
        val dialog = Dialog(this, android.R.style.Theme_Translucent_NoTitleBar)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(26), dp(22), dp(26), dp(22))
            background = GradientDrawable().apply {
                cornerRadius = dp(20).toFloat()
                setColor(0xF7141419.toInt())
                setStroke(dp(1), 0x1FFFFFFF)
            }
        }
        val head = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        head.addView(ImageView(this).apply { setImageResource(R.drawable.ic_launcher_foreground) },
            LinearLayout.LayoutParams(dp(52), dp(52)).apply { marginStart = -dp(10) })
        head.addView(TextView(this).apply {
            text = "Update available"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 21f)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        })
        box.addView(head)
        val body = TextView(this).apply {
            text = "VxMovies ${update.version} is ready to install. Your logins, lists and settings stay as they are."
            setTextColor(0xB3FFFFFF.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setLineSpacing(0f, 1.15f)
            setPadding(0, dp(10), 0, dp(18))
        }
        updateText = body
        box.addView(body)
        val buttons = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.END }
        fun button(label: String, primary: Boolean, onClick: () -> Unit) = TextView(this).apply {
            text = label
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(if (primary) Color.WHITE else 0xCCFFFFFF.toInt())
            setPadding(dp(20), dp(11), dp(20), dp(11))
            isFocusable = true
            isClickable = true
            background = StateListDrawable().apply {
                val r = dp(24).toFloat()
                val focus = GradientDrawable().apply { cornerRadius = r; setColor(if (primary) ACCENT else 0x33FFFFFF); setStroke(dp(2), Color.WHITE) }
                addState(intArrayOf(android.R.attr.state_focused), focus)
                addState(intArrayOf(android.R.attr.state_pressed), focus)
                addState(intArrayOf(), GradientDrawable().apply { cornerRadius = r; setColor(if (primary) ACCENT else 0x14FFFFFF) })
            }
            setOnClickListener { onClick() }
        }
        val later = button("Later", false) { dialog.dismiss() }
        val now = button("Update now", true) {
            buttons.visibility = View.GONE
            dialog.setCancelable(false)
            startUpdate(update)
        }
        buttons.addView(later)
        buttons.addView(now, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            .apply { marginStart = dp(12) })
        box.addView(buttons)
        dialog.setContentView(box)
        dialog.window?.apply {
            setLayout(minOf(dp(460), (resources.displayMetrics.widthPixels * 0.9).toInt()), ViewGroup.LayoutParams.WRAP_CONTENT)
            setGravity(Gravity.CENTER)
            addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
            setDimAmount(0.6f)
        }
        dialog.setOnDismissListener { updateDialog = null; updateText = null }
        updateDialog = dialog
        dialog.show()
        now.requestFocus()
    }

    private fun canInstall() = Build.VERSION.SDK_INT < 26 || packageManager.canRequestPackageInstalls()

    private fun startUpdate(update: Update) {
        if (!canInstall()) {
            // Android 8 and newer ask once whether VxMovies may install apps.
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
                installWaiting = true
                updateText?.text = "Turn on \"Allow from this source\" for VxMovies, then press Back to carry on."
                return
            } catch (e: Exception) {
                // No such settings screen (some Fire TV versions): Android asks during the install instead.
            }
        }
        downloadUpdate(update)
    }

    /** Streams the new APK straight into Android's installer, showing progress, then asks to install. */
    private fun downloadUpdate(update: Update) {
        updateText?.text = "Downloading the update..."
        Thread {
            try {
                val conn = URL(update.apk).openConnection() as HttpURLConnection
                conn.connectTimeout = 10000
                conn.readTimeout = 20000
                conn.setRequestProperty("User-Agent", "VxMovies")
                val size = conn.contentLength.toLong()
                val installer = packageManager.packageInstaller
                val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                val id = installer.createSession(params)
                installer.openSession(id).use { session ->
                    session.openWrite("VxMovies.apk", 0, if (size > 0) size else -1).use { out ->
                        conn.inputStream.use { input ->
                            val buf = ByteArray(64 * 1024)
                            var done = 0L
                            var shown = -1
                            while (true) {
                                val n = input.read(buf)
                                if (n < 0) break
                                out.write(buf, 0, n)
                                done += n
                                val pct = if (size > 0) (done * 100 / size).toInt() else -1
                                if (pct != shown && pct >= 0) {
                                    shown = pct
                                    runOnUiThread { updateText?.text = "Downloading the update... $pct%" }
                                }
                            }
                        }
                        session.fsync(out)
                    }
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
                    val pending = PendingIntent.getActivity(this, 7,
                        Intent(this, MainActivity::class.java).setAction(ACTION_INSTALLED), flags)
                    session.commit(pending.intentSender)
                }
                runOnUiThread { updateText?.text = "Installing... choose Install, then Open when it's done." }
            } catch (e: Exception) {
                runOnUiThread {
                    updateDialog?.dismiss()
                    showHint("Couldn't download the update. Try again later, or use vxmovie.s.gy/apk in Downloader.")
                }
            }
        }.start()
    }

    /** Android's installer reporting back: it may need you to confirm first. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action != ACTION_INSTALLED) return
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                @Suppress("DEPRECATION")
                val confirm = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                    else intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                if (confirm != null) startActivity(confirm)
            }
            PackageInstaller.STATUS_SUCCESS -> updateDialog?.dismiss()
            else -> {
                updateDialog?.dismiss()
                val why = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)
                showHint("The update didn't install" + (if (why.isNullOrBlank()) "" else ": $why"))
            }
        }
    }

    private fun hideSplash() {
        val v = splash ?: return
        splash = null
        maybeCheckForUpdate()
        progress.alpha = 0f
        v.animate().alpha(0f).setDuration(450).withEndAction {
            (v.parent as? ViewGroup)?.removeView(v)
            v.destroy()
        }.start()
    }

    private fun fill() = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)

    // ---------- lifecycle ----------

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        web.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        if (installWaiting && canInstall()) { installWaiting = false; pendingUpdate?.let { downloadUpdate(it) } }
        else if (splash == null && !installWaiting) maybeCheckForUpdate()
    }

    /** Android says memory is short: let go of the page's picture cache before it has to close the page. */
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW && !webGone) web.clearCache(false)
    }

    override fun onDestroy() {
        if (!webGone) web.destroy()
        splash?.destroy()
        splash = null
        super.onDestroy()
    }
}
