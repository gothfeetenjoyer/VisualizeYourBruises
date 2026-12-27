// The home page, once it is read. The picture at its top is the workshop's own engine at work, what it hears is drawn under it, and three choices are
// enough to try it. Without WebGL2 the page stays as it is written, with still pictures.
import { asIs, tr } from './lang.js';
import { h, icon } from './ui/dom.js';
import * as store from './store.js';
import { VIDEO } from './video.js';

const $ = (s) => document.querySelector(s), { body } = document, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ROOM = 'atelier.html';
const down = () => body.classList.toggle('bas', scrollY > 16); addEventListener('scroll', down, { passive: true }); down();

// whoever has projects here takes the last one up again
store.all('projects').then((l) => { const p = l.sort((a, b) => b.touched - a.touched)[0]?.project; if (p) $('#reprise').append(h('a', { href: `${ROOM}#${p.id}` }, tr('reprendre') + ' ', asIs(`« ${p.name} »`))); }).catch(() => {});

// the film that shows how the page is used, when there is one: nothing is asked from another site before it is touched
if (VIDEO) {
  const tube = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})/.exec(VIDEO)?.[1], place = $('#film'), go = h('button.film', { type: 'button', onclick: () => go.replaceWith(h('.film', null, tube ? h('iframe', { src: `https://www.youtube-nocookie.com/embed/${tube}?autoplay=1&rel=0`, allow: 'autoplay; fullscreen; picture-in-picture', allowfullscreen: true, title: 'comment ça marche' }) : h('video', { src: VIDEO, controls: true, autoplay: true, playsinline: true }))) }, place.firstElementChild, h('p', null, icon('play', 20, true), 'voir comment ça marche')); place.replaceWith(go);
}

