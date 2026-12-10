package dev.mythic.vxmovies

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.app.UiModeManager
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.os.SystemClock
import android.util.TypedValue
import android.view.Gravity
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.ServiceWorkerClient
import android.webkit.ServiceWorkerController
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import kotlin.math.roundToInt

class MainActivity : Activity() {

    private companion object {
        const val SITE = "cinejoy.pk"
        const val HOME = "https://$SITE/"
        const val BG = 0xFF0B0B0F.toInt()
        const val ACCENT = 0xFFFF3D2E.toInt()
        const val SEEK_SECONDS = 10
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
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null
    private var lastBack = 0L
    private var centerDownAt = 0L
    private var lastBlocked: Uri? = null
    // On TVs: false = arrows move the highlight (default), true = arrows move a mouse pointer.
    private var pointer = false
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
            loadUrl("file:///android_asset/loading.html")
        }
        root.addView(splash, fill())
        stage.postDelayed(endSplash, 20000)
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
            hint.postDelayed({ showHint("Arrows move between items, the middle button opens\nMenu button for more") }, 2500)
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
            // Draw the page just past the screen edges ahead of time, so scrolling doesn't stutter.
            if (Build.VERSION.SDK_INT >= 23) offscreenPreRaster = true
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
                if (splash != null) {
                    // Let the logo animation finish its entrance, and the site paint, before revealing it.
                    stage.removeCallbacks(endSplash)
                    stage.postDelayed(endSplash, maxOf(400L, 1900L - (SystemClock.uptimeMillis() - splashAt)))
                }
                if (isSite(Uri.parse(url))) prefs.edit().putString("last", url).apply()
            }

            @Suppress("OVERRIDE_DEPRECATION")
            override fun onReceivedError(view: WebView, errorCode: Int, description: String?, failingUrl: String?) {
                view.loadDataWithBaseURL(null, OFFLINE_PAGE, "text/html", "utf-8", null)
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
                }
                (resultMsg.obj as WebView.WebViewTransport).webView = probe
                resultMsg.sendToTarget()
                return true
            }
        }

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState)
        } else {
            val last = prefs.getString("last", null)
            web.loadUrl(if (last != null && isSite(Uri.parse(last))) last else HOME)
        }
        if (isTv) scheduleHide()
    }

    // ---------- skin and blocking ----------

    private fun applySkin(view: WebView, url: String) {
        // Both scripts do nothing if they're already running.
        if (isSite(Uri.parse(url))) view.evaluateJavascript(skinJs, null)
        if (isTv) view.evaluateJavascript(navJs, null)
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
                if (down) video("seek", SEEK_SECONDS)
                return true
            }
            KeyEvent.KEYCODE_MEDIA_REWIND -> {
                if (down) video("seek", -SEEK_SECONDS)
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
        navBusy = true
        web.evaluateJavascript("window.__vxNav?__vxNav.move('$dir',${e.repeatCount > 0}):'none'") { raw ->
            navBusy = false
            when (raw?.trim('"')) {
                "seek-" -> video("seek", -SEEK_SECONDS)
                "seek+" -> video("seek", SEEK_SECONDS)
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
            if (raw?.trim('"') != "handled") onBack()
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
        if (web.canGoBack()) {
            web.goBack()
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

    /** Mouse-style hover, so players show their controls and menus open on hover. */
    private fun hover(x: Float, y: Float) {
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

    private fun video(action: String, seconds: Int) {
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
                else -> if (seconds > 0) "+${seconds}s" else "${seconds}s"
            }
            showHint("$label   $time / $total")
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

    private fun showMenu() {
        val desktop = prefs.getBoolean("desktop", isTv)
        val items = mutableListOf("Home", "Reload", "Go back", "Go forward", "Bigger text", "Smaller text",
            if (desktop) "Use the phone version of the site" else "Use the computer version of the site")
        if (isTv) items.add(if (pointer) "Use the remote highlight (no pointer)" else "Use a mouse pointer")
        val blocked = lastBlocked
        if (blocked != null) items.add("Allow ${blocked.host} and open it")
        items.add("Exit")

        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle(R.string.app_name)
            .setItems(items.toTypedArray()) { _, which ->
                val item = items[which]
                when {
                    item == "Home" -> web.loadUrl(HOME)
                    item == "Reload" -> web.reload()
                    item == "Go back" -> if (web.canGoBack()) web.goBack()
                    item == "Go forward" -> if (web.canGoForward()) web.goForward()
                    item == "Bigger text" -> setTextZoom(web.settings.textZoom + 15)
                    item == "Smaller text" -> setTextZoom(web.settings.textZoom - 15)
                    item == "Use a mouse pointer" -> setPointer(true)
                    item == "Use the remote highlight (no pointer)" -> setPointer(false)
                    item.startsWith("Use the") -> {
                        prefs.edit().putBoolean("desktop", !desktop).apply()
                        web.settings.userAgentString = if (desktop) null else DESKTOP_UA
                        web.reload()
                    }
                    item.startsWith("Allow") && blocked != null -> {
                        val allowed = HashSet(prefs.getStringSet("allowed", emptySet())!!)
                        blocked.host?.let { allowed.add(it) }
                        prefs.edit().putStringSet("allowed", allowed).apply()
                        lastBlocked = null
                        web.loadUrl(blocked.toString())
                    }
                    item == "Exit" -> finish()
                }
            }
            .show()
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

    private fun hideSplash() {
        val v = splash ?: return
        splash = null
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
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }
}
