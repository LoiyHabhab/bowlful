// The card-writing form, used on the host's phone and on guests' own phones.
import * as R from './rules.js';
import { OCCASIONS } from './decks.js';
import { icon } from './art.js';
import { h, btn, link, show, qr, share, base, plural } from './ui.js';

export const occasion = id => OCCASIONS.find(o => o.id === id) ?? OCCASIONS[0];
// Half-written cards survive a reload, but not a closed tab.
export const draft = { get(id) { try { return JSON.parse(sessionStorage.getItem('draft.' + id)); } catch { return null; } }, set(id, v) { try { v ? sessionStorage.setItem('draft.' + id, JSON.stringify(v)) : sessionStorage.removeItem('draft.' + id); } catch { /* fine */ } } };
export function cardForm({ id, title, submit, done, occ, tonight, few }) {
  const old = draft.get(id), deck = R.deal(occ.prompts, 1)[0]; let at = 0;
  const nextIdea = () => deck[at++ % deck.length];
  const name = h('input', { id: 'nm', maxLength: R.MAX_NAME, autocomplete: 'off', placeholder: 'First name', value: old?.name ?? '', oninput: keep });
  const err = h('p', { class: 'error', role: 'alert' }), rows = h('div', { class: 'slots' });
  const row = (idea, value = '') => {
    const n = rows.children.length, lab = h('span', {}, idea);
    const input = h('input', { id: 'c' + n, maxLength: R.MAX_TEXT, autocomplete: 'off', enterkeyhint: 'next', value, oninput: () => { err.textContent = ''; keep(); },
      onkeydown: e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const nx = rows.children[n + 1]?.querySelector('input'); nx ? nx.focus() : f.requestSubmit(); } });
    rows.append(h('label', { class: 'slot', for: 'c' + n }, lab, input));
  };
  const inputs = () => [...rows.querySelectorAll('input')];
  function keep() { draft.set(id, { name: name.value, rows: [...rows.children].map(r => [r.querySelector('span').textContent, r.querySelector('input').value]) }); }
  if (old?.rows) old.rows.forEach(([a, b]) => row(a, b));
  else { if (tonight) row('Something that happened tonight'); while (rows.children.length < (few ? 1 : 4)) row(nextIdea()); }
  const more = link('Add another card', () => { row(nextIdea()); keep(); inputs().at(-1).focus(); more.hidden = rows.children.length >= R.MAX_PER_GUEST; }, 'plus');
  more.hidden = rows.children.length >= R.MAX_PER_GUEST;
  const f = h('form', { onsubmit: e => {
    e.preventDefault(); const texts = inputs().map(i => R.clean(i.value)).filter(Boolean);
    if (!texts.length) { err.textContent = 'Write at least one card.'; inputs()[0].focus(); return; }
    draft.set(id); done(R.clean(name.value, R.MAX_NAME), texts);
  } }, h('label', { for: 'nm' }, 'Your name', name),
  h('div', { class: 'row' }, h('b', {}, 'Your cards'), h('button', { type: 'button', class: 'mini plain', onclick: () => { for (const r of rows.children) if (!r.querySelector('input').value) r.querySelector('span').textContent = nextIdea(); keep(); } }, icon('again'), 'New ideas')),
  rows, more, err, h('button', { class: 'btn', type: 'submit' }, submit));
  return [h('h1', {}, title), h('p', { class: 'lead' }, 'Just write the answer: a name, a place, a few words. Pick things half the room would know.'), f];
}
/** Runs on the guest's own phone and never touches a game saved there. gid: which game the link was for. */
const MINE = 'bowlful.mine';
export function join(occId, gid = '') {
  try { const m = JSON.parse(localStorage.getItem(MINE)); if (m?.texts && m.gid === gid && Date.now() - m.t < 6 * 36e5) return joined(m, occId); } catch { /* nothing saved */ }
  write(occId, gid);
}
function write(occId, gid, id) {
  show('home', 'join', cardForm({ id: 'join' + gid, occ: occasion(occId), title: 'Add your cards', submit: 'Done, show my code', done(name, texts) {
    const m = { gid, id: id ?? Math.random().toString(36).slice(2, 10).padEnd(6, '0'), name, texts, t: Date.now() };
    try { localStorage.setItem(MINE, JSON.stringify(m)); } catch { /* fine */ } joined(m, occId);
  } }));
}
function joined({ gid, id, name, texts }, occId) {
  const url = base + '#c=' + R.packGuest(id, name || 'Guest', texts);
  show('home', 'joined', h('h1', {}, 'Now show this to the host'), h('p', { class: 'lead' }, 'They scan it and your cards drop in the bowl. After that you can put your phone away.'), qr(url, 'Your finished code'),
    h('p', { class: 'count' }, `${plural(texts.length, 'card')}${name ? ' from ' + name : ''}`),
    h('div', { class: 'stack' }, btn('Not in the room? Send it', () => share({ title: 'My Bowlful cards', url }, url), 'quiet', 'share'), link('Change my cards', () => { draft.set('join' + gid, { name, rows: texts.map((t, i) => ['Card ' + (i + 1), t]) }); write(occId, gid, id); })));
}
