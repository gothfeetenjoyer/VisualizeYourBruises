// Where the sound comes from: one source at a time. Choosing one closes the others for good: the microphone is let go when it is not the one chosen, and
// the MIDI ports are only opened for MIDI and given back at once ("mes sets" needs the FM-1's).
import { mimeSpectrum } from './demo.js';
import { LEVELS, SPECTRUM } from './ear.js';
import { lag, measurable } from './lag.js';
import { allowed, canMidi } from './midi.js';
import { MODES, keep as keepMode, names } from './modes.js';
import { FM1, Played } from './played.js';

const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
const USB = /USB|audio codec|line|interface/i, MIC = ['usb', 'mic']; // the two that listen to an audio input
const KEEP = 'vyb-son';
export const LATE = .045; // an input heard later than this, in seconds, is taken again
const HEARD = ['kick', 'bass', 'acid', 'air', 'clap', 'voice']; // what the page draws of the sound, one line each
const now = () => performance.now() / 1000;

let mode = 'techno'; // the one the page listens in
export const SOURCES = {
  mime: { name: 'démo muette', help: 'pour voir bouger sans rien brancher' },
  usb: { name: 'FM-1 en USB', help: 'le son de l’appareil branché' },
  mic: { name: 'micro ou entrée audio', help: 'un micro, une carte son, une table de mixage' },
  midi: { name: 'MIDI', help: 'sans le son : ce que joue le FM-1, ou les notes d’une autre machine' },
  tab: { name: 'un onglet', help: 'le son d’une autre page' },
  file: { name: 'un morceau', help: 'un fichier audio à toi' },
  demo: { get name() { return MODES[mode].loop.name; }, help: 'une boucle fabriquée ici, avec le son' },
};

export class Listener extends EventTarget {
  // control(m): a knob or a button of a MIDI controller; true when the page uses it
  constructor() {
    super(); this.control = () => false; this.played = new Played(() => this.say(), (m) => this.control(m)); this.src = 'mime'; this.label = SOURCES.mime.name; this.devices = []; this.device = ''; this.error = ''; this.monitor = false; this.busy = false;
    this.lv = new Float32Array(LEVELS.length); this.spectrum = new Float32Array(SPECTRUM); this.queue = []; this.sure = 1; this.beat0 = 0; this.at0 = 0; this.tap = null; this.taps = [];
    this.held = false; this.heldAt = 0; this.last = 0; this.mimeT = now(); this.offset = 0; this.shift = 0; this.alive = true; this.band = [400, 900]; this.late = null; this.stopSrc = () => {};
    this.trail = Object.fromEntries(HEARD.map((k) => [k, new Float32Array(180)])); this.trailAt = 0; this.pulse = { kick: 0, clap: 0, drop: 0 };
    this.readSens();
    navigator.mediaDevices?.addEventListener?.('devicechange', () => this.plugged());
  }
  say() { this.dispatchEvent(new Event('change')); }

  // ---- the way of listening (modes.js)
  get mode() { return mode; }
  get loop() { return MODES[mode].loop; }
  readSens() { try { this.sens = JSON.parse(localStorage.getItem(MODES[mode].sens)) || {}; } catch { this.sens = {}; } }
  // the ear of a mode; the second one is only fetched when it is asked for
  async hearing(m) {
    const { worklet, ear = 'ear' } = MODES[m]; if (worklet) await this.ac.audioWorklet.addModule(new URL(worklet, import.meta.url));
    const node = new AudioWorkletNode(this.ac, ear, { numberOfOutputs: 1 }); node.port.onmessage = ({ data }) => { if (!data.loud && node === this.ear) this.heard(data); }; node.connect(this.mute); return node;
  }
  // another way of listening, whatever is being heard: the sound goes on, its ear changes
  async setMode(m) {
    if (m === mode || !MODES[m]) return true; const was = this.ear; let next = null;
    if (this.ac) try { next = await this.hearing(m); } catch (e) { console.warn('mode', m, e); return false; }
    mode = m; names(m); keepMode(m); this.readSens();
    if (next) { this.ear = next; next.port.postMessage({ band: this.band, sens: this.sens }); if (this.node) this.node.connect(next); if (was) { was.port.postMessage({ stop: true }); was.disconnect(); if (this.node) this.node.disconnect(was); } }
    if (this.src === 'mime') { this.mimeT = this.heldAt = now(); this.last = 0; } else if (this.src !== 'midi') this.blank();
    if (this.src === 'demo') { const { held } = this; this.low = held; await this.open('demo'); this.low = false; if (held) this.hold(true); } this.say(); return true;
  }

