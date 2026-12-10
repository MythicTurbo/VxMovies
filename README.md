# VxMovies

VxMovies opens the movie site in an app of its own, restyled with the VxMovies logo, name and a
dark, minimal red theme, with pop-ups, redirects and ads blocked. One project builds:

- **VxMovies.apk**: Fire TV, Android TV, phones and tablets (one APK; it detects a TV).
- **VxMovies.exe**: Windows 10/11, a single file with nothing to install.

## Download

Every push to `main` builds both on GitHub and publishes a release. These links always give the newest build:

- APK: https://github.com/MythicTurbo/VxMovies/releases/latest/download/VxMovies.apk
- EXE: https://github.com/MythicTurbo/VxMovies/releases/latest/download/VxMovies.exe

Each release also has copies with the version in the name.

### Firestick

1. Install **Downloader** from the Fire TV app store.
2. Settings > My Fire TV > Developer options > Install unknown apps > turn on **Downloader**.
3. Open Downloader, enter the APK link above and choose **Install**.

## Fire TV remote

| Button | What it does |
| --- | --- |
| Arrows | Move the pointer (hold to go faster). Push against the top or bottom edge to scroll. |
| Center | Click where the pointer is. |
| Play/Pause | Play or pause the video. |
| Rewind / Fast-forward | Skip back or forward 10 seconds. |
| Back | Leave full screen, then go back a page. Press twice on the first page to exit. |
| Menu | Home, Reload, Back/Forward, text size, phone or computer layout, allow a blocked site. |

While a video is full screen and the pointer has faded out, Left and Right skip 10 seconds, Center plays or pauses, and Up or Down brings the pointer back.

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
