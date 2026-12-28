// An MP4 file, written and read here: what an encoder gives is put in one, and the pictures of the player's own films are taken out of theirs.
// Written with its table first, so that a site can play it before it has all of it.
const enc = new TextEncoder(), dec = new TextDecoder(), MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000];
const u8 = (...v) => Uint8Array.from(v), u16 = (...v) => u8(...v.flatMap((x) => [x >> 8 & 255, x & 255])), u32 = (...v) => { const b = new Uint8Array(v.length * 4), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return b; };
const join = (parts) => { const b = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; } return b; };
const box = (name, ...parts) => { const n = parts.reduce((s, p) => s + p.length, 8); return join([u32(n), enc.encode(name), ...parts]); }, table = (name, version, ...parts) => box(name, u8(version, 0, 0, 0), ...parts);
const runs = (list) => { const out = []; for (const v of list) if (out.at(-1)?.[1] === v) out.at(-1)[0]++; else out.push([1, v]); return out; }; // [how many, the same]

const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9 }, TRANSFER = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, SPACE = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };
const bytes = (d) => (d instanceof Uint8Array ? d : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d));

// how the pictures, and the sound, are written: what a player reads before anything else
function pictures({ codec, description, colorSpace: c }, w, h) {
  const h264 = codec.startsWith('avc'), colour = c?.primaries && c.transfer && c.matrix ? [box('colr', enc.encode('nclx'), u16(PRIMARIES[c.primaries] ?? 2, TRANSFER[c.transfer] ?? 2, SPACE[c.matrix] ?? 2), u8(c.fullRange ? 128 : 0))] : [];
  const how = h264 ? box('avcC', bytes(description)) : (() => { const [, profile, level, depth] = codec.split('.').map(Number); return table('vpcC', 1, u8(profile, level, depth << 4 | 2, 2, 2, 2, 0, 0)); })(); // vp09: 4:2:0
  return box(h264 ? 'avc1' : 'vp09', new Uint8Array(6), u16(1), new Uint8Array(16), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), how, ...colour);
}
function sound({ codec, description, sampleRate: rate, numberOfChannels: n }) {
  const head = [new Uint8Array(6), u16(1), new Uint8Array(8), u16(n, 16, 0, 0), u32(rate * 65536)];
  if (codec === 'opus') { const d = description && bytes(description), skip = d?.length >= 19 ? d[10] | d[11] << 8 : 312; return box('Opus', ...head, box('dOps', u8(0, n), u16(skip), u32(rate), u16(0), u8(0))); }
  const part = (tag, ...p) => { const b = join(p); return join([u8(tag, 0x80, 0x80, 0x80, b.length), b]); };
  return box('mp4a', ...head, table('esds', 0, part(3, u16(2), u8(0), part(4, u8(0x40, 0x15, 0, 0, 0), u32(256000, 192000), part(5, bytes(description))), part(6, u8(2)))));
}

