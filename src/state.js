import * as R from './rules.js';
import { DECKS, STARRING } from './decks.js';
import { setMuted } from './sound.js';

const KEY = 'bowlful.v2';
export const blank = () => ({
  screen: 'home', occasion: 'friends', people: [], teams: [{ name: 'Team 1', players: [] }, { name: 'Team 2', players: [] }], coop: false,
  gameId: '', cards: [], guests: [], topUp: 0, decks: ['everyday'], used: [], saved: [], loose: [], secs: 60, game: null, clock: null, lastReview: null, night: null, counted: null,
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

// Another tab on this phone changed the game: take its copy instead of overwriting it later.
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { S = { ...blank(), ...JSON.parse(e.newValue) }; setMuted(S.muted); synced(); if (!location.hash) render(); } catch { /* keep ours */ } });
let render = () => {}, synced = () => {};
export const onSync = f => { synced = f; };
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
  if (S.game?.phase === 'over') Object.assign(S, freshGame()); // these are for the next game
  const known = S.guests.includes(g.id), mine = S.cards.filter(c => c.from === g.id), others = S.cards.filter(c => c.from !== g.id);
  const r = R.addCards(known ? others : S.cards, g.cards, g.name, g.id);
  if (known && r.added === mine.length && r.cards.every(c => S.cards.some(x => x.text === c.text && x.by === c.by))) return { dup: true, g };
  S.cards = r.cards; if (!known) S.guests = [...S.guests, g.id];
  const old = known && mine[0]?.by; // a corrected name replaces the old one instead of adding a ghost player
  if (old && old !== g.name && g.name !== 'Guest' && !others.some(c => same(c.by, old)) && !S.people.some(p => same(p, g.name) && !same(p, old))) {
    const swap = p => (same(p, old) ? g.name : p); S.people = S.people.map(swap); S.teams = S.teams.map(t => ({ ...t, players: t.players.map(swap) }));
  }
  if (g.name !== 'Guest') addPerson(g.name);
  if (!known) log('scan', r.added); save(); return { g, added: r.added, changed: known };
}
/** Ready-made cards from the chosen decks, avoiding ones this phone has already played. */
function readyMade(n) {
  const own = new Set(S.cards.map(c => c.text.toLocaleLowerCase()));
  const all = DECKS.filter(d => S.decks.includes(d.id)).flatMap(d => d.cards).filter(t => !own.has(t.toLocaleLowerCase()));
  const stars = S.people.length > 1 ? R.deal(S.people, 1)[0].slice(0, Math.min(6, Math.floor(n / 3))) : [], acts = R.deal(STARRING, 1)[0];
  const named = stars.map((p, i) => `${p} ${acts[i]}`).filter(t => [...t].length <= R.MAX_TEXT && !own.has(t.toLocaleLowerCase())); n -= named.length;
  const mix = a => R.deal(a, 1)[0], unseen = all.filter(t => !S.used.includes(t)), out = mix(unseen).slice(0, n);
  if (out.length < n) { S.used = S.used.filter(t => !all.includes(t)); out.push(...mix(all.filter(t => !out.includes(t))).slice(0, n - out.length)); }
  S.used = [...S.used, ...out]; return [...named, ...out];
}
export function startGame(sameCards) {
  const cards = sameCards ?? R.addCards(S.cards, readyMade(S.topUp)).cards;
  const teams = S.coop ? [{ name: 'Everyone', players: S.people }] : S.teams.map((t, i) => ({ ...t, name: R.clean(t.name, R.MAX_NAME) || 'Team ' + (i + 1) }));
  if (!S.coop) S.teams = teams;
  log('start', { cards: cards.length, own: S.cards.length, teams: teams.length, people: S.people.length });
  go('game', { game: R.newGame({ cards, teams, secs: S.secs }), clock: null, night: null, counted: null, lastReview: null });
}
export function quickGame() {
  S.crewId = null; Object.assign(S, freshGame(), { topUp: 24, decks: ['everyday', 'awkward'], people: [], secs: 60, teams: blank().teams });
  S.quick = true; startGame();
}
/** Game two: a handful of the old cards plus one new one from everybody. */
export function oneEach(g) { const kept = R.deal(g.cards, 1)[0].slice(0, 16); go('pass', { ...freshGame(), cards: kept.map(({ from, ...c }) => c), oneEach: true, coop: S.coop }); }
const written = () => S.cards.filter(c => c.by).map(c => c.text);
const champs = g => { const r = R.results(g); return !R.isCoop(g) && r.winners.length === 1 ? r.winners[0].players : []; };
/** Runs when a game ends, and again after each bonus round, which updates the winner but is not another game. */
export function finishGame(g) {
  const before = S.counted, c = crew(); S.counted = champs(g);
  if (Array.isArray(before)) { if (c) { for (const p of before) if (--c.wins[p] <= 0) delete c.wins[p]; for (const p of S.counted) c.wins[p] = (c.wins[p] ?? 0) + 1; } return; }
  log('finish', { scores: g.teams.map(R.total), turns: g.turns });
  if (R.isCoop(g) && g.secs) { const pace = R.results(g).pace, b = S.bests[g.secs]; S.newBest = b > 0 && pace > b; if (!(b >= pace)) S.bests = { ...S.bests, [g.secs]: pace }; } // only compare games with the same clock
  if (c) recordGame(c, g); else if (written().length) S.loose = written();
}
function recordGame(c, g) {
  c.games++; c.people = S.people; c.occasion = S.occasion; c.last = Date.now();
  c.cards = [...new Set([...written(), ...c.cards])].slice(0, 200);
  for (const p of champs(g)) c.wins[p] = (c.wins[p] ?? 0) + 1;
}
export const MAX_CREWS = 40;
export function saveCrew(name, g) {
  const c = { id: newId(), name, occasion: S.occasion, people: [], cards: [], games: 0, wins: {}, last: 0 };
  recordGame(c, g); S.crews = [c, ...S.crews]; S.crewId = c.id; S.loose = []; save();
}
export const leader = c => { const w = Object.entries(c.wins).sort((a, b) => b[1] - a[1]); return w.length && (w.length === 1 || w[0][1] > w[1][1]) ? { name: w[0][0], n: w[0][1] } : null; };
export const decksFor = occ => ({ kids: ['kids'], newyear: ['newyear', 'everyday'], work: ['work', 'everyday'] })[occ] ?? ['everyday'];
/** Everything that starts empty for a new game. Old cards offered are the group's own, or those of the last ungrouped game. */
export const freshGame = () => ({ gameId: newId(), cards: [], guests: [], topUp: 0, game: null, night: null, counted: null, lastReview: null, mixOpen: false, peekOpen: false, quick: false, oneEach: false, coop: false, kidsAsked: false, nightAll: false, saved: crew()?.cards ?? S.loose });
