// A whole sound, listened to in advance by the very ear of the page: what the picture is told at each image of a film. Faster than playing it, and nothing
// comes late: a kick is on the image where it starts.
const DOWN = 9, LEAST = .3, SETTLES = 6; // how fast the pulse of a kick falls; how sure of the tempo the ear must be; how long it takes to have it right, in seconds
// ear: a new one, at the rate of the samples; channels: the samples; tap: a tempo given by hand, { per, t, beat }; rest(done): called now and then, false to stop
export async function score(ear, channels, { rate, fps, tap = null, rest = async () => true }) {
  const long = channels[0].length, n = Math.max(1, Math.round(long / rate * fps)), block = new Float32Array(1024), ev = [], out = []; let was = null, sp = new Float32Array(64), since = performance.now();
  const fill = (to) => { while (out.length < n && out.length / fps < to) out.push({ t: out.length / fps, dt: 1 / fps, hits: [], lv: was ? Float32Array.from(was.lv) : new Float32Array(6), sp, alive: true, ref: was && was.sure > LEAST ? { beat: was.beat, t: was.t, per: 60 / was.bpm } : null }); };
  const hear = (f) => { fill(f.t); ev.push(...f.ev); if (f.sp) sp = f.sp; was = f; };
  // a little silence after the end: the last sounds are told a moment after they start
  for (let i = 0; i < long + rate * .2; i += block.length) {
    block.fill(0); for (const c of channels) for (let k = 0, m = Math.min(block.length, long - i); k < m; k++) block[k] += c[i + k] / channels.length; ear.push(block, hear);
    if (performance.now() - since > 14) { if (!await rest(Math.min(1, i / long))) return null; since = performance.now(); }
  }
  fill(Infinity); for (const e of ev) out[Math.min(n - 1, Math.max(0, Math.ceil(e.t * fps - .001)))].hits.push(e);
  // the beat. The ear needs a few seconds to be sure of it, and a few more to have it right: until then it is the one it finds, carried back;
  // where it is no longer sure, the same one goes on
  const first = out.findIndex((s) => s.ref), early = out[first]?.ref, calm = out.slice(first, first + Math.round(SETTLES * fps)).findLast((s) => s.ref && Math.abs(s.ref.per / early.per - 1) < .04)?.ref;
  let ref = tap || calm || { beat: 0, t: 0, per: .5 }, shift = 0, last = -1e9, kick = 0; const at = (t) => ref.beat + (t - ref.t) / ref.per, up = 4 * Math.max(0, Math.ceil(-at(0) / 4) + 1);
  for (const s of out) {
    if (!tap && s.ref && s.ref.t > ref.t) ref = s.ref; let b = at(s.t) + up; if (b < last && last - b < .5) b = last; last = b; for (const h of s.hits) { if (h.kind === 'kick') kick = Math.max(kick, h.s); if (h.kind === 'drop') shift = Math.round(b) % 4; }
    kick *= Math.exp(-s.dt * DOWN); s.kick = kick; s.beat = b - shift; s.tempo = 60 / ref.per; delete s.ref;
  }
  return out;
}
