# Leta All-in-One Video (Firefox)

<p align="left">
<!-- SIZE IMAGE 128 PIXELS - REPLACE THE PLACEHOLDER BELOW WITH THE REAL OG IMAGE URL (GitHub user-attachments) -->
<img src="https://github.com/user-attachments/assets/e8b90401-b71f-428f-8fa5-51a851291adb" alt="OG" width="15%">
</p>

---

<p align="center">
  <em>Hi, I'm Leta - the mascot of all projects under the LetaLab umbrella!</em><br><br>
  <em>Andrzej brought me to life using Inkscape! I am related to Tux!</em><br>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/e6230a1e-3fbd-48f7-965c-fdb42e52d370" alt="icon-512" width="220">
</p>

---

**Your video player, set up once. YouTube quality, default speed, black bar cropping for ultrawide screens, and no more "Continue watching?"**

Videos rarely play the way you would set them up yourself. YouTube starts at whatever quality it guesses, every video begins at normal speed, a movie with black bars wastes half of an ultrawide monitor, and a long playlist stops itself to ask if you are still there. This extension puts the four fixes in one small popup, each on its own tab with its own switch, and every one of them is off until you turn it on.

"Leta All-in-One Video" is a small extension for Firefox, on both desktop and Android, and it's part of the LetaLab family of projects - you can find the rest of them at [https://LetaLab.eu](https://letalab.eu). It replaces two earlier LetaLab extensions, Leta Go UltraWide and Leta Change YouTube Quality, and adds two new features on top of them. A separate version for Chrome, Edge, Brave, and other Chromium based browsers is also available.

