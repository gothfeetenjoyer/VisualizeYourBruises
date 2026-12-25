// Every effect, choice, motif, blend, movement, repeat, preset and passage is drawn: no shader refused, and something changes.
// node tests/shaders.mjs
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const site = await serve(), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), PAGES = 4, wrong = new Set(); // what the graphics card refused

async function part(i) {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.stack)); page.on('console', (m) => { if (/INVALID_|WebGL: /.test(m.text())) wrong.add(m.text().slice(0, 300)); }); await page.goto(site.url + 'tests/bench.html'); await page.waitForFunction(() => window.ready);
  return page.evaluate(async ([i, PAGES]) => {
    const B = window.bench, M = B.model, [{ LOOKS }, { MOTIFS }] = await Promise.all([import('../js/looks.js'), import('../js/gfx/motifs.js')]); B.size(192, 108); await B.image('face', '../img/visage.webp'); await B.image('cat', '../img/chat.webp'); await B.image('clown', '../img/clown.webp');
    const small = document.createElement('canvas'); small.width = 48; small.height = 27; const g = small.getContext('2d', { willReadFrequently: true });
    const one = (l, more = [], bg = '#7a8fa0') => M.project('x', [Object.assign(M.scene('s', [l, ...more]), { bg })]), face = (more) => M.layer('image', { media: 'face', ...more }), cat = (more) => M.layer('image', { media: 'cat', ...more }), clown = (more) => M.layer('image', { media: 'clown', ...more });
    // some of its pictures, small: a strobe is only there on the kick, a tracker takes a moment to find something
    const show = async (p, n, o = {}) => { const out = []; for (const im of await B.play(p, { at: 4.2, n, keep: [n - 16, n - 11, n - 6], ...o })) { const pic = new Image(); pic.src = im; await pic.decode(); g.drawImage(pic, 0, 0, 48, 27); out.push(g.getImageData(0, 0, 48, 27).data); } return out; };
    const far = (a, b) => { let s = 0; for (let k = 0; k < a.length; k += 4) s += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); return s / (a.length / 4 * 3); };
    const jobs = [], add = (name, base, p, min = .8, o = {}, n = 12) => jobs.push({ name, base, p, min, o, n }), plain = one(face()), alone = one(cat());
    for (const id of B.effects) {
      const def = B.EFFECTS[id], long = def.track || id === 'strobe' || id === 'echo' ? 34 : 12; if (id === 'teinte') { add('effet teinte', one(clown()), one(clown({ fx: [M.effect(id)] }))); continue; }
      const go = def.track ? { move: 5 } : {}, least = def.track ? .1 : .3; // what is tracked has to move
      add('effet ' + id, one(face(go)), one(face({ ...go, fx: [M.effect(id)] })), least, {}, long); add('effet ' + id + ' sur un fond transparent', one(cat(go)), one(cat({ ...go, fx: [M.effect(id)] })), least, {}, long);
      for (const q of def.p.filter((q) => q.t === 'pick')) q.o.forEach((o, k) => k !== q.d && add(`effet ${id}, ${q.n} ${o}`, one(face(go)), one(face({ ...go, fx: [M.effect(id, { [q.k]: k })] })), least, {}, long));
    }
    for (const id of B.motifs) { add('motif ' + id, one(M.layer('all')), one(M.layer('motif', { motif: id })), 2); for (const q of MOTIFS[id].p.filter((q) => q.t === 'pick')) q.o.forEach((o, k) => { const l = M.layer('motif', { motif: id }); l.p[q.k] = k; add(`motif ${id}, ${o}`, one(M.layer('all')), one(l), 1); }); }
    B.BLENDS.forEach((n, k) => k && add('fusion ' + n, one(face(), [cat()]), one(face(), [cat({ blend: k })])));
    B.MOVES.forEach((n, k) => k && add('mouvement ' + n, alone, one(cat({ move: k })), .3)); B.REPEATS.forEach((n, k) => k && add('répétition ' + n, alone, one(cat({ repeat: k }))));
    for (const l of LOOKS) add('preset ' + l.name, plain, one(face({ fx: l.make('dark') })), 1.2);
    const two = M.project('y', [Object.assign(M.scene('a', [face()]), { bg: '#000000' }), Object.assign(M.scene('b', [cat()]), { bg: '#ffd0e0' })]); two.at = 1; B.PASSAGES.slice(0, 4).forEach((n, kind) => add('passage ' + n, one(cat(), [], '#ffd0e0'), two, 3, { from: 0, k: .5, kind }));
    const bad = [], bases = new Map(); let n = 0;
    for (const j of jobs.filter((_, k) => k % PAGES === i)) {
      const key = j.n + JSON.stringify(j.base, (k, v) => (k === 'id' || k === 'made' || k === 'touched' ? undefined : v)); if (!bases.has(key)) bases.set(key, await show(j.base, j.n)); const before = B.errors.length, pics = await show(j.p, j.n, j.o), d = Math.max(...pics.map((x, k) => far(bases.get(key)[k], x))), lit = Math.max(...pics.map((x) => x.reduce((s, y, k) => (k % 4 < 3 ? s + y : s), 0) / (x.length * .75))); n++;
      if (B.errors.length > before) bad.push(`${j.name} : ${B.errors.slice(before).join(' ').slice(0, 600)}`); else if (!(d > j.min)) bad.push(`${j.name} : ne change presque rien (${d.toFixed(2)})`); else if (!(lit > 2)) bad.push(`${j.name} : tout noir`);
    }
    return { bad, n };
  }, [i, PAGES]);
}
const out = await Promise.all(Array.from({ length: PAGES }, (_, i) => part(i))), n = out.reduce((s, o) => s + o.n, 0), bad = [...out.flatMap((o) => o.bad), ...wrong]; await browser.close(); site.close();
bad.forEach((b) => console.log('✗ ' + b)); console.log(`${n - bad.length} images justes, ${bad.length} à revoir`); process.exit(bad.length ? 1 : 0);