export class Mp4 {
  // sound: whether there will be some; rate: its samples a second
  constructor({ w, h, fps, rate = 48000 }) { this.w = w; this.h = h; this.tracks = { video: { scale: fps * 1000, list: [], config: null }, audio: { scale: rate, list: [], config: null } }; this.blobs = []; this.wait = []; this.waiting = 0; this.size = 0; this.last = null; }
  // a piece from an encoder, in the order it gives them. The pieces go to a Blob little by little, which the browser may keep on the disk
  add(kind, piece, meta) {
    const t = this.tracks[kind], b = new Uint8Array(piece.byteLength), at = (us) => Math.round(us * t.scale / 1e6); piece.copyTo(b); if (meta?.decoderConfig) t.config ??= meta.decoderConfig;
    t.list.push({ size: b.length, at: this.size, key: piece.type === 'key', t: at(piece.timestamp), dur: at(piece.duration || 0), first: this.last !== kind }); this.last = kind; this.size += b.length; this.wait.push(b); this.waiting += b.length; if (this.waiting > 4e6) this.put();
  }
  put() { if (this.wait.length) this.blobs.push(new Blob(this.wait)); this.wait = []; this.waiting = 0; }
  track(kind, id, base) {
    const { scale, list, config } = this.tracks[kind], video = kind === 'video', dur = video ? 1000 : null, long = list.reduce((s, x) => s + (dur || x.dur), 0), chunks = [], per = []; for (const x of list) if (x.first) { chunks.push(x.at + base); per.push(1); } else per[per.length - 1]++;
    let was = -1; const kinds = per.flatMap((n, i) => (n === was ? [] : (was = n, [[i + 1, n, 1]]))), late = list.map((x, i) => (video ? x.t - i * dur : 0)), keys = list.flatMap((x, i) => (x.key ? [i + 1] : []));
    const stbl = box('stbl', table('stsd', 0, u32(1), video ? pictures(config, this.w, this.h) : sound(config)), (() => { const r = runs(list.map((x) => dur || x.dur)); return table('stts', 0, u32(r.length, ...r.flat())); })(),
      ...(late.some((x) => x) ? [(() => { const r = runs(late); return table('ctts', 1, u32(r.length, ...r.flat())); })()] : []), ...(video ? [table('stss', 0, u32(keys.length), u32(...keys))] : []),
      table('stsc', 0, u32(kinds.length, ...kinds.flat())), table('stsz', 0, u32(0, list.length), u32(...list.map((x) => x.size))), table('co64', 0, u32(chunks.length), u32(...chunks.flatMap((x) => [Math.floor(x / 2 ** 32), x % 2 ** 32]))));
    const all = Math.round(long * 1000 / scale); return { all, box: box('trak', table('tkhd', 0, u8(), u32(0, 0, id, 0, all, 0, 0), u16(0, video ? 0 : 1, video ? 0 : 256, 0), u32(...MATRIX), u32(video ? this.w * 65536 : 0, video ? this.h * 65536 : 0)).map((x, i) => (i === 11 ? 3 : x)),
      box('mdia', table('mdhd', 0, u32(0, 0, scale, long), u16(0x55c4, 0)), table('hdlr', 0, u32(0), enc.encode(video ? 'vide' : 'soun'), new Uint8Array(12), enc.encode(video ? 'images\0' : 'son\0')), box('minf', video ? table('vmhd', 0, new Uint8Array(8)).map((x, i) => (i === 11 ? 1 : x)) : table('smhd', 0, new Uint8Array(4)), box('dinf', table('dref', 0, u32(1), table('url ', 0).map((x, i) => (i === 11 ? 1 : x)))), stbl))) };
  }
  head(base) { const kinds = ['video', 'audio'].filter((k) => this.tracks[k].list.length), t = kinds.map((k, i) => this.track(k, i + 1, base)); return box('moov', table('mvhd', 0, u32(0, 0, 1000, Math.max(...t.map((x) => x.all)), 0x10000), u16(0x100, 0), new Uint8Array(8), u32(...MATRIX), new Uint8Array(24), u32(kinds.length + 1)), ...t.map((x) => x.box)); }
  // the whole file; where the pieces are depends on how long the table is, which does not depend on where they are
  done() { this.put(); const first = box('ftyp', enc.encode('isom'), u32(512), enc.encode('isomiso2avc1mp41')), base = first.length + this.head(0).length + 16; return new Blob([first, this.head(base), u32(1), enc.encode('mdat'), u32(Math.floor((this.size + 16) / 2 ** 32), (this.size + 16) % 2 ** 32), ...this.blobs], { type: 'video/mp4' }); }
}

