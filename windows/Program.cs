using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace VxMovies;

static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}

/// <summary>
/// VxMovies for Windows: the site in a window of its own, with the VxMovies skin (shared with the
/// Android app), pop-ups and redirects blocked, ads and the site's Christmas files blocked, and F11
/// for full screen. Right-click the page for Home and to allow a site that was blocked.
/// </summary>
sealed class MainForm : Form
{
    const string Site = "cinejoy.pk";
    const string Home = "https://cinejoy.pk/";
    static readonly Color Bg = Color.FromArgb(11, 11, 15);

    // F11 and Esc reach the page first, so the page passes them back to the window.
    const string KeysJs = """
        (function () {
          if (window.top !== window || window.__vxKeys || !window.chrome || !chrome.webview) return;
          window.__vxKeys = true;
          addEventListener('keydown', function (e) {
            if (e.key === 'F11') { e.preventDefault(); chrome.webview.postMessage('F11'); }
            else if (e.key === 'Escape' && !document.fullscreenElement) chrome.webview.postMessage('Escape');
          }, true);
        })();
        """;

    readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Bg };
    // The animated VxMovies loading screen, laid over the page until the site has loaded.
    WebView2? splash = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Bg };
    readonly DateTime started = DateTime.UtcNow;
    // Our own title bar in place of Windows': no title text, just VxMovies' own buttons.
    readonly TitleBar bar = new() { Dock = DockStyle.Top, BackColor = Bg };
    readonly CaptionButton minButton = new(Glyph.Minimize);
    readonly CaptionButton maxButton = new(Glyph.Maximize);
    readonly CaptionButton closeButton = new(Glyph.Close);
    readonly Label hint = new()
    {
        AutoSize = true,
        Visible = false,
        Padding = new Padding(14, 8, 14, 8),
        BackColor = Color.FromArgb(24, 24, 30),
        ForeColor = Color.White,
        Font = new Font("Segoe UI", 10.5f),
    };
    readonly System.Windows.Forms.Timer hintTimer = new() { Interval = 2500 };

    readonly string dataDir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "VxMovies");
    readonly HashSet<string> adHosts;
    readonly HashSet<string> allowed;

    CoreWebView2Environment? env;
    Uri? lastBlocked;
    bool fullscreen;
    FormWindowState savedState;
    Rectangle savedBounds;

    string LastPath => Path.Combine(dataDir, "last.txt");
    string AllowedPath => Path.Combine(dataDir, "allowed.txt");

    public MainForm()
    {
        Text = "VxMovies";
        BackColor = Bg;
        Icon = new Icon(Resource("icon.ico"));
        MinimumSize = new Size(640, 400);
        Size = new Size(1280, 800);
        StartPosition = FormStartPosition.CenterScreen;

        Directory.CreateDirectory(dataDir);
        adHosts = ResourceText("adhosts.txt")
            .Split('\n')
            .Select(l => l.Split('#')[0].Trim().ToLowerInvariant())
            .Where(l => l.Length > 0)
            .ToHashSet();
        allowed = File.Exists(AllowedPath)
            ? File.ReadAllLines(AllowedPath).Select(l => l.Trim()).Where(l => l.Length > 0).ToHashSet()
            : new HashSet<string>();

        minButton.Click += (_, _) => WindowState = FormWindowState.Minimized;
        maxButton.Click += (_, _) =>
            WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
        closeButton.Click += (_, _) => Close();
        bar.Controls.Add(minButton);
        bar.Controls.Add(maxButton);
        bar.Controls.Add(closeButton);

        Controls.Add(web);
        Controls.Add(bar);
        Controls.Add(hint);
        Controls.Add(splash!);
        splash!.BringToFront();
        hint.BringToFront();
        hintTimer.Tick += (_, _) => { hintTimer.Stop(); hint.Visible = false; };
        Resize += (_, _) =>
        {
            maxButton.Glyph = WindowState == FormWindowState.Maximized ? Glyph.Restore : Glyph.Maximize;
            PlaceHint();
        };
        SizeBar();
        Load += async (_, _) => await StartAsync();
    }

    async Task StartAsync()
    {
        try
        {
            env = await CoreWebView2Environment.CreateAsync(
                null, Path.Combine(dataDir, "WebView2"),
                new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
            if (splash != null)
            {
                await splash.EnsureCoreWebView2Async(env);
                splash.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                splash.CoreWebView2.Settings.IsStatusBarEnabled = false;
                splash.CoreWebView2.NavigateToString(ResourceText("loading.html"));
            }
            await web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this,
                "VxMovies needs the Microsoft Edge WebView2 Runtime, which this PC doesn't have.\n\n" +
                "The download page will open now. Install it, then start VxMovies again.",
                "VxMovies", MessageBoxButtons.OK, MessageBoxIcon.Information);
            Process.Start(new ProcessStartInfo("https://go.microsoft.com/fwlink/p/?LinkId=2124703") { UseShellExecute = true });
            Close();
            return;
        }

        var core = web.CoreWebView2;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;

        await core.AddScriptToExecuteOnDocumentCreatedAsync(ResourceText("skin.js"));
        await core.AddScriptToExecuteOnDocumentCreatedAsync(KeysJs);

        try
        {
            // Also catch what the site's service worker fetches.
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
                CoreWebView2WebResourceRequestSourceKinds.All);
        }
        catch (Exception)
        {
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
        }
        core.WebResourceRequested += OnResource;
        core.NewWindowRequested += OnNewWindow;
        core.NavigationStarting += OnNavigationStarting;
        core.ContainsFullScreenElementChanged += (_, _) => SetFullscreen(core.ContainsFullScreenElement);
        core.SourceChanged += (_, _) =>
        {
            if (IsSite(core.Source)) File.WriteAllText(LastPath, core.Source);
        };
        core.WebMessageReceived += OnPageMessage;
        core.NavigationCompleted += async (_, _) => await HideSplashAsync();
        _ = Task.Delay(20000).ContinueWith(_ =>
        {
            if (!IsDisposed) BeginInvoke(new Action(async () => await HideSplashAsync()));
        });
        core.ContextMenuRequested += OnContextMenu;

        var last = File.Exists(LastPath) ? File.ReadAllText(LastPath).Trim() : "";
        core.Navigate(IsSite(last) ? last : Home);
    }

    async Task HideSplashAsync()
    {
        var s = splash;
        if (s == null) return;
        splash = null;
        // Let the logo finish its entrance and the site paint, then fade out.
        var wait = 1900 - (int)(DateTime.UtcNow - started).TotalMilliseconds;
        await Task.Delay(Math.Max(400, wait));
        try { await s.ExecuteScriptAsync("document.body.classList.add('out')"); } catch (Exception) { }
        await Task.Delay(480);
        Controls.Remove(s);
        s.Dispose();
    }

    // ---------- blocking and logos ----------

    void OnResource(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        if (!Uri.TryCreate(e.Request.Uri, UriKind.Absolute, out var uri)) return;
        var file = Path.GetFileName(uri.AbsolutePath).ToLowerInvariant();

        if (IsSite(uri) && uri.AbsolutePath.StartsWith("/brand/") && file.EndsWith(".svg"))
        {
            e.Response = Respond(Resource(file.Contains("wordmark") ? "wordmark.svg" : "logomark.svg"), "image/svg+xml");
            return;
        }

        var christmas = file.StartsWith("xmas.") || file.StartsWith("xmas-");
        if (christmas || IsAdHost(uri.Host))
        {
            var type = file.EndsWith(".css") ? "text/css" : file.EndsWith(".js") ? "application/javascript" : "text/plain";
            e.Response = Respond(new MemoryStream(), type);
        }
    }

    CoreWebView2WebResourceResponse Respond(Stream body, string type) =>
        env!.CreateWebResourceResponse(body, 200, "OK", $"Content-Type: {type}\r\nAccess-Control-Allow-Origin: *");

    bool IsAdHost(string host)
    {
        var h = host.ToLowerInvariant();
        while (true)
        {
            if (adHosts.Contains(h)) return true;
            var dot = h.IndexOf('.');
            if (dot < 0 || dot == h.LastIndexOf('.')) return false;
            h = h[(dot + 1)..];
        }
    }

    void OnNewWindow(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        // Links to the site open in this window; ad pop-ups are dropped.
        e.Handled = true;
        if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) && IsAllowed(uri)) web.CoreWebView2.Navigate(e.Uri);
        else ShowHint("Blocked a pop-up");
    }

    void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri)) return;
        if (uri.Scheme is "about" or "data" || IsAllowed(uri)) return;
        e.Cancel = true;
        if (uri.Scheme is "http" or "https")
        {
            lastBlocked = uri;
            ShowHint($"Blocked a redirect to {uri.Host}  (right-click to allow it)");
        }
        else
        {
            ShowHint("Blocked a redirect");
        }
    }

    bool IsSite(Uri uri) =>
        uri.Host.Equals(Site, StringComparison.OrdinalIgnoreCase) ||
        uri.Host.EndsWith("." + Site, StringComparison.OrdinalIgnoreCase);

    bool IsSite(string url) => Uri.TryCreate(url, UriKind.Absolute, out var uri) && IsSite(uri);

    bool IsAllowed(Uri uri) =>
        uri.Scheme is "http" or "https" && (IsSite(uri) || allowed.Contains(uri.Host.ToLowerInvariant()));

    // ---------- menu, keys, full screen ----------

    void OnContextMenu(object? sender, CoreWebView2ContextMenuRequestedEventArgs e)
    {
        var items = e.MenuItems;
        var at = 0;
        void Add(string label, Action action)
        {
            var item = env!.CreateContextMenuItem(label, null, CoreWebView2ContextMenuItemKind.Command);
            item.CustomItemSelected += (_, _) => BeginInvoke(action);
            items.Insert(at++, item);
        }

        Add("VxMovies home", () => web.CoreWebView2.Navigate(Home));
        Add(fullscreen ? "Exit full screen (F11)" : "Full screen (F11)", () => SetFullscreen(!fullscreen));
        var blocked = lastBlocked;
        if (blocked != null)
        {
            Add($"Allow {blocked.Host} and open it", () =>
            {
                allowed.Add(blocked.Host.ToLowerInvariant());
                File.WriteAllLines(AllowedPath, allowed);
                lastBlocked = null;
                web.CoreWebView2.Navigate(blocked.ToString());
            });
        }
        items.Insert(at, env!.CreateContextMenuItem("", null, CoreWebView2ContextMenuItemKind.Separator));
    }

    void OnPageMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        string message;
        try { message = e.TryGetWebMessageAsString(); }
        catch (ArgumentException) { return; }

        if (message == "F11") SetFullscreen(!fullscreen);
        else if (message == "Escape" && fullscreen && !web.CoreWebView2.ContainsFullScreenElement) SetFullscreen(false);
    }

    void SetFullscreen(bool on)
    {
        if (on == fullscreen) return;
        fullscreen = on;
        if (on)
        {
            savedState = WindowState;
            if (WindowState == FormWindowState.Maximized) WindowState = FormWindowState.Normal;
            savedBounds = Bounds;
            bar.Visible = false;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = Screen.FromControl(this).Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            bar.Visible = true;
            Bounds = savedBounds;
            WindowState = savedState;
        }
    }

    void ShowHint(string text)
    {
        hint.Text = text;
        hint.Visible = true;
        PlaceHint();
        hint.BringToFront();
        hintTimer.Stop();
        hintTimer.Start();
    }

    void PlaceHint()
    {
        hint.Left = Math.Max(0, (ClientSize.Width - hint.Width) / 2);
        hint.Top = (bar.Visible ? bar.Height : 0) + 16;
    }

    // ---------- custom title bar ----------
    // Windows still treats the window as a normal one (snap, edge resizing, shadow, rounded corners),
    // but the strip it would draw its title bar in now belongs to the app.

    const int WM_NCCALCSIZE = 0x83, WM_NCHITTEST = 0x84;
    const int HTCLIENT = 1, HTCAPTION = 2, HTTOP = 12, HTTOPLEFT = 13, HTTOPRIGHT = 14;

    int Px(int px) => (int)Math.Round(px * DeviceDpi / 96.0);

    void SizeBar()
    {
        bar.Height = Px(32);
        foreach (var b in new[] { minButton, maxButton, closeButton }) b.Width = Px(46);
        PlaceHint();
    }

    protected override void OnDpiChanged(DpiChangedEventArgs e)
    {
        base.OnDpiChanged(e);
        SizeBar();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        SizeBar();
        int dark = 1, border = 0x00302A2A; // COLORREF 0x00BBGGRR: #2A2A30
        Native.DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));   // dark frame
        Native.DwmSetWindowAttribute(Handle, 34, ref border, sizeof(int)); // thin border colour (Windows 11)
        Native.SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0004 | 0x0020); // re-measure the frame
    }

    protected override void WndProc(ref Message m)
    {
        var custom = FormBorderStyle != FormBorderStyle.None;
        if (custom && m.Msg == WM_NCCALCSIZE && m.WParam != IntPtr.Zero)
        {
            // Keep Windows' side and bottom borders (they're the invisible resize edges) but drop its title bar.
            var before = Marshal.PtrToStructure<Native.RECT>(m.LParam);
            base.WndProc(ref m);
            var after = Marshal.PtrToStructure<Native.RECT>(m.LParam);
            after.Top = before.Top + (Native.IsZoomed(m.HWnd) ? FrameThickness() : 0);
            Marshal.StructureToPtr(after, m.LParam, false);
            m.Result = IntPtr.Zero;
            return;
        }
        if (custom && m.Msg == WM_NCHITTEST)
        {
            base.WndProc(ref m);
            if (m.Result != (IntPtr)HTCLIENT) return;
            var lp = m.LParam.ToInt64();
            var pt = PointToClient(new Point((short)(lp & 0xFFFF), (short)((lp >> 16) & 0xFFFF)));
            var edge = Px(5);
            if (!Native.IsZoomed(m.HWnd) && pt.Y < edge)
                m.Result = (IntPtr)(pt.X < edge * 2 ? HTTOPLEFT : pt.X >= ClientSize.Width - edge * 2 ? HTTOPRIGHT : HTTOP);
            else if (bar.Visible && pt.Y < bar.Height)
                m.Result = (IntPtr)HTCAPTION; // drag, double-click to maximize, snap, right-click menu
            return;
        }
        base.WndProc(ref m);
    }

    int FrameThickness()
    {
        var dpi = (uint)DeviceDpi;
        return Native.GetSystemMetricsForDpi(33, dpi) + Native.GetSystemMetricsForDpi(92, dpi); // SM_CYFRAME + SM_CXPADDEDBORDER
    }

    // ---------- embedded files ----------

    static Stream Resource(string name)
    {
        using var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)
            ?? throw new FileNotFoundException(name);
        var copy = new MemoryStream();
        s.CopyTo(copy);
        copy.Position = 0;
        return copy;
    }

    static string ResourceText(string name)
    {
        using var reader = new StreamReader(Resource(name));
        return reader.ReadToEnd();
    }
}

