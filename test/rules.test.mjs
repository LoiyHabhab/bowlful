import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
const mk = (n = 8, teams = ['A', 'B'], secs = 60, rounds) => R.newGame({ cards: R.addCards([], Array.from({ length: n }, (_, i) => 'card ' + i)).cards, teams: teams.map(name => typeof name === 'string' ? { name } : name), secs, rounds });
const turn = (g, n, ms = 1000) => { g = R.startTurn(R.begin(g)); for (let i = 0; i < n && g.phase === 'turn'; i++) g = R.answer(g, 'got', ms); if (g.phase === 'turn') g = R.endTurn(g, 500); return g; };

test('cards are cleaned, capped and de-duplicated', () => {
  const r = R.addCards([], ['  Aunt   Rosa ', 'aunt rosa', '', 'x'.repeat(99), 'a\u202eb\n']);
  assert.equal(r.added, 3); assert.equal(r.cards[0].text, 'Aunt Rosa'); assert.equal(r.cards[1].text.length, 40);
  assert.equal(R.addCards(r.cards, ['AUNT ROSA']).added, 0);
  assert.equal(new Set(R.addCards(r.cards.slice(1), ['new']).cards.map(c => c.id)).size, 3);
});
test('needs enough cards and teams', () => { assert.throws(() => mk(5)); assert.throws(() => mk(8, [])); assert.throws(() => mk(8, ['A', 'B'], 60, ['nope'])); });
test('timeout returns the card on screen to the bowl and passes the turn', () => {
  let g = turn(mk(), 3); assert.equal(g.phase, 'review'); assert.equal(g.turn.review.length, 4);
  g = R.commitTurn(g); assert.equal(g.bowl.length, 5); assert.equal(g.teams[0].rounds[0], 3); assert.equal(g.team, 1); assert.equal(g.phase, 'ready');
});
test('review corrections change score and bowl', () => {
  let g = turn(mk(), 3); const last = g.turn.review[3]; g = R.toggle(g, last.id); g = R.toggle(g, g.turn.review[0].id); g = R.toggle(g, g.turn.review[1].id);
  g = R.commitTurn(g); assert.equal(R.total(g.teams[0]), 2); assert.equal(g.bowl.length, 6); assert.ok(!g.bowl.includes(last.id));
});
test('emptying the bowl refills it for the next round; taking a card back keeps the round going', () => {
  const done = turn(mk(), 99); assert.equal(done.phase, 'review');
  const g = R.commitTurn(done); assert.equal(g.round, 1); assert.equal(g.phase, 'round'); assert.equal(g.bowl.length, 8);
  const back = R.commitTurn(R.toggle(done, done.turn.review[0].id)); assert.equal(back.round, 0); assert.equal(back.bowl.length, 1);
});
test('skipped cards only come back when nothing fresh is left, and stay in the bowl', () => {
  let g = R.startTurn(R.begin(mk(6))); const first = g.turn.current; g = R.answer(g, 'skip', 10);
  for (let i = 0; i < 5; i++) { assert.notEqual(g.turn.current, first); g = R.answer(g, 'got', 10); }
  assert.equal(g.turn.current, first); g = R.commitTurn(R.endTurn(g)); assert.deepEqual(g.bowl, [first]); assert.equal(g.stats[first].skips, 1);
});
test('skipping the only card left does not end or break the turn', () => {
  let g = R.startTurn(R.begin(mk(6))); for (let i = 0; i < 5; i++) g = R.answer(g, 'got', 10);
  const c = g.turn.current; g = R.answer(g, 'skip', 10); g = R.answer(g, 'skip', 10); assert.equal(g.turn.current, c); assert.equal(g.phase, 'turn');
});
test('undo restores the previous card and score', () => {
  let g = R.startTurn(R.begin(mk())); const c = g.turn.current; g = R.undo(R.answer(g, 'got', 5)); assert.equal(g.turn.current, c); assert.equal(g.turn.got.length, 0); assert.equal(R.undo(g), g);
});
test('random full games always finish, and points equal cards x 3', () => {
  for (let k = 0; k < 300; k++) {
    let s = k + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const n = 6 + k % 30, tn = 2 + k % 3; let g = mk(n, ['A', 'B', 'C', 'D'].slice(0, tn)), guard = 0;
    while (g.phase !== 'over') {
      assert.ok(++guard < 5000); g = R.startTurn(R.begin(g), rnd);
      for (let i = 0; i < 6 && g.phase === 'turn'; i++) { g = R.answer(g, rnd() < .7 ? 'got' : 'skip', 1 + rnd() * 9e3, rnd); if (rnd() < .1) g = R.undo(g); }
      if (g.phase === 'turn') g = R.endTurn(g, 5); if (rnd() < .2) g = R.toggle(g, g.turn.review[0].id);
      g = R.commitTurn(g);
    }
    assert.equal(g.teams.reduce((a, t) => a + R.total(t), 0), n * 3); assert.ok(R.results(g).winners.length);
  }
});
test('ties name every winner', () => { const g = mk(); assert.equal(R.results(g).winners.length, 2); });
test('guest links round-trip, including emoji and accents, and reject junk', () => {
  const d = 'https://x.y/#c=' + R.packGuest('ab12cd', 'Zoë 🎉', ['Tío José', '  the lake house ', '', 'Grandma’s 🥧']);
  assert.deepEqual(R.unpackGuest(d), { id: 'ab12cd', name: 'Zoë 🎉', cards: ['Tío José', 'the lake house', 'Grandma’s 🥧'] });
  for (const j of ['', null, 'https://evil.example', '#c=!!!!', '#c=AAAA', '#c=____']) assert.equal(R.unpackGuest(j), null);
  const many = R.unpackGuest('#c=' + R.packGuest('ab12cd', 'n'.repeat(80), Array(50).fill('z'.repeat(80)))); assert.equal(many.cards.length, 8); assert.equal(many.name.length, 20);
});

