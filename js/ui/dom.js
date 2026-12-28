// The small things every part of the interface is made of: elements, icons, menus, dialogs, short messages.
import { asIs, lang, tr } from '../lang.js';
export const $ = (s, el = document) => el.querySelector(s);
// how wide a scroll bar is here: what is in a list ends on the same edge with or without it
{ const b = document.createElement('div'); b.style.cssText = 'position:absolute;visibility:hidden;width:60px;height:60px;overflow:auto;scrollbar-width:thin;scrollbar-gutter:stable'; document.documentElement.append(b); document.documentElement.style.setProperty('--bar', b.offsetWidth - b.clientWidth + 'px'); b.remove(); }

// h('button#go.big', { onclick, 'aria-label': 'x' }, 'text', child). The texts are said in the language of the page, those in asIs() are left alone
const TOLD = ['title', 'aria-label', 'placeholder'];
export function h(tag, props, ...kids) {
  const [head, ...cls] = tag.split('.'), [name, id] = head.split('#');
  const el = document.createElement(name || 'div');
  if (id) el.id = id;
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.classList.add(...v.split(' ').filter(Boolean));
    else if (k === 'style') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k === 'value' || k === 'checked' || k === 'hidden' || k === 'disabled' || k === 'tabIndex') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v instanceof Text ? v.data : TOLD.includes(k) ? tr(v) : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false && x !== '').map((x) => tr(x)));
  return el;
}

const PATHS = {
  plus: 'M9 3v12M3 9h12', x: 'M4 4l10 10M14 4L4 14', down: 'M5 7l4 4 4-4', back: 'M11 4L6 9l5 5', check: 'M3.5 9.5l3.5 3.5 7.500-8',
  eye: 'M1.5 9S4 4.500 9 4.500 16.500 9 16.500 9 14 13.500 9 13.500 1.500 9 1.500 9zM9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4', noeye: 'M1.5 9S4 4.500 9 4.500 16.500 9 16.500 9 14 13.500 9 13.500 1.500 9 1.500 9zM3 15L15 3',
  undo: 'M7 4L3 8l4 4M3 8h7.500a4 4 0 0 1 0 8H8', redo: 'M11 4l4 4-4 4M15 8H7.500a4 4 0 0 0 0 8H10', play: 'M5 3.500v11l9.500-5.500z', pause: 'M5 3.500h2.500v11H5zM10.500 3.500H13v11h-2.500z',
  rec: 'M9 4.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9', stop: 'M4.500 4.500h9v9h-9z', usb: 'M9 16V3M6.500 5.500L9 3l2.500 2.500M9 12l-3.500-2V7.500M9 10l3.500-2V6', mic: 'M9 2.500a2 2 0 0 1 2 2v4a2 2 0 0 1-4 0v-4a2 2 0 0 1 2-2M4.500 8.500a4.500 4.500 0 0 0 9 0M9 13v2.500M6.500 15.500h5', keys: 'M2 5h14v8.500H2zM4.500 8h.01M7.500 8h.01M10.500 8h.01M13.500 8h.01M5.500 11h7',
  erase: 'M3 12l7.500-7.500 4 4L8.500 14.500H5.500zM7 8l4 4', crop: 'M5 2v11h11M2 5h11v11', fit: 'M3 6V3h3M12 3h3v3M15 12v3h-3M6 15H3v-3', mirror: 'M9 2.500v13M7 5L2.500 13.500H7zM11 5l4.500 8.500H11z', drop: 'M9 2.500S4.500 7.500 4.500 11a4.500 4.500 0 0 0 9 0C13.500 7.500 9 2.500 9 2.500z',
  image: 'M2.500 3.500h13v11h-13zM3 13l4-4 3.500 3.500 2-1.500 3 2.500', film: 'M2.500 4h13v10h-13zM6 4v10M12 4v10M2.500 7.500H6M2.500 10.500H6M12 7.500h3.500M12 10.500h3.500', camera: 'M2 5.500h9v7H2zM11 8l5-2.500v7L11 10', word: 'M3.500 5V3.500h11V5M9 3.500v11M7 14.500h4', pen: 'M3 15l1-4 8-8 3 3-8 8zM10.500 4.500l3 3',
  wave: 'M2 9q1.750-7 3.500 0t3.500 0 3.500 0 3.500 0', tab: 'M2 5.500h14v9H2zM2 5.500v-2.500h6v2.500', screen: 'M2 3.500h14v9H2zM6.500 15.500h5M9 12.500v3', loop: 'M4 11V8.500a3 3 0 0 1 3-3h7M11.500 3L14 5.500 11.500 8M14 7v2.500a3 3 0 0 1-3 3H4M6.500 15L4 12.500 6.500 10', folder: 'M2.500 14.500v-11h4.500l1.500 2h7v9z',
  grip: 'M6.500 4h.01M11.500 4h.01M6.500 9h.01M11.500 9h.01M6.500 14h.01M11.500 14h.01', lock: 'M4 8.500h10v6.500H4zM6 8.500V6a3 3 0 0 1 6 0v2.500', copy: 'M6.500 6.500V3H15v8.500h-3.500M3 6.500h8.500V15H3z',
  send: 'M9 11.500V3M6 5.500L9 2.500l3 3M5.500 8H3.500v7.500h11V8h-2',
  search: 'M8 3a5 5 0 1 0 0 10A5 5 0 0 0 8 3M11.500 11.500L15.500 15.500', full: 'M3 7V3h4M11 3h4v4M15 11v4h-4M7 15H3v-4', dots: 'M4 9h.01M9 9h.01M14 9h.01', layers: 'M9 3l6.500 3.500L9 10 2.500 6.500zM3.500 10L9 13l5.500-3M3.500 12.500L9 15.500l5.500-3', sound: 'M3 11V7M6 13V5M9 15.500v-13M12 12.500v-7M15 10.500v-3', knobs: 'M3 5h7M13 5h2M3 9h2M8 9h7M3 13h6M12 13h3M11.500 3.500v3M6.500 7.500v3M10.500 11.500v3', all: 'M2.500 2.500h9v9h-9zM6.500 14v1.500h9v-9H14',
};
export function icon(name, size = 18, solid = false) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ width: size, height: size, viewBox: '0 0 18 18', fill: solid ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': name === 'dots' || name === 'grip' ? 2.4 : 1.3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  s.innerHTML = `<path d="${PATHS[name]}"/>`; return s;
}
// the little bars that say: this follows the sound
export function bars() { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 12 12'); s.setAttribute('width', 12); s.setAttribute('height', 12); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<path d="M1.500 8v4M4.500 2v10M7.500 6v6M10.500 9v3" stroke="currentColor" stroke-width="1.6"/>'; return s; }

