import * as R from './rules.js';
import { DECKS } from './decks.js';
import { setMuted } from './sound.js';

const KEY = 'bowlful.v2';
export const blank = () => ({
  screen: 'home', occasion: 'friends', people: [], teams: [{ name: 'Team 1', players: [] }, { name: 'Team 2', players: [] }], coop: false,
  cards: [], guests: [], topUp: 0, decks: ['everyday'], used: [], saved: [], secs: 60, game: null, clock: null, lastReview: null, night: null, counted: false,
  crews: [], crewId: null, bests: {}, newBest: false, muted: false, log: [],
});
export let S = blank();
try {
  const raw = JSON.parse(localStorage.getItem(KEY));
  if (raw) S = { ...S, ...raw };
  else { const old = JSON.parse(localStorage.getItem('bowlful.v1')); if (old) S = { ...S, log: old.log ?? [], saved: old.saved ?? [] }; }
} catch { /* first visit or blocked storage */ }
setMuted(S.muted);
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: play on, no resume */ } };
export const reset = () => { S = blank(); save(); };
export const log = (e, d) => { S.log = [...S.log, { t: Date.now(), e, d }].slice(-400); };
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');

let render = () => {};
export const onRender = f => { render = f; };
export const redraw = () => render();
export const go = (screen, patch = {}) => { Object.assign(S, patch, { screen }); save(); render(); };
export const setGame = g => { S.game = g; save(); render(); };

export const same = (a, b) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
export const crew = () => S.crews.find(c => c.id === S.crewId);
export const bowlCount = () => S.cards.length + S.topUp;
export function addPerson(raw) {
  const name = R.clean(raw, R.MAX_NAME);
  if (!name || S.people.some(p => same(p, name)) || S.people.length >= 24) return false;
  S.people = [...S.people, name]; return true;
}
/** Everyone is on exactly one team; newcomers join the smallest. */
export function seatPeople() {
  const teams = S.teams.map(t => ({ ...t, players: t.players.filter(p => S.people.includes(p)) }));
  for (const p of S.people) if (!teams.some(t => t.players.includes(p))) teams.reduce((a, b) => (b.players.length < a.players.length ? b : a)).players.push(p);
  S.teams = teams;
}
export function acceptGuest(raw) {
  const g = R.unpackGuest(raw);
  if (!g) return { bad: true };
  if (S.guests.includes(g.id)) return { dup: true, g };
  const r = R.addCards(S.cards, g.cards, g.name); S.cards = r.cards; S.guests = [...S.guests, g.id];
  if (g.name !== 'Guest') addPerson(g.name);
  log('scan', r.added); save(); return { g, added: r.added };
}
/** Ready-made cards from the chosen decks, avoiding ones this phone has already played. */
function readyMade(n) {
  const own = new Set(S.cards.map(c => c.text.toLocaleLowerCase()));
  const all = DECKS.filter(d => S.decks.includes(d.id)).flatMap(d => d.cards).filter(t => !own.has(t.toLocaleLowerCase()));
  let pool = all.filter(t => !S.used.includes(t));
  if (pool.length < n) { S.used = S.used.filter(t => !all.includes(t)); pool = all; }
  const out = R.deal(pool, 1)[0].slice(0, n); S.used = [...S.used, ...out]; return out;
}
export function startGame(sameCards) {
  const cards = sameCards ?? R.addCards(S.cards, readyMade(S.topUp)).cards;
  const teams = S.coop ? [{ name: 'Everyone', players: S.people }] : S.teams.map((t, i) => ({ ...t, name: R.clean(t.name, R.MAX_NAME) || 'Team ' + (i + 1) }));
  if (!S.coop) S.teams = teams;
  log('start', { cards: cards.length, own: S.cards.length, teams: teams.length, people: S.people.length });
  go('game', { game: R.newGame({ cards, teams, secs: S.secs }), clock: null, night: null, counted: false, lastReview: null });
}
export function quickGame() {
  Object.assign(S, { cards: [], guests: [], topUp: 24, decks: ['everyday', 'awkward'], people: [], crewId: null, coop: false, secs: 60, teams: blank().teams });
  startGame();
}
/** Called once when a game first ends; a bonus round afterwards does not count as another game. */
export function finishGame(g) {
  if (S.counted) return; S.counted = true;
  log('finish', { scores: g.teams.map(R.total), turns: g.turns });
  const mine = S.cards.map(c => c.text); S.saved = mine;
  if (R.isCoop(g) && g.secs) { const pace = R.results(g).pace, b = S.bests[g.secs]; S.newBest = b > 0 && pace > b; if (!(b >= pace)) S.bests = { ...S.bests, [g.secs]: pace }; } // only compare games with the same clock
  const c = crew(); if (c) recordGame(c, g);
}
function recordGame(c, g) {
  c.games++; c.people = S.people; c.occasion = S.occasion; c.last = Date.now();
  c.cards = [...new Set([...S.cards.map(x => x.text), ...c.cards])].slice(0, 200);
  const r = R.results(g); if (!R.isCoop(g) && r.winners.length === 1) for (const p of r.winners[0].players) c.wins[p] = (c.wins[p] ?? 0) + 1;
}
export function saveCrew(name, g) {
  const c = { id: newId(), name, occasion: S.occasion, people: [], cards: [], games: 0, wins: {}, last: 0 };
  recordGame(c, g); S.crews = [c, ...S.crews].slice(0, 12); S.crewId = c.id; save();
}
export const leader = c => { const w = Object.entries(c.wins).sort((a, b) => b[1] - a[1]); return w.length && (w.length === 1 || w[0][1] > w[1][1]) ? { name: w[0][0], n: w[0][1] } : null; };
