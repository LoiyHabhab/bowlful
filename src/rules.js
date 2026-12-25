// Pure game rules: no DOM, no storage. Reusable by the native app later.
export const ROUNDS = [
  { name: 'Describe it', rule: 'Say anything except the words on the card.' },
  { name: 'One word', rule: 'One single word per card. Choose it well.' },
  { name: 'Act it out', rule: 'No talking and no sounds. Just act.' },
];
export const MIN_CARDS = 6, MAX_TEXT = 40, MAX_NAME = 20, MAX_PER_GUEST = 8;

export const clean = (s, max = MAX_TEXT) =>
  [...String(s ?? '').replace(/\p{Cc}|(?!\u200d)\p{Cf}/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
const key = s => s.toLocaleLowerCase();

/** Merge new card texts into a list; blank and duplicate cards are dropped. */
export function addCards(cards, texts, by = '') {
  const seen = new Set(cards.map(c => key(c.text)));
  const out = [...cards];
  let next = cards.reduce((m, c) => Math.max(m, c.id + 1), 0), added = 0;
  for (const t of texts) {
    const text = clean(t);
    if (!text || seen.has(key(text))) continue;
    seen.add(key(text)); out.push({ id: next++, text, by: clean(by, MAX_NAME) }); added++;
  }
  return { cards: out, added };
}

export function newGame({ cards, teams, secs }) {
  if (cards.length < MIN_CARDS) throw new Error('Not enough cards');
  if (teams.length < 2) throw new Error('Need two teams');
  return {
    cards, secs, round: 0, team: 0, phase: 'round',
    teams: teams.map(name => ({ name, rounds: [0, 0, 0] })),
    bowl: cards.map(c => c.id), turn: null,
    stats: Object.fromEntries(cards.map(c => [c.id, { ms: 0, skips: 0 }])),
    fastest: null, bestTurn: null,
  };
}
export const total = t => t.rounds.reduce((a, b) => a + b, 0);
export const cardOf = (g, id) => g.cards.find(c => c.id === id);

/** Unguessed, unskipped cards come first; skipped ones only return once those run out. */
function draw(g, turn, rnd, avoid) {
  const got = new Set(turn.got.map(x => x.id));
  const left = g.bowl.filter(id => !got.has(id));
  const fresh = left.filter(id => !turn.skipped.includes(id));
  let pool = fresh.length ? fresh : left;
  if (pool.length > 1) pool = pool.filter(id => id !== avoid);
  return pool.length ? pool[Math.floor(rnd() * pool.length)] : null;
}
export const begin = g => ({ ...g, phase: 'ready' });

export function startTurn(g, rnd = Math.random) {
  const turn = { got: [], skipped: [], spent: [], current: null, history: [] };
  turn.current = draw(g, turn, rnd);
  return { ...g, phase: 'turn', turn };
}
/** ms = time this card was on screen. */
export function answer(g, kind, ms, rnd = Math.random) {
  const t = g.turn;
  if (g.phase !== 'turn' || t.current == null) return g;
  const { history, ...snap } = t;
  const turn = {
    ...t, history: [...history, snap],
    got: kind === 'got' ? [...t.got, { id: t.current, ms }] : t.got,
    skipped: kind === 'skip' && !t.skipped.includes(t.current) ? [...t.skipped, t.current] : t.skipped,
    spent: [...t.spent, { id: t.current, ms, skip: kind === 'skip' }],
  };
  turn.current = draw(g, turn, rnd, t.current);
  return turn.current == null ? endTurn({ ...g, turn }) : { ...g, turn };
}
export function undo(g) {
  const h = g.turn?.history;
  if (g.phase !== 'turn' || !h?.length) return g;
  return { ...g, turn: { ...h[h.length - 1], history: h.slice(0, -1) } };
}
/** Time is up, or the bowl is empty. Every card seen can be corrected in review. */
export function endTurn(g, ms = 0) {
  const t = g.turn;
  const spent = t.current == null ? t.spent : [...t.spent, { id: t.current, ms, skip: false }];
  const ids = [...new Set(spent.map(s => s.id))];
  const got = new Set(t.got.map(x => x.id));
  return { ...g, phase: 'review', turn: { ...t, spent, review: ids.map(id => ({ id, got: got.has(id) })) } };
}
export const toggle = (g, id) => ({
  ...g, turn: { ...g.turn, review: g.turn.review.map(r => r.id === id ? { ...r, got: !r.got } : r) },
});
export function commitTurn(g) {
  const won = g.turn.review.filter(r => r.got).map(r => r.id);
  const stats = { ...g.stats };
  for (const s of g.turn.spent) stats[s.id] = { ms: stats[s.id].ms + s.ms, skips: stats[s.id].skips + (s.skip ? 1 : 0) };
  let { fastest, bestTurn } = g;
  for (const x of g.turn.got) if (won.includes(x.id) && (!fastest || x.ms < fastest.ms)) fastest = { id: x.id, ms: x.ms, team: g.team };
  if (won.length && (!bestTurn || won.length > bestTurn.n)) bestTurn = { n: won.length, team: g.team, round: g.round };
  const teams = g.teams.map((t, i) => i !== g.team ? t : { ...t, rounds: t.rounds.map((n, r) => r === g.round ? n + won.length : n) });
  const bowl = g.bowl.filter(id => !won.includes(id));
  const base = { ...g, teams, bowl, stats, fastest, bestTurn, turn: null, team: (g.team + 1) % g.teams.length };
  if (bowl.length) return { ...base, phase: 'ready' };
  if (g.round === ROUNDS.length - 1) return { ...base, phase: 'over' };
  return { ...base, phase: 'round', round: g.round + 1, bowl: g.cards.map(c => c.id) };
}
export function results(g) {
  const ranked = [...g.teams].sort((a, b) => total(b) - total(a));
  const top = total(ranked[0]);
  const winners = ranked.filter(t => total(t) === top);
  const hard = [...g.cards].sort((a, b) => g.stats[b.id].skips - g.stats[a.id].skips || g.stats[b.id].ms - g.stats[a.id].ms)[0];
  return { ranked, winners, hardest: hard, fastest: g.fastest && { ...g.fastest, card: cardOf(g, g.fastest.id) }, bestTurn: g.bestTurn };
}

// Guest cards travel inside the link itself, after the #, which browsers never send to a server.
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
export const packGuest = (id, name, texts) =>
  b64([id, clean(name, MAX_NAME), ...texts.map(t => clean(t)).filter(Boolean).slice(0, MAX_PER_GUEST)].join('\n'));
/** Accepts a scanned link or bare fragment. Returns null for anything that is not ours. */
export function unpackGuest(raw) {
  const m = /#c=([\w-]{4,3000})$/.exec(String(raw));
  if (!m) return null;
  try {
    const [id, name, ...texts] = unb64(m[1]).split('\n');
    const cards = texts.slice(0, MAX_PER_GUEST).map(t => clean(t)).filter(Boolean);
    return /^[a-z0-9]{4,12}$/.test(id) && cards.length ? { id, name: clean(name, MAX_NAME) || 'Guest', cards } : null;
  } catch { return null; }
}
