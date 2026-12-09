#!/usr/bin/env python3
"""Topic studies: where an idea comes up in Scripture, found in the Hebrew and Greek (rules: TOPIC_RULES.md).

Finding (no network and no model; reads sources/words/, written by scripts/topic_sources.py):
    python3 scripts/topic.py lex prophet lie deceive       Strong's entries whose meaning has these words,
                                                           with how often each occurs (--he / --gr for one side)
    python3 scripts/topic.py find H5030 H8267              every chapter where these occur, best first
          --all              only verses that have every term (--within N: within N verses of each other)
          --ot / --nt / --books jeremiah,ezekiel           where to look
          --verses           list each verse found, with the words that matched
    python3 scripts/topic.py read jeremiah 28              a chapter in Hebrew or Greek (plain text), then the
          [--from 1 --to 9]                                published English if the chapter is published
    python3 scripts/topic.py quran find كذب نبأ             the same in the Quran, by Arabic root or lemma
    python3 scripts/topic.py quran read 6
    python3 scripts/topic.py english "false prophet"       the published English of both translations
    python3 scripts/topic.py themes prophet deceive        the theme index: sections of chapters about these ideas,
                                                           best first (themes/, see TOPIC_RULES.md)
    python3 scripts/topic.py gaps <study.md> find H1931     the same searches, leaving out what the study already has
    python3 scripts/topic.py gaps <study.md> themes ...     (entries, and verses it names; --named keeps the named)
    python3 scripts/topic.py theme-todo [N]                the next chapters with no themes yet
    python3 scripts/topic.py theme-vocab [MIN]             the themes used so far, most used first
    python3 scripts/topic.py theme-check themes/genesis    must print OK

A term is a Strong's number (H5030, G5578), a lemma (ψευδοπροφήτης), or re:<regex> on the words as written;
terms joined by commas are one term that any of them matches (H5030,H5012 = "prophet" or "prophesy").

Writing and building:
    python3 scripts/topic.py check topics/bible/false-prophets.md     must print OK before publishing
    python3 scripts/topic.py build                         (run by scripts/study.py) the Topics pages of site-study/
"""
import json
import urllib.parse
import os
import re
import sys
import signal
import unicodedata

signal.signal(signal.SIGPIPE, signal.SIG_DFL)   # a search piped into head stops quietly

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORDS = os.path.join(ROOT, "sources", "words")
TOPICS = os.path.join(ROOT, "topics")
BOOKS = json.load(open(os.path.join(ROOT, "data", "books.json"), encoding="utf-8"))
BY_SLUG = {b["slug"]: b for b in BOOKS}
BY_NAME = {b["name"]: b for b in BOOKS}
QURAN = {s["n"]: s for s in json.load(open(os.path.join(ROOT, "data", "quran.json"), encoding="utf-8"))}
BIBLE_URL = "https://bible.odownhills.workers.dev"
QURAN_URL = "https://quran.odownhills.workers.dev"
HARAKAT = re.compile("[ؐ-ًؚ-ٰٟۖ-ۭـ]")


# ---------------------------------------------------------------- the texts

def bare(s):
    """Letters only: no vowels, accents or breathing marks, so that a lemma matches however it is pointed."""
    s = HARAKAT.sub("", unicodedata.normalize("NFD", s))
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).lower().replace("ς", "σ")
    return s.replace("ٱ", "ا").replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")


def book_file(b):
    return os.path.join(WORDS, "hebrew" if b["testament"] == "OT" else "greek", b["slug"] + ".txt")


_cache = {}


def verses_of(b):
    """[(chapter, verse, [(text, [keys])])] for a book, or for the Quran when b is "quran"."""
    key = "quran" if b == "quran" else b["slug"]
    if key not in _cache:
        path = os.path.join(WORDS, "quran.txt") if b == "quran" else book_file(b)
        rows = []
        for line in open(path, encoding="utf-8"):
            ref, _, rest = line.rstrip("\n").partition("\t")
            c, v = (int(x) for x in ref.split(":"))
            ws = []
            for w in rest.split(" "):
                if not w:
                    continue
                parts = w.split("|")
                ws.append((parts[0], [p for p in parts[1:] if p and p != "-"]))
            rows.append((c, v, ws))
        _cache[key] = rows
    return _cache[key]


def matcher(term):
    """A function (text, keys) -> bool for one search term. "H5030,H5012" matches either."""
    if "," in term and not term.startswith("re:"):
        ms = [matcher(t) for t in term.split(",") if t]
        return lambda text, keys: any(m(text, keys) for m in ms)
    if term.startswith("re:"):
        rx = re.compile(term[3:])
        return lambda text, keys: bool(rx.search(text)) or bool(rx.search(bare(text)))
    if re.match(r"^[HG]\d+$", term, re.I):
        t = term.upper()
        return lambda text, keys: t in keys
    t = bare(term)
    return lambda text, keys: any(bare(k) == t for k in keys)


def lexicon(lang):
    rows = []
    for line in open(os.path.join(WORDS, "lexicon-%s.tsv" % lang), encoding="utf-8"):
        if line.startswith("#"):
            continue
        p = line.rstrip("\n").split("\t")
        rows.append(p + [""] * (5 - len(p)))
    return rows


def counts(testament):
    c = {}
    for b in BOOKS:
        if b["testament"] != testament:
            continue
        for _, _, ws in verses_of(b):
            for _, keys in ws:
                for k in keys:
                    c[k] = c.get(k, 0) + 1
    return c


def cmd_lex(args):
    sides = [("hebrew", "OT"), ("greek", "NT")]
    if "--he" in args:
        sides = sides[:1]
    if "--gr" in args:
        sides = sides[1:]
    words = [a for a in args if not a.startswith("--")]
    rx = [re.compile(r"\b%s" % re.escape(w), re.I) for w in words]
    for lang, t in sides:
        n = counts(t)
        hits = []
        for num, lemma, xlit, gloss, kjv in lexicon(lang):
            text = gloss + " " + kjv
            if any(r.search(text) for r in rx) or any(bare(w) == bare(lemma) for w in words):
                hits.append((n.get(num, 0), num, lemma, xlit, gloss, kjv))
        hits.sort(key=lambda h: -h[0])
        print("== %s: %d entries" % (lang, len(hits)))
        for k, num, lemma, xlit, gloss, kjv in hits:
            if k:
                print("%-6s %5dx  %s (%s): %s | %s" % (num, k, lemma, xlit, gloss[:110], kjv[:90]))


def where(args):
    if "--ot" in args:
        return [b for b in BOOKS if b["testament"] == "OT"]
    if "--nt" in args:
        return [b for b in BOOKS if b["testament"] == "NT"]
    if "--books" in args:
        return [BY_SLUG[s] for s in args[args.index("--books") + 1].split(",")]
    return BOOKS


def opt(args, name, default=None):
    return args[args.index(name) + 1] if name in args else default


def terms_of(args):
    out, skip = [], False
    for a in args:
        if skip:
            skip = False
        elif a in ("--within", "--books", "--from", "--to"):
            skip = True
        elif not a.startswith("--"):
            out.append(a)
    return out


