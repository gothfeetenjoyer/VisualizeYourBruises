// The page in English: every name of the effects, the motifs, the presets, the sounds and the settings has its words in en.js.
import test from 'node:test';
import assert from 'node:assert/strict';

// what lang.js asks a page: its address says English
globalThis.document = { documentElement: {} }; globalThis.location = new URL('http://localhost/?lang=en'); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { lang, missed, tr } = await import('../js/lang.js'), { WORDS, SHAPES } = await import('../js/en.js');
const { EFFECTS, FAMILIES } = await import('../js/gfx/effects.js'), { MOTIFS } = await import('../js/gfx/motifs.js'), { BLENDS, PASSAGES, ZONES } = await import('../js/gfx/glsl.js'), { SRC } = await import('../js/audio/wires.js');
const { FAMS, LOOKS, PALETTES, VARIANTS } = await import('../js/looks.js'), { COLOUR, FONTS, KINDS, MOVE, MOVES, PLACE, REPEAT, REPEATS, WORD } = await import('../js/model.js'), { examples } = await import('../js/examples.js');

test('en anglais : tous les noms sont traduits', () => {
  assert.equal(lang, 'en'); const said = [...FAMILIES, ...FAMS, ...BLENDS, ...PASSAGES, ...ZONES, ...MOVES, ...REPEATS, ...Object.values(KINDS), ...FONTS.map((f) => f[1]), ...PALETTES.map((p) => p[0]), ...LOOKS.map((l) => l.name), ...Object.values(VARIANTS).flatMap((l) => l.map((v) => v[0])), ...Object.values(SRC).flatMap((s) => [s.name, s.say])];
  for (const d of [...Object.values(EFFECTS), ...Object.values(MOTIFS), { p: [...COLOUR, ...MOVE, ...PLACE, ...REPEAT, ...WORD] }]) said.push(d.name, d.warn, ...d.p.flatMap((q) => [q.n, ...(q.o || [])]));
  missed.clear(); for (const s of said) if (s) tr(s); assert.deepEqual([...missed], []);
});
test('en anglais : les exemples', () => { missed.clear(); const E = examples(); assert.equal(E.find((p) => p.id === 'ex-blanche').name, 'sleepless night'); assert.deepEqual([...missed], []); });
test('en anglais : une phrase avec quelque chose dedans', () => { assert.equal(tr('Ouvrir ce soir'), 'Open ce soir'); assert.equal(tr('  annuler '), '  cancel '); assert.equal(tr('1 à 9'), '1 to 9'); assert.equal(tr('BPM'), 'BPM'); });
test('en anglais : rien n’est vide, rien n’est dit deux fois', () => { for (const [fr, en] of [...Object.entries(WORDS), ...SHAPES]) assert.ok(fr && en, `${fr} = ${en}`); for (const [fr, en] of SHAPES) assert.equal((fr.match(/[*~]/g) || []).length, (en.match(/[*~]/g) || []).length, fr); });
