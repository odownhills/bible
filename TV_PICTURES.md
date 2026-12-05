# TV mode pictures: how they are chosen

TV mode shows still pictures behind a chapter's recording while the words light up. These are Obay's rules
for choosing the pictures. They apply to every chapter. A chapter's plan is `data/tv/<slug>/<NNN>.json`;
`scripts/pictures.py` makes the pictures and `scripts/build.py` puts them in the site.

There are two kinds of text, and each has its own way. Verses that tell a story (what people did and said)
follow **Story chapters** below. Verses that teach (letters, poetry, laws, long speeches) follow **Steps for a
chapter that teaches**. A chapter with both uses each for its own verses. The rest of this file applies to both.
**Which way for which kind of book** says how each kind of book is taken.

New chapters only (Obay, 2026-12-05: "don't remake any. just use the new rules going forward"): a chapter that
already has its pictures keeps them. Do not offer to remake finished chapters.

## What a picture is
- A present-day or timeless picture of what the verses teach, one idea per picture. Not a historical scene:
  no robes, ancient buildings, halos, crosses or other religious symbols.
- God is never pictured. In text that teaches, Jesus and the Bible's people are not portrayed (in a story
  they are: see Story chapters). An ordinary father, seen from behind or only as hands and
  arms, may stand as a likeness of the Father; showing what the father does is better than showing the father.
  John's own images of light and love are welcome.