def search(sources, args, label, skip=None):
    """skip(name, chapter, verse) -> True leaves a verse out (used by gaps)."""
    terms = terms_of(args)
    if not terms:
        raise SystemExit("Give at least one term.")
    ms = [matcher(t) for t in terms]
    need_all = "--all" in args
    within = int(opt(args, "--within", 0))
    results = []   # (label, chapter, {verse: {term index: [words]}})
    for name, src in sources:
        rows = verses_of(src)
        found = {}
        for c, v, ws in rows:
            if skip and skip(name, c, v):
                continue
            for text, keys in ws:
                for i, m in enumerate(ms):
                    if m(text, keys):
                        found.setdefault((c, v), {}).setdefault(i, []).append(text)
        if need_all:
            keep = {}
            index = {(c, v): k for k, (c, v, _) in enumerate(rows)}
            for (c, v) in found:
                k = index[(c, v)]
                near = [rows[j] for j in range(max(0, k - within), min(len(rows), k + within + 1)) if rows[j][0] == c]
                have = set()
                for cc, vv, _ in near:
                    have |= set(found.get((cc, vv), {}))
                if len(have) == len(ms):
                    keep[(c, v)] = found[(c, v)]
            found = keep
        by_ch = {}
        for (c, v), hit in found.items():
            by_ch.setdefault(c, {})[v] = hit
        for c, vs in by_ch.items():
            results.append((name, c, vs))
    total = lambda vs: sum(len(w) for h in vs.values() for w in h.values())
    distinct = lambda vs: len({i for h in vs.values() for i in h})
    results.sort(key=lambda r: (-distinct(r[2]), -total(r[2])))
    print("%d %s, %d verses (terms: %s%s)" % (len(results), label, sum(len(r[2]) for r in results),
                                             " ".join("#%d %s" % (i + 1, t) for i, t in enumerate(terms)),
                                             "; all of them%s" % (" within %d verses" % within if within else " in a verse")
                                             if need_all else ""))
    for name, c, vs in results:
        per = {}
        for h in vs.values():
            for i, w in h.items():
                per[i] = per.get(i, 0) + len(w)
        print("%s %d: %d (%s) verses %s" % (name, c, total(vs), " ".join("#%d x%d" % (i + 1, k) for i, k in sorted(per.items())),
                                            ",".join(str(v) for v in sorted(vs))))
        if "--verses" in args:
            for v in sorted(vs):
                print("    %d:%d  %s" % (c, v, " / ".join(" ".join(w) for _, w in sorted(vs[v].items()))))


def cmd_find(args):
    search([(b["name"], b) for b in where(args)], args, "chapters")


# ---------------------------------------------------------------- published English

def bible_path(b, c):
    return os.path.join(ROOT, "translations", b["slug"], "%03d.md" % c)


_eng = {}


def bible_english(b, c):
    """A published chapter's verses {n: main text, as read aloud}, or None."""
    key = (b["slug"], c)
    if key not in _eng:
        p = bible_path(b, c)
        if not os.path.exists(p):
            _eng[key] = None
        else:
            os.environ.setdefault("WORK", "bible")
            sys.path.insert(0, os.path.join(ROOT, "scripts"))
            import build
            _, blocks = build.parse(p)
            _eng[key] = {vn: build.plain(t) for k, v in blocks if k == "p" for vn, t in v}
    return _eng[key]


def quran_english(s):
    """A surah's published verses {n: main text}, from all its parts, or None."""
    key = ("quran", s)
    if key not in _eng:
        d = os.path.join(ROOT, "translations", "quran-%d" % s)
        if not os.path.isdir(d):
            _eng[key] = None
        else:
            sys.path.insert(0, os.path.join(ROOT, "scripts"))
            import build
            out = {}
            for f in sorted(os.listdir(d)):
                if f.endswith(".md"):
                    _, blocks = build.parse(os.path.join(d, f))
                    out.update({vn: build.plain(t) for k, v in blocks if k == "p" for vn, t in v})
            _eng[key] = out
    return _eng[key]


def cmd_read(args):
    if args[0] == "quran":
        s = int(args[1])
        rows = [(c, v, ws) for c, v, ws in verses_of("quran") if c == s]
        eng = quran_english(s)
        title = "Surah %d" % s
    else:
        b = BY_SLUG[args[0]]
        c0 = int(args[1])
        rows = [(c, v, ws) for c, v, ws in verses_of(b) if c == c0]
        eng = bible_english(b, c0)
        title = "%s %d" % (b["name"], c0)
    lo, hi = int(opt(args, "--from", 0)), int(opt(args, "--to", 10 ** 6))
    rows = [r for r in rows if lo <= r[1] <= hi]
    print("== %s, original text" % title)
    for _, v, ws in rows:
        print("%d %s" % (v, " ".join(t for t, _ in ws)))
    if eng:
        print("\n== %s, published English" % title)
        for v in sorted(eng):
            if lo <= v <= hi:
                print("%d %s" % (v, eng[v].replace("\n", " ")))


def cmd_english(args):
    phrase = " ".join(a for a in args if not a.startswith("--"))
    rx = re.compile(phrase, re.I)
    for b in BOOKS:
        for c in range(1, b["chapters"] + 1):
            e = bible_english(b, c)
            for v, t in sorted((e or {}).items()):
                if rx.search(t):
                    print("%s %d:%d  %s" % (b["name"], c, v, t.replace("\n", " ")))
    for s in sorted(QURAN):
        for v, t in sorted((quran_english(s) or {}).items()):
            if rx.search(t):
                print("Surah %d:%d  %s" % (s, v, t.replace("\n", " ")))


# ---------------------------------------------------------------- a study file

NAMES = "|".join(re.escape(n) for n in sorted(BY_NAME, key=len, reverse=True))
BIBLE_REF = re.compile(r"^(%s) (\d+):(\d+)(?:-(\d+))?$" % NAMES)
QURAN_REF = re.compile(r"^Surah (\d+):(\d+)(?:-(\d+))?$")
NAMED = re.compile(r"(?<![\w-])(%s) (\d+):(\d+)(?:-(\d+))?" % NAMES)
SURAH_NAMED = re.compile(r"\bSurah (\d+):(\d+)(?:-(\d+))?")
GROUPS = ["Supports", "Challenges", "Related"]
CLOSING = "What Scripture says"
QUOTE_MAX = 6      # verses quoted for an entry; a longer passage names its key verses
SUMMARY_MAX = 45   # words in an entry's one sentence
SCRIPT = r"[֐-׿Ͱ-Ͽἀ-῿؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]"
ARCHAIC = ["behold", "thee", "thy", "thou", "thine", "hearken", "iniquity", "begat", "lo", "verily", "hath",
           "doth", "unto", "ye"]
NOT_EVIDENCE = [r"\bscholar", r"\bcommentar", r"\btheologian", r"\bchurch fathers?\b", r"\bdenominat",
                r"\btraditionally\b", r"\btradition (says|holds|teaches|has it)\b",
                r"\b(church|christian|jewish|rabbinic|islamic) tradition\b", r"\bhadith", r"\btafsir",
                r"\b(KJV|NKJV|NIV|ESV|NASB|NRSV|NLT|King James)\b", r"\bLORD\b", r"\bAllah\b"]


def resolve(ref, quran):
    """An entry's address -> (book or surah number, chapter, first verse, last verse), or None."""
    if quran:
        m = QURAN_REF.match(ref)
        if not m:
            return None
        s, a = int(m.group(1)), int(m.group(2))
        return s, s, a, int(m.group(3) or a)
    m = BIBLE_REF.match(ref)
    if not m:
        return None
    a = int(m.group(3))
    return BY_NAME[m.group(1)], int(m.group(2)), a, int(m.group(4) or a)


def exists(at, quran):
    b, c, a, z = at
    if quran:
        return b in QURAN and 1 <= a <= z <= QURAN[b]["verses"]
    return 1 <= c <= b["chapters"] and 1 <= a <= z <= b["verses"][c - 1]


def parse(path):
    """A study: (front matter, opening paragraphs, {group: [entry]}, closing paragraphs). An entry is
    {"ref", "key": (first, last) or None, "tags", "summary", "quote": [(verse, text)], "paras"}."""
    raw = open(path, encoding="utf-8").read()
    m = re.match(r"---\n(.*?)\n---\n(.*)$", raw, re.S)
    if not m:
        raise SystemExit("Missing front matter: " + path)
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip()
    opening, groups, closing = [], {}, []
    paras, entry, fresh, where = opening, None, True, None
    for line in m.group(2).splitlines():
        s = line.strip()
        if not s:
            fresh = True
            continue
        if s.startswith("## "):
            where = s[3:].strip()
            entry = None
            if where == CLOSING:
                paras = closing
            else:
                groups.setdefault(where, [])
                paras = []
            fresh = True
        elif s.startswith("### "):
            if where is None or where == CLOSING:
                raise SystemExit("An entry outside a group in %s: %r" % (path, s))
            entry = {"ref": s[4:].strip(), "key": None, "tags": [], "summary": None, "quote": [], "paras": []}
            groups[where].append(entry)
            paras, fresh = entry["paras"], True
        elif entry is not None and re.match(r"^(key|tags):", s) and not entry["paras"] and entry["summary"] is None:
            k, v = s.split(":", 1)
            if k == "key":
                km = re.match(r"^\s*(\d+)(?:-(\d+))?\s*$", v)
                entry["key"] = (int(km.group(1)), int(km.group(2) or km.group(1))) if km else ("bad", v.strip())
            else:
                entry["tags"] = [t.strip() for t in v.split(",") if t.strip()]
        elif s.startswith(">"):
            if entry is None:
                raise SystemExit("A quote line outside an entry in %s: %r" % (path, s))
            q = re.match(r"^(\d+)\s+(.*)$", s[1:].strip())
            entry["quote"].append((int(q.group(1)), q.group(2)) if q else (None, s[1:].strip()))
            fresh = True
        else:
            if entry is not None and entry["summary"] is None:
                entry["summary"] = s
                fresh = False
                continue
            if entry is not None and entry["summary"] is not None and not fresh and not entry["paras"]:
                entry["summary"] += " " + s
                continue
            if fresh:
                paras.append(s)
            else:
                paras[-1] += " " + s
            fresh = False
    tags = {}
    for part in meta.get("tags", "").split(";"):
        if "=" in part:
            k, v = part.split("=", 1)
            tags[k.strip()] = v.strip()
    meta["tagnames"] = tags
    return meta, opening, groups, closing


