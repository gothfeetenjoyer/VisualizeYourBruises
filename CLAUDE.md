# Visualize Your Bruises: notes for Claude sessions

A free workshop in the browser: pictures that move to the sound, made for the player's hardtek sets on an M-VAVE FM-1 (TAWA),
beside their page "mes sets", and soon proposed to other people. The person writes French and is on a phone: every text of the page is
written in French, short and plain, and said in English too (see "The two languages"). Code, names and comments are in English.

## What was decided with the person

- **One sound at a time, really.** MIDI is one of the sounds to choose, never opened unless it is chosen (or a controller is switched on) and given back whole
  as soon as another one is; the microphone the same way. "mes sets" talks to the FM-1 by MIDI, on Windows one program at a time holds a port, and two pages asking
  the FM-1 at once would get each other's answers: so beside it the FM-1 is heard by its USB audio input. `tests/site.mjs` checks both ways (`midi`), and that every other test never calls `requestMIDIAccess`.
- **Never break what works.** The person said it more than once: each change comes with its test, and all of them pass before a push.
- A sober dark workshop, not one look: the page fades behind the picture (few boxes, thin red lines, no round buttons), but a cute
  cat, a clown or a body must all be at home. Their own taste: grain, dots, smoke, things that melt, flat and misty, never smooth 3D;
  blacks, off white, red as an accent.
- A home page like the other tools of the kind have (`index.html`): the way into the workshop at the top, always in sight, what it does, how it works,
  the measures, the examples. The workshop is at `atelier.html`; an address with a project in it (`#…`) given before that still opens there.
- No example that looks made by an AI: the clown, the cat, the face and the eye went for that reason. The examples are words, motifs, and engravings,
  paintings and photographs in the public domain; the chains and the barbed wire are drawn in coarse pixels after photographs of real ones (the drawn
  ones were "moche"). The old pictures stay in `img/` only for the projects already made with them.
- Words and boxes are aligned, everywhere: the rules are at the top of `css/app.css` and of `css/accueil.css` (one gutter, the same first and last edge
  for everything in a column, five sizes of letters, steps of 4 to 32). A new thing starts on an edge that is already there.
- Their photos are references or other people's art: never in this public repository, nor anything made from them, nor their
  recordings. The old example pictures (`img/*.webp`) were made for the site; the museum's are in `img/musee`. No name, no address in a commit.
- It must always be seen what an effect reacts to, and changing it (kick, acid, bass…) takes one gesture.
- Simple first: an effect is chosen from a preset shown on the picture itself; the fine settings come after.

## Layout

No build, no dependency: ES modules, WebGL2, an AudioWorklet, IndexedDB (`vyb`), localStorage (`vyb-…`: the origin is shared with the
other sites of the account). `main` is the site (GitHub Pages, from the branch).

- `js/audio/ear.js`: the listening, pure arithmetic, run by `ear-worklet.js` on the audio thread and by Node in the tests. Two parts:
  `net.js`, a small network that tells apart kick, bass, acid, hats, claps and voices (when each starts, how loud it is), its tables in
  `net-tables.js` (rename that file when the shape of the network changes: with a slow network the page can run a new file beside an
  old one from the cache); and what is counted in `ear.js` itself: tempo, drops, volume, a band of one's own. The network learned on
  thousands of tracks made by a copy of TAWA's own code, played as on stage by a hand that takes sounds out and puts them back, holds
  KICK VAR, builds and drops, each sound rendered apart, mixed anew (also the kick of one track under the bass and the acid of others),
  part of them heard through poor microphones; and on LILY's, on acids and drums that are not the FM-1's, on soft drums under pads: with TAWA
  alone it no longer heard LILY's kicks. Only what can be heard is asked of it (`stands()`): asking for notes hidden under the kick
  taught it to guess. What made it (the renderer, the examples, the training in JAX, the measures) is in the project's files,
  `visualize-your-bruises/oreille/`, with its own `LISEZMOI.md`. Never trained on the player's recordings. Its front end is written
  twice, there and in `net.js`: change both. After any change: `tests/ear.test.mjs`. A start is told when the network is sure enough
  (`SURE`); a kick at once when it is plain, or after 2 to 5 answers in a row that are a little less sure (`KICK`): with the kick taken
  out, the first instant of a lone bass or acid note looks like one, while a soft kick is never quite sure but lasts. Nothing else is
  asked: a kick doubted off the beat, or made to wait for its lows, was measured and is worse (it is what missed the kicks KICK VAR
  adds, and those of a build).
  `lag.js`: how late the USB input is heard; `listen.js` measures it every minute and
  takes the input again when it is over 45 ms (the browser's queue fills up during a set). `listen.js`: the sources (USB, a tab, a file, the demos), how easily each sound is heard (`sens`). `demo.js`: the
  loop made here, and `mime`, the same without a sound. `wires.js`: a setting pulled by a sound, `{ src, mode: hit | flow, to, gain,
  gate, up, down, every }`; sounds less than a quarter of a second apart make it fall faster, so that each kick of KICK VAR is seen
  (`tests/wires.test.mjs`). In the code the hats are `air`; until version 1 of the projects `voice` was in fact the acid (`clean()` turns it).
- Two ways of listening (`modes.js`), one at a time: `techno`, the ear above, and `trap`, asked for by the person for friends (trap, rap, songs). They
  wanted them never mixed: the second ear is the same code with tables and thresholds of its own (`songs.js`, `songs-tables.js`), run by `song-worklet.js`,
  fetched only when chosen. **A change for one must not move the other**: `Ear(rate, hop, how)` without `how` is the techno ear, bit for bit. Both tell the same
  six sounds, so projects work in both; only the names change (`acid` is the melody, `clap` the snare, `bass` the 808). `trap.js` is its demo. What made it is in
  the project's files, `visualize-your-bruises/oreille/chansons/`: songs made from recorded drummers, instruments and words of free collections (credited in
  `README.md`), 808s and kicks made there, a quarter of the sounds kept for its bench. The person's own song was learned from with their yes, never put here.
