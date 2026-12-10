# VxMovies

VxMovies opens the movie site in an app of its own, restyled with the VxMovies logo, name and a
dark, minimal red theme, with pop-ups, redirects and ads blocked. One project builds:

- **VxMovies.apk**: Fire TV, Android TV, phones and tablets (one APK; it detects a TV).
- **VxMovies.exe**: Windows 10/11, a single file with nothing to install.

## Download

Every push to `main` builds both on GitHub and publishes a release. These links always give the newest build:

- APK (Firestick, Android TV, phones): **vxmovie.s.gy/apk**
- EXE (Windows PC): **vxmovie.s.gy/exe**

### Firestick

1. Install **Downloader** from the Fire TV app store.
2. Settings > My Fire TV > Developer options > Install unknown apps > turn on **Downloader**.
3. Open Downloader, enter `vxmovie.s.gy/apk` and choose **Install**.

## Fire TV remote

| Button | What it does |
| --- | --- |
| Arrows | Move the red highlight between buttons, posters and menus. Rows scroll along with it. |
| Center | Open or press the highlighted item. On a text box it brings up the keyboard. |
| Back | Close a pop-up, jump back to the top if you've scrolled down, then go back a page. Press twice on the first page to exit. |
| Play/Pause | Play or pause the video. |
| Rewind / Fast-forward | Skip back or forward 10 seconds; hold to go faster (30 seconds, then a minute at a time). |
| In the player | Works like the Netflix, Prime Video and Disney+ apps. Left/Right scrub along the bar, showing the time you'll land on; it jumps a moment after you let go, or straight away on Center. Hold to scrub faster. Center pauses or plays and brings up the controls; Up/Down bring them up on the bar; Back while scrubbing stays where you were. |
| Menu, or Left at the left edge | Open the VxMovies menu: a search box at the top (OK brings up the keyboard), then Home, Movies, Series, My List, Account and settings, Watch party, plus reload, text size, layout, mouse pointer on/off and allowing a blocked site. Right or Back closes it. |

While a video plays, Left and Right skip 10 seconds and Center plays or pauses. Up or Down brings up the
player's buttons (subtitles, servers, full screen) to move between; Back or a few seconds' rest puts them away.

For speed on the Firestick, the app switches on the site's own Reduce motion setting the first time it runs
(no blur effects, animations, snowfall or trailers playing behind the home page). It can be turned back on in
the site's settings.

If something can't be reached with the highlight, turn on the mouse pointer from the Menu button: the arrows then
move a pointer (hold to go faster, push against an edge to scroll) and Center clicks.

On phones it is a normal touch app; videos turn sideways when they go full screen. Tap a "blocked" notice to open the menu.

On Windows, F11 is full screen, and right-click has Home and "allow the blocked site".

## The skin (`skin/`)

Shared by both apps:

- `skin.src.js` swaps the site's logo and wordmark for `logomark.svg` and `wordmark.svg`, renames the site to VxMovies everywhere (its email address is removed), recolours its theme (greens and purple accents to red, tinted greys to neutral), replaces the animated background with a minimal one and hides the seasonal decorations.
- `build_skin.py` builds `skin.js` from it with the logos embedded. The workflow runs it on every build.
- `adhosts.txt` lists the ad and tracker hosts both apps block.

## Project layout

- `app/`: the Android app (Kotlin, WebView). `app/release.keystore` is a fixed key so new APKs install over old ones.
- `windows/`: the Windows app (C#, WebView2).
- `.github/workflows/build.yml`: builds both and publishes the release.

## Extras

- **Updates:** when a new version is out, the app offers it when it opens. On the Firestick, allow VxMovies to install apps the first time; after that it's one click. The PC app downloads the new VxMovies.exe, swaps it in and restarts.
- **Watch party:** watch together on different devices. Open Watch party (TV menu, PC right-click menu, or the people button in the player), start one and share the 6-digit code; friends join with it. Play, pause, skips and the next episode stay in sync. No account needed.
- **Continue watching:** if you were part-way through something, a card offers to resume it when the app opens.
- **Next episode:** near the end of an episode, the highlight jumps to Next Episode, so one press plays it.
- **PC install:** VxMovies.exe installs itself the first time you open it (Start menu, desktop shortcut, and Installed apps for uninstalling). Opening any downloaded copy later just updates that one installed app.
- **PC:** the window keeps its size and place, F11 is full screen, and the keyboard's media keys play, pause and skip.