export const button = (text, onclick, { icon: i, cls = '', label, hint, solid, ...more } = {}) => h('button.b', { type: 'button', class: cls, onclick, 'aria-label': label, title: hint || label, ...more }, i && icon(i, 18, solid), text);
export const iconButton = (i, label, onclick, { cls = '', solid, ...more } = {}) => h('button.ib', { type: 'button', class: cls, onclick, 'aria-label': label, title: label, ...more }, icon(i, 18, solid));

// a row of choices, one of them on
export function segments(options, value, onpick, { cols, label } = {}) {
  const el = h('.seg', { role: 'radiogroup', 'aria-label': label, style: { gridTemplateColumns: cols ? `repeat(${cols}, minmax(0, 1fr))` : `repeat(${options.length}, auto)` } }); // without a number of columns, as much air on each side of every word
  const n = options.length, rest = cols ? n % cols : 0, whole = (i) => (rest && n > cols && i === n - 1 ? { gridColumn: `${rest} / -1` } : null); // the last one fills its line
  const draw = (v) => el.replaceChildren(...options.map(([k, name], i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), style: whole(i), onclick: () => { draw(k); onpick(k); } }, name)));
  draw(value); return el;
}
export function toggle(name, value, onpick, help) {
  const input = h('input', { type: 'checkbox', checked: value, onchange: () => onpick(input.checked) });
  return h('label.sw', { title: help }, h('span', null, name), input, h('i'));
}