def key_range(e, at):
    _, _, a, z = at
    if e["key"]:
        return e["key"]
    return a, z


def quote_of(e, at, quran):
    """The verses an entry shows: ([(verse, text)], published or not)."""
    b, c, _, _ = at
    ka, kz = key_range(e, at)
    eng = quran_english(b) if quran else bible_english(b, c)
    if eng and all(n in eng for n in range(ka, kz + 1)):
        return [(n, eng[n]) for n in range(ka, kz + 1)], True
    return e["quote"], False


def words(texts):
    return sum(len(t.split()) for t in texts)


def check(path):
    rel = os.path.relpath(os.path.abspath(path), ROOT).replace(os.sep, "/")
    m = re.match(r"^topics/(bible|quran)/([a-z0-9-]+)\.md$", rel)
    if not m:
        print("FAIL  %s: a study is topics/bible/<topic>.md or topics/quran/<topic>.md" % rel)
        return 1
    quran = m.group(1) == "quran"
    errs = []
    meta, opening, groups, closing = parse(path)
    for k in ("title", "question"):
        if not meta.get(k):
            errs.append("front matter needs a %s: line" % k)
    if not opening:
        errs.append("no opening paragraph")
    elif words(opening) > 120:
        errs.append("the opening has %d words; keep it to 120" % words(opening))
    for g in groups:
        if g not in GROUPS:
            errs.append("'## %s': the groups are %s, then '## %s'" % (g, ", ".join(GROUPS), CLOSING))
    order = [g for g in GROUPS if g in groups]
    if list(groups) != order:
        errs.append("the groups go in this order: %s" % ", ".join(GROUPS))
    if not groups.get("Supports"):
        errs.append("no entries under '## Supports'")
    if not closing:
        errs.append("no '## %s' at the end" % CLOSING)
    elif words(closing) > 400:
        errs.append("'%s' has %d words; keep it to 400" % (CLOSING, words(closing)))
    prose, quoted, seen, pub_n, fresh_n, n = list(opening) + list(closing), [], set(), 0, 0, 0
    for g, entries in groups.items():
        for e in entries:
            n += 1
            where = "%s, %s" % (g, e["ref"])
            at = resolve(e["ref"], quran)
            if not at:
                errs.append("%s: not an address like %s" % (where, "'Surah 6:93'" if quran else "'Jeremiah 28:1-17' (book names from data/books.json)"))
                continue
            if not exists(at, quran):
                errs.append("%s: there is no such passage" % where)
                continue
            if e["ref"] in seen:
                errs.append("%s: listed twice" % where)
            seen.add(e["ref"])
            for t in e["tags"]:
                if t not in meta["tagnames"]:
                    errs.append("%s: tag '%s' is not in the front matter's tags: line" % (where, t))
            if not e["summary"]:
                errs.append("%s: no one-sentence summary" % where)
            else:
                prose.append(e["summary"])
                if words([e["summary"]]) > SUMMARY_MAX:
                    errs.append("%s: the summary has %d words; one sentence of at most %d" % (where, words([e["summary"]]), SUMMARY_MAX))
            if not 1 <= len(e["paras"]) <= 3:
                errs.append("%s: %d paragraphs of context; an entry has 1 to 3" % (where, len(e["paras"])))
            prose += e["paras"]
            _, _, a, z = at
            if e["key"] and e["key"][0] == "bad":
                errs.append("%s: key: should be a verse or verses, like 'key: 20-22'" % where)
                continue
            ka, kz = key_range(e, at)
            if not a <= ka <= kz <= z:
                errs.append("%s: the key verses %d-%d are outside the passage" % (where, ka, kz))
                continue
            if kz - ka + 1 > QUOTE_MAX:
                errs.append("%s: quotes %d verses; name at most %d with a 'key:' line" % (where, kz - ka + 1, QUOTE_MAX))
            shown, pub = quote_of(e, at, quran)
            if pub:
                pub_n += 1
                if e["quote"]:
                    errs.append("%s: this passage is published, so write no quote; the site shows the published wording" % where)
            else:
                fresh_n += 1
                if [q[0] for q in e["quote"]] != list(range(ka, kz + 1)):
                    errs.append("%s: not published yet, so it needs a fresh translation, one '> <verse> ...' line for each of verses %d to %d" % (where, ka, kz))
                for _, t in e["quote"]:
                    quoted.append(t)
                    if "[" in t or "]" in t:
                        errs.append("%s: a quote is main text only, with no brackets" % where)
    text = "\n".join(prose)
    for mm in NAMED.finditer(text):
        b, c, a = BY_NAME[mm.group(1)], int(mm.group(2)), int(mm.group(3))
        if not exists((b, c, a, int(mm.group(4) or a)), False):
            errs.append("there is no %s" % mm.group(0))
    for mm in SURAH_NAMED.finditer(text):
        s, a = int(mm.group(1)), int(mm.group(2))
        if not exists((s, s, a, int(mm.group(3) or a)), True):
            errs.append("there is no %s" % mm.group(0))
    if re.search(SCRIPT, open(path, encoding="utf-8").read()):
        errs.append("contains Hebrew, Greek or Arabic script")
    everything = text + "\n" + "\n".join(quoted)
    for w in ARCHAIC:
        if re.search(r"\b%s\b" % w, everything, re.I):
            errs.append("archaic word: %s" % w)
    for pat in NOT_EVIDENCE:
        hit = re.search(pat, text, 0 if pat in (r"\bLORD\b",) or "KJV" in pat else re.I)
        if hit:
            errs.append("only Scripture is evidence (and YHWH is \"Yahweh\", God is \"God\"): found '%s'" % hit.group(0))
    if errs:
        print("FAIL  " + rel)
        for e in errs:
            print("  - " + e)
        return 1
    print("OK  %s: %d entries (%s), %d in the published wording and %d translated fresh; %d words" % (
        rel, n, ", ".join("%d %s" % (len(groups[g]), g.lower()) for g in groups), pub_n, fresh_n, words(prose) + words(quoted)))
    return 0


# ---------------------------------------------------------------- the theme index (TOPIC_RULES.md, "The theme index")

THEMES = os.path.join(ROOT, "themes")
THEME_KEYS = {"book", "chapter", "summary", "sections"}
SECTION_KEYS = {"verses", "about", "themes", "people", "events"}


def theme_path(b, c):
    return os.path.join(THEMES, b["slug"], "%03d.json" % c)


def all_chapters():
    return [(b, c) for b in BOOKS for c in range(1, b["chapters"] + 1)]


def theme_entries():
    """[(book, chapter, data)] for every tagged chapter, in canonical order."""
    out = []
    for b, c in all_chapters():
        p = theme_path(b, c)
        if os.path.exists(p):
            out.append((b, c, json.load(open(p, encoding="utf-8"))))
    return out


def span(v):
    m = re.match(r"^(\d+)(?:-(\d+))?$", str(v))
    return (int(m.group(1)), int(m.group(2) or m.group(1))) if m else None


QURAN_THEME_KEYS = {"surah", "summary", "sections"}


def quran_theme_path(s):
    return os.path.join(ROOT, "themes", "quran", "%03d.json" % s)


def quran_theme_entries():
    """[(surah, data)] for every tagged surah, in order."""
    return [(n, json.load(open(quran_theme_path(n), encoding="utf-8"))) for n in sorted(QURAN)
            if os.path.exists(quran_theme_path(n))]


