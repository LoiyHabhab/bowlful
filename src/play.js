import * as R from './rules.js';
import { bowl, icon, badge, ROUND_MOODS } from './art.js';
import { $app, h, btn, link, show, plural, calm, onLeave, wake, sleep, ios } from './ui.js';
import { S, save, go, redraw, setGame, finishGame, onSync } from './state.js';
import { arm, play as sound } from './sound.js';
import { over } from './end.js';

const themeOf = g => 'r' + Math.min(g.round, 4);
const scores = g => R.isCoop(g) ? h('p', { class: 'count' }, g.turns ? `${plural(g.turns, 'turn')} so far` : '')
  : h('div', { class: 'scores' }, g.teams.map((t, i) => h('div', { class: 'score' + (i === g.team ? ' on' : '') }, badge(i), h('span', {}, t.name), h('b', {}, String(R.total(t))))));
const quit = () => h('button', { type: 'button', class: 'back', onclick: () => go('home') }, icon('back'), 'Home');
const pips = g => h('p', { class: 'pips' }, g.rounds.map((_, i) => h('i', { class: i < g.round ? 'done' : i === g.round ? 'now' : '' })), h('span', { class: 'eyebrow' }, `Round ${g.round + 1} of ${g.rounds.length}`));
let clock = null, pen;
onSync(() => { clock = null; }); // another tab moved the game on, so this tab's clock is stale
/** Width of the longest word in ems. It sets the card's text size, so a word never breaks in two. */
const widest = t => { pen ??= document.createElement('canvas').getContext('2d'); pen.font = '800 100px ' + getComputedStyle(document.body).fontFamily; return Math.max(1, ...(t.match(/[^\s\u2e80-\ud7ff]+/g) ?? []).map(w => pen.measureText(w).width / 100)); };
/** A mis-tap on the review screen can be taken back until the next turn starts. */
const fixLast = () => S.lastReview && link('Fix the last turn', () => { const g = S.lastReview; S.lastReview = null; setGame(g); }, 'undo');

