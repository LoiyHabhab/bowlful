// The card-writing form, used on the host's phone and on guests' own phones.
import * as R from './rules.js';
import { OCCASIONS } from './decks.js';
import { bowl, icon } from './art.js';
import { h, btn, link, show, qr, share, base, plural } from './ui.js';

export const occasion = id => OCCASIONS.find(o => o.id === id) ?? OCCASIONS[0];
const draft = {};
export function cardForm({ id, title, submit, done, occ, tonight }) {
  const deck = R.deal(occ.prompts, 1)[0]; let at = 0;
  const nextIdea = () => deck[at++ % deck.length];
  const name = h('input', { id: 'nm', maxLength: R.MAX_NAME, autocomplete: 'off', placeholder: 'First name', value: draft[id]?.name ?? '', oninput: keep });
  const err = h('p', { class: 'error', role: 'alert' }), rows = h('div', { class: 'slots' });
  const row = (idea, value = '') => {
    const n = rows.children.length, lab = h('span', {}, idea);
    const input = h('input', { id: 'c' + n, maxLength: R.MAX_TEXT, autocomplete: 'off', enterkeyhint: 'next', value, oninput: () => { err.textContent = ''; keep(); },
      onkeydown: e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const nx = rows.children[n + 1]?.querySelector('input'); nx ? nx.focus() : f.requestSubmit(); } });
    rows.append(h('label', { class: 'slot', for: 'c' + n }, lab, input));
  };
  const inputs = () => [...rows.querySelectorAll('input')];
  function keep() { draft[id] = { name: name.value, rows: [...rows.children].map(r => [r.querySelector('span').textContent, r.querySelector('input').value]) }; }
  if (draft[id]?.rows) draft[id].rows.forEach(([a, b]) => row(a, b));
  else { if (tonight) row('Something that happened tonight'); while (rows.children.length < 4) row(nextIdea()); }
  const more = link('Add another card', () => { row(nextIdea()); keep(); inputs().at(-1).focus(); more.hidden = rows.children.length >= R.MAX_PER_GUEST; }, 'plus');
  const f = h('form', { onsubmit: e => {
    e.preventDefault(); const texts = inputs().map(i => R.clean(i.value)).filter(Boolean);
    if (!texts.length) { err.textContent = 'Write at least one card.'; inputs()[0].focus(); return; }
    delete draft[id]; done(R.clean(name.value, R.MAX_NAME), texts);
  } }, h('label', { for: 'nm' }, 'Your name', name),
  h('div', { class: 'row' }, h('b', {}, 'Your cards'), h('button', { type: 'button', class: 'mini plain', onclick: () => { for (const r of rows.children) if (!r.querySelector('input').value) r.querySelector('span').textContent = nextIdea(); keep(); } }, icon('again'), 'New ideas')),
  rows, more, err, h('button', { class: 'btn', type: 'submit' }, submit));
  return [h('h1', {}, title), h('p', { class: 'lead' }, 'Just write the answer: a name, a place, a few words. Pick things half the room would know.'), f];
}
/** Runs on the guest's own phone and never touches a game saved there. */
const MINE = 'bowlful.mine';
export function join(occId) {
  try { const m = JSON.parse(localStorage.getItem(MINE)); if (m && Date.now() - m.t < 36e5) return joined(m, occId); } catch { /* nothing saved */ }
  write(occId);
}
function write(occId) {
  show('home', 'join', cardForm({ id: 'join', occ: occasion(occId), title: 'Add your cards', submit: 'Done, show my code', done(name, texts) {
    const url = base + '#c=' + R.packGuest(Math.random().toString(36).slice(2, 10).padEnd(6, '0'), name || 'Guest', texts);
    const m = { url, name, n: texts.length, t: Date.now() }; try { localStorage.setItem(MINE, JSON.stringify(m)); } catch { /* fine */ }
    joined(m, occId);
  } }));
}
function joined({ url, name, n }, occId) {
  show('home', 'joined', h('h1', {}, 'Now show this to the host'), h('p', { class: 'lead' }, 'They scan it and your cards drop in the bowl. After that you can put your phone away.'), qr(url, 'Your finished code'),
      h('p', { class: 'count' }, `${plural(n, 'card')}${name ? ' from ' + name : ''}`),
      h('div', { class: 'stack' }, btn('Not in the room? Send it', () => share({ title: 'My Bowlful cards', url }, url), 'quiet', 'share'), link('Write a new set of cards', () => { try { localStorage.removeItem(MINE); } catch { /* fine */ } write(occId); })));
}
export const smile = n => bowl(n, 'happy', 'drop');