  // ---- opening a source
  async context() {
    if (!this.ac) {
      this.ac = new AudioContext({ latencyHint: 'interactive' });
      await this.ac.audioWorklet.addModule(new URL('./ear-worklet.js', import.meta.url));
      this.mute = this.ac.createGain(); this.mute.gain.value = 0; this.mute.connect(this.ac.destination); // pulled, never heard
      this.ear = await this.hearing(mode).catch((e) => { if (mode === 'techno') throw e; mode = 'techno'; names(mode); this.readSens(); return this.hearing(mode); }); this.ear.port.postMessage({ band: this.band, sens: this.sens });
      this.out = this.ac.createGain(); this.out.gain.value = 0; this.out.connect(this.ac.destination);
      this.ac.onstatechange = () => this.say();
    }
    if (this.ac.state !== 'running') await Promise.race([this.ac.resume(), new Promise((r) => setTimeout(r, 400))]);
    return this.ac;
  }
  // ---- paused by hand. What the page plays itself, the demos and a file, stops where it is and starts again from there, and with it the clock of the ear.
  // An input, MIDI and a tab are somebody else's sound: they go on, and are listened to; hold() then says false
  get own() { return this.src === 'mime' || this.src === 'demo' || this.src === 'file'; }
  hold(on) {
    if (!this.own) return false; if (on === this.held) return true; this.held = on; clearTimeout(this.fade); const { ac, src, player } = this;
    if (src === 'mime') { if (on) this.heldAt = now(); else this.mimeT += now() - this.heldAt; }
    else if (on) { this.out.gain.setTargetAtTime(0, ac.currentTime, .012); this.fade = setTimeout(() => { if (src === 'file') player.pause(); ac.suspend(); }, 60); } // a sound cut short would click
    else { if (src === 'file') player.play().catch(() => {}); ac.resume(); this.out.gain.cancelScheduledValues(0); this.out.gain.setTargetAtTime(this.volume ?? .8, ac.currentTime, .012); }
    this.say(); return true;
  }
  loose() { this.held = false; clearTimeout(this.fade); } // another sound was chosen

  // the page may not make or hear a sound before it is touched
  get asleep() { return !!this.ac && this.sounds && !this.held && this.ac.state !== 'running'; }
  get sounds() { return this.src !== 'mime' && this.src !== 'midi'; }
  wake() { if (this.asleep) this.ac.resume(); }

  plug(node, src, label, stop) {
    this.loose(); if (src !== this.src) this.played.stop(); this.stopSrc(); this.late = this.tape = null; this.wire(node); this.src = src; this.label = label; this.error = '';
    this.out.gain.cancelScheduledValues(0); this.out.gain.value = this.low ? 0 : src === 'file' || src === 'demo' ? this.volume ?? .8 : this.monitor ? 1 : 0;
    this.stopSrc = () => { clearTimeout(this.check); stop(); this.node.disconnect(); this.node = null; this.stopSrc = () => {}; };
    this.ear.port.postMessage({ reset: true, band: this.band }); this.ear.port.postMessage({ band: this.band });
    this.blank(); this.keep(src, src === 'usb' ? { device: this.device } : src === 'mic' ? { mic: this.device } : {}); this.say();
  }
  blank() { this.queue = []; this.lv.fill(0); this.sure = 0; this.ref = null; this.bpmHeard = 0; this.tap = null; this.at0 = this.beat0 = 0; this.alive = false; }
  // what is opened again by itself the next time: an input or MIDI, not a tab nor a file
  keep(src, more = {}) { localStorage.setItem(KEEP, JSON.stringify({ ...this.kept(), ...more, src: MIC.includes(src) || src === 'midi' ? src : 'mime' })); }
  wire(node) { for (const o of [this.ear, this.out, this.tape]) if (o) node.connect(o); this.node = node; }
  kept() { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { return {}; } }