export function game() {
  const g = S.game; if (!g) return go('home');
  ({ round: intro, ready, turn, review, over })[g.phase](g, themeOf(g));
}
const BANTER = ['', 'Same cards as before. Remember what people said.', 'Same cards again, and no words this time.', 'One last time with the same cards.'];
function intro(g, th) {
  const r = R.roundOf(g), hard = g.round > 0 && R.toughest(g);
  show(th, 'intro', h('div', { class: 'row' }, quit(), fixLast()), g.round > 0 && scores(g), h('div', { class: 'middle' }, bowl(16, ROUND_MOODS[g.rounds[g.round]], 'xl enter'), pips(g), h('h1', { class: 'big' }, r.name), h('p', { class: 'lead rule' }, r.rule), ios && !g.turns && g.secs > 0 && !S.muted && h('p', { class: 'hint' }, 'Turn off silent mode to hear the buzzer.'), g.round > 0 && h('p', { class: 'lead' }, hard ? 'Same cards as before.' : BANTER[Math.min(g.round, 3)], !R.isCoop(g) && ` ${g.teams[g.team].name} starts.`), hard && h('p', { class: 'tough' }, h('small', {}, `Toughest so far, at ${hard.secs} seconds`), h('b', {}, hard.card.text), null)),
    h('div', { class: 'foot' }, btn('Start round', () => { arm(); setGame(R.begin(g)); }, '', 'play')));
  sound('round');
}
function ready(g, th) {
  const r = R.roundOf(g), who = R.giver(g), team = g.teams[g.team].name, coop = R.isCoop(g), carry = g.secs ? g.teams[g.team].carry : 0;
  show(th, 'ready', h('div', { class: 'row' }, quit(), fixLast()), scores(g), h('div', { class: 'middle' }, bowl(g.bowl.length, ROUND_MOODS[g.rounds[g.round]]), h('p', { class: 'eyebrow' }, 'Hand the phone to'), h('h1', { class: 'big' }, who ?? (coop ? 'The next player' : team)),
    h('p', { class: 'lead' }, who ? (coop ? 'Everyone else guesses.' : `Guessing: ${team}`) : g.teams[g.team].turns ? 'Someone new gives the clues.' : 'Choose who gives clues first.'), g.bowl.length < g.cards.length && h('p', { class: 'panel remind' }, h('b', {}, r.name), h('span', {}, r.rule)), h('p', { class: 'count' }, `${plural(g.bowl.length, 'card')} left in the bowl`, carry >= 1000 && `, and ${plural(Math.round(carry / 1000), 'bonus second')} saved`)),
    h('div', { class: 'foot' }, btn(g.secs ? `Start the clock` : 'Start the turn', () => { arm(); wake(); sound('go'); clock = { left: g.secs * 1000 + carry, shown: 0 }; S.clock = null; S.lastReview = null; setGame(R.startTurn(g)); }, '', 'play')));
}
function turn(g, th) {
  clock ??= S.clock ? { ...S.clock } : { left: g.secs * 1000, shown: 0 };
  const timed = g.secs > 0; let last = performance.now(), paused = document.hidden, busy = last + 350, warned = 6; // ignore a double tap on Start
  const fill = h('i'), bar = h('div', { class: 'bar', 'aria-hidden': 'true' }, fill), time = h('div', { class: 'time', role: 'timer' });
  const card = h('div', { class: 'slip', 'aria-live': 'assertive' }, R.cardOf(g, g.turn.current).text), deck = h('div', { class: 'deck' }, card), n = h('p', { class: 'tallying' });
  const un = h('button', { type: 'button', class: 'link', onclick: () => { if (paused) return; clock.shown += S.game.turn.spent.at(-1)?.ms ?? 0; S.game = R.undo(S.game); save(); paint(); } }, icon('undo'), 'Undo');
  const drain = () => { fill.style.transform = `scaleX(${Math.max(0, Math.min(1, clock.left / (g.secs * 1000)))})`; bar.classList.toggle('low', clock.left <= 10000); document.body.classList.toggle('hurry', clock.left <= 5000); };
  const toss = kind => {
    if (calm()) return; const old = card.cloneNode(true); old.className = 'slip ghost'; old.setAttribute('aria-hidden', 'true'); old.removeAttribute('aria-live'); deck.append(old);
    old.animate([{ transform: 'rotate(-2deg)' }, { transform: kind === 'got' ? 'translate(60%,-130%) rotate(18deg)' : 'translate(-120%,10%) rotate(-16deg)', opacity: 0 }], { duration: 260, easing: 'ease-in' }).finished.finally(() => old.remove());
    if (kind === 'got') n.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 260 });
  };
  const paint = () => {
    const G = S.game; if (G.phase !== 'turn') return; const t = R.cardOf(G, G.turn.current).text;
    if (card.textContent !== t) { card.textContent = t; if (!calm()) card.animate([{ transform: 'translateY(50px) scale(.9) rotate(3deg)', opacity: 0 }, { transform: 'rotate(-2deg)', opacity: 1 }], { duration: 180, easing: 'ease-out' }); }
    card.classList.toggle('long', t.length > 24); card.style.setProperty('--w', widest(t));
    n.replaceChildren(icon('check'), h('b', {}, String(G.turn.got.length)), h('span', { class: 'sr' }, ' guessed')); un.style.visibility = G.turn.history.length ? 'visible' : 'hidden';
  };
  // A short curtain so a late tap on Got it cannot land on the review screen's button.
  const finish = (G, why) => {
    const left = Math.max(0, clock?.left ?? 0); clock = null; S.clock = null; sleep(); G = { ...G, leftMs: left };
    if (!why) return setGame(G);
    S.game = G; save(); clearInterval(timer); veil.hidden = true;
    document.body.append(h('div', { class: 'curtain', role: 'alert' }, bowl(why === 'time' ? 6 : 0, why === 'time' ? 'hungry' : 'win', 'xl drop'), h('b', {}, why === 'time' ? 'Time’s up!' : 'Bowl’s empty!')));
    curtain = setTimeout(() => { document.querySelector('.curtain')?.remove(); redraw(); }, 1100);
  };
  let curtain;
  const press = kind => () => {
    const now = performance.now(); if (paused || now - busy < 250) return; busy = now; tick(); if (paused || S.game.phase !== 'turn') return;
    const streak = S.game.turn.got.length, was = S.game.turn.current; S.game = R.answer(S.game, kind, Math.round(clock.shown)); clock.shown = 0; sound(kind, streak); navigator.vibrate?.(kind === 'got' ? 30 : 12);
    if (S.game.phase === 'review') { sound('round'); return finish(S.game, 'empty'); }
    save(); if (S.game.turn.current !== was) toss(kind); paint();
  };
  function tick() {
    const now = performance.now(), d = now - last; last = now; if (paused || !clock) return;
    if (d > 2500) return pause(); // the phone was asleep: don't take that off the clock
    clock.shown += d; if (!timed) return; clock.left -= d; drain(); const s = Math.max(0, Math.ceil(clock.left / 1000));
    if (time.textContent !== String(s)) { time.textContent = s; time.classList.toggle('low', s <= 10); S.clock = { ...clock }; save(); if (s < warned && s > 0) { warned = s; sound('tick'); } }
    if (clock.left <= 0) { sound('up'); navigator.vibrate?.([200, 80, 200]); finish(R.endTurn(S.game, clock.shown), 'time'); }
  }
  const behind = on => { for (const el of veil.parentNode?.children ?? []) if (el !== veil) el.inert = on; };
  const resume = () => { veil.hidden = true; behind(false); $app.querySelector('.yes')?.focus({ preventScroll: true }); last = performance.now(); paused = false; arm(); wake(); };
  const veil = h('div', { class: 'veil', hidden: true, role: 'dialog', 'aria-label': 'Paused' }, bowl(12, 'hungry'), h('b', {}, 'Paused'), h('p', { class: 'lead' }, 'The card is hidden and the clock has stopped.'), btn('Carry on', resume, '', 'play'), btn('End this turn now', () => finish(R.endTurn(S.game, clock.shown)), 'quiet'), link('Leave to the home screen', () => go('home')));
  const pause = () => { if (paused) return; tick(); if (!clock || paused) return; hold(); S.clock = { ...clock }; save(); };
  const hold = () => { paused = true; veil.hidden = false; behind(true); veil.querySelector('.btn').focus(); };
  const vis = () => { if (document.hidden && clock) pause(); };
  const keys = e => { if (e.repeat || paused) return; if (e.key === 'ArrowRight') press('got')(); else if (e.key === 'ArrowLeft') press('skip')(); };
  document.addEventListener('visibilitychange', vis); document.addEventListener('keydown', keys);
  const right = g.rounds[g.round];
  show(th, 'turn', timed && bar, h('div', { class: 'row top' }, h('button', { type: 'button', class: 'back', onclick: pause }, icon('pause'), 'Pause'), timed ? time : h('button', { type: 'button', class: 'btn small', onclick: () => finish(R.endTurn(S.game, clock.shown)) }, 'End turn'), n),
    h('div', { class: 'middle' }, h('p', { class: 'eyebrow chip' }, R.ROUNDS[right].name), deck, un), h('div', { class: 'foot two' }, btn('Skip', press('skip'), 'quiet', 'skip'), btn('Got it', press('got'), 'yes', 'check')), veil);
  if (timed) { time.textContent = Math.ceil(clock.left / 1000); drain(); } paint();
  if (S.clock) hold();
  const timer = setInterval(tick, 100);
  onLeave(() => { sleep(); clearInterval(timer); clearTimeout(curtain); document.querySelector('.curtain')?.remove(); document.body.classList.remove('hurry'); document.removeEventListener('visibilitychange', vis); document.removeEventListener('keydown', keys); });
}
const cheer = n => n === 0 ? 'The bowl wins that one' : n < 3 ? 'Not bad' : n < 6 ? 'Nice work' : n < 9 ? 'On fire' : 'Unreal';
function review(g, th) {
  const won = g.turn.review.filter(r => r.got).length, who = R.giver(g), empty = won === g.bowl.length;
  show(th, 'review', h('div', { class: 'middle top-align' }, h('div', { class: 'row tallyhead' }, h('div', {}, h('p', { class: 'eyebrow' }, `${cheer(won)}${who ? ', ' + who : ''}`), h('h1', { class: 'big' }, `${won} guessed`)), won < 10 && bowl(won * 2, won > 5 ? 'win' : won ? 'happy' : 'hungry', 'sm')),
    h('p', { class: 'lead' }, 'Tap a card to fix a mistake.'), h('ul', { class: 'checks' }, g.turn.review.map(r => h('li', {}, h('button', { type: 'button', id: 'k' + r.id, 'aria-pressed': String(r.got), onclick: () => setGame(R.toggle(g, r.id)) }, h('span', {}, R.cardOf(g, r.id).text), h('b', {}, icon(r.got ? 'check' : 'bowl'), r.got ? 'Got it' : 'Back in bowl')))))),
    h('div', { class: 'foot' }, empty && h('p', { class: 'count' }, 'The bowl is empty!'), btn(empty ? (g.round === g.rounds.length - 1 ? 'See who won' : 'Next round') : 'Next turn', () => { const G = R.commitTurn(g, g.secs ? g.leftMs : 0); S.lastReview = G.phase === 'over' ? null : g; if (G.phase === 'over') { finishGame(G); sound('win'); } setGame(G); }, '', 'next')));
}
