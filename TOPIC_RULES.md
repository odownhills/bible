# Topic study rules

A topic study finds where an idea comes up across Scripture: not where an English word appears, but
where the thing itself is spoken of, shown in a story, or pushed against. Obay asked for it on
2026-11-28 ("a way to search through the bible for a key topic. not for the exact wording, but where
the concept comes up"). Studies are published in the Topics section of the analysis site
(https://analysis.odownhills.workers.dev/topics/), the Bible and the Quran on separate pages.
These rules are improved over time. Lines marked (Obay, date) are his decisions.

## What Obay asked for (2026-11-28)
- Search the Hebrew, Aramaic and Greek, never an English translation, so that no translation's choices
  decide what is found. The results are written in plain English.
- Only Scripture is evidence: no scholars, commentaries, translations, churches or traditions, and do
  not name them. The same rule as for the translation and the analysis.
- Plain language, easy to take in, and not a wall of text: each passage is one sentence, and the reader
  taps it to open two or three short paragraphs of setting and meaning.
- Group the passages as Supports (where Scripture speaks to the topic most directly), Challenges (passages
  that complicate the simple picture or seem to cut against it) and Related (close to the topic, filling
  it out). Within each group, most relevant first. No limit: keep going until everything is found.
- End with what Scripture says overall, from the passages only.
- The Quran is searched the same way, from the Arabic, and published as its own page, never mixed into
  the Bible's.
- Public, on the analysis site. Obay asks for a study in the project ("topic study on X"); nothing else
  needs to be invoked.

## Steps
1. Frame the question. Write the topic as Obay put it, as one or two plain questions (`question:` in the
   front matter, separated by `|`). If he asked two things, give each a tag (`tags:`), and tag each
   entry with the question it answers.
2. Write the expected list, before any search (Obay, 2026-12-08, after Exodus 3:14 was hard to find in "What
   God is"). List the passages a reader would expect to find: every one the asker names, the passages best known
   on the topic, and the passages other Scripture quotes or repeats about it. Keep it beside your notes (not in
   the study). At the end, each one is either in the study or has a stated reason it was left out.
3. List every way the topic is spoken of, and search each one: what is said about it; its own voice (for God,
   what God says of himself: "I am" sayings, the names he gives himself, his oaths "as I live"; for a person
   or a virtue, what they say of themselves); the names and titles it is given; the stories that show it
   without naming it; the pictures used for it (rock, fire, shepherd); the commands about it; and its
   opposite (what it is not, what is called by its name but is not it).
4. Find the words. `python3 scripts/topic.py lex <English words>` lists the Hebrew and Greek words whose
   meaning touches the topic, with how often each occurs (Strong's dictionary is a finding aid only,
   never evidence). Pick the roots that carry the idea, and their neighbors: for "false prophet",
   prophet and prophesy with lie, deceive, emptiness, divination, dreams, signs, and "speak in my name".
5. Search. `python3 scripts/topic.py find <terms> [--all --within N] [--ot|--nt] [--verses]` ranks every
   chapter where they occur; terms joined by commas count as one ("H5030,H5012"), and `--all` keeps only
   verses where every term is near. Run several searches, narrow and wide. For the Quran,
   `python3 scripts/topic.py quran find <root>` by Arabic root or lemma.
6. Follow every key phrase to all its places. When a phrase carries the topic ("I am he", "compassionate and
   gracious, slow to anger", "love your neighbor as yourself"), search its exact Hebrew or Greek wording across
   the whole Bible and read every place it occurs; each one goes into the study (in its own entry or named in
   another's paragraph) or is left out for a reason. Do the same with quotations: when one passage quotes
   another, read both ends.
7. Add the stories the words miss. A topic often appears without its words (Balaam, the old prophet of
   Bethel, Hananiah). List every story or passage known to bear on the topic, then confirm each by
   reading it, the same as a search result.
8. Follow the links (Obay, 2026-12-08: "chain/linking concepts will drive a lot of good findings"). Where
   Scripture says A is B in one place and B is C in another (God is spirit, John 4:24; the Spirit is the
   truth, 1 John 5:6), find both links and read each in its own setting, in the original. When the words
   really name the same thing in both places, the chain goes into the study as a linked entry: tagged
   `linked` (add `linked = Linked passages` to the tags line), its address the passage of the last link, its
   summary naming every verse of the chain and the conclusion as a chain ("Linked: God is spirit (John 4:24),
   and the Spirit is the truth (1 John 5:6), so ..."), and a paragraph that says plainly that no single verse
   states the conclusion and how the places differ (here "spirit" in John 4:24 says what God is, and in
   1 John 5:6 "the Spirit" is the one who testifies). Look for a verse that states the conclusion directly
   (Jeremiah 10:10, Yahweh is the true God); a stated verse ranks above a chain, and the chain then names it.
   Leave out a chain that holds only in English: the same English word for different words of the original,
   or the same word in different senses. Look for chains both ways: from the topic outward (what the topic
   is said to be, and what those things are said to be) and inward (what is said to be the topic).
9. Read in the original. `python3 scripts/topic.py read <slug> <chapter>` prints the chapter in Hebrew or
   Greek (and in the published English when there is one). Read every candidate around its hits, and
   whole stories for stories. Keep only what the text itself says. Leave out a passage that only shares
   a word.
10. Sort and rank. Supports, Challenges, Related; most relevant first in each. A challenge is a real
   tension in the text (a true word from an unlikely mouth, a prophecy that did not happen as spoken,
   God himself sending a deceiving spirit), stated fairly, not explained away.
11. Write `topics/bible/<topic>.md` (and `topics/quran/<topic>.md`), in the format below.
12. `python3 scripts/topic.py check topics/<bible|quran>/<topic>.md` must print OK. Then reread every
   entry against the original and against the passage it quotes, and take out anything the text does not
   say.
13. Clear the gap report. Run your main searches again through
   `python3 scripts/topic.py gaps topics/<bible|quran>/<topic>.md find <terms> ...` and
   `... gaps <study> themes <words>`: they list only the hits the study does not have yet. Go through the
   strongest of each and either add the passage or be able to say why it was left out (it only shares a word).
   Check the expected list (step 2) the same way.
14. A fresh gap check. A second writer (Opus, high effort), who has not seen the search, is given only the
   question. It writes its own expected list from Scripture first, and its own chains (step 8), then reads the study and the gap report,
   and adds what is missing by these same rules (or says why a passage stays out). The passages left out on
   purpose, with their reasons, go in the commit message.
15. `python3 scripts/study.py` rebuilds `site-study/` (Topics included). Commit `Add topic: <title>`, pull
   with rebase, and push.

## Writing
- The summary is one plain sentence (at most 45 words): what happens or what is said, and why it
  belongs to the topic.
- Then one to three short paragraphs: the setting (who, where, what led up to it), what the passage
  shows about the topic, and the link to other passages when it matters. Point to verses by address
  (`Jeremiah 28:9`). A claim about the original language must be true of the Hebrew, Aramaic, Greek or
  Arabic and is said in plain English, with no script and no transliteration.
- Quote the key verses only: the whole passage when it is six verses or fewer, otherwise a `key:` line
  naming at most six of them. When the chapter is published in Obay's translation, write no quote: the
  page shows the published wording and links to it, and switches to it by itself when a chapter is
  published later. Otherwise translate the key verses fresh from the original, by `TRANSLATION_RULES.md`
  and the settled wordings in `GLOSSARY.md` (`QURAN_RULES.md` and `QURAN_GLOSSARY.md` for the Quran),
  main text only, with no brackets. This is the analysis site's one exception to "only Fable
  translates": these quotes are written by the study's writer.
- When a passage has two readings and the other one is the wording a reader is likely to look for (Exodus
  3:14, "I will be who I will be" or "I am who I am"), the one-sentence summary names both, so that a
  reader skimming the list finds it (Obay, 2026-12-08).
- Never present a reading the text does not force. Where a passage can be read two ways that matter to the
  topic, say so in a sentence.
- "What Scripture says" (at most 400 words): what the passages say together, the tests Scripture
  itself gives, and the tensions the Challenges leave open. Only from the passages listed.

## Format
```
---
title: False prophets
question: Where does Scripture call a prophet false? | Where is someone tested by a false prophet?
tags: false = False prophet; tested = Someone tested
searched: prophet and prophesy with lie, deceive, emptiness and divination; the false-prophet words of the Greek
---
Opening: one short paragraph (at most 120 words) on what the study covers.

## Supports
### Deuteronomy 18:15-22
tags: false
key: 20-22
One sentence.

> 20 Fresh translation of each key verse, one line each, only when the chapter is not published.
> 21 ...

A paragraph of setting and meaning.

Another paragraph.

## Challenges
### ...

## Related
### ...

## What Scripture says
Paragraphs.
```
Addresses are `Book C:V-V` with book names from `data/books.json`, or `Surah S:V-V` for the Quran.

## The theme index
A one-time pass gives every chapter of the Bible a short record of what it is about, so that a topic study
can find passages that never use the topic's words (Obay, 2026-11-28: "let's start doing this"). It is a
finding aid, never evidence: every passage it finds is still read in the original before it goes into a study.
Readers reach it through the search box on the Topics page (Obay, 2026-11-30), which lists each passage with its
one-line `about` and tells them to read the passage itself (`topics/themes.json`, built by `scripts/study.py`). It is written by Opus at medium effort (Obay: "all the work for search can be
opus").

One file per chapter, `themes/<book-slug>/<NNN>.json`:
```
{
  "book": "Genesis",
  "chapter": 22,
  "summary": "God tests Abraham by telling him to offer Isaac, then stops him and provides a ram.",
  "sections": [
    {
      "verses": "1-19",
      "about": "Abraham is told to offer Isaac on a mountain; an angel stops him and God swears to bless him.",
      "themes": ["God testing a person", "obedience", "child sacrifice", "trust in God", "God provides",
                 "substitute sacrifice", "oath of God", "blessing to the nations", "fear of God"],
      "people": ["Abraham", "Isaac", "the angel of Yahweh"],
      "events": ["Abraham offers Isaac"]
    },
    {"verses": "20-24", "about": "News of the children of Nahor, Abraham's brother, including Rebekah.",
     "themes": ["family list", "descendants", "preparing for a later story"],
     "people": ["Nahor", "Milcah", "Bethuel", "Rebekah"], "events": []}
  ]
}
```
- Read the chapter in the original (`python3 scripts/topic.py read <slug> <n>`), not from memory or an English
  version. The sections cover every verse in order (English verse numbers), cut where the subject changes:
  usually 2 to 6 for a chapter.
  Verses the source text does not have (John 7:53-8:11 in the Greek used here) are left out, and the check allows it.
- `themes`: 3 to 15 short phrases (at most 6 words) for the ideas a reader might search for, including ones
  the text shows without naming: "a prophet who lies", "God tests a person", "a true word from an outsider",
  "jealousy between brothers", "repentance", "God's silence". Include what a section pushes against as well
  as what it teaches. Plain English, lowercase except names. Reuse a phrase already in use when it means the
  same thing (`python3 scripts/topic.py theme-vocab 3`).
- `people`: named people and beings who act or speak (God, Yahweh, the angel of Yahweh, the spirit). `events`:
  0 to 8 names of what happens, the way a reader would say it ("the binding of Isaac" is a tradition's name;
  write "Abraham offers Isaac").
- `about` and `summary` say what the text says, plainly, with no interpretation it does not force. Scripture
  only: no scholars, traditions or translations.
- `python3 scripts/topic.py theme-check themes/<slug>` must print OK.

Tag in canonical order (`python3 scripts/topic.py theme-todo`), a batch of about 25 chapters per helper, two
helpers at a time at most, and no new batch after 9 PM Pacific (the night is for translation). A topic study
searches the index with `python3 scripts/topic.py themes <words>` beside the word searches; until every
chapter is tagged, it says how far the index reached.

### The Quran's theme index
The Quran has its own index, made the same way (Obay, 2026-12-01: "all Bible themes first and then Quran"), and its
results are always kept apart from the Bible's. One file per surah, `themes/quran/<NNN>.json`:
`{"surah": 2, "summary": "...", "sections": [...]}`, the sections exactly as for a Bible chapter (verses, about,
themes, people, events), covering every verse in order, cut where the subject changes (a long surah has many).
Read the surah in the Arabic (`python3 scripts/topic.py quran read <n>`). Names and recurring terms follow
`QURAN_GLOSSARY.md` and the translation ("God", never "Allah"; Moses, Abraham, Jesus, Mary, Pharaoh). Tag what the
text says, not what commentary or tradition says about it: no occasions of revelation, no names the text does not
give. Where the text addresses "you" without a name, say "the one addressed" or "the messenger" as the text has it.
Reuse theme phrases from the Bible's index when they mean the same thing (`python3 scripts/topic.py theme-vocab 3`),
so the same idea is named the same way in both. `python3 scripts/topic.py theme-todo quran` shows what is left, and
`theme-check themes/quran` validates.

### Concepts
`data/theme_concepts.json` groups the theme phrases by idea, so that a search for one wording finds the others
("forgiveness" also finds "God forgives", "sins remembered no more", and the word "pardon"): a list of
`{"name", "also", "phrases"}`. It was made once (2026-12-01) from all phrases then in use; a phrase in no group
still matches by its own words. Group only what is the same idea, never what is merely related ("forgiveness" and
"mercy" stay apart), and use plain words in `also`, never tradition's terms. `scripts/study.py` builds the search
data (`topics/themes.json`) and the A to Z list of themes (`topics/all-themes.html`) from it.
