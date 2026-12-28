// The site without the network. The network goes first, so that a new version is seen at once; when it is slow or away,
// the last version seen takes over. The pictures and the projects are not here: the browser keeps them itself.
const KEPT = 'vyb-1', WAIT = 2000, PATIENT = 15000;
// what the workshop needs (tests/site.mjs checks the list). The pictures of the home page and those only older projects still use are kept once seen
const FILES = [
  './', 'en/', 'atelier.html', 'vyb.webmanifest', 'css/accueil.css', 'css/app.css', 'css/base.css', 'css/fonts.css', 'js/accueil.js', 'js/app.js',
  'js/audio/demo.js', 'js/audio/ear-worklet.js', 'js/audio/ear.js', 'js/audio/fm1-tables.js', 'js/audio/fm1.js', 'js/audio/lag.js',
  'js/audio/listen.js', 'js/audio/midi.js', 'js/audio/modes.js', 'js/audio/net-tables.js', 'js/audio/net.js', 'js/audio/notes.js',
  'js/audio/played.js', 'js/audio/score.js', 'js/audio/song-worklet.js', 'js/audio/songs-tables.js', 'js/audio/songs.js', 'js/audio/trap.js', 'js/audio/wires.js',
  'js/core.js', 'js/en.js', 'js/examples.js', 'js/fonts.js', 'js/gfx/clock.js', 'js/gfx/effects.js', 'js/gfx/engine.js', 'js/gfx/fit.js', 'js/gfx/frames.js', 'js/gfx/gl.js',
  'js/gfx/glsl.js', 'js/gfx/motifs.js', 'js/gfx/text.js', 'js/gfx/thumbs.js', 'js/gfx/track.js', 'js/lang.js', 'js/looks.js', 'js/media.js', 'js/mp4.js',
  'js/model.js', 'js/musee.js', 'js/mylooks.js', 'js/player.js', 'js/share.js', 'js/stack.js', 'js/state.js', 'js/store.js', 'js/ui/box.js', 'js/ui/corde.js', 'js/ui/dom.js', 'js/ui/drag.js',
  'js/ui/export.js', 'js/ui/files.js', 'js/ui/follow.js', 'js/ui/home.js', 'js/ui/keys.js', 'js/ui/layers.js', 'js/ui/links.js', 'js/ui/live.js',
  'js/ui/logo.js', 'js/ui/making.js', 'js/ui/midi.js', 'js/ui/panel.js', 'js/ui/pickers.js', 'js/ui/share.js', 'js/ui/sound.js', 'js/ui/stage.js', 'js/ui/top.js',
  'js/video.js', 'js/vitrine.js', 'js/zip.js', 'fonts/anton-latin-400-normal.woff2', 'fonts/bagel-fat-one-latin-400-normal.woff2',
  'fonts/butcherman-latin-400-normal.woff2', 'fonts/dotgothic16-latin-400-normal.woff2', 'fonts/familjen-grotesk-latin-400-normal.woff2',
  'fonts/familjen-grotesk-latin-500-normal.woff2', 'fonts/familjen-grotesk-latin-600-normal.woff2', 'fonts/federo-latin-400-normal.woff2',
  'fonts/playfair-display-latin-400-normal.woff2', 'fonts/reenie-beanie-latin-400-normal.woff2', 'fonts/rubik-glitch-latin-400-normal.woff2',
  'fonts/rubik-wet-paint-latin-400-normal.woff2', 'fonts/special-elite-latin-400-normal.woff2', 'fonts/unifrakturcook-latin-700-normal.woff2',
  'img/grain.png', 'img/icone-192.png', 'img/icone-512.png', 'img/icone.svg', 'img/musee/chaines.webp', 'img/musee/danse.webp',
  'img/musee/grenouille-2.webp', 'img/musee/grenouille.webp', 'img/musee/madeleine.webp', 'img/musee/parade.webp', 'img/musee/regard.webp',
  'img/musee/squelette.webp', 'img/musee/tolede.webp',
];
let away = -1e9; // when the network last failed: for a while nobody waits for it again

addEventListener('install', (e) => {
  skipWaiting();
  e.waitUntil(caches.open(KEPT).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'no-cache' })).catch(() => {})))));
});
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('vyb-') && k !== KEPT).map((k) => caches.delete(k)))).then(() => clients.claim())));

// A page and its files go together: a page that came from the network waits for its files from there, one taken from here takes them all here. New files
// beside old ones would only half work.
const from = new Map(); // the page: 'net' or 'kept'
async function answer(e) {
  const store = await caches.open(KEPT), kept = await store.match(e.request, { ignoreSearch: true }), page = e.request.mode === 'navigate', way = page ? null : from.get(e.clientId);
  const tell = (w) => { if (page && e.resultingClientId) { if (from.size > 40) from.delete(from.keys().next().value); from.set(e.resultingClientId, w); } };
  const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) e.waitUntil(store.put(e.request, r.clone())); return r; });
  if (!kept) { tell('net'); return net; }
  if (way === 'kept' || (way !== 'net' && Date.now() - away < 15000)) { tell('kept'); e.waitUntil(net.catch(() => {})); return kept; }
  const late = new Promise((r) => setTimeout(r, way === 'net' ? PATIENT : WAIT)), first = await Promise.race([net.catch(() => null), late]);
  if (first?.ok) { tell('net'); return first; }
  away = Date.now(); tell('kept'); e.waitUntil(net.catch(() => {})); return kept;
}
addEventListener('fetch', (e) => { if (e.request.method === 'GET' && e.request.url.startsWith(registration.scope)) e.respondWith(answer(e)); });