def theme_check(path):
    rel = os.path.relpath(os.path.abspath(path), ROOT).replace(os.sep, "/")
    m = re.match(r"^themes/([a-z0-9-]+)/(\d{3})\.json$", rel)
    quran = bool(m) and m.group(1) == "quran"
    if not m or not (quran and int(m.group(2)) in QURAN or m.group(1) in BY_SLUG):
        return ["%s: a chapter's themes are themes/<book-slug>/<NNN>.json, a surah's themes/quran/<NNN>.json" % rel]
    c = int(m.group(2))
    b = {"name": "Surah", "verses": {c: QURAN[c]["verses"]}} if quran else BY_SLUG[m.group(1)]
    errs = []
    try:
        d = json.load(open(path, encoding="utf-8"))
    except ValueError as e:
        return ["%s: not valid JSON (%s)" % (rel, e)]
    if quran:
        if set(d) != QURAN_THEME_KEYS:
            errs.append("keys should be exactly %s" % sorted(QURAN_THEME_KEYS))
        if d.get("surah") != c:
            errs.append('"surah" should be %d' % c)
    elif set(d) != THEME_KEYS:
        errs.append("keys should be exactly %s" % sorted(THEME_KEYS))
    if not quran and (d.get("book") != b["name"] or d.get("chapter") != c):
        errs.append('"book" should be "%s" and "chapter" %d' % (b["name"], c))
    if not isinstance(d.get("summary"), str) or not 5 <= len(d.get("summary", "").split()) <= 40:
        errs.append('"summary" is one sentence of 5 to 40 words')
    last, want = 0, (b["verses"][c] if quran else b["verses"][c - 1])
    # Verses the source text does not have (John 7:53-8:11, for one) may be left out of the sections.
    have = {v for cc, v, _ in verses_of("quran" if quran else b) if cc == c}
    absent = {v for v in range(1, want + 1) if v not in have} if have else set()

    def skip(n):
        while n in absent:
            n += 1
        return n
    for k, sec in enumerate(d.get("sections") or []):
        where = "section %d" % (k + 1)
        if set(sec) != SECTION_KEYS:
            errs.append("%s: keys should be exactly %s" % (where, sorted(SECTION_KEYS)))
            continue
        sp = span(sec["verses"])
        if not sp:
            errs.append('%s: "verses" is like "1-12" or "7"' % where)
            continue
        if sp[0] not in (last + 1, skip(last + 1)) or sp[1] < sp[0]:
            errs.append("%s: verses %s should start at %d (sections cover the chapter in order, with no gaps)" % (where, sec["verses"], skip(last + 1)))
        last = sp[1]
        if not isinstance(sec["about"], str) or not 3 <= len(sec["about"].split()) <= 30:
            errs.append('%s: "about" is one line of 3 to 30 words' % where)
        for key, lo, hi in (("themes", 3, 15), ("people", 0, 30), ("events", 0, 8)):
            v = sec[key]
            if not isinstance(v, list) or not all(isinstance(x, str) and x.strip() for x in v):
                errs.append('%s: "%s" is a list of short phrases' % (where, key))
            elif not lo <= len(v) <= hi:
                errs.append('%s: %d %s; give %d to %d' % (where, len(v), key, lo, hi))
            elif key == "themes" and any(len(x.split()) > 6 for x in v):
                errs.append('%s: a theme is a short phrase of at most 6 words' % where)
    if not d.get("sections"):
        errs.append('no "sections"')
    elif last != want and skip(last + 1) != want + 1:
        errs.append("the sections end at verse %d; %s %d has %d verses" % (last, b["name"], c, want))
    if re.search(SCRIPT, open(path, encoding="utf-8").read()):
        errs.append("contains Hebrew, Greek or Arabic script")
    return ["%s: %s" % (rel, e) for e in errs]


def cmd_themes(args, skip=None):
    """Rank sections of tagged chapters by how many of the words their themes, events and lines contain."""
    words = [a.lower() for a in args if not a.startswith("--")]
    if not words:
        raise SystemExit("Give words to look for, like: themes prophet lie")
    if "--quran" in args:
        hits = []
        for n, d in quran_theme_entries():
            for sec in d["sections"]:
                tags = [t.lower() for t in sec["themes"] + sec["events"]]
                text = " ".join(tags + [sec["about"].lower(), " ".join(sec["people"]).lower()])
                found = [w for w in words if re.search(r"\b" + re.escape(w), text)]
                if found:
                    hits.append((len(found), n, sec))
        hits.sort(key=lambda h: -h[0])
        print("%d sections (Quran theme index: %d of 114 surahs tagged)" % (len(hits), len(quran_theme_entries())))
        for k, n, sec in hits:
            print("Surah %d:%s  %s  [%s]" % (n, sec["verses"], sec["about"], "; ".join(sec["themes"])))
        return
    books = {b["slug"] for b in where(args)}
    hits = []
    for b, c, d in theme_entries():
        if b["slug"] not in books:
            continue
        for sec in d["sections"]:
            if skip and skip(b["name"], c, span(sec["verses"])):
                continue
            tags = [t.lower() for t in sec["themes"] + sec["events"]]
            text = " ".join(tags + [sec["about"].lower(), " ".join(sec["people"]).lower()])
            found = [w for w in words if re.search(r"\b" + re.escape(w), text)]
            if found:
                strong = sum(1 for w in found if any(re.search(r"\b" + re.escape(w), t) for t in tags))
                hits.append((len(found), strong, b, c, sec))
    hits.sort(key=lambda h: (-h[0], -h[1]))
    tagged = len(theme_entries())
    print("%d sections (theme index: %d of 1,189 chapters tagged)" % (len(hits), tagged))
    for k, strong, b, c, sec in hits:
        print("%s %d:%s  %s  [%s]" % (b["name"], c, sec["verses"], sec["about"], "; ".join(sec["themes"])))


def cmd_theme_todo(args):
    if args and args[0] == "quran":
        todo = [n for n in sorted(QURAN) if not os.path.exists(quran_theme_path(n))]
        print("%d of 114 surahs still to tag (%d verses)" % (len(todo), sum(QURAN[n]["verses"] for n in todo)))
        for n in todo:
            print("surah %d  %s  %d verses" % (n, QURAN[n].get("name", ""), QURAN[n]["verses"]))
        return
    n = int(args[0]) if args and args[0].isdigit() else 25
    todo = [(b, c) for b, c in all_chapters() if not os.path.exists(theme_path(b, c))]
    print("%d of 1,189 chapters still to tag" % len(todo))
    for b, c in todo[:n]:
        print(b["slug"], c, b["name"])


def cmd_theme_vocab(args):
    count = {}
    quran = "quran" in args
    args = [a for a in args if a != "quran"]
    for _, _, d in ([(0, 0, d) for _, d in quran_theme_entries()] if quran else theme_entries()):
        for sec in d["sections"]:
            for t in sec["themes"]:
                count[t] = count.get(t, 0) + 1
    for t, k in sorted(count.items(), key=lambda x: (-x[1], x[0])):
        if k >= int(args[0] if args else 1):
            print("%4d  %s" % (k, t))


# ---------------------------------------------------------------- the pages