  async open(src, arg) {
    // the browser may be asking about MIDI for as long as nobody answers: another choice takes its place
    if (this.busy === 'midi') { this.played.stop(); await this.opening; } if (this.busy) return false; this.busy = src; this.error = ''; let done; this.opening = new Promise((r) => { done = r; });
    try { if (src === 'mime') this.close(); else { if (src !== 'midi') await this.context(); await this['open_' + src](arg); } return true; }
    catch (e) { if (this.held && this.sounds) this.ac?.suspend(); if (e.name === 'AbortError' && src === 'midi') return false; this.error = this.why(src, e); console.warn('son', src, e); this.say(); return false; }
    finally { this.busy = false; done(); }
  }
  // nothing is listened to any more
  silence(src) { this.loose(); this.stopSrc(); this.src = src; this.label = SOURCES[src].name; this.tap = null; this.queue = []; this.late = null; this.error = ''; this.ac?.suspend(); this.keep(src); }
  close() { this.played.stop(); this.silence('mime'); this.sure = 1; this.mimeT = now(); this.say(); }
  why(src, e) {
    if (src === 'midi') return !canMidi() ? 'Ce navigateur ne connaît pas le MIDI. Chrome, Edge et Firefox le font.' : ['NotAllowedError', 'SecurityError'].includes(e.name) ? 'Le navigateur bloque le MIDI. Autorise-le pour cette page (le petit cadenas à côté de l’adresse), puis réessaie.' : 'Le MIDI ne s’ouvre pas. Ferme les autres programmes qui s’en servent, puis réessaie.';
    if (src === 'mic') return e.name === 'NotAllowedError' ? 'Le navigateur bloque l’entrée audio. Autorise le micro pour cette page (le petit cadenas à côté de l’adresse), puis réessaie.' : 'Je ne trouve ni micro ni entrée audio. Branches-en un, puis réessaie.';
    if (src === 'usb') return e.name === 'NotAllowedError' ? 'Le navigateur bloque l’entrée audio. Autorise le micro pour cette page (le petit cadenas à côté de l’adresse), puis réessaie.' : 'Je ne trouve pas d’entrée audio. Branche le FM-1 en USB, allume-le, puis réessaie.';
    if (src === 'tab') return e.name === 'NoAudio' ? 'Cet onglet est partagé sans son. Recommence et coche « Partager aussi l’audio de l’onglet ».' : e.name === 'NotAllowedError' ? '' : 'Ce navigateur ne sait pas écouter un onglet. Chrome ou Edge sur ordinateur le font.';
    return 'Ce son ne s’ouvre pas : ' + (e.message || e.name || e);
  }

