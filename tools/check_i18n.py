"""Checks each language file against the full list of English strings:
   missing entries, extra entries, and that every {{slot}} and temperature
   tag in the English appears unchanged in the translation."""
import json, os, re, sys, pathlib
# Print in UTF-8 so a Windows console doesn't fail on non-Latin text.
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
strings = json.load(open(os.path.join(SRC, 'strings.json'), encoding='utf-8'))
ok = True
for f in sorted(pathlib.Path(os.path.join(SRC, 'i18n')).glob('*.json')):
    d = json.load(open(f, encoding='utf-8'))
    missing = [s for s in strings if s not in d]
    extra = [k for k in d if k not in strings]
    bad = []
    for en, tr in d.items():
        need = sorted(re.findall(r'\{\{\w+\}\}|\{d?[\d.\-]+[FC]\}', en))
        got = sorted(re.findall(r'\{\{\w+\}\}|\{d?[\d.\-]+[FC]\}', tr))
        if need != got: bad.append((en, tr))
    print(f"{f.stem}: {len(d)} entries, missing {len(missing)}, extra {len(extra)}, slot mismatches {len(bad)}")
    for m in missing[:5]: print("   missing:", m)
    for e in extra[:5]: print("   extra:", e)
    for en, tr in bad[:5]: print("   slots differ:", en, "=>", tr)
    ok = ok and not missing and not extra and not bad
print("ALL COMPLETE" if ok else "NEEDS WORK")
