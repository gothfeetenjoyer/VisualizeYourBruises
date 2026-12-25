// The presets, the examples and the project files hold together. node --test 'tests/*.test.mjs'
import assert from 'node:assert/strict';
import test from 'node:test';
import { EFFECTS, LIST } from '../js/gfx/effects.js';
import { SRC } from '../js/audio/wires.js';
import { examples } from '../js/examples.js';
import { LOOKS, PALETTES, VARIANTS } from '../js/looks.js';
import { clean, defsOf, layer, mediasOf, project, scene } from '../js/model.js';
import { unzip, zip } from '../js/zip.js';

const within = (defs, p, where) => { for (const [k, v] of Object.entries(p)) { const d = defs.find((q) => q.k === k); assert.ok(d, `${where} : pas de réglage ${k}`); if (d.t === 'num') assert.ok(v >= d.min && v <= d.max, `${where} : ${k} = ${v}`); if (d.t === 'pick') assert.ok(d.o[v] !== undefined, `${where} : ${k} = ${v}`); if (d.t === 'cols') assert.ok(v.length >= d.min && v.length <= d.max && v.every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${where} : ${v}`); } };
const wires = (defs, w, where) => { for (const [k, x] of Object.entries(w)) { const d = defs.find((q) => q.k === k); assert.ok(d?.t === 'num', `${where} : fil sur ${k}`); assert.ok(SRC[x.src], `${where} : ${x.src}`); assert.ok(x.to >= d.min && x.to <= d.max, `${where} : ${k} jusqu’à ${x.to}`); } };
const chain = (fx, where) => fx.forEach((f) => { within(EFFECTS[f.type].p, f.p, `${where} ${f.type}`); wires(EFFECTS[f.type].p, f.w, `${where} ${f.type}`); });

test('chaque effet', () => { for (const e of LIST) { assert.ok(e.name, e.id); within(e.p, Object.fromEntries(e.p.map((q) => [q.k, q.d])), e.id); wires(e.p, e.w, e.id); } });
test('chaque preset', () => { assert.equal(new Set(LOOKS.map((l) => l.id)).size, LOOKS.length); for (const l of LOOKS) for (const tone of ['dark', 'bright', '']) chain(l.make(tone), l.name); for (const [id, list] of Object.entries(VARIANTS)) for (const [name, p, w] of list) { within(EFFECTS[id].p, p, name); wires(EFFECTS[id].p, w || {}, name); } for (const [name, ...c] of PALETTES) assert.ok(c.length >= 2 && c.every((x) => /^#[0-9a-f]{6}$/.test(x)), name); });
test('chaque exemple, tel quel et relu d’un fichier', () => {
  for (const p of examples()) {
    for (const s of p.scenes) for (const l of s.layers) { within(defsOf(l), l.p, `${p.name} ${s.name} ${l.name}`); wires(defsOf(l), l.w, `${p.name} ${s.name} ${l.name}`); chain(l.fx, `${p.name} ${s.name}`); }
    const q = clean(JSON.parse(JSON.stringify(p))); assert.deepEqual(JSON.parse(JSON.stringify(q.scenes)), JSON.parse(JSON.stringify(p.scenes)), p.name); assert.deepEqual(mediasOf(q), mediasOf(p));
  }
});
test('un fichier abîmé ne casse rien', () => {
  for (const j of [null, 3, 'x', {}, [], { scenes: 4 }, { scenes: [null, { layers: [{ type: 'rien' }, { type: 'image', p: { taille: 'x', op: 99, y: NaN }, w: { taille: { src: 'zz', to: 'a' } }, fx: [{ type: 'nul' }, { type: 'points', p: { taille: -5 }, w: 3 }] }] }], format: '7:3', at: 12, name: '<b>'.repeat(200) }]) {
    const p = clean(j); assert.ok(p.scenes.length >= 1 && p.at < p.scenes.length && p.name.length <= 80); for (const s of p.scenes) for (const l of s.layers) { within(defsOf(l), l.p, 'abîmé'); wires(defsOf(l), l.w, 'abîmé'); chain(l.fx, 'abîmé'); }
  }
});
test('le fichier d’un projet', async () => {
  const p = project('a', [scene('s', [layer('word', { text: 'été' })])]), f = await unzip(await zip([['projet.json', new TextEncoder().encode(JSON.stringify(p))], ['images/œil.png', new Uint8Array([1, 2, 3, 250])]]).arrayBuffer());
  assert.equal(clean(JSON.parse(new TextDecoder().decode(f.get('projet.json')))).scenes[0].layers[0].text, 'été'); assert.deepEqual([...f.get('images/œil.png')], [1, 2, 3, 250]);
});
