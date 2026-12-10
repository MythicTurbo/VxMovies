using System.Diagnostics;
using System.Reflection;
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

        Controls.Add(web);
        Controls.Add(hint);
        hint.BringToFront();
        hintTimer.Tick += (_, _) => { hintTimer.Stop(); hint.Visible = false; };
        Resize += (_, _) => PlaceHint();
        Load += async (_, _) => await StartAsync();
    }

    async Task StartAsync()
    {
        try
        {
            env = await CoreWebView2Environment.CreateAsync(
                null, Path.Combine(dataDir, "WebView2"),
                new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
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
        core.DocumentTitleChanged += (_, _) =>
        {
            var t = core.DocumentTitle;
            Text = string.IsNullOrWhiteSpace(t) || t.Contains("cinejoy", StringComparison.OrdinalIgnoreCase) ? "VxMovies" : t;
        };
        core.SourceChanged += (_, _) =>
        {
            if (IsSite(core.Source)) File.WriteAllText(LastPath, core.Source);
        };
        core.WebMessageReceived += OnPageMessage;
        core.ContextMenuRequested += OnContextMenu;

        var last = File.Exists(LastPath) ? File.ReadAllText(LastPath).Trim() : "";
        core.Navigate(IsSite(last) ? last : Home);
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
            FormBorderStyle = FormBorderStyle.None;
            Bounds = Screen.FromControl(this).Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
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
        hint.Top = 24;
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
