// Pure game rules: no DOM, no storage. Reusable by the native app later.
export const ROUNDS = {
  describe: { name: 'Describe it', rule: 'Say anything except the words on the card. Close enough counts.' },
  word: { name: 'One word', rule: 'One single word per card, so choose it well.' },
  act: { name: 'Act it out', rule: 'No talking and no sounds. Just act.' },
  blanket: { name: 'Under a blanket', rule: 'Act it out from under a blanket, coat or towel.' },
  sounds: { name: 'Sound effects', rule: 'Noises only. No words and no acting.' },
  freeze: { name: 'Freeze', rule: 'Strike one pose per card and hold it. No moving, no talking.' },
};
export const BONUS = ['blanket', 'sounds', 'freeze'];
export const CLASSIC = ['describe', 'word', 'act'];
export const roundOf = g => ROUNDS[g.rounds[g.round]];
export const MIN_CARDS = 6, MAX_TEXT = 40, MAX_NAME = 20, MAX_PER_GUEST = 8;

// Joiners (Persian, family emoji) and flag tags are kept; other invisible characters go.
export const clean = (s, max = MAX_TEXT) => {
  const t = [...String(s ?? '').replace(/\p{Cc}|(?![\u200c\u200d\u{E0020}-\u{E007F}])\p{Cf}/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
  return /[^\p{Cf}\s]/u.test(t) ? t : '';
};
const key = s => s.toLocaleLowerCase();

/** Merge new card texts into a list; blank and duplicate cards are dropped. from: the guest's id, if any. */
export function addCards(cards, texts, by = '', from) {
  const seen = new Set(cards.map(c => key(c.text)));
  const out = [...cards];
  let next = cards.reduce((m, c) => Math.max(m, c.id + 1), 0), added = 0;
  for (const t of texts) {
    const text = clean(t);
    if (!text || seen.has(key(text))) continue;
    seen.add(key(text)); out.push({ id: next++, text, by: clean(by, MAX_NAME), ...(from && { from }) }); added++;
  }
  return { cards: out, added };
}

/** Deal names into n teams whose sizes differ by at most one. */
export function deal(names, n, rnd = Math.random) {
  const a = [...names];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return Array.from({ length: n }, (_, t) => a.filter((_, i) => i % n === t));
}

/** One team means co-op: everyone against the bowl, fewest turns wins. */
export function newGame({ cards, teams, secs, rounds = CLASSIC }) {
  if (cards.length < MIN_CARDS) throw new Error('Not enough cards');
  if (!teams.length) throw new Error('Need a team');
  if (!rounds.length || rounds.some(r => !ROUNDS[r])) throw new Error('Unknown round');
  return {
    cards, secs, rounds, round: 0, team: 0, phase: 'round',
    teams: teams.map(t => ({ name: t.name, players: t.players ?? [], turns: 0, carry: 0, rounds: rounds.map(() => 0) })),
    bowl: cards.map(c => c.id), turn: null, turns: 0, givers: {},
    stats: Object.fromEntries(cards.map(c => [c.id, { ms: 0, skips: 0 }])),
    fastest: null, bestTurn: null,
  };
}
export const isCoop = g => g.teams.length === 1;
/** Whose turn it is to give clues, or null when the team has no names. */
export const giver = (g, team = g.team) => { const t = g.teams[team]; return t.players.length ? t.players[t.turns % t.players.length] : null; };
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
    got: kind === 'got' ? [...t.got, { id: t.current, ms: t.spent.reduce((a, s) => a + (s.id === t.current ? s.ms : 0), ms) }] : t.got,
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
/** leftMs: time still on the clock. It is saved for that team's next turn if they emptied the bowl. */
export function commitTurn(g, leftMs = 0) {
  const won = g.turn.review.filter(r => r.got).map(r => r.id);
  const stats = { ...g.stats };
  for (const s of g.turn.spent) stats[s.id] = { ms: stats[s.id].ms + s.ms, skips: stats[s.id].skips + (s.skip ? 1 : 0) };
  const who = giver(g), givers = who ? { ...g.givers, [who]: (g.givers[who] ?? 0) + won.length } : g.givers;
  let { fastest, bestTurn } = g;
  for (const x of g.turn.got) if (won.includes(x.id) && (!fastest || x.ms < fastest.ms)) fastest = { id: x.id, ms: x.ms, team: g.team, by: who };
  if (won.length && (!bestTurn || won.length > bestTurn.n)) bestTurn = { n: won.length, team: g.team, round: g.round, by: who };
  const teams = g.teams.map((t, i) => i !== g.team ? t : { ...t, turns: t.turns + 1, carry: g.bowl.length === won.length ? Math.max(0, leftMs) : 0, rounds: t.rounds.map((n, r) => r === g.round ? n + won.length : n) });
  const bowl = g.bowl.filter(id => !won.includes(id));
  const base = { ...g, teams, bowl, stats, fastest, bestTurn, givers, turns: g.turns + 1, perRound: { ...g.perRound, [g.round]: (g.perRound?.[g.round] ?? 0) + 1 }, turn: null, team: (g.team + 1) % g.teams.length };
  if (bowl.length) return { ...base, phase: 'ready' };
  if (g.round === g.rounds.length - 1) return { ...base, phase: 'over' };
  return { ...base, phase: 'round', round: g.round + 1, team: trailing(base), bowl: g.cards.map(c => c.id) };
}
/** The team that is behind starts the next round; on a tie, play simply passes on. */
function trailing(g) {
  const low = Math.min(...g.teams.map(total));
  for (let i = 0; i < g.teams.length; i++) { const t = (g.team + i) % g.teams.length; if (total(g.teams[t]) === low) return t; }
}
/** The card that has eaten the most time so far, if it was a real struggle. */
export function toughest(g) {
  const [id, s] = Object.entries(g.stats).sort((a, b) => b[1].ms - a[1].ms)[0];
  return s.ms >= 8000 ? { card: cardOf(g, +id), secs: Math.round(s.ms / 1000) } : null;
}
/** Up to four cards worth voting for: a struggle, a flash, a skip magnet, then handwritten ones. */
export function finalists(g) {
  const by = f => [...g.cards].sort((a, b) => f(g.stats[b.id]) - f(g.stats[a.id]))[0], own = g.cards.filter(c => c.by);
  return [...new Set([by(s => s.ms), g.fastest && cardOf(g, g.fastest.id), by(s => s.skips), ...own.filter((_, i) => i % 3 === 1), ...own, ...g.cards].filter(Boolean))].slice(0, 4);
}
/** Bonus round after the game is over, with the same cards. */
export function addRound(g, id) {
  if (g.phase !== 'over' || !ROUNDS[id]) return g;
  return { ...g, phase: 'round', rounds: [...g.rounds, id], round: g.round + 1, team: trailing(g), bowl: g.cards.map(c => c.id), teams: g.teams.map(t => ({ ...t, rounds: [...t.rounds, 0] })) };
}
export function results(g) {
  const ranked = [...g.teams].sort((a, b) => total(b) - total(a));
  const top = total(ranked[0]);
  const winners = ranked.filter(t => total(t) === top);
  const hard = [...g.cards].sort((a, b) => g.stats[b.id].skips - g.stats[a.id].skips || g.stats[b.id].ms - g.stats[a.id].ms)[0];
  const star = Object.entries(g.givers).sort((a, b) => b[1] - a[1])[0];
  return { ranked, winners, star: star?.[1] ? { name: star[0], n: star[1] } : null, pace: g.turns ? top / g.turns : 0, hardest: hard, fastest: g.fastest && { ...g.fastest, card: cardOf(g, g.fastest.id) }, bestTurn: g.bestTurn };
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