  // the FM-1's USB audio by its name; else what was chosen last time; else anything that calls itself USB
  open_usb(id) {
    return this.input('usb', id, this.kept().device, (list, label, asked, cur) => list.find((d) => FM1.test(d.label)) || (FM1.test(label) || asked === cur ? null : list.find((d) => USB.test(d.label) && d.deviceId !== 'default')));
  }
  // any other input: what was chosen last time, else the computer's own choice, unless that one is the FM-1
  open_mic(id) { return this.input('mic', id, this.kept().mic, (list, label) => (FM1.test(label) ? list.find((d) => !FM1.test(d.label) && d.deviceId !== 'default') : null)); }
  // id: the one chosen by hand; last: the one of last time; better(): the one to take instead of what the browser gave
  async input(src, id, last, better) {
    const md = navigator.mediaDevices; if (!md?.getUserMedia) throw new Error('no input');
    const ask = (d) => md.getUserMedia({ audio: { ...RAW, channelCount: { ideal: 2 }, ...(d ? { deviceId: { exact: d } } : {}) } });
    let st = null; const want = id || last;
    if (want) st = await ask(want).catch(() => null);
    st ??= await ask();
    this.devices = await this.inputs();
    const cur = st.getAudioTracks()[0].getSettings().deviceId, best = id ? null : better(this.devices, st.getAudioTracks()[0].label, want, cur);
    if (best && best.deviceId !== cur && !(want === cur && !FM1.test(best.label) && src === 'usb')) { const s2 = await ask(best.deviceId).catch(() => null); if (s2) { st.getTracks().forEach((t) => t.stop()); st = s2; } }
    const track = st.getAudioTracks()[0]; this.device = track.getSettings().deviceId || '';
    const label = (track.label || 'entrée audio').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i, '').replace(/^(Microphone|Micro|Line|Ligne)\s*\((.+)\)$/i, '$2');
    track.onended = () => { if (this.src === src) { this.lost = true; this.error = 'L’entrée audio s’est débranchée. Je la reprends dès qu’elle revient.'; this.say(); } };
    this.lost = false; this.plug(this.ac.createMediaStreamSource(st), src, label, () => st.getTracks().forEach((t) => { t.onended = null; t.stop(); })); this.watch(st);
    this.isFm1 = FM1.test(track.label);
  }
  async inputs() { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications'); }
  // what is played, told by MIDI: no sound at all is listened to
  async open_midi() {
    if (!canMidi()) throw new Error('no midi'); await this.played.start(true); this.silence('midi'); this.blank(); this.sure = 0; this.say();
  }
  // a controller beside another source: only its knobs and buttons
  async setController(on) { if (!on) { if (this.src !== 'midi') this.played.stop(); this.say(); return true; } if (this.played.open) return true; if (!canMidi()) throw new Error(this.why('midi', {})); try { await this.played.start(false); } catch (e) { if (e.name === 'AbortError') return false; throw new Error(this.why('midi', e)); } this.say(); return true; }
  get midiSays() {
    const { played: P } = this; if (this.src !== 'midi') return ''; const n = P.names;
    return P.refused ? 'Pour suivre le FM-1, le navigateur doit autoriser le contrôle complet du MIDI. Touche le petit cadenas à côté de l’adresse, puis reprends MIDI.' : P.mute && /TAWA/i.test(P.out.name) ? 'Le FM-1 ne répond pas. Un autre programme tient peut-être son MIDI : ferme-le, puis reprends MIDI.' : n.length ? '' : 'Aucun appareil MIDI. Branche-le : je le prends dès qu’il arrive.';
  }
  // the delay of the input, a few seconds after it is plugged then every minute. Too long, the input is taken again, which empties the
  // browser's queue; twice for nothing, the delay is the computer's own and is only told
  watch(st, tries = 0, wait = 3) {
    this.check = setTimeout(async () => {
      const { node } = this, late = measurable() ? await lag(st.getAudioTracks()[0], this.ear).catch(() => null) : null; if (this.node !== node) return;
      if (late !== null) { this.late = late; this.say(); } const again = late > LATE && tries < 2;
      if (again) { const next = this.ac.createMediaStreamSource(st); this.wire(next); node.disconnect(); }
      if (measurable()) this.watch(st, again ? tries + 1 : late > LATE ? tries : 0, again ? 3 : late === null ? 10 : 60);
    }, wait * 1000);
  }
  async plugged() {
    if (!MIC.includes(this.src)) return; const l = await this.inputs();
    if (!this.lost) { this.devices = l; this.say(); } else if (l.some((d) => d.deviceId === this.device || (this.src === 'usb' && FM1.test(d.label)))) this.open(this.src, this.device);
  }
  // opened again by itself when the page comes back, if the browser already said yes
  async again() {
    const { src } = this.kept(); if (src === 'midi') { if (await allowed(true) || await allowed()) await this.open(src); return; } if (!MIC.includes(src)) return;
    const p = await navigator.permissions?.query({ name: 'microphone' }).catch(() => null); if (p?.state === 'granted') await this.open(src);
  }
  async open_tab() {
    const st = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { ...RAW, suppressLocalAudioPlayback: false }, systemAudio: 'include', selfBrowserSurface: 'exclude' });
    st.getVideoTracks().forEach((t) => t.stop());
    if (!st.getAudioTracks().length) throw Object.assign(new Error('no audio'), { name: 'NoAudio' });
    const t = st.getAudioTracks()[0]; t.onended = () => { if (this.src === 'tab') this.close(); };
    this.plug(this.ac.createMediaStreamSource(new MediaStream([t])), 'tab', 'onglet partagé', () => { t.onended = null; t.stop(); });
  }
  async open_file(file) {
    const el = new Audio(URL.createObjectURL(file)); el.loop = true; await el.play();
    this.plug(this.ac.createMediaElementSource(el), 'file', file.name.replace(/\.[^.]+$/, ''), () => { el.pause(); URL.revokeObjectURL(el.src); }); this.player = el; this.file = file;
  }
  async open_demo() {
    const d = this.loop.demo(this.ac.sampleRate), b = this.ac.createBuffer(1, d.length, this.ac.sampleRate); b.copyToChannel(d, 0);
    const n = this.ac.createBufferSource(); n.buffer = b; n.loop = true; n.start(); this.plug(n, 'demo', SOURCES.demo.name, () => n.stop());
  }
  // the input played by this page too: whoever watches the shared tab hears it
  setMonitor(on) { this.monitor = on; if (this.out && (MIC.includes(this.src) || this.src === 'tab')) this.out.gain.setTargetAtTime(on ? 1 : 0, this.ac.currentTime, .02); this.say(); }
  setVolume(v) { this.volume = v; if (this.out && !this.held && (this.src === 'file' || this.src === 'demo')) this.out.gain.setTargetAtTime(v, this.ac.currentTime, .02); }
  setBand(a, b) { this.band = this.played.notes.band = [Math.min(a, b), Math.max(a, b)]; this.ear?.port.postMessage({ band: this.band }); }
  // how easily one sound is heard, 0 to 1, .5 to begin with
  setSens(k, v) { this.sens[k] = v; if (Math.abs(v - .5) < .005) delete this.sens[k]; localStorage.setItem(MODES[mode].sens, JSON.stringify(this.sens)); this.ear?.port.postMessage({ sens: this.sens }); }
  // a track of what is heard, for a film
  audioTrack() { if (!this.node || !this.sounds) return null; const d = this.tape = this.ac.createMediaStreamDestination(); this.node.connect(d); return d.stream.getAudioTracks()[0]; }

  // ---- what was heard
  heard(f) {
    this.lv.set(f.lv); if (f.sp) this.spectrum.set(f.sp); for (const e of f.ev) this.queue.push(e);
    this.sure = f.sure; if (f.sure > .3) this.bpmHeard = f.bpm; this.ref = { beat: f.beat, t: f.t, per: 60 / f.bpm }; this.alive = f.on; this.heardAt = f.t;
  }
  get time() { return this.src === 'mime' ? (this.held ? this.heldAt : now()) - this.mimeT : this.src === 'midi' ? now() : this.ac.currentTime; }
  // the tempo tapped by hand wins until the source changes or it is let go
  tapNow() { if (this.held) return; const t = this.time; this.taps = this.taps.filter((x) => t - x < 2.4); this.taps.push(t); const n = this.taps.length; if (n > 2) { const per = (t - this.taps[0]) / (n - 1); this.tap = { per, t, beat: Math.round(this.beatAt(t)) }; } this.say(); }
  untap() { this.tap = null; this.taps = []; this.say(); }
  beatAt(t) {
    if (this.tap) return this.tap.beat + (t - this.tap.t) / this.tap.per;
    if (this.src === 'mime') return t * this.loop.BPM / 60;
    if (this.ref && this.sure > .3) return this.ref.beat + (t + (this.late || 0) - this.ref.t) / this.ref.per;
    return t * (this.bpmHeard || 120) / 60;
  }
  get tempo() { return this.tap ? 60 / this.tap.per : this.src === 'mime' ? this.loop.BPM : this.sure > .3 ? this.bpmHeard : 0; }

  // how much of one sound there is now, 0 to 1
  now(k) { return this.pulse[k] ?? (k === 'beat' ? Math.exp(-(((this.beat || 0) % 1 + 1) % 1) * 5) : this.lv[LEVELS.indexOf(k)] || 0); }

  // once a picture: the hits since the last one, the levels, the beat (never going back)
  frame() {
    const t = this.time, dt = Math.min(.25, Math.max(0, t - this.last)); let hits;
    if (this.src === 'mime') { hits = []; this.loop.mime(Math.max(this.last, t - .25), t, hits); this.lv.set(this.loop.mimeLevels(t)); mimeSpectrum(t, this.lv, this.spectrum); this.alive = true; }
    else if (this.src === 'midi') { this.heard(this.played.frame(t)); hits = this.queue; this.queue = []; if (!this.alive) this.lv.fill(0); mimeSpectrum(t, this.lv, this.spectrum); }
    else { hits = this.queue; this.queue = []; if (this.heardAt && t - this.heardAt > .6) { this.alive = false; this.lv.fill(0); } }
    this.last = t; const b = this.beatAt(t); this.beat = b < this.beat && this.beat - b < .5 ? this.beat : b;
    const P = this.pulse; for (const h of hits) { if (h.kind in P) P[h.kind] = Math.max(P[h.kind], h.s); if (h.kind === 'drop') this.shift = Math.round(this.beat) % 4; }
    P.kick *= Math.exp(-dt * 9); P.clap *= Math.exp(-dt * 9); P.drop *= Math.exp(-dt);
    if (t - this.trailAt > 1 / 45) { this.trailAt = t; for (const k of HEARD) { const a = this.trail[k], v = this.now(k); a.copyWithin(0, 1); a[a.length - 1] = k in P && hits.some((h) => h.kind === k) ? -1 - v : v; } }
    return { t, dt, hits, lv: this.lv, kick: P.kick, beat: this.beat - this.shift, tempo: this.tempo || 120, alive: this.alive };
  }
}