- Stay as close to the words as a picture can (Obay, 2026-12-02: "I want the images to stick to depicting the
  meaning and actions and words as close as possible"). When the text itself names a thing or an action that
  can be seen (a lion, a moth-eaten coat, a man digging a pit), show that, not a swap for it.
- No violence, no nakedness, no words or numbers in the picture.
- Only wide pictures (for a TV or a video) are made for now. Tall phone pictures are switched off.

## Story chapters
Obay, 2026-12-02: "my 6yo kid was watching the Bible and it seems the images he's able to follow and understand
and pick up more than the words." A child learns the story from the pictures, so in a story the pictures have
to tell the same story as the words. The rule is the translation's own: add nothing, drop nothing, change
nothing. Obay watched Genesis 22 made three ways and chose this one ("Today's people"). Genesis 22 is the model:
its plan is `data/tv/genesis/022.json`.

What a story picture is:
- The moment the verse tells, shown as it is told. The people of the story themselves, large in the frame,
  with faces and hands clearly seen, doing what the verse says, with the things the verse names (the donkey,
  the wood, the knife, the ram). Not a symbol or a modern swap for it, not hands only, not a small figure seen
  from behind, not an empty place where the people should be.
- The people are people of today in plain everyday clothes. The no-robes rule stays: no ancient costume,
  ancient buildings or temples. The place is the one the verse names (a tent, a well, a field, a town gate, a
  king's hall), plain and timeless, with nothing modern that pulls the eye: no cars, phones, screens or signs.
- Each person looks the same in every picture of the book (the cast sheet, below).
- God is never pictured, and an angel is never shown as a figure: no figure in the sky, no wings, halo or
  glowing person. When God or an angel speaks, show the one who is spoken to, hearing it; a shaft of light from
  the open sky may stand for a voice from heaven. Where the text itself says "men" (Genesis 18), show men.
- Jesus is shown like everyone else in a story (Obay, 2026-12-02: "Plain man, ethnically ambiguous"): a plain
  man of today with a face, the same man in every picture, whose looks could come from almost anywhere.
  Nothing marks him out but what he does: no halo, no glow, no robe, not the long-haired figure of church
  pictures. His one fixed description is the `jesus` entry of the shared cast sheet, `data/tv/cast.json`.
  Obay pointed to his reels project's knowledge for the look; it could not be read when the entry was written,
  so it follows his words and is his to correct. John 1 to 6, pictured earlier without him, keep their
  pictures (Obay, 2026-12-05: "don't remake any").
- No violence and no nakedness, as everywhere. Show the moment before or after, never the blow, blood or a
  body. The image service also refuses a child shown tied up or near a weapon, and more often with a child of
  today: keep the verse and change the frame (Genesis 22: Abraham takes the knife alone at the altar; the rope
  lies beside Isaac). If a wording is refused, calm the words and try again; do not drop the verse.

Steps:
1. **Cast sheet.** `data/tv/<slug>/cast.json` on the picture branch holds one fixed description of every
   person, animal, place and thing that returns in the book. A person's entry is one sentence: age, build,
   hair, beard, face, and clothes with one colour of their own that they keep through the whole book (Abraham
   dark red, Isaac sky blue), so a child knows them at a glance. Read the sheet first and add the chapter's new
   people and places. Never change an entry that finished pictures use; someone who has grown older gets a new
   entry (`isaac-man` beside `isaac-boy`) in the same colour. Things that belong to one chapter only go in that
   plan's own `"cast"`. People who appear in more than one book (Jesus, Moses, David, Peter, Paul) go in the
   shared sheet, `data/tv/cast.json`, which every book reads first. `scripts/pictures.py` pastes these words
   into the prompts, so nobody retypes them.
2. **Shot list.** Go through the chapter verse by verse. Start a new shot whenever the action, the place or
   the people change; a verse with two actions gets two shots, the second starting at its own words (`"from"`).
   For each shot fill five blanks from the verse alone: who is there, where they are, what they are doing at
   this moment, which things the verse names, what they feel. No action of the chapter is left without a
   picture, and nothing goes into a shot that the verse, or an earlier verse of the same story, does not say.
   A shot can be as short as five seconds.
3. **Speech.** When someone speaks, show the speaker speaking and the listener listening, where they are. If
   the words name something that can be seen and is there (the fire and the wood), it is in the picture. A
   promise or comparison that names a thing to see (the stars, the sand) may have that thing as its own picture,
   for those words only.
4. **Write the scenes.** Each scene has `"style": "story"`, `"who"` (the people and animals in it, by their
   names on the cast sheet) and a `"prompt"`: the place, the time of day and the light, then what each person is
   doing and how their face looks, in plain sentences. Write `{name}` where a place or thing from the cast sheet
   is meant. End with how many people there are ("They are the only two people in the picture."). A picture
   with nobody in it has `"people": false`. Take the light from the story's own time of day; do not let low
   suns creep in.
5. **Make one picture per shot**, with no pairs of trials. Look at each picture beside its verse: the right
   people in the right clothes, the right action, the right things, nothing added, the important part in the
   upper 60%. Remake only the ones that fail, with changed words and a new file name.
6. **Blind check.** Give the finished pictures in order, with no words, to a fresh helper. Ask it to tell the
   story it sees and to say whether the people stay the same. Wherever its telling leaves the chapter, fix that
   picture.
7. **Say what was added.** If a picture has to show something its verse does not say (who brought the news in
   Genesis 22:20), write it in the plan's `"note"` and tell Obay.

Chapters pictured before 2026-12-02 keep their pictures (Obay, 2026-12-05: "don't remake any").

## Which way for which kind of book
Obay, 2026-12-05: "will this work for all types of bible books (proverbs, epistles, wisdom, history, law,
gospels, etc.)?" It does, each kind taken its own way. Go by the verses, not by the book: most books mix kinds.
Only stories have been made and checked this way so far (Genesis 22). The first chapter made of any other
kind gets the blind check too, and Obay is told how it went.

- **Stories** (Genesis, the stories in Exodus to Deuteronomy, Joshua to Esther, the beginning and end of Job,
  Jonah, Daniel 1 to 6, the stories in the prophets, the Gospels, Acts): Story chapters. Kings, priests,
  soldiers and crowds are people of today too. What marks them is what the verse names (a throne, a crown, a
  sword, a spear, a chariot), shown as the thing it is and never swapped for a modern one: no guns, no cars. A
  battle, a killing or the cross is shown just before or just after, or by those who stand watching: never the
  blow, the blood or the body. A story someone tells inside the story (a parable of Jesus, Nathan's lamb) is
  shown as its own small story with its own people.
- **Speeches inside a story** (Moses in Deuteronomy, Jesus teaching, Peter and Paul in Acts): open on the
  speaker and the hearers where they are, then picture what is said by the steps for text that teaches, and
  come back to the speaker when the scene moves on.
- **Laws** (Exodus 20 to 23, Leviticus, the laws in Numbers and Deuteronomy): a law about daily life is its
  own small scene with people of today. Show the case the law names: the ox that gores, the edge of the field
  left for the poor, the honest weights. For the tent, the offerings and the priests, show the thing the verse
  describes (the lampstand, the table, the curtains, the altar) and the person bringing what the verse names
  (a man leading a lamb to the tent, a woman with two doves, a bowl of flour and oil). Never the killing, the
  blood or a cut animal: show the bringing, the hand laid on its head, the fire and the smoke.
- **Wisdom and poetry** (Proverbs, Ecclesiastes, Job's speeches, the Psalms, Song of Songs, Lamentations, the
  poems of the prophets): text that teaches, and almost every line names something that can be seen (the ant,
  the lazy man on his bed, a tree by streams of water, a city with its wall broken down). Show that, with
  people of today, not an idea standing in for it. In Proverbs 10 onward each saying is its own thought: give
  each saying, or two that belong together, its own picture, which may be as short as six seconds. People who
  return (the father and his son, Wisdom calling in the street, the lazy man, the fool) go on the book's cast
  sheet so that they look the same each time.
- **Letters** (Romans to Jude): text that teaches, as 1 John was done. Where the letter has its own picture (a
  runner, a soldier's armour, a body with many parts, a branch grafted into an olive tree), show that. Where
  the writer tells what happened to him (Galatians 1 to 2), that part is a story.
- **Visions** (Ezekiel, Daniel 7 to 12, Zechariah, Revelation): show what the seer sees as the text describes
  it (the valley of dry bones, the four beasts from the sea, the basket of summer fruit, the sealed scroll).
  God, the one on the throne, angels and other beings of heaven are never figures: show light, or the seer
  from behind before a great brightness. No vision has been pictured yet, so show Obay the first one.
- **Family lists** are skipped (see below).

When a line that teaches names its own picture, make that one picture: it needs no ten ideas and no pair of
trials. Remake it only if it fails the test. The ten ideas are for a line that names nothing to see.

Clothes the verse names. A garment that the verse names is one of its things, so it is shown. Use its plain
form of today where there is one (Joseph's robe is a fine long coat). Where the text describes a special
garment piece by piece (the priest's garments, Exodus 28 and Leviticus 8), show it as the text describes it,
worn over today's clothes. Everything the verse does not describe stays today's.

## Steps for a chapter that teaches
1. Split the chapter into sections that each carry one deep meaning, written as one plain sentence.
2. Write 10 different picture ideas for each section.
3. Judge the ideas with the test below, and make the top two for each picture as real pictures.
4. Choose between the real pictures by eye, with the same test. A section gets one or two pictures; a
   picture should stay up at least 8 seconds or so.
5. Check the result against the chapters before and after it, and with the words laid over it.

Family lists (Obay, 2026-11-28): before planning, look for runs of 3 or more verses that are only names,
ages and "fathered" / "sons of", and add them to `data/family_lists.json` (verse ranges; `"all"` for a chapter
that is a family list from start to end). Verses that tell something stay in (Genesis 5:22-24 Enoch, 10:8-12
Nimrod, 10:25 Peleg), and so does a heading such as "These are the generations of Shem". Watch and the
Listen page skip those verses by default with a spoken notice, so they need no pictures: a scene for the
verses after a list starts at the first verse after it. The text itself is never changed.

## The test, in this order
1. **Does the picture itself show the meaning?** Name the one thing that has to be seen for the verse to
   land ("feet landing in someone else's footprints", "a man who cannot see where he is going") and check
   that it is plainly visible in the finished picture. Judge the picture, not the idea behind it: an idea
   that reads well can come out as a picture that does not show it.
2. **Is it understood at once** by someone hearing the words, with nothing to work out?
3. **Is it the stronger picture to look at?** When two pictures show the meaning equally, the more striking
   and beautiful one wins.

A person or a face in the picture is not a goal in itself. Human moments often win because they are easy
to understand, but a picture with no face (footprints in the sand, a rusting car) wins whenever it shows
the meaning better. "Too abstract" means the watcher cannot tell why the picture is there; it does not mean
"has no person in it".

## Keeping and changing pictures
- A picture already in a chapter stays unless there is a named reason to change it: it does not show the
  meaning, it repeats a neighbour, or Obay asked. A new picture has to be clearly better, not just new.
  A tie goes to the picture that is already there.
- A layout problem is not a reason to change the idea. If the words cover the important part, remake the
  same picture with the subject higher in the frame.
- Do not repeat a picture used in the chapters beside this one, unless it is clearly the best picture for
  the meaning. A good picture that repeats is better than a weak one that does not.

## Words over the picture
The words sit on a see-through dark box at the bottom middle of the picture (Obay, 2026-11-23: "make sure it
doesn't overlay over an important part of the picture"). The box is fitted to the words, so it is only as
wide as the longest line, usually the middle half of the screen. On a TV it covers roughly the band from
three quarters down to nine tenths down. On a phone held sideways the picture is cropped at the bottom, so
the box reaches higher in the picture: roughly from 60% down to 80% down, across the middle half.

So the important part of every picture sits in the upper 60% of the frame, or out at the left or right side
if it is lower. The bottom middle is plain foreground of the same scene. `scripts/pictures.py` asks for the
subject in the upper part of the frame in every prompt (it never mentions words or a box, which makes the
image model paint a dark bar); check it by eye on the finished picture, with a line at 60% down and the
middle half marked.

## Hard text
Some verses resist a picture. In order: use the text's own image moved into today; else show what the idea
does in a life today; else hold the previous picture a little longer.

## The Quran
The Story chapters rules above are for the Bible. The Quran keeps the rules of this section, in its stories
too, until Obay says otherwise.

The Quran site's TV mode uses the same steps, test and rules, with these additions (Obay, 2026-11-22: "avoid
prophet muhammed, but any other pictures you can decide if it has meaning then include it").
- The Prophet Muhammad is never shown in any way: no face, figure, silhouette, hands or stand-in, and no one
  standing for the "you" a verse speaks to.
- God is never pictured. Other prophets and people the Quran names are shown the way the Bible's people are:
  through the text's own images (the rock and its springs, the cow, the birds on the hills) or through people
  of today, not as portraits.
- No religious symbols of any tradition: no mosque, minaret, dome, crescent, prayer rug pattern, Arabic
  writing or copy of the Quran. Prayer is shown as an ordinary person of today kneeling or bowing in a plain
  place.
- A surah is pictured part by part, in the order of its parts: the plan for part NNN is
  `data/tv/quran-<surah>/<NNN>.json`, its pictures `pictures/quran-<surah>/<part>/`. Its first scene starts at
  the part's first verse. The site shows a surah's pictured parts as one; a part without pictures yet plays
  over the quiet background. The Arabic TV mode shows the same pictures, each from the start of its verse.
