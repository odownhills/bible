#!/usr/bin/env python3
"""Fetch the original-language texts that topic studies search (TOPIC_RULES.md), once.

    python3 scripts/topic_sources.py            # writes sources/words/ (committed)

The search itself (scripts/topic.py) needs no network and no model: it reads only what this writes.

  sources/words/hebrew/<slug>.txt   the Old Testament: the Westminster Leningrad Codex with Strong's
                                    numbers, from the Open Scriptures Hebrew Bible (CC BY 4.0).
  sources/words/greek/<slug>.txt    the New Testament: the SBL Greek New Testament with its lemmas,
                                    from MorphGNT (text: SBLGNT license; morphology: CC BY-SA).
  sources/words/quran.txt           the Quran's roots and lemmas, word by word, from the Quranic Arabic
                                    Corpus morphology 0.4 as corrected by the quran-morphology project (GPL).
  sources/words/lexicon-hebrew.tsv  Strong's Hebrew and Greek dictionaries (public domain; JSON by Open
  sources/words/lexicon-greek.tsv   Scriptures, CC BY-SA): a finding aid only, never evidence.

Every Bible line is one verse in the English numbering (data/books.json), "<chapter>:<verse><TAB>words",
a word being "<text>|<number or lemma>|...". Hebrew: Ketiv words carry "K:" and the Qere after them
"Q:"; a psalm's title is verse 0. Greek: "<text>|<lemma>|G<number>". Quran: "<surah>:<verse><TAB>"
then "<text>|<lemma>|<root>" for each word (lemma and root of its stem; "-" when it has none).
"""
import json, os, re, sys, unicodedata, urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from prepare import ABBR  # noqa: E402

BOOKS = json.load(open(os.path.join(ROOT, "data", "books.json")))
OUT = os.path.join(ROOT, "sources", "words")
CACHE = os.path.join("/tmp", "topic-sources")
WLC = "https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/%s.xml"
VERSEMAP = "https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/VerseMap.xml"
GNT = "https://raw.githubusercontent.com/morphgnt/sblgnt/master/%s-morphgnt.txt"
STRONGS = "https://raw.githubusercontent.com/openscriptures/strongs/master/%s/strongs-%s-dictionary.js"
QMORPH = "https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt"
NS = "{http://www.bibletechnologies.net/2003/OSIS/namespace}"
GNT_FILES = ["61-Mt", "62-Mk", "63-Lk", "64-Jn", "65-Ac", "66-Ro", "67-1Co", "68-2Co", "69-Ga", "70-Eph",
             "71-Php", "72-Col", "73-1Th", "74-2Th", "75-1Ti", "76-2Ti", "77-Tit", "78-Phm", "79-Heb",
             "80-Jas", "81-1Pe", "82-2Pe", "83-1Jn", "84-2Jn", "85-3Jn", "86-Jud", "87-Re"]
ACCENTS = re.compile("[֑-ֽ֯׀׃-׆]")   # cantillation and punctuation; vowels stay


def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={"User-Agent": "bible-topic-sources"})
        open(path, "wb").write(urllib.request.urlopen(req, timeout=180).read())
    return path


def strongs(lang):
    raw = open(fetch(STRONGS % (lang, lang), "strongs-%s.js" % lang), encoding="utf-8").read()
    return json.loads(raw[raw.index("{", raw.index("Dictionary =")):raw.rindex("}") + 1])


def clean(s):
    return re.sub(r"\s+", " ", (s or "").replace("\t", " ")).strip()


def lexicons():
    for lang, tag in (("hebrew", "H"), ("greek", "G")):
        d = strongs(lang)
        rows = []
        for k in sorted(d, key=lambda x: int(re.sub(r"\D", "", x) or 0)):
            e = d[k]
            gloss = clean(e.get("strongs_def"))
            kjv = clean(e.get("kjv_def"))
            rows.append("%s\t%s\t%s\t%s\t%s" % (k, clean(e.get("lemma")), clean(e.get("xlit") or e.get("translit")),
                                                gloss, kjv))
        open(os.path.join(OUT, "lexicon-%s.tsv" % lang), "w", encoding="utf-8").write(
            "# number\tlemma\ttransliteration\tStrong's definition\tKJV renderings (a finding aid only)\n"
            + "\n".join(rows) + "\n")
        print("lexicon-%s.tsv: %d entries" % (lang, len(rows)))


def hebrew_word(w, mark=""):
    text = ACCENTS.sub("", "".join(w.itertext()).replace("/", ""))
    nums = ["H%s" % n for n in re.findall(r"\d+", w.get("lemma") or "")]
    return "%s%s|%s" % (mark, text, "|".join(nums) or "-")


def hebrew_verse(v):
    out, kids, i = [], list(v), 0
    while i < len(kids):
        el, tag = kids[i], kids[i].tag.replace(NS, "")
        if tag == "w":
            if el.get("type") == "x-ketiv":
                out.append(hebrew_word(el, "K:"))
                if i + 1 < len(kids) and kids[i + 1].tag.replace(NS, "") == "note":
                    rdg = kids[i + 1].find(NS + "rdg")
                    if rdg is not None:
                        out += [hebrew_word(x, "Q:") for x in rdg.iter(NS + "w")]
                    i += 1
            else:
                out.append(hebrew_word(el))
        elif tag == "note":
            rdg = el.find(NS + "rdg")
            if rdg is not None and rdg.get("type") == "x-qere":
                out += [hebrew_word(x, "Q:") for x in rdg.iter(NS + "w")]
        i += 1
    return out


