"""Turns a numbered translation list (i18n-src/xx.txt, lines of "number|text")
into i18n/xx.json keyed by the English text. The numbers refer to strings.json,
so each translation lands on exactly the English string it was written for."""
import json, os, sys, pathlib
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
strings = json.load(open(os.path.join(SRC, 'strings.json'), encoding='utf-8'))
for lang in sys.argv[1:]:
    out, seen = {}, set()
    for line in open(os.path.join(SRC, 'i18n-src', f'{lang}.txt'), encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.strip(): continue
        num, text = line.split('|', 1)
        i = int(num)
        assert i not in seen, f"{lang}: line {i} appears twice"
        seen.add(i)
        out[strings[i]] = text
    pathlib.Path(os.path.join(SRC, 'i18n', f'{lang}.json')).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')
    print(lang, len(out))
