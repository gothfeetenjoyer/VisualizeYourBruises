// A project file is a plain zip, nothing squeezed: any computer opens it. projet.json, and the pictures beside it.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

// files: [[name, Uint8Array], …]
export function zip(files) {
  const parts = [], dir = []; let at = 0; const enc = new TextEncoder();
  const head = (sig, n, b, c, extra) => { const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const u4 = (x) => { v.setUint32(o, x, true); o += 4; }, u2 = (x) => { v.setUint16(o, x, true); o += 2; }; u4(sig); if (sig === 0x02014b50) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(0x21); u4(c); u4(b.length); u4(b.length); u2(n.length); u2(0); if (sig === 0x02014b50) { u2(0); u2(0); u2(0); u4(0); u4(extra); } return new Uint8Array(v.buffer); };
  for (const [name, b] of files) { const n = enc.encode(name), c = crc(b); dir.push(head(0x02014b50, n, b, c, at), n); const h = head(0x04034b50, n, b, c); parts.push(h, n, b); at += h.length + n.length + b.length; }
  const size = dir.reduce((s, x) => s + x.length, 0), v = new DataView(new ArrayBuffer(22)); v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
  return new Blob([...parts, ...dir, new Uint8Array(v.buffer)], { type: 'application/zip' });
}
// reads those, and those squeezed by someone who opened and closed one again
export async function unzip(buffer) {
  const b = new Uint8Array(buffer), v = new DataView(buffer), out = new Map(), dec = new TextDecoder(); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  let at = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true); if (n > 2000) throw new Error('zip');
  for (let i = 0; i < n; i++) {
    if (v.getUint32(at, true) !== 0x02014b50) throw new Error('zip'); const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nl = v.getUint16(at + 28, true), xl = v.getUint16(at + 30, true), cl = v.getUint16(at + 32, true), off = v.getUint32(at + 42, true), name = dec.decode(b.subarray(at + 46, at + 46 + nl)); at += 46 + nl + xl + cl;
    const s = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = b.subarray(s, s + size); if (name.endsWith('/')) continue;
    out.set(name, how === 0 ? raw : how === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : (() => { throw new Error('zip'); })());
  }
  return out;
}