- MIDI: `midi.js` opens the ports in a small hidden frame, because Chrome on Windows keeps a port until the page that opened it is gone: closing is taking the
  frame away (reasoned from Chrome's own notes, not tried on Windows from here). `played.js` turns what comes into the frames the ear would have given.
  `notes.js`: the notes and the clock of any machine. `fm1.js`: an FM-1 running TAWA, which sends no notes: it is asked every 13 ms for the loudness of what
  leaves it (its STATUS answer, three bands and the peak, a value every 6 ms), and its drums and its track; `bassOf`, `acidOf`, `endOf` write what TAWA's
  generator writes from the same seed, dice for dice. A small network (`fm1-tables.js`) tells the sounds from both. A change in TAWA's generator or in
  those answers must be followed here. How it learned: `oreille/midi/` in the project's files. `wires.js` has `cc`, a knob of a controller; what it does is
  taught in `js/ui/midi.js`.
- `js/gfx/effects.js`: the effects, one `add(family, id, name, settings, wires, shader, more)` each. A shader is `vec4 fx(vec2 v)`, colours
  premultiplied, `p_<setting>` its settings, `ph` its own clock, `px` a pixel at 1080 lines: sizes are written in those pixels, so
  a picture looks the same at every quality. `motifs.js`: pictures from nothing. `engine.js`: layers, copies, movements, chains,
  passages. `glsl.js`: what shaders share, the blends. `track.js`: the frames and threads. `thumbs.js`: the small pictures of the page.
- `js/looks.js`: the presets (`look(family, id, name, …effects)`), the variants of one effect, the palettes. `mylooks.js`: the person's, and
  the whole layers they kept (in the same IndexedDB store: its version must not change, an old page in the cache would no longer open it).
- `js/gfx/fit.js`: how a picture lies in the box of its layer (`l.fit`, `lx` and `ly`: the box may be wider or higher than the picture); `js/ui/box.js`: what the hand
  does to that box. Both `boxOf()` and the drawing go through `boxSize()` and `pictureIn()` in `engine.js`. A place moved by hand while a sound pulls it takes the end of its
  wire along (`carry()`): else a held bass kept the picture where it was. `js/stack.js`: presets one over the other, each effect once (`pile()`), asked for by the person.
- Nothing the player does may look as if it had not worked: they said so ("desfois je fais quelque chose et ça ne se modifie pas"). Paused, the picture is drawn once more
  after every change (`fresh` in `app.js`); a change made elsewhere puts the rubber or the crop away (`own` in `stage.js`), whose layer is shown plain; what cannot be done is
  said (locked, hidden, a file that cannot be read). The journeys `pause` and `perdu` in `tests/site.mjs` hold this.
- Pause (`stagehand.freeze`, `ear.hold`): the picture, and the sound when the page plays it (demos, a file). An input, MIDI or a tab are never cut: only the picture stops.
- `js/model.js`: a project is plain data (scenes, layers, effects, wires); `clean()` makes safe whatever a file holds. A setting added
  gets its default there by itself; renaming or removing one needs a new `VERSION` and a passage from the old.
- `js/state.js`: `edit(fn)` is the only way to change a project (undo, saving, redrawing hang on it). `js/ui/*`: one file a part of the
  page; `dom.js`'s `h()` makes elements. `live.js`: on stage and the window apart. `export.js`: film, picture, project file.
  A video of a whole piece (`making.js`, asked for by the person) is made without playing it: `js/audio/score.js` has the ear listen to all of it first (a kick is on
  the image where it starts), then each image is drawn and given to the browser's encoder, and `js/mp4.js` writes the file (and reads the player's own films, whose
  pictures `js/gfx/frames.js` takes one by one). `turn()` and `advance()` in `player.js` are shared by the page and the video: scenes change alike in both. Live
  sounds are recorded as they play (`filmNow`), for some bars or until stopped, with `#rec` always in sight. The word is « enregistrer » or « télécharger », never « filmer ».
  `drag.js`: whatever is taken with the hand (`takes(el, start)`), used by the layers, the effects, the scenes and the sounds. `files.js`: files
  chosen or dropped; `replaceWith()` changes the picture of a layer and keeps the rest (`replaced()` in `model.js` says what stays).
  `follow.js`: what each effect and layer reacts to, said on its row and changed in one gesture. `logo.js`: the name, worn letters on a
  smoke of points; the person asked for this one and found a clean one worse.
