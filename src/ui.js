import qrcode from 'qrcode-generator';
import { icon } from './art.js';

export const $app = document.getElementById('app');
export const hosted = /^https?:$/.test(location.protocol);
export const base = location.href.split('#')[0];
/** iPhones and iPads: no vibration, Web Audio obeys the silent switch, and Safari clears storage after a week unused. */
export const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Tiny DOM helper. Text is always set as text, never as HTML. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v; else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false)); return el;
}
export const btn = (label, onclick, cls = '', ic) => h('button', { type: 'button', class: 'btn ' + cls, onclick }, ic && icon(ic), h('span', {}, label));
export const link = (label, onclick, ic) => h('button', { type: 'button', class: 'link', onclick }, ic && icon(ic), label);
export const pick = (label, on, onclick, extra, id) => h('button', { type: 'button', id, class: 'chip-btn', 'aria-pressed': String(on), onclick }, extra, h('span', {}, label));

let cleanup = null;
export const onLeave = f => { cleanup = f; };
let lastView = '', arriving;
/** view: a name for the screen. Redrawing the same view keeps scroll and focus where they were. */
export function show(theme, view, ...kids) {
  cleanup?.(); cleanup = null;
  const same = view && view === lastView, y = scrollY, id = same && document.activeElement?.id, had = $app.contains(document.activeElement); lastView = view;
  document.body.dataset.theme = theme; document.body.dataset.view = view || '';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg').trim());
  $app.classList.toggle('still', !!same);
  $app.replaceChildren(...kids.flat(9).filter(Boolean));
  if (same) { scrollTo(0, y); if (same && had) { const el = id && document.getElementById(id), to = el ?? $app.querySelector('h1'); if (to) { if (!el) to.tabIndex = -1; to.focus({ preventScroll: true }); } } return; }
  // A double tap must not press the main button of the screen that just arrived.
  document.body.classList.add('fresh'); clearTimeout(arriving); arriving = setTimeout(() => document.body.classList.remove('fresh'), 400);
  scrollTo(0, 0); const head = $app.querySelector('h1'); if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
}
export function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2600);
}
export function qr(text, label) {
  const q = qrcode(0, text.length > 300 ? 'L' : 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), px = Math.max(4, Math.floor(900 / (n + 8))), c = h('canvas', { width: (n + 8) * px, height: (n + 8) * px, class: 'qr' });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * px, (r + 4) * px, px, px);
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); return c;
}
export const share = async (data, copy) => {
  try { if (navigator.share) return await navigator.share(data); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(copy); toast('Copied'); } catch { toast('Could not copy. Select it by hand.'); }
};
let lock;
export const wake = async () => { sleep(); try { lock = await navigator.wakeLock?.request('screen'); } catch { /* unsupported */ } };
export const sleep = () => { lock?.release?.().catch?.(() => {}); lock = null; };
