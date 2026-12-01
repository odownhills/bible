#!/usr/bin/env python3
"""Search by the original word: the page /topics/words/ of the analysis site (Obay, 2026-12-01: "Search
Greek/Hebrew/Arabic").

A reader types an English word ("desire"), a transliteration (chamad), a word in Hebrew, Greek or Arabic, or a
Strong's number (H2530). The page lists the words of the original text that fit, and a tap on one lists every
verse that uses it, whatever English it became: the published translation where the chapter is published, and
the original text with the word marked. Every word of a verse shown can be tapped in turn. In the Quran a word
can also be followed to its root, and from the root to all its words.

The English meanings that help find a Hebrew or Greek word are Strong's dictionary (sources/words/lexicon-*.tsv),
a finding aid only, as TOPIC_RULES.md says: the page shows the verses themselves. The Quran's words have no
English dictionary here, so they are found by typing Arabic, or by tapping a word in a verse.

Everything runs in the reader's browser from plain files, built by scripts/study.py (through scripts/topic.py
build) into site-study/topics/words/:
    lex.json            every word that occurs: [key, lemma, transliteration or root, meaning, other English, count]
                        keys: H<n> Hebrew and Aramaic, G<n> Greek (Strong's numbers), A<n> a Quran word (lemma),
                        R<n> a Quran root
    i/<shard>.json      where each word occurs: {key: "<book*1000+chapter>:v,v;..."} (the Quran: "<surah>:v,v")
    t/<slug>/<c>.txt    a chapter's original words, one verse a line: "v<TAB>word|key+key word|key ..."
    t/quran/<s>.txt     a surah's Arabic words the same way (key A and R)
    words.js            the page's script
Nothing here changes a translation, and it costs no model use.
"""
import hashlib
import json
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import topic   # noqa: E402

BOOKS = topic.BOOKS
SHARD = 100


def shard_of(key):
    return "%s%d" % (key[0], int(key[1:]) // SHARD)


def clip(s, n):
    s = (s or "").strip()
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0] + "…"


def build(d, page, css):
    """Write <d>/words/ (d is site-study/topics) and its page. Returns how many words can be searched."""
    out = os.path.join(d, "words")
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, "i"))
    where = {}    # key -> {unit: [verses]}
    count = {}
    pub = {}      # published chapters, for the English: {"genesis": [1, 2, ...], "quran": [1, 2, 17]}

    def add(key, unit, v):
        count[key] = count.get(key, 0) + 1
        u = where.setdefault(key, {}).setdefault(unit, [])
        if not u or u[-1] != v:
            u.append(v)

    for bi, b in enumerate(BOOKS, 1):
        rows = topic.verses_of(b)
        chapters = {}
        for c, v, ws in rows:
            line = []
            for text, keys in ws:
                ks = [k for k in keys if re.match(r"^[HG]\d+$", k)]
                for k in ks:
                    add(k, bi * 1000 + c, v)
                line.append(text + ("|" + "+".join(ks) if ks else ""))
            chapters.setdefault(c, []).append("%d\t%s" % (v, " ".join(line)))
        os.makedirs(os.path.join(out, "t", b["slug"]))
        for c, lines in chapters.items():
            open(os.path.join(out, "t", b["slug"], "%d.txt" % c), "w", encoding="utf-8").write("\n".join(lines) + "\n")
            if os.path.exists(topic.bible_path(b, c)):
                pub.setdefault(b["slug"], []).append(c)

    # the Quran: number its lemmas and roots, most used first
    qrows = topic.verses_of("quran")
    lem, root = {}, {}
    for s, v, ws in qrows:
        for _, keys in ws:
            if len(keys) > 0:
                lem[keys[0]] = lem.get(keys[0], 0) + 1
            if len(keys) > 1:
                root[keys[1]] = root.get(keys[1], 0) + 1
    lem_id = {x: "A%d" % i for i, x in enumerate(sorted(lem, key=lambda x: (-lem[x], x)), 1)}
    root_id = {x: "R%d" % i for i, x in enumerate(sorted(root, key=lambda x: (-root[x], x)), 1)}
    lem_root = {}
    surahs = {}
    for s, v, ws in qrows:
        line = []
        for text, keys in ws:
            ks = []
            if len(keys) > 0:
                ks.append(lem_id[keys[0]])
            if len(keys) > 1:
                ks.append(root_id[keys[1]])
                lem_root.setdefault(keys[0], keys[1])
            for k in ks:
                add(k, s, v)
            line.append(text + ("|" + "+".join(ks) if ks else ""))
        surahs.setdefault(s, []).append("%d\t%s" % (v, " ".join(line)))
    os.makedirs(os.path.join(out, "t", "quran"))
    for s, lines in surahs.items():
        open(os.path.join(out, "t", "quran", "%d.txt" % s), "w", encoding="utf-8").write("\n".join(lines) + "\n")
        if topic.quran_english(s):
            pub.setdefault("quran", []).append(s)

    # the words that can be searched
    lex = []
    for lang in ("hebrew", "greek"):
        for num, lemma, xlit, gloss, kjv in topic.lexicon(lang):
            if count.get(num):
                lex.append([num, lemma, xlit, clip(gloss, 110), clip(kjv, 160), count[num]])
    for x, k in lem_id.items():
        lex.append([k, x, root_id.get(lem_root.get(x, ""), ""), "", "", count.get(k, 0)])
    for x, k in root_id.items():
        lex.append([k, x, "", "", "", count.get(k, 0)])
    open(os.path.join(out, "lex.json"), "w", encoding="utf-8").write(
        json.dumps(lex, ensure_ascii=False, separators=(",", ":")))

    shards = {}
    for key, units in where.items():
        shards.setdefault(shard_of(key), {})[key] = ";".join(
            "%d:%s" % (u, ",".join(str(v) for v in vs)) for u, vs in sorted(units.items()))
    for name, body in shards.items():
        open(os.path.join(out, "i", name + ".json"), "w", encoding="utf-8").write(
            json.dumps(body, ensure_ascii=False, separators=(",", ":"), sort_keys=True))

    js = open(os.path.join(topic.ROOT, "scripts", "words.js"), encoding="utf-8").read()
    open(os.path.join(out, "words.js"), "w", encoding="utf-8").write(js)
    config = {"books": [[b["name"], b["slug"]] for b in BOOKS], "pub": pub, "bible": topic.BIBLE_URL,
              "quran": topic.QURAN_URL, "v": hashlib.sha1(json.dumps(lex[:50]).encode()).hexdigest()[:8]}
    body = PAGE % (json.dumps(config, separators=(",", ":")), hashlib.sha1(js.encode()).hexdigest()[:8])
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page("Search by the original word", body, 2, css + CSS))
    return len(lex)