// ---- menus: a list by the thing that opened it
let open = null;
export function closeMenu() { open?.close(); }
export function menu(anchor, items, { width, onclose } = {}) {
  closeMenu();
  const el = h('.menu', { class: items.some((it) => it?.icon) ? 'pics' : '', role: 'menu', tabIndex: -1, style: width ? { width: width + 'px' } : {} });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { el.append(h('hr')); continue; }
    if (it.title) { el.append(h('p', null, it.title)); continue; }
    if (it.el) { el.append(it.el); continue; }
    el.append(h('button', { type: 'button', role: it.on === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': it.on === undefined ? undefined : String(!!it.on), class: (it.on ? 'on ' : '') + (it.cls || ''), disabled: it.disabled, onclick: () => { if (!it.stay) close(); it.do?.(); } }, it.icon && icon(it.icon, 18), h('span', { style: it.font ? { fontFamily: `"${it.font}"` } : {} }, it.text), it.hint && h(/^(Ctrl|Suppr)/.test(it.hint) ? 'kbd' : 'small', null, it.hint)));
  }
  const host = anchor.closest?.('dialog[open]') || document.body; host.append(el);
  const a = anchor.getBoundingClientRect(), b = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, below = H - a.bottom - 12, above = a.top - 12;
  el.style.maxHeight = Math.max(140, Math.min(460, Math.max(below, above))) + 'px';
  const hgt = Math.min(b.height, 460, Math.max(below, above)); el.style.left = Math.max(8, Math.min(W - b.width - 8, a.right - b.width > 8 && a.left + b.width > W - 8 ? a.right - b.width : a.left)) + 'px'; el.style.top = (below >= hgt || below >= above ? a.bottom + 4 : a.top - hgt - 4) + 'px';
  const list = () => [...el.querySelectorAll('button:not(:disabled)')], was = document.activeElement;
  const away = (e) => { if (!el.contains(e.target) && !anchor.contains?.(e.target)) close(); };
  const keys = (e) => {
    const l = list(), i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') { close(); was?.focus?.(); } else if (e.key === 'ArrowDown') l[(i + 1) % l.length]?.focus(); else if (e.key === 'ArrowUp') l[(i - 1 + l.length) % l.length]?.focus(); else if (e.key === 'Tab') close(); else return;
    e.preventDefault(); e.stopPropagation();
  };
  function close() { if (open !== me) return; open = null; removeEventListener('pointerdown', away, true); el.remove(); anchor.setAttribute?.('aria-expanded', 'false'); onclose?.(); }
  const me = open = { close, el }; el.addEventListener('keydown', keys); setTimeout(() => addEventListener('pointerdown', away, true)); anchor.setAttribute?.('aria-expanded', 'true');
  (el.querySelector('.on') || list()[0])?.focus({ preventScroll: false }); return me;
}
// a setting that is one choice in a list
export function select(name, options, value, onpick, { fonts, extra } = {}) {
  const say = h('span.v', null, options.find(([k]) => k === value)?.[1] ?? value);
  const b = h('button.sel', { type: 'button', 'aria-haspopup': 'menu', 'aria-label': asIs(`${tr(name)} : ${say.textContent}`) }, h('span.n', null, name), say, icon('down', 14));
  b.onclick = () => (b.getAttribute('aria-expanded') === 'true' ? closeMenu() : menu(b, [...options.map(([k, text, hint]) => ({ text, hint, on: k === value, font: fonts ? k : null, do: () => { value = k; say.textContent = tr(text); onpick(k); } })), ...(extra ? ['-', ...extra] : [])], { width: Math.max(180, b.offsetWidth) }));
  return b;
}

// ---- dialogs
export function dialog(title, body, { cls = '', head, onclose } = {}) {
  const d = h('dialog', { class: cls, 'aria-label': title, tabIndex: -1 }), close = () => d.close();
  d.append(h('header', null, h('h1', null, title), head, iconButton('x', 'Fermer', close)), h('.body', null, body)); document.body.append(d);
  d.addEventListener('close', () => { closeMenu(); d.remove(); onclose?.(); }); d.addEventListener('pointerdown', (e) => { if (e.target === d) close(); });
  d.showModal(); d.focus(); return d;
}
export const ask = (title, text, yes, act, { danger } = {}) => { const d = dialog(title, h('', null, h('p', null, text), h('.row.end', null, button('annuler', () => d.close()), button(yes, () => { d.close(); act(); }, { cls: danger ? 'red' : 'line' }))), { cls: 'small' }); };
export function prompt(title, value, yes, act, { max = 60 } = {}) {
  const i = h('input.t', { type: 'text', value, maxlength: max, 'aria-label': title });
  const d = dialog(title, h('form', { onsubmit: (e) => { e.preventDefault(); const v = i.value.trim(); d.close(); if (v) act(v); } }, i, h('.row.end', null, button('annuler', () => d.close()), h('button.b.red', { type: 'submit' }, yes))), { cls: 'small' }); i.select();
}

// ---- short messages, at the bottom
export function toast(text, { act, name, time = 4200, cls = '' } = {}) {
  let box = $('#toasts'); if (!box) document.body.append(box = h('#toasts', { role: 'status' }));
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (box.parentNode !== host) host.append(box);
  const el = h('.toast', { class: cls }, h('span', null, text), act && h('button', { type: 'button', onclick: () => { act(); gone(); } }, name)); const gone = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
  while (box.children.length > 2) box.firstChild.remove(); box.append(el); setTimeout(gone, time);
}

// numbers as they are read: 1,2 s   64 %   −4°, or 1.2 s   64%
const POINT = lang === 'en' ? '.' : ',', CENT = lang === 'en' ? '%' : ' %';
export const say = (v, u) => {
  const c = (x, n) => (Object.is(+x.toFixed(n), -0) ? 0 : x).toFixed(n).replace('.', POINT).replace('-', '−');
  if (u === '%') return c(v * 100, 0) + CENT; if (u === 'px') return c(v, Math.abs(v) < 10 && v % 1 ? 1 : 0) + ' px'; if (u === '°') return c(v, 0) + '°'; if (u === '°360') return c(v * 360, 0) + '°'; if (u === 's') return c(v, v < 1 ? 2 : 1) + ' s'; if (u === 'x') return c(v, 2); if (u === 'x3') return c(v, 3); if (u === 'ms') return v < 1000 ? c(v, 0) + ' ms' : c(v / 1000, 1) + ' s'; return c(v, 0);
};
export const read = (s, u) => { const v = parseFloat(String(s).replace(',', '.').replace('−', '-')); return Number.isFinite(v) ? (u === '%' ? v / 100 : u === '°360' ? v / 360 : v) : null; };