test('clue-givers rotate within each team and collect credit', () => {
  let g = mk(12, [{ name: 'A', players: ['Ann', 'Al'] }, { name: 'B', players: ['Bo'] }]); const seen = [];
  for (let i = 0; i < 5; i++) { seen.push(R.giver(g)); g = R.commitTurn(turn(g, 1)); }
  assert.deepEqual(seen, ['Ann', 'Bo', 'Al', 'Bo', 'Ann']); assert.deepEqual(g.givers, { Ann: 2, Bo: 2, Al: 1 });
  assert.equal(R.giver(mk()), null);
});
test('co-op and extra rounds play through', () => {
  let g = mk(6, ['Us'], 60, ['describe', 'sounds', 'word', 'freeze', 'act']); while (g.phase !== 'over') g = R.commitTurn(turn(g, 4));
  assert.equal(R.total(g.teams[0]), 30); assert.equal(g.turns, 10); assert.equal(R.results(g).pace, 3); assert.ok(R.isCoop(g));
});
test('dealing keeps everyone and balances teams', () => { for (let n = 1; n < 12; n++) for (const k of [1, 2, 3, 4]) { const names = Array.from({ length: n }, (_, i) => 'p' + i), d = R.deal(names, k); assert.deepEqual(d.flat().sort(), names.sort()); const z = d.map(x => x.length); assert.ok(Math.max(...z) - Math.min(...z) <= 1); } });

test('the team behind starts the next round', () => {
  let g = mk(8); g = R.commitTurn(turn(g, 5)); g = R.commitTurn(turn(g, 1)); g = R.commitTurn(turn(g, 9)); // A 7, B 1, A emptied the bowl
  assert.equal(g.round, 1); assert.equal(g.team, 1);
});
test('a bonus round can be added only once the game is over', () => {
  let g = mk(6); assert.equal(R.addRound(g, 'blanket'), g); while (g.phase !== 'over') g = R.commitTurn(turn(g, 9));
  g = R.addRound(g, 'blanket'); assert.equal(g.phase, 'round'); assert.equal(g.bowl.length, 6); while (g.phase !== 'over') g = R.commitTurn(turn(g, 9));
  assert.equal(g.teams.reduce((a, t) => a + R.total(t), 0), 24); assert.equal(R.addRound(g, 'nope'), g);
});

test('time left when the bowl empties is saved for that team only', () => {
  let g = R.commitTurn(turn(mk(6), 9), 21000); assert.deepEqual(g.teams.map(t => t.carry), [21000, 0]);
  g = R.commitTurn(turn(g, 1), 9000); assert.equal(g.teams[1].carry, 0); assert.equal(g.teams[0].carry, 21000);
  g = R.commitTurn(turn(g, 1), 9000); assert.equal(g.teams[0].carry, 0);
});

test('fastest guess counts all the time a card was on screen', () => {
  let g = R.startTurn(R.begin(mk(6, ['A', 'B'])), () => 0); const first = g.turn.current; g = R.answer(g, 'skip', 3000, () => 0);
  while (g.phase === 'turn' && g.turn.current !== first) g = R.answer(g, 'got', 5000, () => 0); g = R.answer(g, 'got', 100, () => 0); assert.equal(g.turn.got.find(x => x.id === first).ms, 3100);
});
test('joiners and flags survive cleaning', () => { for (const s of ['می\u200cخواهم', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '👨\u200d👩\u200d👧']) assert.equal(R.clean(s), s); assert.equal(R.clean('\u200d\u200c'), ''); });
