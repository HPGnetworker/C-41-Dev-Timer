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
| `tools/` | `build.py` and the translation tools |
| `fonts/` | Barlow and Barlow Condensed 5.1.1, embedded at build time (SIL Open Font License, see `fonts/OFL.txt`) |
| `dist/` | Built files, ready to use: `index.html` (standalone, with a strict security policy) and `squarespace-code-block.html` (paste-in version) |
| `tests/` | Automated tests |

## Building

Edit `src/timer.src.html` or the files in `src/i18n/`, then run:

```
python3 tools/build.py
```

Don't edit the files in `dist/` by hand. `index.html` contains a security policy with a fingerprint of the exact script, so a hand edit stops the timer from running. Rebuilding recomputes it.

## Translations

Each language lives in `src/i18n/xx.json` as pairs of English text and its translation. To check that every language is complete:

```
node tools/extract.js
python3 tools/check_i18n.py
```

Darkroom terms were checked against film photography sources in each language. A review of the full sentences by native speakers is welcome.

## Tests

Requires Node.js. Install the test libraries once with `npm install`, then:

```
npm test              # timing, kit math, tampered-settings, translation and page-embedding tests
npm run test:chrome   # real-browser checks: security policy, no outside requests, sound scheduling
```

The Chrome tests look for Chrome at `/usr/bin/google-chrome`. Set `CHROME_PATH` if yours is elsewhere.

## Security

- Saved settings are checked before use, and all text is placed as plain text, so tampered data can't run as code.
- The standalone build allows only its own script and styles, and blocks all network connections.
- Fonts are embedded, so the page makes no outside requests.
- The paste-in version keeps its styles, element names and script scoped to the timer.
