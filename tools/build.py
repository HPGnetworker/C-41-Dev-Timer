"""
Build script for the C-41 Dev Timer.

Turns the one source file (timer.src.html) plus the translation files (i18n/*.json)
into the three files that get used:

  dist/index.html                    For Netlify (recommended). Fonts embedded and the
                                     full security policy (CSP) switched on.
  dist/artifact.html                 For hosting in Claude. Fonts embedded, no CSP of its
                                     own because Claude's page hosting applies one already.
  dist/squarespace-code-block.html   Paste-in version for a Squarespace Code Block. Just
                                     the timer's styles, layout and script, no fonts, so it
                                     stays short and can't change the rest of the page.

Why a build step at all: the security policy has to contain a fingerprint (a SHA-256
hash) of the exact script and styles. Computing it by hand would be error-prone and
would go stale after any edit, so the build always recomputes it from the real file.

Run:  python3 build.py
"""
import base64
import os
import hashlib
import pathlib
import re

# Paths are relative to the repo root, so the script runs on any computer.
ROOT = pathlib.Path(__file__).resolve().parent.parent
# Every text file is read and written as UTF-8 with Unix line endings. Without
# this, Python on Windows uses the system's local encoding and fails on the °, ×
# and Japanese/Korean/Chinese text (UnicodeDecodeError), and would write Windows
# line endings, so builds would differ between computers.
SRC = (ROOT / 'src' / 'timer.src.html').read_text(encoding='utf-8')

# ---------------------------------------------------------------------------
# Fonts
# Barlow and Barlow Condensed, version 5.1.1 from Fontsource (kept in fonts/),
# under the SIL Open Font License, which allows embedding them in a file like this.
# Only the Latin character set and the six weights the page uses are included, to
# keep the file small (about 125 KB of font data).
# They are embedded as data rather than loaded from Google Fonts so the page makes
# no outside requests (security finding #3) and never changes unless rebuilt.
# ---------------------------------------------------------------------------
F = str(ROOT / 'fonts' / '{fam}-latin-{w}-normal.woff2')
faces = []
for fam, name, weights in [('barlow', 'Barlow', [400, 500, 600]),
                           ('barlow-condensed', 'Barlow Condensed', [500, 600, 700])]:
    for w in weights:
        b64 = base64.b64encode(open(F.format(fam=fam, w=w), 'rb').read()).decode()
        # font-display: swap shows text in a fallback font immediately instead of
        # leaving it invisible while the font loads.
        faces.append(f'@font-face {{ font-family: "{name}"; font-style: normal; font-weight: {w}; '
                     f'font-display: swap; src: url(data:font/woff2;base64,{b64}) format("woff2"); }}')
FONTS = ('/* Barlow and Barlow Condensed 5.1.1 (Fontsource), SIL Open Font License 1.1, '
         'Copyright 2017 The Barlow Project Authors. Embedded so the page makes no outside requests. */\n'
         + '\n'.join(faces))


def sha(text):
    """Fingerprint of one script or style block, in the form a CSP expects.
    It must be computed over the exact text between the tags, including spaces and
    line breaks, or the browser will refuse to run that block."""
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode()).digest()).decode() + "'"


# ---------------------------------------------------------------------------
# Translations
# One file per language in i18n/ (de.json, fr.json, ...), each a list of
# "English text": "translation" pairs. They're merged into one object and placed
# into the script. Stored as data, and always shown with textContent, so a
# translation can never run as code. Each language adds roughly 15 KB.
# ---------------------------------------------------------------------------
import json
I18N = {}
for f in sorted(pathlib.Path(ROOT / 'src' / 'i18n').glob('*.json')):
    I18N[f.stem] = json.loads(f.read_text(encoding='utf-8'))
# ensure_ascii=False keeps Japanese, Korean and Chinese readable in the file.
# "</" is escaped so no translation could ever close the script tag early.
I18N_JS = json.dumps(I18N, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def build(fonts=True, csp=True):
    """Fill in the placeholders in the source file."""
    s = SRC.replace('/*FONTS*/', FONTS if fonts else '/* Fonts not embedded in this version: uses the device fonts. */')
    s = s.replace('/*I18N*/{}', I18N_JS)
    if csp:
        # Fingerprints are taken AFTER the fonts are inserted, because the fonts are
        # part of a style block and change its fingerprint.
        styles = re.findall(r'<style[^>]*>(.*?)</style>', s, re.S)
        scripts = re.findall(r'<script>(.*?)</script>', s, re.S)
        # What each rule means:
        #   default-src 'none'      start from "nothing allowed" and add only what's needed
        #   script-src <hash>       run only this exact script, nothing added or changed
        #   style-src <hashes>      apply only these exact style blocks
        #   font-src data:          fonts only from inside the file
        #   img/media/object 'none' no images, media or plugins from anywhere
        #   connect-src 'none'      the page can't send or fetch data at all
        #   base-uri, form-action   block two tricks for redirecting links and forms
        policy = ("default-src 'none'; script-src " + ' '.join(sha(x) for x in scripts) +
                  "; style-src " + ' '.join(sha(x) for x in styles) +
                  "; font-src data:; img-src 'none'; connect-src 'none'; media-src 'none'; "
                  "object-src 'none'; base-uri 'none'; form-action 'none'")
        s = s.replace('<!--CSP-->', f'<meta http-equiv="Content-Security-Policy" content="{policy}">')
    else:
        s = s.replace('<!--CSP-->\n', '')
    return s


out = ROOT / 'dist'
out.mkdir(exist_ok=True)
(out / 'index.html').write_text(build(fonts=True, csp=True), encoding='utf-8', newline='\n')
(out / 'artifact.html').write_text(build(fonts=True, csp=False), encoding='utf-8', newline='\n')

# Paste-in version: keep only the timer's own style block, its box of content and its
# script. The page-level styles (marked data-standalone) and the <head> are left out
# so nothing reaches beyond the timer's box on the host page.
full = build(fonts=False, csp=False)
style = re.search(r'<style>\n.*?</style>', full, re.S).group(0)
body = full[full.index('<div class="c41t">'):full.index('</body>')].rstrip()
snippet = ('<!-- C-41 Dev Timer: paste-in version for a Squarespace Code Block (Core plan or higher).\n'
           '     Everything is scoped to the timer: styles only apply inside .c41t, element names start with c41t-,\n'
           '     and the script keeps its names private. Uses the device fonts. -->\n' + style + '\n' + body + '\n')
(out / 'squarespace-code-block.html').write_text(snippet, encoding='utf-8', newline='\n')

for f in sorted(out.iterdir()):
    print(f.name, f.stat().st_size)
