// A MIDI made of nothing, for the tests: put in every page and frame before its scripts. window.top.plugs says what is plugged: [{ name, answers }], and each port
// open keeps what it was sent. An FM-1 that answers: fake-fm1.js.
(() => {
  try { window.top.fakeMidi; } catch { return; } // a frame of another site
  const top = window.top, F = (top.fakeMidi ??= { plugs: [], asked: 0, open: 0, sent: [], frames: new Set(), refuse: null, wait: null });
  const listeners = new Set(); F.send = (name, ...bytes) => { for (const f of F.frames) f(name, Uint8Array.from(bytes)); };
  class Port extends EventTarget { constructor(p, type) { super(); Object.assign(this, { id: p.name + type, name: p.name, type, state: 'connected', connection: 'closed', onmidimessage: null }); } async open() { this.connection = 'open'; return this; } async close() { this.connection = 'closed'; return this; } }
  Navigator.prototype.requestMIDIAccess = async function ({ sysex = false } = {}) {
    F.asked++; if (F.wait) await F.wait; if (F.refuse) throw new DOMException('no', F.refuse); const inputs = new Map(), outputs = new Map(), hear = (name, data) => { const p = inputs.get(name + 'input'); if (p?.onmidimessage) p.onmidimessage({ data, timeStamp: performance.now() }); };
    const access = { inputs, outputs, sysexEnabled: sysex, onstatechange: null, plug() { for (const p of F.plugs) if (!inputs.has(p.name + 'input')) { const i = new Port(p, 'input'), o = new Port(p, 'output'); o.send = (b) => { if (b[0] === 0xf0 && !sysex) throw new DOMException('sysex', 'InvalidAccessError'); F.sent.push([p.name, [...b]]); const a = p.answers?.([...b]); if (a) setTimeout(() => hear(p.name, Uint8Array.from(a)), 3); }; inputs.set(i.id, i); outputs.set(o.id, o); } for (const [k, i] of inputs) i.state = F.plugs.some((p) => p.name === i.name) ? 'connected' : 'disconnected'; for (const [k, i] of outputs) i.state = F.plugs.some((p) => p.name === i.name) ? 'connected' : 'disconnected'; } };
    access.plug(); F.frames.add(hear); F.accesses ??= new Set(); F.accesses.add(access); addEventListener('pagehide', () => { F.frames.delete(hear); F.accesses.delete(access); }); return access;
  };
  F.changed = () => { for (const a of F.accesses || []) { a.plug(); a.onstatechange?.({}); } };
})();
