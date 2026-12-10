using System.Diagnostics;
using System.Reflection;
using Microsoft.Win32;

namespace VxMovies;

/// <summary>
/// Makes VxMovies.exe behave like an installed app. Whichever copy is opened (Downloads,
/// "VxMovies (1).exe", anywhere), it puts itself in %LOCALAPPDATA%\Programs\VxMovies (replacing an
/// older version there), adds Start menu and desktop shortcuts, lists itself in Installed apps and
/// then opens that installed copy. The in-app updater replaces the installed copy in place, so the
/// shortcuts always open the newest version. Logins and settings live separately, in
/// %LOCALAPPDATA%\VxMovies, so they are shared by every version.
/// </summary>
static class Installer
{
    static readonly string Dir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "VxMovies");
    static readonly string Exe = Path.Combine(Dir, "VxMovies.exe");
    static readonly string DataDir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "VxMovies");
    const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\VxMovies";
    static string StartMenuLink => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "VxMovies.lnk");
    static string DesktopLink => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "VxMovies.lnk");

    static Version Mine => Assembly.GetExecutingAssembly().GetName().Version ?? new Version(0, 0);

    /// <summary>True: carry on and open the app here. False: the installed copy was started, so exit.</summary>
    public static bool Run(string[] args)
    {
        if (args.Contains("--uninstall")) { Uninstall(); return false; }
        var me = Environment.ProcessPath;
        if (me == null) return true;
        if (string.Equals(Path.GetFullPath(me), Path.GetFullPath(Exe), StringComparison.OrdinalIgnoreCase))
        {
            // The installed copy: keep the version in Installed apps current after in-app updates.
            try { Register(); } catch (Exception) { }
            return true;
        }
        try
        {
            var first = !File.Exists(Exe);
            Version? installed = null;
            if (!first) Version.TryParse(FileVersionInfo.GetVersionInfo(Exe).FileVersion, out installed);
            if (first || installed == null || Mine > installed)
            {
                Directory.CreateDirectory(Dir);
                if (File.Exists(Exe))
                {
                    // An open window keeps its file locked against overwriting, but not against renaming.
                    var old = Exe + ".old";
                    if (File.Exists(old)) File.Delete(old);
                    File.Move(Exe, old);
                }
                File.Copy(me, Exe, true);
                Register();
            }
            Shortcut(StartMenuLink);
            if (first) Shortcut(DesktopLink);
            Process.Start(new ProcessStartInfo(Exe) { UseShellExecute = true, Arguments = first ? "--installed" : "" });
            return false;
        }
        catch (Exception)
        {
            // Couldn't install (unusual folder permissions): just run from where it is.
            return true;
        }
    }

    static void Register()
    {
        using var k = Registry.CurrentUser.CreateSubKey(UninstallKey);
        k.SetValue("DisplayName", "VxMovies");
        k.SetValue("DisplayVersion", Mine.ToString(3));
        k.SetValue("Publisher", "VxMovies");
        k.SetValue("DisplayIcon", Exe + ",0");
        k.SetValue("InstallLocation", Dir);
        k.SetValue("UninstallString", $"\"{Exe}\" --uninstall");
        k.SetValue("NoModify", 1, RegistryValueKind.DWord);
        k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        try { k.SetValue("EstimatedSize", (int)(new FileInfo(Exe).Length / 1024), RegistryValueKind.DWord); } catch (Exception) { }
    }

    static void Shortcut(string path)
    {
        try
        {
            var shell = Type.GetTypeFromProgID("WScript.Shell");
            if (shell == null) return;
            dynamic sh = Activator.CreateInstance(shell)!;
            dynamic link = sh.CreateShortcut(path);
            link.TargetPath = Exe;
            link.WorkingDirectory = Dir;
            link.IconLocation = Exe + ",0";
            link.Description = "VxMovies";
            link.Save();
        }
        catch (Exception) { }
    }

    static void Uninstall()
    {
        var remove = new TaskDialogButton("Uninstall");
        var removeData = new TaskDialogVerificationCheckBox("Also remove my logins and settings");
        var page = new TaskDialogPage
        {
            Caption = "VxMovies",
            Heading = "Uninstall VxMovies?",
            Text = "This removes the app and its shortcuts.",
            Buttons = { remove, TaskDialogButton.Cancel },
            Verification = removeData,
            DefaultButton = TaskDialogButton.Cancel
        };
        if (TaskDialog.ShowDialog(page) != remove) return;

        foreach (var link in new[] { StartMenuLink, DesktopLink })
            try { File.Delete(link); } catch (Exception) { }
        try { Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false); } catch (Exception) { }
        // This program is running from the folder being removed, so a moment after it closes,
        // a hidden command prompt deletes the folder.
        var cmd = $"/c timeout /t 3 /nobreak >nul & rmdir /s /q \"{Dir}\"";
        if (removeData.Checked) cmd += $" & rmdir /s /q \"{DataDir}\"";
        Process.Start(new ProcessStartInfo("cmd.exe", cmd) { CreateNoWindow = true, UseShellExecute = false });
    }
}