CSS = """
.tq{font-family:var(--sans);font-size:.9rem;color:var(--text-soft);margin:0 0 .4rem}
.tq b{color:var(--heading);font-weight:600}
.legend{display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0 0}
.tag{display:inline-block;font-family:var(--sans);font-size:.68rem;letter-spacing:.05em;text-transform:uppercase;color:var(--accent);border:1px solid var(--rule);border-radius:999px;padding:.1rem .5rem;line-height:1.5;white-space:nowrap}
.gnote{font-family:var(--sans);font-size:.82rem;color:var(--text-soft);margin:-.4rem 0 .9rem}
details.e{background:var(--panel);border:1px solid var(--rule);border-left:3px solid var(--accent);border-radius:8px;margin:0 0 .7rem}
details.e.challenges{border-left-color:#E0A3C8}
details.e.related{border-left-color:var(--num)}
details.e>summary{list-style:none;cursor:pointer;padding:.7rem 2.2rem .75rem 1rem;position:relative}
details.e>summary::-webkit-details-marker{display:none}
details.e>summary::after{content:"+";position:absolute;right:.9rem;top:.6rem;font-family:var(--sans);font-size:1.1rem;color:var(--num)}
details.e[open]>summary::after{content:"\\2212"}
.e .ref{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem .5rem;font-family:var(--sans);font-size:.8rem;letter-spacing:.04em;color:var(--accent);margin:0 0 .2rem}
.e .one{margin:0;line-height:1.6}
.e .more{padding:0 1rem .9rem}
.e .more blockquote{margin:.2rem 0 .8rem;padding:.5rem .8rem;background:var(--shade);border-radius:6px;color:var(--text)}
.e .more blockquote a{font-family:var(--sans);font-size:.75rem;text-decoration:none;display:block;margin-top:.3rem}
.e .more p{margin:0 0 .7rem;font-size:.95em;line-height:1.7;color:var(--text-soft)}
.e .more p:last-child{margin-bottom:0}
.tools{display:flex;gap:.5rem;flex-wrap:wrap;margin:0 0 1rem}
.tools button{font:inherit;font-family:var(--sans);font-size:.78rem;color:var(--accent);background:transparent;border:1px solid var(--rule);border-radius:999px;padding:.3rem .8rem;cursor:pointer}
.sum p{margin:0 0 1rem}
.side{display:block;margin:1.5rem 0 0;font-family:var(--sans);font-size:.9rem}
"""
GROUP_NOTE = {
    "Supports": "Where Scripture speaks to this most directly, most relevant first.",
    "Challenges": "Passages that complicate the picture or seem to cut against it.",
    "Related": "Passages close to the topic that fill it out.",
}
JS = """<script>
document.querySelectorAll('.tools button').forEach(function(b){b.addEventListener('click',function(){
var open=b.dataset.open==='1';document.querySelectorAll('details.e').forEach(function(d){d.open=open})})});
</script>"""


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def studies():
    """[(kind, slug, path)] for every study, Bible first."""
    out = []
    for kind in ("bible", "quran"):
        d = os.path.join(TOPICS, kind)
        if os.path.isdir(d):
            out += [(kind, f[:-3], os.path.join(d, f)) for f in sorted(os.listdir(d)) if f.endswith(".md")]
    return out


def entry_html(e, kind, group, tagnames, k):
    quran = kind == "quran"
    at = resolve(e["ref"], quran)
    b, c, a, z = at
    shown, pub = quote_of(e, at, quran)
    ka, kz = key_range(e, at)
    many = len(shown) > 1
    words_ = " ".join(('<sup class="n">%d</sup>' % vn if many else "") + esc(t.replace("\n", " ")) for vn, t in shown)
    if quran:
        link = "%s/quran-%d/#v%d" % (QURAN_URL, b, ka) if pub else ""
        label = "Surah %d:%d" % (b, ka) + ("-%d" % kz if kz != ka else "")
    else:
        link = "%s/%s/%d.html#v%d" % (BIBLE_URL, b["slug"], c, ka) if pub else ""
        label = "%s %d:%d" % (b["name"], c, ka) + ("-%d" % kz if kz != ka else "")
    if (ka, kz) == (a, z):
        quoted = ""
    else:
        quoted = " (quoted: %s)" % ("verse %d" % ka if ka == kz else "verses %d-%d" % (ka, kz))
    src = ('<a href="%s">%s in the translation &rarr;</a>' % (link, esc(label)) if pub
           else '<a>Translated fresh for this study</a>')
    tags = "".join('<span class="tag">%s</span>' % esc(tagnames.get(t, t)) for t in e["tags"])
    return """<details class="e %s" id="%s-%d"><summary><p class="ref"><span>%s</span>%s</p><p class="one">%s</p></summary>
<div class="more"><blockquote>%s%s</blockquote>%s</div></details>""" % (
        group.lower(), group.lower(), k, esc(e["ref"]) + esc(quoted), tags, esc(e["summary"]), words_, src,
        "".join("<p>%s</p>" % esc(p) for p in e["paras"]))


CONCEPTS = os.path.join(ROOT, "data", "theme_concepts.json")


def concepts():
    """[{"name", "also", "phrases"}]: theme phrases grouped by idea, so that one wording finds the others."""
    return json.load(open(CONCEPTS, encoding="utf-8")) if os.path.exists(CONCEPTS) else []