PAGE = """<p class="sub"><a href="../">Topics</a></p>
<h1>Search by the original word</h1>
<p class="sub">Find a word of the Hebrew, Greek or Arabic, and see every verse that uses it, whatever English it
became. Type an English word (<em>desire</em>), a Hebrew, Greek or Arabic word, how it sounds (<em>chamad</em>), or a
Strong's number (<em>H2530</em>).</p>
<form class="tsearch" id="wform" role="search"><input id="wq" type="search" autocomplete="off" autocapitalize="off"
 spellcheck="false" placeholder="desire, chamad, חמד, ἐπιθυμία, هوى"
 aria-label="Search the words of the original text"><button type="submit">Search</button></form>
<div class="tswitch" role="tablist"><button type="button" data-in="bible" class="on">Bible</button><button type="button" data-in="quran">Quran</button></div>
<div id="wres"></div>
<p class="sub" id="wnote">The English meanings that help you find a Hebrew or Greek word come from Strong's dictionary
and are only a guide; the verses themselves are what count. Quran words are found by typing Arabic, or by tapping a
word in any verse. Tap any word of a verse to search for it.</p>
<script id="wcfg" type="application/json">%s</script>
<script src="words.js?v=%s" defer></script>"""

CSS = """
.wl{display:block;width:100%;text-align:left;font:inherit;color:var(--text);background:var(--panel);border:1px solid var(--rule);border-radius:8px;padding:.55rem .9rem;margin:0 0 .5rem;cursor:pointer}
.wl b{font-size:1.15em;font-weight:normal;margin-right:.4rem}
.wl .x{font-family:var(--sans);font-size:.8rem;color:var(--accent)}
.wl .m{display:block;font-size:.88em;color:var(--text-soft);margin-top:.15rem;line-height:1.45}
.whead{background:var(--shade);border:1px solid var(--rule);border-radius:8px;padding:.7rem 1rem;margin:.4rem 0 .8rem}
.whead .big{font-size:1.6rem;margin:0}
.whead p{margin:.2rem 0}
.orig{line-height:2;margin:.35rem 0 0;font-size:1.12em}
.orig span{cursor:pointer;border-radius:4px;padding:0 .08rem}
.orig span:hover{background:var(--shade)}
.orig mark{background:var(--rule);color:var(--text);border-radius:4px;padding:0 .12rem}
.orig[lang=ar]{font-family:"Arabic Text","Noto Naskh Arabic",serif;font-size:1.3em}
.thit .en{margin:.1rem 0 0;line-height:1.55}
.thit .nt{font-family:var(--sans);font-size:.78rem;color:var(--num);margin:.2rem 0 0}
"""