// ---- reading. The boxes inside some bytes: { name: [DataView, …] }
function inside(v) { const out = {}; for (let at = 0; at + 8 <= v.byteLength;) { let n = v.getUint32(at), head = 8; if (n === 1) { n = Number(v.getBigUint64(at + 8)); head = 16; } if (!n) n = v.byteLength - at; if (n < head || at + n > v.byteLength) break; const name = dec.decode(new Uint8Array(v.buffer, v.byteOffset + at + 4, 4)); (out[name] ??= []).push(new DataView(v.buffer, v.byteOffset + at + head, n - head)); at += n; } return out; }
// the pictures of an MP4 in H.264: where each one is, when it is shown, how it is turned. Null for anything else: the browser reads those its own way
export async function readMp4(blob) {
  let at = 0, moov = null; while (at + 16 <= blob.size && !moov) { const v = new DataView(await blob.slice(at, at + 16).arrayBuffer()), name = dec.decode(new Uint8Array(v.buffer, 4, 4)); let n = v.getUint32(0); if (n === 1) n = Number(v.getBigUint64(8)); if (!n) n = blob.size - at; if (n < 8 || (!at && name !== 'ftyp')) return null; if (name === 'moov') moov = new DataView(await blob.slice(at + 8, at + n).arrayBuffer()); at += n; }
  if (!moov) return null; const all = inside(moov); if (all.mvex) return null; // in pieces, as a page records them
  for (const trak of all.trak || []) {
    const T = inside(trak), mdia = inside(T.mdia[0]), hdlr = mdia.hdlr[0]; if (dec.decode(new Uint8Array(hdlr.buffer, hdlr.byteOffset + 8, 4)) !== 'vide') continue;
    const s = inside(inside(mdia.minf[0]).stbl[0]), entry = s.stsd[0], kind = dec.decode(new Uint8Array(entry.buffer, entry.byteOffset + 12, 4)); if (kind !== 'avc1') return null; const c = inside(new DataView(entry.buffer, entry.byteOffset + 8 + 8 + 78, entry.getUint32(8) - 86)).avcC?.[0]; if (!c) return null;
    const md = mdia.mdhd[0], scale = md.getUint32(md.getUint8(0) ? 20 : 12), list = [], num = (v, i) => v.getUint32(4 + i * 4), sz = s.stsz[0], one = num(sz, 0), n = num(sz, 1), size = (i) => one || num(sz, 2 + i), far = s.co64?.[0], near = s.stco?.[0], where = (i) => (far ? Number(far.getBigUint64(8 + i * 8)) : num(near, 1 + i)), chunks = num(far || near, 0), sc = s.stsc[0], kinds = num(sc, 0);
    for (let i = 0, k = 0, j = 0; i < chunks && j < n; i++) { while (k + 1 < kinds && num(sc, 1 + (k + 1) * 3) <= i + 1) k++; let p = where(i); for (let q = num(sc, 2 + k * 3); q-- && j < n; j++) { list.push({ at: p, size: size(j), key: !s.stss, t: 0 }); p += size(j); } }
    if (s.stss) for (let i = 0; i < num(s.stss[0], 0); i++) { const x = list[num(s.stss[0], 1 + i) - 1]; if (x) x.key = true; }
    let t = 0, i = 0; for (let k = 0; k < num(s.stts[0], 0); k++) for (let q = num(s.stts[0], 1 + k * 2); q-- && i < list.length; i++) { list[i].t = t; t += num(s.stts[0], 2 + k * 2); }
    i = 0; if (s.ctts) for (let k = 0; k < num(s.ctts[0], 0); k++) for (let q = num(s.ctts[0], 1 + k * 2); q-- && i < list.length; i++) list[i].t += s.ctts[0].getInt32(12 + k * 8);
    if (!list.length || !list[0].key) return null; const from = list.reduce((m, x) => Math.min(m, x.t), Infinity); for (const x of list) x.t = (x.t - from) / scale;
    const tk = T.tkhd[0], m = tk.getUint8(0) ? 52 : 40, turn = (Math.round(Math.atan2(tk.getInt32(m + 4), tk.getInt32(m)) / Math.PI * 2) + 4) % 4, d = new Uint8Array(c.buffer, c.byteOffset, c.byteLength); // quarters of a turn: a film from a phone
    return { list, long: t / scale, turn, config: { codec: 'avc1.' + [d[1], d[2], d[3]].map((x) => x.toString(16).padStart(2, '0')).join(''), description: d.slice() } };
  }
  return null;
}
