# C-41 Dev Timer

A step-by-step timer for developing color negative film at home. It walks you through each step, beeps when to agitate, warns you before it's time to pour out, and adjusts the developer time as your chemistry gets reused.

**Try it:** open `dist/index.html` in any browser. It's one self-contained file with no installs or internet connection needed.

## Features

- Presets for seven C-41 kits: Film Photography Project (FPP), CineStill Cs41, Kodak, Rollei Colorchem, Tetenal Colortec, Bellini, and Flic Film
- Developer time adjusted for chemistry reuse, batch volume, and push processing, with the math shown
- Counted rinse steps (fill, agitate, dump) as well as timed steps
- Sound cues: ready ticks before each agitation, an invert tone, and a knock for each inversion
- Spoken step prompts using the device's built-in voices
- Nine languages: English, German, French, Spanish, Italian, Portuguese, Japanese, Korean and Simplified Chinese
- °F/°C switch
- ECN-2 film option, which adds a remjet removal step
- Settings saved in the browser only; nothing is sent anywhere

Kit times come from each manufacturer's published instructions. Always follow the sheet that came with your kit if it differs.

## Folder layout

| Folder | What's in it |
| --- | --- |
| `src/` | `timer.src.html` (the commented source), the translations in `i18n/`, and the numbered translation lists in `i18n-src/` |
| `tools/` | `build.py`, the translation tools, and `py.js` (runs Python the same way on every system) |
| `fonts/` | Barlow and Barlow Condensed 5.1.1, embedded at build time (SIL Open Font License, see `fonts/OFL.txt`) |
| `dist/` | Built files, ready to use: `index.html` (standalone, with a strict security policy) and `squarespace-code-block.html` (paste-in version) |
| `tests/` | Automated tests |

## Building

Requires Python 3.7 or later. Edit `src/timer.src.html` or the files in `src/i18n/`, then run:

```
python3 tools/build.py
```

On Windows, use `py tools/build.py`. Or, with Node.js installed, run `npm run build`, which finds the right Python command on any system.

Don't edit the files in `dist/` by hand. `index.html` contains a security policy with a fingerprint of the exact script, so a hand edit stops the timer from running. Rebuilding recomputes it.

## Translations

Each language lives in `src/i18n/xx.json` as pairs of English text and its translation. To check that every language is complete:

```
node tools/extract.js
python3 tools/check_i18n.py
```

On Windows, use `py` in place of `python3`, or run `npm run check-translations`.

Darkroom terms were checked against film photography sources in each language. A review of the full sentences by native speakers is welcome.

## Tests

Requires Node.js. Install the test libraries once with `npm install`, then:

```
npm test              # timing, kit math, tampered-settings, translation and page-embedding tests
npm run test:chrome   # real-browser checks: security policy, no outside requests, sound scheduling, background timing
```

The Chrome tests look for Chrome at `/usr/bin/google-chrome`. On Windows or Mac, set `CHROME_PATH` to your Chrome first, for example:

- Windows (PowerShell): `$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"`
- Mac: `export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`

## Running in the background

Browsers slow down a page's timers when its tab is in the background, its window is covered, or the device is saving power. Chrome and Edge drop them to about once a second, and after 5 minutes hidden, Chrome can drop them to about once a minute.

The sound cues don't depend on those timers. When a timed step starts, every cue for the whole step (ready ticks, invert tones, knocks, the pour-out warning and the end tone) is handed to the browser's audio clock at once. The audio clock runs on its own and isn't slowed down, so the cues play on time even when the timer isn't on screen. Pause, Skip, Reset and turning sounds off cancel the cues still waiting, and Resume schedules the rest from where the step left off. If the device pauses the sound engine and then lets it run again, the timer re-lines up the remaining cues with the countdown.

`tests/background.js` checks this in Chrome. It stops the page's timers completely for 50 seconds of a step, and confirms that every cue still lands on its second and the audio clock keeps real time. `tests/resume.js` pauses the sound engine while the tab is hidden, as an iPhone would, and confirms that on return the waiting cues are cleared and the rest of the step lines up with the countdown.

### Limits no web page can get around

These come from how phones and browsers work, not from the timer. The page reminds people to keep it on screen during a run.

- **iPhone and iPad:** every browser on iOS uses Safari's engine, which pauses web audio when the page goes to the background or the screen locks. Cues due while you're away don't play. When you come back, the timer lines up the rest of the step's cues with the countdown, which stays correct.
- **Locking a phone by hand:** the timer asks the device to keep the screen on, which stops it from going to sleep by itself. It can't stop you from locking it, and a locked phone pauses or freezes the page on most devices.
- **Android:** Chrome can freeze a page that stays in the background, especially with battery saver on, and that stops its sound too. Keeping the timer on screen avoids this.
- **A computer going to sleep:** sleep stops everything, including the audio clock.
- **Spoken prompts:** the browser's speech feature can't be scheduled ahead like the beeps, so spoken prompts still rely on the page's own timers. In the background they can be late, and on phones they may not play at all. The beeps carry the timing that matters.
- **The on-screen clock and text** update only while the page is running. In the background they can pause, but they catch up the moment you return, because the countdown is worked out from the real time.
- **Bluetooth speakers and headphones** add a fixed delay, often 0.1 to 0.3 seconds. The browser can't see that delay, so it can't make up for it.

## Security

- Saved settings are checked before use, and all text is placed as plain text, so tampered data can't run as code.
- The standalone build allows only its own script and styles, and blocks all network connections.
- Fonts are embedded, so the page makes no outside requests.
- The paste-in version keeps its styles, element names and script scoped to the timer.