- The home page: `index.html`, in French, `css/accueil.css`, `js/accueil.js` (the engine at work at the top, the try in three choices, the examples moving when
  seen). It is whole without JavaScript, with still pictures. `node tools/accueil.mjs` writes in it what is true elsewhere (the measures of `README.md`,
  the examples, the counts) and makes `en/index.html` from it, with the words of `tools/accueil-en.mjs`: run it after any change to these, never write in
  `en/index.html`. `js/vitrine.js`: what plays at the top. `css/base.css`: what both pages share. `js/ui/links.js`: what leads out of the workshop.
  `js/video.js`: the address of the film that shows how the page is used; empty, its place says it is coming.
- `js/musee.js`: the museum pictures, each with its author, its year and its page. `tools/musee.py` cut and coloured them from the originals (not in the
  repository). `tools/vignettes.mjs`: the still pictures of the home page, of the README and of a shared link, drawn by the engine: again after a change to
  an example.
- Sharing (`js/share.js`, `js/ui/share.js`), chosen by the person among four ways: one button, a link when the site has every picture of the project, a file (`.vyb`) when some are
  the player's own. The link holds the project itself, after the `#`: nothing is stored nor sent. It leaves out what is at its default, so a default must not change without the old
  one being kept for the links already sent: `tests/links.json`, checked by `tests/share.test.mjs`. A shared project opens like an example: the player's own once changed, or with « garder ».
- `js/app.js`: the loop, and the quality that follows what the graphics card can do.
- `sw.js`: the site without the network; its list of files is checked by `tests/site.mjs`: a file added goes there.

## The two languages

The code speaks French. `h()` in `dom.js` passes every text, `title`, `aria-label` and `placeholder` through `tr()` (`js/lang.js`), which looks it up in
`js/en.js`, one line each: `French = English`. A sentence with something in it goes in `SHAPES` (`*` left as it is, `~` said in English too). What the player
wrote is given to `h()` as `asIs(text)`: never looked up. A text written by hand in the page (`textContent`) needs `tr()`. A new text, effect, preset or setting needs its
line: `tests/lang.test.mjs` and `anglais` in `tests/site.mjs` say which are missing (for the home page: `tools/accueil.mjs`). New shared things are imported from new files, not from `dom.js`: a page open
since yesterday may have an old `dom.js` in its cache. `en/index.html` is the address to share in English (its own preview); the workshop in English is `atelier.html?lang=en`, then whatever was chosen last;
`README.en.md` is the short README in English.

## The bench of the README

The person asked for it: « L'écoute, mesurée » in `README.md` is measured again after **every** training or change to the ear, before the push,
with a new line in the table of the versions. The other column says « outils similaires »: never the name of a tool, there or in a commit.
The bench is `sim/banc.py` in the project's files (`visualize-your-bruises/oreille/`, how to run it in its `LISEZMOI.md`); it writes between
the two `banc` marks. Its 40 minutes are kept for it: never learned from, no threshold chosen on them. If a number goes down, say so.
The second ear has its own table (`banc trap`), written by `oreille/chansons/banc_s.py` after every training of it.
Under it, two tables made the same way: « Avec le MIDI seul » (`oreille/midi/page.mjs` on the same minutes, after every change to `fm1.js` or its tables) and
« Sur d'autres musiques » (`sim/genres.py`, after every change to the ear).

## Before pushing

```
node --test 'tests/*.test.mjs'     # 40 s: the two ears, MIDI, the English words, the home page, the presets, the project files, the video
node tests/shaders.mjs             # 20 s: every effect, motif, blend, preset is drawn and changes the picture
node tests/site.mjs [names]        # 3 min: the page used as a person would, in Chromium; with a MIDI made of nothing (fake-midi.js, fake-fm1.js, fm1.json)
```

Look at what a change to a shader or a preset gives, on `img/musee/squelette.webp` (cut out, dark), on `img/musee/parade.webp` (colours) and moving: the tests only say
that something is drawn. Playwright comes with the machine: do not install it. No GPU here: the pictures per second mean nothing.
