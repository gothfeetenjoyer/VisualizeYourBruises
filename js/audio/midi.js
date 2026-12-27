// The MIDI ports of the computer, opened only when MIDI is chosen and given back whole. On Windows a port belongs to one program at a time, and Chrome
// keeps every port it has opened until the page that asked for them is gone: so a small frame does the asking, and closing is taking that frame away.
export const canMidi = () => !!navigator.requestMIDIAccess;
// the browser has already said yes; full: to the long messages (SysEx) too, for which it asks in stronger words
export const allowed = async (full = false) => (await navigator.permissions?.query({ name: 'midi', sysex: full }).catch(() => null))?.state === 'granted';

export class Ports {
  // heard(bytes, t, name): a message, t in seconds of performance.now(); changed(): something was plugged in or out
  constructor(heard, changed) { this.heard = heard; this.changed = changed; this.frame = this.access = null; }
  get inputs() { return this.list('inputs'); }
  get outputs() { return this.list('outputs'); }
  list(side) { return this.access ? [...this.access[side].values()].filter((p) => p.state !== 'disconnected') : []; }

  // full(names): whether the long messages are needed, once the names of what is plugged are known
  async open(full) {
    this.close(); const frame = this.frame = document.createElement('iframe'), gone = new Promise((_, no) => { this.giveUp = () => no(new DOMException('closed', 'AbortError')); });
    frame.hidden = true; frame.title = 'MIDI'; frame.allow = 'midi'; frame.srcdoc = '<!doctype html>';
    try { await Promise.race([this.ask(frame, full), gone]); } catch (e) { if (this.frame === frame) this.close(); throw e; }
  }
  async ask(frame, full) {
    await new Promise((ok) => { frame.onload = ok; document.body.append(frame); });
    const win = frame.contentWindow, sure = await allowed(true), ask = (sysex) => win.navigator.requestMIDIAccess({ sysex }); let a = await ask(sure);
    if (!sure && full([...a.inputs.values()].map((p) => p.name || ''))) a = await ask(true).catch(() => a);
    if (this.frame !== frame) return; this.access = a; this.late = win.performance.timeOrigin - performance.timeOrigin; a.onstatechange = () => { this.listen(); this.changed(); }; this.listen();
  }
  listen() { for (const p of this.inputs) p.onmidimessage ??= (e) => this.heard(e.data, (e.timeStamp ? e.timeStamp + this.late : performance.now()) / 1000, p.name || ''); }
  close() {
    this.giveUp?.(); this.giveUp = null; const { access, frame } = this; this.access = this.frame = null;
    if (access) { access.onstatechange = null; for (const side of ['inputs', 'outputs']) for (const p of access[side].values()) { if (side === 'inputs') p.onmidimessage = null; p.close?.()?.catch?.(() => {}); } } frame?.remove();
  }
}