const LEVELS = [300, 400, 520, 640, 800]; // the height of the picture at the top, in pixels: as many as the graphics card can do
async function live() {
  const [C, { S, scene }, { go, play, player }, M, { vitrine, fit }, { examples }, { LOOKS }, { SRC, wire }, { mime, mimeLevels }, { logo, tick: tickName }] = await Promise.all(['./core.js', './state.js', './player.js', './model.js', './vitrine.js', './examples.js', './looks.js', './audio/wires.js', './audio/demo.js', './ui/logo.js'].map((f) => import(f)));
  const { canvas, ear, engine, media, scenePicture, thumbs, view, wires } = C, frame = canvas.parentNode, top = $('#scene'), ready = (p) => Promise.all([...M.mediasOf(p).map((id) => media.load(id)), ...p.scenes.flatMap((s) => s.layers).filter((l) => l.font).map((l) => document.fonts.load(`40px "${l.font}"`))].map((x) => x.catch(() => {})));
  ear.keep = () => {}; // what is listened to in the workshop stays what it was

  // ---- the picture at the top
  const p = S.project = vitrine(); let level = innerWidth < 760 ? 1 : 3, seen = true, still = calm;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(top);
  function size() {
    const r = frame.getBoundingClientRect(), A = r.width / r.height, s = Math.min(LEVELS[level], Math.round(r.height * devicePixelRatio)), w = 2 * Math.round(s * A / 2), hh = 2 * Math.round(s / 2); if (canvas.width === w && canvas.height === hh) return;
    canvas.width = w; canvas.height = hh; view.size(w, hh); fit(p, A, innerWidth > 900);
  }
  const small = fit(vitrine(), 7 / 4), picks = small.scenes.map((s, i) => h('button', { type: 'button', title: asIs(s.name), 'aria-label': asIs(s.name), 'aria-pressed': String(!i), onclick: () => { go(i); picks.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); if (still) hold(false); } }));
  small.scenes.forEach((s, i) => ready({ scenes: [s] }).then(() => picks[i].append(thumbs.of('v:' + i, 168, 96, scenePicture(s), { rate: 8, boost: 1.8 }))));
  const stop = h('button.arret', { type: 'button', onclick: () => hold(!still) });
  const hold = (v) => { still = v; stop.replaceChildren(icon(v ? 'play' : 'pause', 18, v)); stop.title = tr(v ? 'Remettre en mouvement' : 'Arrêter le mouvement'); stop.setAttribute('aria-label', stop.title); }; hold(calm);
  $('#scenes').append(...picks, stop);

  // ---- the loop made here, to hear it: the ear of the workshop listens to it
  const hear = $('#ecouter'); hear.hidden = false; hear.setAttribute('aria-pressed', 'false');
  hear.onclick = async () => {
    hear.disabled = true; if (ear.src === 'demo') ear.close(); else { await ear.open('demo'); hold(false); } hear.disabled = false;
    const on = ear.src === 'demo'; hear.setAttribute('aria-pressed', String(on)); hear.textContent = tr(on ? 'couper le son' : 'écouter la démo');
  };

  // ---- what is heard, sound by sound: the red strokes are the hits
  const traces = $('.traces'), pen = traces.getContext('2d'), ROWS = ['kick', 'bass', 'acid', 'air', 'clap', 'voice'];
  // as if the page had been listening for a while
  const T0 = 9; ear.mimeT -= T0; for (const s of ROWS) { const t = ear.trail[s], n = t.length; for (let i = 0; i < n; i++) { const a = T0 - (n - i) / 45, hits = []; mime(a, a + 1 / 45, hits); const lv = mimeLevels(a), hit = (s === 'kick' || s === 'clap') && hits.some((x) => x.kind === s); t[i] = hit ? -2 : s in ear.pulse ? 0 : lv[SRC[s].lv]; } }
  function trace() {
    const k = Math.min(2, devicePixelRatio), W = Math.round(traces.clientWidth * k), H = Math.round(traces.clientHeight * k), rh = H / ROWS.length; if (traces.width !== W || traces.height !== H) { traces.width = W; traces.height = H; } pen.clearRect(0, 0, W, H);
    ROWS.forEach((s, r) => {
      const t = ear.trail[s], n = t.length, st = W / n, y = (r + .5) * rh;
      for (let i = 0; i < n; i++) { const hit = t[i] < 0, v = Math.min(1, hit ? 1 : t[i]), hh = Math.max(1, v * .74 * rh / k) * k, a = .25 + .75 * i / n; pen.fillStyle = hit ? `rgba(226,42,50,${a})` : `rgba(239,231,224,${a * (.3 + .55 * v)})`; pen.fillRect(i * st, y - hh / 2, (hit ? 3 : 2) * k, hh); }
    });
  }

  // ---- three choices: a picture, an effect, a sound
  const PICS = [['squelette', { taille: 1.02 }], ['grenouille', { taille: 1.12 }], ['regard', { taille: 1.7, y: .34 }], ['danse', { taille: 1.08 }, '#efeae3'], ['parade', { taille: 1.07 }]], WITH = ['peau', 'sang', 'affiche', 'pixel', 'bug', 'mandala'].map((id) => LOOKS.find((l) => l.id === id)), HEARD = [['kick', 'kick'], ['bass', 'basse'], ['acid', 'acide'], ['air', 'charley'], ['clap', 'clap'], ['voice', 'voix']];
  const it = { pic: { media: 'ex:musee/squelette', p: PICS[0][1], name: tr('squelette') }, look: WITH[0], src: 'kick' }, told = $('#dit-essai'), shown = $('#vue'), tone = () => { const m = media.all.get(it.pic.media); return !m ? '' : m.lum > .56 ? 'bright' : m.lum < .36 ? 'dark' : ''; };
  const worn = (look) => look.make(tone()).map((f) => { for (const k of Object.keys(f.w)) f.w[k] = wire(it.src, f.w[k].to, { gain: f.w[k].gain }); return f; });
  const bare = () => { const l = M.layer(it.pic.film ? 'video' : 'image', { media: it.pic.media, name: it.pic.name }); Object.assign(l.p, it.pic.p); l.w.taille = wire(it.src, l.p.taille * 1.05); return l; };
  let made = null; const cells = {};
  function make() {
    const l = bare(); l.fx = worn(it.look); made = M.project(tr('mon essai'), [Object.assign(M.scene(tr('scène 1'), [l]), { bg: it.pic.bg || '#0a0809' })]);
    const W = 2 * Math.floor(Math.min(960, canvas.width, canvas.height * 16 / 9) / 2), c = thumbs.of('essai', W, 2 * Math.round(W * 9 / 32), scenePicture(made.scenes[0]), { rate: 40, boost: 1.1 }); if (c.parentNode !== shown) shown.replaceChildren(shown.firstElementChild, c);
    for (const k of WITH) { const m = bare(), fx = worn(k); cells[k.id].firstChild.replaceChildren(thumbs.of('l:' + k.id, 240, 150, (v) => engine.lay(v, engine.chain(v, fx, engine.layer(v, m, v.w / v.h)), it.pic.bg || '#0a0809'), { rate: 9, boost: 1.6 })); }
  }
  const row = (box, list, first) => { const on = (b) => list.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); on(first); box.append(...list); return on; };
  const own = h('input', { type: 'file', accept: 'image/*,video/*', hidden: true }), mine = h('button', { type: 'button', onclick: () => own.click() }, h('span.pic', null, icon('plus')), h('span.nom', null, 'la tienne'));
  const pics = PICS.map(([id, at, bg]) => { const name = id === 'danse' ? 'la danse' : id, e = h('button', { type: 'button', onclick: () => { it.pic = { media: 'ex:musee/' + id, p: at, bg, name: tr(name) }; onPic(e); make(); } }, h('span.pic', null, h('img', { src: `${ROOT}img/essai/${id}.webp`, alt: '', width: 120, height: 120, loading: 'lazy' })), h('span.nom', null, name)); return e; }), onPic = row($('#choix-image'), [...pics, mine], pics[0]);
  own.onchange = async () => { const [f] = own.files; own.value = ''; if (!f) return; told.textContent = ''; try { const id = await media.add(f), m = media.get(id); it.pic = { media: id, name: m.name, film: m.blob.type.startsWith('video'), p: { taille: Math.max(1, Math.min(1.6, m.w / m.h > 1.2 ? 16 / 9 / (m.w / m.h) * 1.02 : 1)) } }; mine.firstChild.replaceChildren(thumbs.of('m:' + id, 120, 120, (v) => engine.layer(v, M.layer('image', { media: id }), 1), { rate: 4 })); onPic(mine); make(); } catch (e) { told.textContent = tr(e.message); } };
  const looks = WITH.map((l) => (cells[l.id] = h('button', { type: 'button', onclick: () => { it.look = l; onLook(cells[l.id]); make(); } }, h('span.pic'), h('span.nom', null, l.name)))), onLook = row($('#choix-effet'), looks, looks[0]);
  const lit = {}, sounds = HEARD.map(([k, name]) => { const e = h('button', { type: 'button', onclick: () => { it.src = k; onSound(e); make(); } }, name, lit[k] = h('i')); return e; }), onSound = row($('#choix-son'), sounds, sounds[0]);
  $('#suite').onclick = async (e) => { if (e.ctrlKey || e.metaKey || !made) return; e.preventDefault(); const q = M.clone(made); q.touched = Date.now(); await store.put('projects', { id: q.id, touched: q.touched, project: q }).catch(() => {}); location.href = `${ROOT}${ROOM}#${q.id}`; };

  // ---- the examples move when they are seen, once their pictures are there
  const E = examples(), moving = (box, sc, W, H, more) => ready(sc).then(() => { const c = thumbs.of('x:' + sc.scenes[sc.at].id, W, H, scenePicture(sc.scenes[sc.at]), more); c.style.opacity = 0; c.style.transition = 'opacity .5s'; box.append(c); setTimeout(() => { c.style.opacity = 1; }, 900); });
  const near = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting && !still) { near.unobserve(e.target); const x = E.find((q) => q.id === (e.target.dataset.ex || 'ex-danse')); if (e.target.dataset.ex) moving(e.target, x, 480, 270, { rate: 12, boost: 1.7 }); else moving(e.target, Object.assign(x, { at: 1 }), 960, 540, { rate: 20, boost: 1.2 }); } }, { rootMargin: '160px' });

  // ---- once a picture
  let last = 0, since = 0, count = 0, late = 0, told1 = false, n = 0; const pull = Object.fromEntries(HEARD.map(([k]) => [k, -1]));
  function picture(now) {
    const sig = ear.frame(); wires.begin(sig); engine.spectrum = ear.spectrum; engine.begin(sig); play(sig); thumbs.run(now, seen ? 3 : 7);
    if (seen) { size(); engine.draw(view, p, scene(), { from: player.from, k: player.k, kind: p.passage.kind }); if (n++ % 2) trace(); if (n === 24) body.classList.add('vif'); count++; }
    tickName(now); for (const k in lit) { const v = ear.now(k); if (Math.abs(v - pull[k]) > .02) { pull[k] = v; lit[k].style.transform = `scaleX(${v.toFixed(2)})`; } }
    // smaller when the graphics card is late: twice in a row, not for a hiccup
    if (now - since > 1000) { if (since && seen && now - since < 1500) { late = count * 1000 / (now - since) < 42 ? late + 1 : 0; if (late > 1 && level) { level--; late = 0; } } since = now; count = 0; }
  }
  const loop = () => { requestAnimationFrame(loop); const now = performance.now(); if (still || now - last < 9) return; last = now; try { picture(now); } catch (e) { if (!told1) { told1 = true; console.error(e); } } };
  size(); await ready({ scenes: [p.scenes[0]] }); make(); loop();
  for (const e of [...document.querySelectorAll('[data-ex]'), $('#fin .image')]) near.observe(e);
  // the name in its worn letters, and very large at the end of the page
  const small1 = logo({ size: innerWidth > 760 ? 25 : Math.min(20, (innerWidth - 215) / 8.9), grains: 18 }), big = () => logo({ size: $('.signature').clientWidth / 8.78, grains: 90 }); $('.marque').replaceChildren(small1); let wide = innerWidth; const sign = $('.signature'); sign.replaceChildren(big());
  addEventListener('resize', () => { if (Math.abs(innerWidth - wide) > 40) { wide = innerWidth; sign.replaceChildren(big()); } });
}
const ROOT = new URL('../', import.meta.url).pathname;
live().catch((e) => { console.warn('image fixe', e); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(ROOT + 'sw.js').catch(() => {});
