# Visualize Your Bruises

*[Lire en français](README.md)*

Your pictures move to your sound, live. A free and open source workshop, in the browser. Nothing to install, no account: your pictures stay on your computer.

**The site: https://gothfeetenjoyer.github.io/VisualizeYourBruises/en/**

The home page shows what it does and lets you try it. The workshop has its own address: https://gothfeetenjoyer.github.io/VisualizeYourBruises/atelier.html?lang=en

![The workshop: two painted eyes in the middle, its layers and effects on the left, its settings on the right, the sound and the scenes below](docs/atelier.webp)

## What it does

- **Any picture**: drop a photo, a drawing, a GIF or a video on the page, paste it, or film with the camera. Remove the background, erase, crop, draw, write words. Pull a corner to scale it, a side to change only its width or its height; it fills its frame, fits in it, stretches or repeats.
- **A look in one click**: 43 presets, shown on your own picture before you choose. Stack as many as you like: an effect that is in two of them is there only once. Then 43 single effects, 13 motifs without any picture, 11 blends.
- **Everything follows the sound**: kick, bass, acid, hats, clap, voices, drop, or a band you draw. Each effect says which sound it follows; touch that name to pick another.
- **Scenes**: by hand with the keys 1 to 9, by themselves every few bars, or on the drop.
- **On stage and out**: full screen, a separate window for a projector, a picture in 4K, a project in a file.
- **Download a video**: choose a track, and the page makes the MP4 of all of it, image by image, without playing it. For a live set: a number of bars, or until you stop it.
- **Share a project**: the whole project fits in a link that opens in the workshop, without an account; nothing is kept anywhere else. With your own pictures in it, it goes as a file.

## Choosing the sound

The menu at the bottom left says what the page listens to: an FM-1 over USB, a microphone or any audio input, MIDI, another tab, an audio file, or a demo.

**One at a time.** Choosing a sound really closes the one before: the microphone is cut as soon as you take MIDI, and MIDI is given back to other pages as soon as you take another sound. Until you choose MIDI, the page does not touch it.

With **MIDI** no sound is needed. An M-VAVE FM-1 running [TAWA](https://github.com/gothfeetenjoyer/tawa-for-the-fm-1) is followed directly. With any other machine or software, the page follows its notes and its clock; if it guesses wrong, open the sound menu, "set up MIDI", "learn", then play the note.

A **MIDI controller** can drive the picture with any sound: sound menu, "MIDI controller", switch it on, "learn", then touch the knob or the button. A knob can also pull any setting.

Chrome and Edge know MIDI, Firefox too on a computer. Safari does not.

**Two modes**, next to the tempo: "techno" for hardtek and the FM-1, "trap" for trap, rap and songs. Each has a neural network of its own. In trap mode the page follows the kick, the 808, the snare, the hats, the melody and the voice, and offers to make the picture ripple: each kick sends a wave, the 808 carries it.

## How well it listens

A small neural network, running in your browser, tells the kick from the bass, the acid, the hats and the clap. It learned mostly on the hardtek of TAWA, so it is at its best there: the tables, measured again after every training, are in the [French README](README.md#lécoute-mesurée). For trap, rap and songs, choose the trap mode: it learned on songs made from free collections of recorded drummers, instruments and words (credited in the French README). It is less precise than the techno mode on its own music, but much better on theirs.

## Flashes

"Soft flashes" is on to begin with: it keeps flashes under three a second. Some flickering pictures can trigger epileptic seizures: warn your audience.

## A problem, an idea

Say it here, in French or in English: https://github.com/gothfeetenjoyer/VisualizeYourBruises/issues

## For developers

Plain JavaScript, no build step: `node tests/serve.mjs 8080`, then http://localhost:8080/. `CLAUDE.md` says how it is laid out and how to run the tests.

Code and examples under the MIT licence (`LICENSE`). The fonts have their own free licences, in `fonts/licences`. The old engravings, paintings and photographs (`img/musee`) are in the public domain, from the open collection of the Metropolitan Museum of Art in New York; the [French README](README.md#licences) lists them one by one.
