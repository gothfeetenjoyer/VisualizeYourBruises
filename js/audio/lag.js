// How late the page hears an input. The same half second of sound is read twice, as the browser captures it and as the audio thread gets it, and
// the two are laid on each other. Between them the browser keeps a queue, up to a tenth of a second of sound: it fills when the computer
// stumbles, or little by little when the input and the sound card do not count time alike.
const MS = 500, PIECE = 200, FAR = 150, SAME = .9; // the sound listened to, what is compared at once, the longest delay looked for, how alike the two must be

// how loud each millisecond is, and when the first one would have come had nothing kept the page busy
class Side {
  constructor() { this.e = new Float32Array(MS + FAR); this.n = 0; this.from = Infinity; }
  put(list) { for (const v of list) { if (this.n < this.e.length) this.e[this.n] = v; this.n++; } this.from = Math.min(this.from, performance.now() - this.n); }
  get full() { return this.n >= this.e.length; }
}
// the loudness of each whole millisecond of a sound that comes in pieces
export class Loud {
  constructor(rate) { this.per = rate / 1000; this.n = 0; this.sum = 0; this.end = this.per; }
  run(x) { const out = []; for (const v of x) { this.sum += Math.abs(v); if (++this.n >= this.end) { out.push(this.sum); this.sum = 0; this.end += this.per; } } return out; }
}
// b is a, how much later? In milliseconds, or null when they are not the same sound (or there is none). Told by the last fifth of a second
// that is whole: a computer that stumbles leaves a hole in one of the two
export function later(a, b) {
  for (let from = MS - PIECE; from >= 0; from -= PIECE / 2) {
    let best = SAME, at = null;
    for (let s = -FAR; s < FAR; s++) {
      let n = 0, A = 0, B = 0, aa = 0, bb = 0, ab = 0;
      for (let i = Math.max(from, -s); i < from + PIECE; i++) { const x = a[i], y = b[i + s]; n++; A += x; B += y; aa += x * x; bb += y * y; ab += x * y; }
      const va = aa - A * A / n, vb = bb - B * B / n, r = n > PIECE / 2 && va > 1e-4 && vb > 1e-4 ? (ab - A * B / n) / Math.sqrt(va * vb) : 0; if (r > best) { best = r; at = s; }
    }
    if (at !== null) return at;
  }
  return null;
}

export const measurable = () => typeof MediaStreamTrackProcessor === 'function';
// ear: the worklet, which tells its own loudness when asked; seconds, or null when it could not be told
export async function lag(track, ear) {
  const caught = new Side(), heard = new Side(), copy = track.clone(), reader = new MediaStreamTrackProcessor({ track: copy, maxBufferSize: 100 }).readable.getReader(), hear = ({ data }) => { if (data.loud) heard.put(data.loud); };
  const stop = setTimeout(() => reader.cancel().catch(() => {}), 3000); ear.port.addEventListener('message', hear); ear.port.postMessage({ loud: MS + FAR });
  try {
    let loud = null, mono, one;
    while (!caught.full || !heard.full) {
      const { value: d, done } = await reader.read(); if (done) return null; const n = d.numberOfFrames; loud ??= new Loud(d.sampleRate); if (mono?.length !== n) { mono = new Float32Array(n); one = new Float32Array(n); } mono.fill(0);
      for (let c = 0; c < d.numberOfChannels; c++) { d.copyTo(one, { planeIndex: c, format: 'f32-planar' }); for (let i = 0; i < n; i++) mono[i] += one[i] / d.numberOfChannels; } d.close(); caught.put(loud.run(mono));
    }
    const s = later(caught.e, heard.e); return s === null ? null : Math.max(0, heard.from + s - caught.from) / 1000;
  } finally { clearTimeout(stop); ear.port.removeEventListener('message', hear); reader.cancel().catch(() => {}); copy.stop(); }
}
