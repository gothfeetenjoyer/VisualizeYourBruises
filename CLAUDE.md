# Visualize Your Bruises: notes for Claude sessions

A free workshop in the browser: pictures that move to the sound, made for the player's hardtek sets on an M-VAVE FM-1 (TAWA),
beside their page "mes sets". The person writes French and is on a phone: every text of the page is in French, short and plain.
Code, names and comments are in English.

## What was decided with the person

- **Never MIDI.** "mes sets" keeps the FM-1's MIDI port: on Windows only one page can hold it. Here the FM-1 is heard by its USB
  audio input only. `tests/site.mjs` counts the calls to `requestMIDIAccess`: zero.
- **Never break what works.** The person said it more than once: each change comes with its test, and all of them pass before a push.
- A sober dark workshop, not one look: the page fades behind the picture (few boxes, thin red lines, no round buttons), but a cute
  cat, a clown or a body must all be at home. Their own taste: grain, dots, smoke, things that melt, flat and misty, never smooth 3D;
  blacks, off white, red as an accent.
- Their photos are references or other people's art: never in this public repository, nor anything made from them, nor their
  recordings. The example pictures (`img/*.webp`) were made for the site. No name, no address in a commit.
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
- `js/gfx/effects.js`: the effects, one `add(family, id, name, settings, wires, shader, more)` each. A shader is `vec4 fx(vec2 v)`, colours
  premultiplied, `p_<setting>` its settings, `ph` its own clock, `px` a pixel at 1080 lines: sizes are written in those pixels, so
  a picture looks the same at every quality. `motifs.js`: pictures from nothing. `engine.js`: layers, copies, movements, chains,
  passages. `glsl.js`: what shaders share, the blends. `track.js`: the frames and threads. `thumbs.js`: the small pictures of the page.
- `js/looks.js`: the presets (`look(family, id, name, …effects)`), the variants of one effect, the palettes. `mylooks.js`: the person's, and
  the whole layers they kept (in the same IndexedDB store: its version must not change, an old page in the cache would no longer open it).
- `js/model.js`: a project is plain data (scenes, layers, effects, wires); `clean()` makes safe whatever a file holds. A setting added
  gets its default there by itself; renaming or removing one needs a new `VERSION` and a passage from the old.
- `js/state.js`: `edit(fn)` is the only way to change a project (undo, saving, redrawing hang on it). `js/ui/*`: one file a part of the
  page; `dom.js`'s `h()` makes elements. `live.js`: on stage and the window apart. `export.js`: film, picture, project file.
  `drag.js`: whatever is taken with the hand (`takes(el, start)`), used by the layers, the effects, the scenes and the sounds. `files.js`: files
  chosen or dropped; `replaceWith()` changes the picture of a layer and keeps the rest (`replaced()` in `model.js` says what stays).
  `follow.js`: what each effect and layer reacts to, said on its row and changed in one gesture. `logo.js`: the name, worn letters on a
  smoke of points; the person asked for this one and found a clean one worse.
- `js/app.js`: the loop, and the quality that follows what the graphics card can do.
- `sw.js`: the site without the network; its list of files is checked by `tests/site.mjs`: a file added goes there.

## The bench of the README

The person asked for it: « L'écoute, mesurée » in `README.md` is measured again after **every** training or change to the ear, before the push,
with a new line in the table of the versions. The other column says « outils similaires »: never the name of a tool, there or in a commit.
The bench is `sim/banc.py` in the project's files (`visualize-your-bruises/oreille/`, how to run it in its `LISEZMOI.md`); it writes between
the two `banc` marks. Its 40 minutes are kept for it: never learned from, no threshold chosen on them. If a number goes down, say so.

## Before pushing

```
node --test 'tests/*.test.mjs'     # 3 s: the ear, the presets, the project files
node tests/shaders.mjs             # 20 s: every effect, motif, blend, preset is drawn and changes the picture
node tests/site.mjs [names]        # 1 to 2 min: the page used as a person would, in Chromium
```

Look at what a change to a shader or a preset gives, on a dark face, on the clown (colours, transparent) and moving: the tests only say
that something is drawn. Playwright comes with the machine: do not install it. No GPU here: the pictures per second mean nothing.