/// <summary>The title bar strip: lets mouse events through to the window so Windows handles dragging.</summary>
sealed class TitleBar : Panel
{
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x84) { m.Result = (IntPtr)(-1); return; } // WM_NCHITTEST -> HTTRANSPARENT
        base.WndProc(ref m);
    }
}

enum Glyph { Minimize, Maximize, Restore, Close }

/// <summary>A minimize, maximize/restore or close button drawn in the VxMovies style.</summary>
sealed class CaptionButton : Control
{
    static readonly Color Ink = Color.FromArgb(244, 242, 238);
    static readonly Color Red = Color.FromArgb(255, 61, 46);
    Glyph glyph;
    bool hover, down;

    public CaptionButton(Glyph glyph)
    {
        this.glyph = glyph;
        Dock = DockStyle.Right;
        TabStop = false;
        Cursor = Cursors.Default;
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                 ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
        SetStyle(ControlStyles.Selectable, false);
    }

    public Glyph Glyph
    {
        get => glyph;
        set { if (glyph != value) { glyph = value; Invalidate(); } }
    }

    protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
    protected override void OnMouseLeave(EventArgs e) { hover = down = false; Invalidate(); base.OnMouseLeave(e); }
    protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { down = true; Invalidate(); } base.OnMouseDown(e); }
    protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        var back = Parent?.BackColor ?? Color.Black;
        g.Clear(back);
        var close = glyph == Glyph.Close;
        if (hover)
        {
            using var fill = new SolidBrush(close
                ? (down ? Color.FromArgb(214, 48, 36) : Red)
                : Color.FromArgb(down ? 22 : 14, 255, 255, 255));
            g.FillRectangle(fill, ClientRectangle);
        }

        var k = DeviceDpi / 96f;
        var size = (int)Math.Round(10 * k);
        var x = (Width - size) / 2;
        var y = (Height - size) / 2;
        var ink = hover ? Color.White : Color.FromArgb(185, Ink);
        using var pen = new Pen(ink, Math.Max(1f, (float)Math.Round(k)));

        switch (glyph)
        {
            case Glyph.Minimize:
                g.DrawLine(pen, x, y + size / 2, x + size, y + size / 2);
                break;
            case Glyph.Maximize:
                g.DrawRectangle(pen, x, y, size, size);
                break;
            case Glyph.Restore:
                var o = (int)Math.Round(2 * k);
                g.DrawRectangle(pen, x, y + o, size - o, size - o);
                g.DrawLines(pen, new[] { new Point(x + o, y + o), new Point(x + o, y), new Point(x + size, y),
                                         new Point(x + size, y + size - o), new Point(x + size - o, y + size - o) });
                break;
            case Glyph.Close:
                g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                g.DrawLine(pen, x, y, x + size, y + size);
                g.DrawLine(pen, x + size, y, x, y + size);
                break;
        }
    }
}

static class Native
{
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }

    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern int GetSystemMetricsForDpi(int index, uint dpi);
    [DllImport("user32.dll")]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr hWnd, int attr, ref int value, int size);
}