def build_theme_search(d, page=None):
    """Write topics/themes.json (the theme index in short form, for the search box) and topics/all-themes.html
    (every theme, A to Z); return how many chapters are in it."""
    books, rows, seen = [], [], set()
    for b, c, t in theme_entries():
        if b["name"] not in books:
            books.append(b["name"])
        pub = 1 if os.path.exists(bible_path(b, c)) else 0
        seen.add((b["name"], c))
        for sec in t["sections"]:
            rows.append([books.index(b["name"]), c, sec["verses"], sec["about"], "|".join(sec["themes"]),
                         "|".join(sec["people"]), "|".join(sec["events"]), pub])
    used = {}
    for r in rows:
        for t in r[4].split("|"):
            used[t] = used.get(t, 0) + 1
    groups = []
    for g in concepts():
        ph = [x for x in g["phrases"] if x in used]
        if ph:
            groups.append([g["name"], g.get("also", []), ph])
    slugs = [BY_NAME[n]["slug"] for n in books]
    he = [i for i, n in enumerate(books) if BY_NAME[n]["testament"] == "OT"]   # shown right to left
    data = {"books": books, "slugs": slugs, "bible": BIBLE_URL, "s": rows, "c": groups, "he": he}
    with open(os.path.join(d, "themes.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    # the Quran's index, a file of its own: its results are never mixed with the Bible's
    qrows = []
    for n, t in quran_theme_entries():
        eng = quran_english(n) or {}
        for sec in t["sections"]:
            qrows.append([0, n, sec["verses"], sec["about"], "|".join(sec["themes"]), "|".join(sec["people"]),
                          "|".join(sec["events"]), 1 if span(sec["verses"])[0] in eng else 0])
    qp = os.path.join(d, "themes-quran.json")
    if qrows:
        qused = {x for r in qrows for x in r[4].split("|")}
        qgroups = [[g[0], g[1], [x for x in g[2] if x in qused]] for g in groups]
        with open(qp, "w", encoding="utf-8") as f:
            json.dump({"books": ["Surah"], "slugs": [""], "quran": QURAN_URL, "s": qrows,
                       "c": [g for g in qgroups if g[2]]}, f, ensure_ascii=False, separators=(",", ":"))
    elif os.path.exists(qp):
        os.remove(qp)
    build_theme_search.surahs = len({r[1] for r in qrows})
    if page:
        # every idea with the number of passages tagged with it; a phrase in no group stands as its own idea
        inany = {x for g in groups for x in g[2]}
        ideas = [(g[0], sum(1 for r in rows if set(r[4].split("|")) & set(g[2]))) for g in groups]
        ideas += [(t, n) for t, n in used.items() if t not in inany]
        ideas = sorted([i for i in ideas if i[1] >= 3], key=lambda i: re.sub(r"^(a|an|the) ", "", i[0].lower()))
        letters, out, cur = [], [], None
        for name, n in ideas:
            first = re.sub(r"^(a|an|the) ", "", name.lower())[:1].upper()
            if not first.isalpha():
                first = "#"
            if first != cur:
                cur = first
                letters.append(first)
                out.append('</div><h2 class="sec" id="l-%s"><span>%s</span></h2><div class="alist">' % (first, first))
            out.append('<a href="./#q=%s">%s <small>%d</small></a>' % (
                urllib.parse.quote(name), esc(name), n))
        body = ('<p class="sub"><a href="./">Topics</a></p><h1>All themes</h1><p class="sub">Every theme used for '
                'three or more passages of the Bible, A to Z, with how many passages carry it. Tap one to list them.</p>'
                '<p class="jump">%s</p><div>%s</div>' % (
                    " ".join('<a href="#l-%s">%s</a>' % (l, l) for l in letters), "".join(out)))
        open(os.path.join(d, "all-themes.html"), "w", encoding="utf-8").write(page("All themes", body, 1, CSS + THEME_CSS))
    return len(seen)


def build_english(d):
    """Write <d>/en/<slug>/<chapter>.json, [[verse, KJV, WEB], ...] from sources/english/ (scripts/english_sources.py).
    The Topics pages show these, labeled, only for a chapter whose own translation the Bible site does not have yet:
    the reader's browser asks the Bible site for ours first. Never used anywhere else."""
    import shutil
    out = os.path.join(d, "en")
    if os.path.isdir(out):
        shutil.rmtree(out)
    src = os.path.join(ROOT, "sources", "english")
    if not os.path.isdir(src):
        return
    for b in BOOKS:
        ch = {}
        for tag, k in (("kjv", 1), ("web", 2)):
            for line in open(os.path.join(src, tag, b["slug"] + ".txt"), encoding="utf-8"):
                at, text = line.rstrip("\n").split("\t", 1)
                c, v = (int(x) for x in at.split(":"))
                ch.setdefault(c, {}).setdefault(v, [v, "", ""])[k] = text
        os.makedirs(os.path.join(out, b["slug"]))
        for c, vs in ch.items():
            open(os.path.join(out, b["slug"], "%d.json" % c), "w", encoding="utf-8").write(
                json.dumps([vs[v] for v in sorted(vs)], ensure_ascii=False, separators=(",", ":")))


THEME_BOX = """<h3 class="group">Search by theme</h3>
<form class="tsearch" id="tform" role="search"><input id="tq" type="search" autocomplete="off" placeholder="A theme, person or event: forgiveness, Elijah, a prophet who lies"
 aria-label="Search the themes of every chapter"><button type="submit">Search</button></form>
%s<div id="tsug" class="tsug"></div><p class="sub" style="margin:.1rem 0 .4rem"><a href="all-themes.html">Browse all themes, A to Z &rarr;</a> &nbsp; <a href="words/">Search by the original word &rarr;</a></p>
<p class="sub" id="tnote">%s a short record of what each part is about. Type a theme to list
every passage where it comes up, even where the words differ. The one-line descriptions only help you find a passage: tap one to read the passage itself, with all its themes.</p>
<div id="tres"></div>
<script>
(function(){var M='bible',DS={},FS={},D=null,F=null,q=document.getElementById('tq'),res=document.getElementById('tres'),sug=document.getElementById('tsug'),shown=0,hits=[];
function load(cb){if(DS[M]){D=DS[M];F=FS[M];return cb()}res.textContent='Loading the themes...';var mode=M;fetch(M==='quran'?'themes-quran.json':'themes.json').then(function(r){return r.json()}).then(function(j){DS[mode]=D=j;FS[mode]=F={};
D.s.forEach(function(r){r[4].split('|').concat(r[6]?r[6].split('|'):[]).forEach(function(t){if(t)F[t]=(F[t]||0)+1})});(D.c||[]).forEach(function(c){var n=0;c[2].forEach(function(x){n+=F[x]||0});F[c[0]]=Math.max(F[c[0]]||0,n)});res.textContent='';cb()}).catch(function(){res.textContent='The themes could not be loaded. Check your connection and try again.'})}
function norm(x){return x.toLowerCase().replace(/[\\u2019']/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\\s+/g,' ').trim()}
function toks(x){return norm(x).split(' ')}
function has(tk,w){for(var i=0;i<tk.length;i++){var t=tk[i];if(t===w||(w.length>2&&t.indexOf(w)===0&&t.length-w.length<=3))return true}return false}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function canon(x){return norm(x).replace(/^(a|an|the) /,'').replace(/s$/,'')}
var E={},EL=[];
function search(text){var p=norm(text),ws=p.split(' ').filter(function(w){return w&&['a','an','the','of','to','and','in'].indexOf(w)<0});
if(!ws.length)return;E={};EL=[];var cp=canon(text);(D.c||[]).forEach(function(c){if([c[0]].concat(c[1],c[2]).some(function(k){return canon(k)===cp}))
c[2].forEach(function(ph){if(!E[ph]){E[ph]=1;if(canon(ph)!==cp)EL.push(ph)}})});
hits=[];D.s.forEach(function(r,i){var th=r[4].split('|'),pe=r[5]?r[5].split('|'):[],ev=r[6]?r[6].split('|'):[],tags=th.concat(pe,ev),
all=toks(tags.join(' ')+' '+r[3]),tt=toks(tags.join(' ')),viaC=th.some(function(t){return E[t]});if(!viaC&&!ws.every(function(w){return has(all,w)}))return;
var sc=1,m=[],full=0;tags.forEach(function(t){var n=norm(t),tk=toks(t);if(E[t]&&m.indexOf(t)<0){m.push(t);sc=Math.max(sc,canon(t)===cp?10:8)}if(n===p||n===p+'s'||n+'s'===p)sc=Math.max(sc,10);
else if(ws.every(function(w){return has(tk,w)})){sc=Math.max(sc,6);full++}if(m.indexOf(t)<0&&ws.some(function(w){return has(tk,w)}))m.push(t)});
if(sc<3&&ws.every(function(w){return has(tt,w)}))sc=3;hits.push([sc+Math.min(full,4)*.5+Math.min(m.length,6)*.1,i,m])});
hits.sort(function(a,b){return b[0]-a[0]||a[1]-b[1]});shown=0;render(text)}
function render(text){res.innerHTML='';sug.innerHTML='';var ch={};hits.forEach(function(h){var r=D.s[h[1]];ch[r[0]+':'+r[1]]=1});
var nc=Object.keys(ch).length,unit=M==='quran'?' surah':' chapter',head=el('p','sub');head.textContent=hits.length?hits.length+' passage'+(hits.length>1?'s':'')+' in '+nc+unit+(nc>1?'s':'')+(M==='quran'?' of the Quran':'')+', closest matches first.':'Nothing found for \\u201c'+text+'\\u201d. Try another word, or a shorter one.';
res.appendChild(head);if(EL.length){var ex=el('p','texp');ex.textContent='Also finding the same idea worded as: '+EL.slice(0,8).join(', ')+(EL.length>8?', and '+(EL.length-8)+' more.':'.');res.appendChild(ex)}more()}
function more(){var end=Math.min(hits.length,shown+60);for(;shown<end;shown++){var h=hits[shown],r=D.s[h[1]],b=D.books[r[0]],ref=b+' '+r[1]+':'+r[2],
box=el('div','thit'),top=el('p','ref');if(r[7]){var a=el('a',null,ref);a.href=D.quran?D.quran+'/quran-'+r[1]+'/#v'+parseInt(r[2],10):D.bible+'/'+D.slugs[r[0]]+'/'+r[1]+'.html#v'+parseInt(r[2],10);top.appendChild(a)}else top.appendChild(el('span',null,ref));
box.appendChild(top);box.appendChild(el('p','one',r[3]));if(h[2].length){var tg=el('div','legend');h[2].slice(0,4).forEach(function(t){tg.appendChild(el('span','tag',t))});box.appendChild(tg)}
box.className='thit tx';box.title='Tap to read the passage';box.onclick=function(e){if(e.target.closest('a,button'))return;det(this)};box._r=r;
res.appendChild(box)}var old=document.getElementById('tmore');if(old)old.remove();if(shown<hits.length){var bt=el('button','tmore','Show more ('+(hits.length-shown)+' left)');bt.id='tmore';bt.onclick=more;res.appendChild(bt)}}
var TX={};function txt(u){if(!TX[u])TX[u]=fetch(u).then(function(x){if(!x.ok)throw 0;return u.slice(-4)==='json'?x.json():x.text()}).catch(function(e){delete TX[u];throw e});return TX[u]}
function det(box){var old=box.querySelector('.tdet');if(old){old.remove();return}var r=box._r,qn=!!D.quran,dv=el('div','tdet');box.appendChild(dv);
var ab=String(r[2]).split('-'),a=parseInt(ab[0],10),z=parseInt(ab[1]||ab[0],10),slug=qn?'quran':D.slugs[r[0]],link=qn?D.quran+'/quran-'+r[1]+'/#v'+a:D.bible+'/'+slug+'/'+r[1]+'.html#v'+a;
var body=el('div','tpass');body.textContent='Loading the passage…';dv.appendChild(body);
function tags(name,list,go){if(!list)return;var t=list.split('|').filter(Boolean);if(!t.length)return;dv.appendChild(el('p','tlab',name));var row=el('div','tsug');t.forEach(function(x){var b=el('button',null,x);b.type='button';b.onclick=function(){if(go){q.value=x;go_();window.scrollTo(0,0)}};if(!go)b.disabled=true;row.appendChild(b)});dv.appendChild(row)}
tags('Themes (tap one to search it)',r[4],1);tags('People',r[5],1);tags('Events',r[6],1);
if(r[7]){var op=el('a','topen','Open '+(qn?'the surah':'the chapter')+' at this passage →');op.href=link;dv.appendChild(op)}
function show(rows,cls,label){if(label)body.appendChild(el('p','tnt',label));
rows.forEach(function(x){if(x[0]<a||x[0]>z||!x[1])return;var p=el('p',cls);if(cls==='torig'){p.lang=qn?'ar':(D.he&&D.he.indexOf(r[0])>=0?'he':'el');if(p.lang!=='el')p.dir='rtl'}
var n=el('sup','n',String(x[0]));p.appendChild(n);p.appendChild(document.createTextNode(' '+x[1]));body.appendChild(p)})}
function original(label){return txt('words/t/'+slug+'/'+r[1]+'.txt').then(function(t){var rows=[];t.split('\\n').forEach(function(l){if(!l)return;var i=l.indexOf('\\t');rows.push([+l.slice(0,i),l.slice(i+1).split(' ').map(function(w){return w.split('|')[0]}).join(' ')])});show(rows,'torig',label)})}
function ours(){return txt(qn?D.quran+'/search/t/'+r[1]+'.json':D.bible+'/search/t/'+slug+'/'+r[1]+'.json').then(function(rows){body.innerHTML='';show(rows.map(function(x){return[x[0],x[x.length-1]]}),'ten');
if(!r[7]){var op=el('a','topen','Open the chapter at this passage →');op.href=link;dv.appendChild(op)}})}
function stand(){return txt('en/'+slug+'/'+r[1]+'.json').then(function(rows){body.innerHTML='';
show(rows.map(function(x){return[x[0],x[2]]}),'ten','Not translated here yet. World English Bible (WEB), until translated:');
show(rows.map(function(x){return[x[0],x[1]]}),'ten','King James Version (KJV), until translated:');
var he=D.he&&D.he.indexOf(r[0])>=0,ob=el('button','tsmall',he?'Show the Hebrew':'Show the Greek');ob.type='button';ob.onclick=function(){ob.remove();original(he?'The Hebrew:':'The Greek:')};body.appendChild(ob)})}
function bare_(){body.innerHTML='';return original('Not translated yet. The original text:')}
(qn?(r[7]?ours().catch(bare_):bare_()):ours().catch(function(){return stand().catch(bare_)})).catch(function(){body.textContent='The passage could not be loaded just now.'})}
function go_(){go()}
function suggest(){var p=norm(q.value);sug.innerHTML='';if(!D||p.length<3)return;var out=[];for(var t in F){if((' '+norm(t)).indexOf(' '+p)>=0)out.push(t)}
out.sort(function(a,b){return F[b]-F[a]});out.slice(0,8).forEach(function(t){var b=el('button',null,t);b.type='button';b.onclick=function(){q.value=t;go()};sug.appendChild(b)})}
function go(){var v=q.value.trim();if(!v)return;try{history.replaceState(null,'','#q='+encodeURIComponent(v)+(M==='quran'?'&in=quran':''))}catch(e){}load(function(){search(v)})}
function setM(m){M=m;document.querySelectorAll('.tswitch button').forEach(function(b){b.className=b.dataset.in===m?'on':''})}
document.querySelectorAll('.tswitch button').forEach(function(b){b.addEventListener('click',function(){setM(b.dataset.in);sug.innerHTML='';if(q.value.trim())go();else{res.innerHTML='';load(function(){})}})});
document.getElementById('tform').addEventListener('submit',function(e){e.preventDefault();q.blur();go()});
q.addEventListener('focus',function(){load(function(){})});q.addEventListener('input',function(){load(suggest)});
function fromHash(){var m=location.hash.match(/^#q=([^&]+)(&in=quran)?$/);if(m){if(m[2]&&document.querySelector('.tswitch'))setM('quran');else setM('bible');q.value=decodeURIComponent(m[1]);go()}}fromHash();window.addEventListener('hashchange',fromHash)})();
</script>"""

THEME_CSS = """
.tsearch{display:flex;gap:.5rem;margin:.4rem 0 .5rem}
.tsearch input{flex:1;min-width:0;font:inherit;font-size:1rem;color:var(--text);background:var(--panel);border:1px solid var(--rule);border-radius:8px;padding:.55rem .75rem}
.tsearch button,.tmore{font:inherit;font-family:var(--sans);font-size:.85rem;color:var(--bg);background:var(--accent);border:0;border-radius:8px;padding:.5rem .9rem;cursor:pointer}
.tmore{display:block;margin:.6rem auto 1rem}
.tswitch{display:inline-flex;border:1px solid var(--rule);border-radius:999px;overflow:hidden;margin:.2rem 0 .5rem}
.tswitch button{font:inherit;font-family:var(--sans);font-size:.8rem;color:var(--text-soft);background:transparent;border:0;padding:.35rem .9rem;cursor:pointer}
.tswitch button.on{background:var(--accent);color:var(--bg)}
.tsug{display:flex;flex-wrap:wrap;gap:.4rem;margin:0 0 .4rem}
.tsug button{font:inherit;font-family:var(--sans);font-size:.78rem;color:var(--accent);background:transparent;border:1px solid var(--rule);border-radius:999px;padding:.25rem .7rem;cursor:pointer}
.thit{background:var(--panel);border:1px solid var(--rule);border-left:3px solid var(--accent);border-radius:8px;padding:.65rem 1rem;margin:0 0 .6rem}
.thit .ref{font-family:var(--sans);font-size:.8rem;letter-spacing:.04em;color:var(--accent);margin:0 0 .2rem}
.thit .one{margin:0;line-height:1.55;font-size:.95em}
.thit .legend{margin-top:.4rem}
.thit.tx{cursor:pointer}
.tdet{cursor:auto;border-top:1px solid var(--rule);margin-top:.6rem;padding-top:.5rem}
.tpass p{margin:.2rem 0;line-height:1.6}
.tpass .n{font-family:var(--sans);font-size:.65em;color:var(--num);user-select:none}
.tpass .torig{font-size:1.1em;line-height:1.9}
.tpass .tsmall{font:inherit;font-family:var(--sans);font-size:.78rem;color:var(--accent);background:transparent;border:1px solid var(--rule);border-radius:999px;padding:.25rem .7rem;margin:.5rem 0 .2rem;cursor:pointer}
.tpass .tnt,.tdet .tlab{font-family:var(--sans);font-size:.75rem;letter-spacing:.04em;color:var(--num);margin:.5rem 0 .2rem}
.tdet .tsug button:disabled{color:var(--text-soft);cursor:default}
.topen{display:inline-block;font-family:var(--sans);font-size:.85rem;margin:.3rem 0 .1rem}
.alist{display:flex;flex-wrap:wrap;gap:.35rem .5rem;margin:0 0 1rem}
.alist a{font-family:var(--sans);font-size:.85rem;text-decoration:none;border:1px solid var(--rule);border-radius:999px;padding:.2rem .65rem;color:var(--text)}
.alist a small{color:var(--num);margin-left:.2rem}
.jump{font-family:var(--sans);font-size:.9rem;line-height:2;word-spacing:.35rem}
.jump a{text-decoration:none}
.texp{font-family:var(--sans);font-size:.8rem;color:var(--text-soft);margin:-.3rem 0 .9rem}
"""


def build(out, page):
    """Write site-study/topics/: a list of the studies, and one page for each. page(title, body, depth, css)."""
    d = os.path.join(out, "topics")
    os.makedirs(d, exist_ok=True)
    rows = {"bible": [], "quran": []}
    all_ = studies()
    have = {(k, s) for k, s, _ in all_}
    for kind, slug, path in all_:
        meta, opening, groups, closing = parse(path)
        n = sum(len(v) for v in groups.values())
        rows[kind].append((slug, meta, n))
        questions = [q.strip() for q in meta["question"].split("|") if q.strip()]
        parts = ['<p class="tq">%s</p>' % " ".join("<b>%s</b>" % esc(q) for q in questions)]
        parts += ['<p class="v">%s</p>' % esc(p) for p in opening]
        if meta["tagnames"]:
            parts.append('<div class="legend">%s</div>' % "".join(
                '<span class="tag">%s</span>' % esc(v) for v in meta["tagnames"].values()))
        parts.append('<p class="sub" style="margin-top:1rem">Tap a passage to see its words and its setting.</p>'
                     '<div class="tools"><button data-open="1">Open all</button><button data-open="0">Close all</button></div>')
        if closing:
            parts.append('<p class="sub"><a href="#sum">Jump to what Scripture says overall</a></p>')
        for g in GROUPS:
            if g not in groups:
                continue
            parts.append('<h2 class="sec" id="%s"><span>%s</span><span>%d</span></h2>' % (g.lower(), g, len(groups[g])))
            parts.append('<p class="gnote">%s</p>' % GROUP_NOTE[g])
            parts += [entry_html(e, kind, g, meta["tagnames"], k + 1) for k, e in enumerate(groups[g])]
        if closing:
            parts.append('<h2 class="sec" id="sum"><span>%s</span></h2><div class="sum">%s</div>' % (
                CLOSING, "".join("<p>%s</p>" % esc(p) for p in closing)))
        if meta.get("searched"):
            parts.append('<p class="gnote" style="margin-top:2rem">How this was found: %s.</p>' % esc(meta["searched"].rstrip(".")))
        other = "quran" if kind == "bible" else "bible"
        if (other, slug) in have:
            parts.append('<a class="side" href="%s">%s</a>' % (
                ("quran/%s.html" % slug) if kind == "bible" else ("../%s.html" % slug),
                "The same topic in the Quran &rarr;" if kind == "bible" else "&larr; The same topic in the Bible"))
        sub = "A topic study in the %s, from the %s. %d passages." % (
            "Bible" if kind == "bible" else "Quran", "Hebrew and Greek" if kind == "bible" else "Arabic", n)
        body = '<p class="sub"><a href="%s">Topics</a></p><h1>%s</h1><p class="sub">%s</p>%s%s' % (
            "./" if kind == "bible" else "../", esc(meta["title"]), sub, "\n".join(parts), JS)
        target = os.path.join(d, slug + ".html") if kind == "bible" else os.path.join(d, "quran", slug + ".html")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        open(target, "w", encoding="utf-8").write(page(meta["title"], body, 1 if kind == "bible" else 2, CSS))

    n_themes = build_theme_search(d, page)
    build_english(d)
    import words_site   # search by the original word: topics/words/ (scripts/words_site.py)
    words_site.build(d, page, CSS + THEME_CSS)
    nq = build_theme_search.surahs
    switch = ('<div class="tswitch" role="tablist"><button type="button" data-in="bible" class="on">Bible</button>'
              '<button type="button" data-in="quran">Quran (%s)</button></div>' % (
                  "all 114 surahs" if nq >= 114 else "%d of 114 surahs so far" % nq)) if nq else ""

    def cards(kind):
        return "".join('<a href="%s%s.html">%s<small>%s</small></a>' % (
            "" if kind == "bible" else "quran/", slug, esc(meta["title"]), "%d passages" % n)
            for slug, meta, n in rows[kind]) or '<span>None yet<small>coming</small></span>'
    body = ('<h1>Topics</h1><p class="sub">Where an idea comes up across Scripture, found in the Hebrew, Greek and '
            'Arabic, not by English words alone. Each study lists the passages that speak to it, the ones that '
            'challenge it, and the ones related to it, and ends with what Scripture says overall.</p>'
            '%s'
            '<h3 class="group">Topic studies: the Bible</h3><div class="grid">%s</div>'
            '<h3 class="group">Topic studies: the Quran</h3><div class="grid">%s</div>') % (
        THEME_BOX % (switch, "Every chapter of the Bible has" if n_themes >= len(all_chapters()) else "{:,} of the Bible's {:,} chapters have".format(n_themes, len(all_chapters()))) if n_themes else "", cards("bible"), cards("quran"))
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(page("Topics", body, 1, CSS + THEME_CSS))
    return len(all_)


# ---------------------------------------------------------------- gaps

PROSE_REF = None


def covered(path):
    """What a study already has: {(book name, chapter): set of verses} in its entries, and the same for
    verses it only names in its prose (full addresses like "Isaiah 43:10" or "Psalm 103:8-13")."""
    global PROSE_REF
    if PROSE_REF is None:
        PROSE_REF = re.compile(r"\b(%s|Psalm) (\d+):(\d+)(?:-(\d+))?" % NAMES)
    meta, opening, groups, closing = parse(path)
    entries, named = {}, {}
    for g in groups.values():
        for e in g:
            at = resolve(e["ref"], False)
            if at:
                b, c, a, z = at
                entries.setdefault((b["name"], c), set()).update(range(a, z + 1))
    for g in groups.values():   # "(43:25)" inside an entry means the entry's own book
        for e in g:
            at = resolve(e["ref"], False)
            if not at:
                continue
            for para in e["paras"]:
                for m in re.finditer(r"(?<![\d:])(\d+):(\d+)(?:-(\d+))?", para):
                    if re.search(r"(%s|Psalm) $" % NAMES, para[max(0, m.start() - 30):m.start()]):
                        continue
                    a = int(m.group(2))
                    named.setdefault((at[0]["name"], int(m.group(1))), set()).update(range(a, int(m.group(3) or a) + 1))
    for m in PROSE_REF.finditer(open(path, encoding="utf-8").read()):
        book = "Psalms" if m.group(1) == "Psalm" else m.group(1)
        a = int(m.group(3))
        named.setdefault((book, int(m.group(2))), set()).update(range(a, int(m.group(4) or a) + 1))
    return entries, named


def cmd_gaps(args):
    """The search hits a study does not have: run find or themes with the verses already in the study's
    entries left out. Verses the study only names in its prose are left out too unless --named is given."""
    if len(args) < 3 or args[1] not in ("find", "themes"):
        raise SystemExit("Use: gaps topics/bible/<study>.md find <terms> [find options]  |  gaps <study> themes <words>")
    entries, named = covered(args[0])
    keep_named = "--named" in args
    rest = [a for a in args[2:] if a != "--named"]

    def has(book, c, vs):
        vs = vs if isinstance(vs, (set, range, list)) else {vs}
        inside = entries.get((book, c), set()) | (set() if keep_named else named.get((book, c), set()))
        return all(v in inside for v in vs)

    n = sum(len(v) for v in entries.values())
    print("Leaving out the %d verses in the study's entries%s." % (n, "" if keep_named else
          " and the %d it names in its prose (--named keeps those)" % sum(len(v) for v in named.values())))
    if args[1] == "find":
        search([(b["name"], b) for b in where(rest)], rest, "chapters", skip=lambda name, c, v: has(name, c, v))
    else:
        cmd_themes(rest, skip=lambda name, c, vs: has(name, c, set(vs)))


def main(argv):
    if not argv:
        print(__doc__)
        return 0
    cmd, args = argv[0], argv[1:]
    if cmd == "lex":
        cmd_lex(args)
    elif cmd == "find":
        cmd_find(args)
    elif cmd == "read":
        cmd_read(args)
    elif cmd == "english":
        cmd_english(args)
    elif cmd == "quran" and args and args[0] == "find":
        search([("Surah", "quran")], args[1:], "surahs")
    elif cmd == "quran" and args and args[0] == "read":
        cmd_read(["quran"] + args[1:])
    elif cmd == "check":
        return max(check(p) for p in args)
    elif cmd == "themes":
        cmd_themes(args)
    elif cmd == "gaps":
        cmd_gaps(args)
    elif cmd == "theme-todo":
        cmd_theme_todo(args)
    elif cmd == "theme-vocab":
        cmd_theme_vocab(args)
    elif cmd == "theme-check":
        paths = []
        for a in args:
            paths += [os.path.join(a, f) for f in sorted(os.listdir(a)) if f.endswith(".json")] if os.path.isdir(a) else [a]
        errs = [e for p in paths for e in theme_check(p)]
        print("\n".join(errs) if errs else "OK  %d chapter%s" % (len(paths), "" if len(paths) == 1 else "s"))
        return 1 if errs else 0
    elif cmd == "build":
        os.environ["WORK"] = "bible"
        sys.path.insert(0, os.path.join(ROOT, "scripts"))
        import study
        study.main()
    else:
        print(__doc__)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
