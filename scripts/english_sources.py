#!/usr/bin/env python3
"""Write the two public-domain English Bibles that the Topics pages show for a chapter not translated yet.

    python3 scripts/english_sources.py <world-english-bible package dir> <bible-kjv package dir>

Run once (Obay, 2026-12-05: "let's do kjv and web both"). The packages are the npm packages
world-english-bible (the World English Bible, public domain) and bible-kjv (the King James Version,
public domain); unpack each tarball and pass the folder that holds its package.json.

  sources/english/web/<slug>.txt   the World English Bible
  sources/english/kjv/<slug>.txt   the King James Version (italics marks and margin notes taken out)

One verse a line, "<chapter>:<verse><TAB>text", in the English numbering of data/books.json.
These texts are shown only on the analysis site's Topics pages, labeled, and only where our own
translation of the chapter does not exist yet (scripts/topic.py, scripts/words.js). They are never
used in the Bible site, a translation, a decision log or the glossary, and never by a translator.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOKS = json.load(open(os.path.join(ROOT, "data", "books.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, "sources", "english")
WEB_NAMES = {"Song of Songs": "songofsolomon"}


def tidy(s):
    return re.sub(r"\s+", " ", s).strip()


def web_book(pkg, b):
    name = WEB_NAMES.get(b["name"], b["name"].lower().replace(" ", ""))
    verses = {}
    for o in json.load(open(os.path.join(pkg, "json", name + ".json"), encoding="utf-8")):
        if "chapterNumber" in o and "value" in o:
            k = (o["chapterNumber"], o["verseNumber"])
            verses[k] = verses.get(k, "") + " " + o["value"]
    verses = {k: tidy(v) for k, v in verses.items()}
    if b["slug"] == "romans":   # the WEB prints the closing praise at 14:24-26; English numbering has it at 16:25-27
        for v in (24, 25, 26):
            verses[(16, v + 1)] = verses.pop((14, v))
    return verses


def kjv_book(pkg, i):
    verses = {}
    d = os.path.join(pkg, "dist", "resources", str(i))
    for f in os.listdir(d):
        if not re.fullmatch(r"\d+\.json", f):
            continue
        c = int(f[:-5])
        for v, t in enumerate(json.load(open(os.path.join(d, f), encoding="utf-8")), 1):
            t = re.sub(r"<RF>.*?<Rf>", "", t)          # margin notes
            t = re.sub(r"<[^>]*>", "", t)               # italics, paragraph and red-letter marks
            verses[(c, v)] = tidy(t)
    return verses


def main(argv):
    web_pkg, kjv_pkg = argv[1], argv[2]
    problems = 0
    for i, b in enumerate(BOOKS, 1):
        for tag, verses in (("web", web_book(web_pkg, b)), ("kjv", kjv_book(kjv_pkg, i))):
            want = {(c, v) for c, n in enumerate(b["verses"], 1) for v in range(1, n + 1)}
            missing, extra = sorted(want - set(verses)), sorted(set(verses) - want)
            empty = sorted(k for k in want & set(verses) if not verses[k])
            if missing or extra or empty:
                problems += 1
                print("%s %s: missing %s extra %s empty %s" % (tag, b["slug"], missing[:6], extra[:6], empty[:6]))
            os.makedirs(os.path.join(OUT, tag), exist_ok=True)
            with open(os.path.join(OUT, tag, b["slug"] + ".txt"), "w", encoding="utf-8") as f:
                for (c, v) in sorted(verses):
                    if verses[(c, v)]:
                        f.write("%d:%d\t%s\n" % (c, v, verses[(c, v)]))
    print("done, %d books with differences from data/books.json" % problems)


if __name__ == "__main__":
    main(sys.argv)