Website is created by me and I do everything that is in my limited power to make it [safe and private](https://www.ssllabs.com/ssltest/analyze.html?d=letalab.eu&hideResults=on&latest).
<!-- DO NOT IGNORE THE SCREENSHOT "SSLLabs Server testing results" BELOW - YOU ARE ADDING IT TO THE README.md AS IS - URL IS CORRECT -->

| SSLLabs Server testing results |
|---|
| <a href="https://github.com/user-attachments/assets/9fe4044b-92f6-4de6-9e65-5fbf79fb4df2"><img width="50%" alt="SSLLabs Server testing results" src="https://github.com/user-attachments/assets/9fe4044b-92f6-4de6-9e65-5fbf79fb4df2" /></a> |

![Manifest](https://img.shields.io/badge/Manifest-V3-blue)
![Browsers](https://img.shields.io/badge/Firefox%20140%2B%20%7C%20Firefox%20for%20Android%20142%2B-supported-blue)
![License](https://img.shields.io/badge/license-MIT-green)

---

## Table of contents

- [Get the extension](#get-the-extension)
- [Screenshots](#screenshots)
- [Features](#features)
- [How it works](#how-it-works)
- [Coming from the older extensions](#coming-from-the-older-extensions)
- [Permissions](#permissions)
- [Privacy and security](#privacy-and-security)
- [Known issues and support](#known-issues-and-support)
- [Directory structure](#directory-structure)
- [License](#license)
- [Credits](#credits)

## Get the extension

The easiest way to install Leta All-in-One Video is straight from Firefox's official add-on store:

[![Firefox Add-ons](https://img.shields.io/badge/Firefox%20Add--ons-Install-orange)](ADD-THIS-LATER)

The same listing also works on Firefox for Android. The build for Chrome, Edge, and Brave lives in [Leta-All-in-One-Video-Edge-Chrome](https://github.com/LetaLab/Leta-All-in-One-Video-Edge-Chrome).

## Screenshots

<!-- Replace each placeholder with the real GitHub user-attachments screenshot URL -->

| Quality | Speed | UltraWide | Continue |
|---|---|---|---|
| <a href="https://github.com/user-attachments/assets/f499b7e4-22f9-4680-9c9f-44973a9ca964"><img width="100%" alt="Quality tab" src="https://github.com/user-attachments/assets/f499b7e4-22f9-4680-9c9f-44973a9ca964" /></a> | <a href="https://github.com/user-attachments/assets/ad458c1b-b770-4bf3-b43e-ff8415a76016"><img width="100%" alt="Speed tab" src="https://github.com/user-attachments/assets/ad458c1b-b770-4bf3-b43e-ff8415a76016" /></a> | <a href="https://github.com/user-attachments/assets/91994986-bfc4-40dd-b87d-8e88cacbcb7e"><img width="100%" alt="UltraWide tab" src="https://github.com/user-attachments/assets/91994986-bfc4-40dd-b87d-8e88cacbcb7e" /></a> | <a href="https://github.com/user-attachments/assets/ea3b7305-431e-4361-926c-d27dffc2a4d0"><img width="100%" alt="Continue tab" src="https://github.com/user-attachments/assets/ea3b7305-431e-4361-926c-d27dffc2a4d0" /></a> |


## Features

Four tabs in one popup. Each tab has its own switch, a small dot on the tab shows which features are on, and everything is off by default.

- **Quality** - forces your preferred YouTube video quality, from 144p up to 4K, or simply the highest one available. If a video does not offer your choice, the closest lower quality is used instead
- **Speed** - sets a default playback speed from 0.25x to 4x on every YouTube video as it loads. YouTube Shorts and ads are left alone, and a speed you pick yourself with YouTube's own menu stays until the next video
- **UltraWide** - finds the black bars around a playing video and crops, zooms, or stretches it to fill its box, on any site. Auto detect, or a fixed ratio (4:3, 16:10, 16:9, 2:1, 21:9, 2.39:1) with a choice of which edge to keep, a zoom slider, and a stretch option. YouTube Shorts can be skipped
- **Continue** - when YouTube or YouTube Music asks "Continue watching?", the prompt is closed and playback resumes, but only after you have not clicked or typed on the page for 5 seconds
- Your choices are saved instantly and stay put - no re-prompting, no reset on browser restart
- The toolbar icon is in color while at least one feature is on, and turns monochrome when all four are off
- Zero configuration beyond the popup - no accounts, no onboarding, no setup wizard
- A small link to letalab.eu at the bottom of the popup - just a plain link that opens in a new tab, nothing tracking it

## How it works

Like Chrome, Firefox runs a content script in an isolated JavaScript world: it can read and change the page, but it cannot see the methods YouTube attaches to its own player. So the YouTube features are split in two. A small script in the isolated world reads your settings and hands them over, and a second script in the page's own (MAIN) world does the work. They talk through a `CustomEvent` on `document`, nothing else, and the settings travel in it as one JSON string, which crosses between the two worlds in Firefox without any special handling.

```text
popup (you change a setting)
  -> chrome.storage.local                  one object, four features
       -> content-ultrawide.js             every page: finds the video, crops it (UltraWide)
       -> content-youtube.js               YouTube only: reads the settings, sends them on
            -> content-youtube-main.js        YouTube only: sets quality and speed through the
                                              player, closes the "Continue watching?" prompt
       -> background.js                    keeps the toolbar icon in color or monochrome
```

The UltraWide script does next to nothing while its switch is off: one storage read and one change listener, no timers, no observers, no canvas. Auto detect only scans while a video is actually playing. The Continue feature only listens for your clicks and key presses while it is switched on.

No network requests anywhere in this chain, no external dependencies, no build step - just vanilla JavaScript.

All scripts use the `chrome.*` namespace unchanged from the Chrome build. Firefox implements `chrome.*` as a compatibility alias for its own WebExtensions APIs, so the same code runs here as it is. The one structural difference is the background script: Firefox runs it as a non-persistent event page (`background.scripts` in the manifest) instead of a service worker, and it only wakes up when something happens, such as an install, an update, a browser start, or a change of your settings. Running a content script in the MAIN world needs Firefox 128 or later, which the minimum version of this build (see Known issues below) already covers.

UltraWide has one Firefox-only addition, carried over from Leta Go UltraWide for Firefox: while the page is in fullscreen, the layout check also accepts a box around the video that has a different shape but no dark background of its own, because Firefox does not report the player's own element as the fullscreen element the way a site's styling expects.

## Coming from the older extensions

Leta All-in-One Video is a separate listing on Firefox Add-ons. It does not update Leta Go UltraWide or Leta Change YouTube Quality, and it cannot read their settings, because Firefox keeps the storage of every add-on apart. Install it, choose your settings again on the four tabs, and then remove the old ones: they do the same jobs, and two extensions working on the same video can get in each other's way. A fresh install starts with every feature off. The code that carries settings over from the older extensions is shared with the Chrome build, where this extension does take over an older one, and it stays idle here. Nothing leaves your device at any point.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Remembers your settings and which features are switched on |
| Content script on all sites and frames | UltraWide has to find and crop a video wherever it happens to be playing |
| Content script on `www.youtube.com` and `music.youtube.com` | Quality, Speed, and Continue only exist on those two sites |

That's genuinely all of it - no `host_permissions`, no `tabs`, no `activeTab`, no `cookies`, no `scripting`, no `webRequest`. Leta All-in-One Video also declares `none` under Firefox's data collection permissions, since it doesn't collect or transmit anything. If a future version ever needs something new, this table gets updated in the same commit that adds it.

Firefox lists the pages a content script runs on in its install prompt, so access to all websites shows up there. That is UltraWide, which has to run on every page because there is no way to know in advance which one has the video.

## Privacy and security

- No data collection of any kind - no analytics, no crash reporting, no telemetry, no update-check pings. The extension never contacts any server, including one of its own. The manifest declares this directly to Firefox too, through `browser_specific_settings.gecko.data_collection_permissions`, set to `none`
- Everything it stores is your own settings (which features are on, your quality, speed, and crop choices), in one object in the browser's own `chrome.storage.local`. It is `local` rather than `sync` on purpose: UltraWide samples video frames on your device, so the settings stay on this device and are not carried through your browser account
- UltraWide in Auto detect mode briefly looks at the pixels of the playing video, on a tiny offscreen canvas inside your browser, to find black bars. That data is used immediately, never stored, and never leaves your device. Fixed ratio modes do not read pixels at all
- Quality and Speed call the YouTube player's own methods and nothing else. Continue only reacts to YouTube's own "Continue watching?" prompt, and the time since your last click or key press is kept in memory only, never written anywhere
- No remote code loading - the full source ships inside the installed package, nothing is fetched or evaluated at runtime
- This build's `manifest.json` includes `browser_specific_settings.gecko.id`, a fixed identifier used only for Firefox signing and updates. It is not a secret and it does not appear in any request this extension makes, because the extension makes none
- Full details live in the shared [Privacy Policy](https://letalab.eu/LetaAllInOneVideo/Privacy_Policy.html), which covers both builds, also hosted at [https://LetaLab.eu](https://letalab.eu)

## Known issues and support

- On sites that serve video through a protected (DRM) rendering path, the browser blocks pixel access, so Auto detect finds nothing there. Fixed ratio modes still work
- Quality, Speed, and Continue rely on how YouTube's player and prompts behave today. YouTube can change them without notice, and if that breaks one of them, the other tabs keep working
- Continue is the one feature that acts on a YouTube prompt for you, which is why it is off until you switch it on

Firefox requires every extension to be signed by Mozilla before it can stay installed in Release or Beta Firefox, whether it's listed on addons.mozilla.org or self-distributed. Unsigned copies only run temporarily through `about:debugging`, or permanently in Firefox Developer Edition, Nightly, or ESR with signing checks turned off in `about:config`. This is a Firefox platform rule, not something Leta All-in-One Video can opt out of.

The minimum supported version is Firefox 140 (Firefox for Android 142), higher than the 109 that first introduced Manifest V3. That's because the manifest also declares the `data_collection_permissions` key Mozilla introduced for new extensions in November 2025, and that key itself is only understood from those versions onward.

Running into that, or anything else that doesn't behave the way it should? Open a thread in [Issues](https://github.com/LetaLab/Leta-All-in-One-Video-Firefox/issues).

## Directory structure

```text
./
├── LICENSE
├── Privacy_Policy.html       source for the page hosted at letalab.eu, not part of the extension
├── README.md                 this file, not part of the extension
├── background.js             keeps the toolbar icon in sync (event page), settings carry-over shared with the Chrome build
├── content-ultrawide.css     crop wrapper styles
├── content-ultrawide.js      UltraWide, runs on every page
├── content-youtube-main.js   Quality, Speed, Continue, runs in the page's own world on YouTube
├── content-youtube.js        reads the settings on YouTube and hands them to the script above
├── icons/
│   ├── LetaAllInOneVideo-16.png / -32.png / -48.png / -128.png
│   ├── LetaAllInOneVideo-16-mono.png / -32-mono.png / -48-mono.png / -128-mono.png
│   └── favicon.png
├── manifest.json             includes browser_specific_settings for Firefox, background.scripts instead of service_worker
├── popup/
│   ├── popup.css
│   ├── popup.html
│   └── popup.js
├── shared-constants.js       settings shape, defaults, and option lists in one place
└── style.css                 shared letalab.eu site styling, used by Privacy_Policy.html, not part of the extension
```

## License

MIT - see [`LICENSE`](LICENSE)

## Credits

Built by [LetaLab.eu](https://letalab.eu) - a small collection of tools built for actual daily use.