def old_testament():
    vm = ET.parse(fetch(VERSEMAP, "VerseMap.xml")).getroot()
    vmap, partial = {}, set()
    for el in vm.iter():
        if el.get("wlc") and el.get("kjv"):
            if el.get("type") == "partial":
                partial.add(el.get("wlc").split("!")[0])
            to = vmap.setdefault(el.get("wlc").split("!")[0], [])
            if el.get("kjv").split("!")[0] not in to:   # a verse split in two in English goes under both numbers
                to.append(el.get("kjv").split("!")[0])
    os.makedirs(os.path.join(OUT, "hebrew"), exist_ok=True)
    for b in BOOKS:
        osis = ABBR[b["slug"]][1]
        if not osis:
            continue
        root = ET.parse(fetch(WLC % osis, osis + ".xml")).getroot()
        targets = {t for ts in vmap.values() for t in ts}
        for ref in partial:   # the rest of a verse split across a number keeps its own number when it is free
            if ref.startswith(osis + ".") and ref not in targets and ref not in vmap[ref]:
                vmap[ref].append(ref)
        verses, order = {}, []
        for v in root.iter(NS + "verse"):
            ref = v.get("osisID")
            tos = vmap.get(ref)
            if tos is None:
                tos = [ref]
                if ref in targets:   # a verse the English numbers differently, whose number is taken
                    _, c, n = ref.split(".")
                    if b["slug"] == "psalms" and n == "1":
                        tos = ["%s.%s.0" % (osis, c)]   # the psalm's title
            for to in tos:
                _, c, n = to.split(".")
                key = (int(c), int(n))
                if key not in verses:
                    verses[key] = []
                    order.append(key)
                verses[key] += hebrew_verse(v)
        order.sort()
        lines = ["%d:%d\t%s" % (c, n, " ".join(verses[(c, n)])) for c, n in order]
        open(os.path.join(OUT, "hebrew", b["slug"] + ".txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
        bad = []
        for c in range(1, b["chapters"] + 1):
            got = len([1 for cc, n in order if cc == c and n > 0])
            if got != b["verses"][c - 1]:
                bad.append("%d (%d, English %d)" % (c, got, b["verses"][c - 1]))
        print("hebrew/%s.txt: %d verses%s" % (b["slug"], len(lines), "; numbering differs in " + ", ".join(bad) if bad else ""))


def bare(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(ch for ch in s if not unicodedata.combining(ch)).replace("ς", "σ")


def new_testament():
    d = strongs("greek")
    by_lemma = {}
    for k in sorted(d, key=lambda x: int(x[1:])):
        by_lemma.setdefault(bare(d[k].get("lemma", "")), k)
    os.makedirs(os.path.join(OUT, "greek"), exist_ok=True)
    nt = [b for b in BOOKS if b["testament"] == "NT"]
    missing = set()
    for b, f in zip(nt, GNT_FILES):
        verses, order = {}, []
        for line in open(fetch(GNT % f, f + ".txt"), encoding="utf-8"):
            p = line.split()
            if len(p) < 7:
                continue
            key = (int(p[0][2:4]), int(p[0][4:6]))
            lemma = p[6]
            num = by_lemma.get(bare(lemma))
            if not num:
                missing.add(lemma)
            if key not in verses:
                verses[key] = []
                order.append(key)
            verses[key].append("%s|%s%s" % (p[4], lemma, "|" + num if num else ""))
        lines = ["%d:%d\t%s" % (c, n, " ".join(verses[(c, n)])) for c, n in order]
        open(os.path.join(OUT, "greek", b["slug"] + ".txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
        print("greek/%s.txt: %d verses" % (b["slug"], len(lines)))
    print("%d Greek lemmas have no Strong's number (searchable by lemma)" % len(missing))


def quran():
    words = {}
    for line in open(fetch(QMORPH, "quran-morphology.txt"), encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) < 4 or not re.match(r"^\d+:\d+:\d+:\d+$", p[0]):
            continue
        s, v, w, _ = (int(x) for x in p[0].split(":"))
        feats = dict(f.split(":", 1) for f in p[3].split("|") if ":" in f)
        e = words.setdefault((s, v, w), {"text": "", "lem": "-", "root": "-"})
        e["text"] += p[1]
        if "PREF" in p[3].split("|") or "SUFF" in p[3].split("|"):
            continue
        if "LEM" in feats and e["lem"] == "-":
            e["lem"] = feats["LEM"]
        if "ROOT" in feats and e["root"] == "-":
            e["root"] = feats["ROOT"]
    verses = {}
    for (s, v, w) in sorted(words):
        e = words[(s, v, w)]
        verses.setdefault((s, v), []).append("%s|%s|%s" % (e["text"], e["lem"], e["root"]))
    open(os.path.join(OUT, "quran.txt"), "w", encoding="utf-8").write(
        "\n".join("%d:%d\t%s" % (s, v, " ".join(ws)) for (s, v), ws in sorted(verses.items())) + "\n")
    print("quran.txt: %d verses" % len(verses))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    lexicons()
    old_testament()
    new_testament()
    quran()
