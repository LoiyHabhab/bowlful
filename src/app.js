import * as R from './rules.js';
import { STARTERS } from './cards.js';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { bowl, icon, badge, confetti, toImage, ROUND_MOODS } from './art.js';

const $app = document.getElementById('app');
const KEY = 'bowlful.v1', hosted = /^https?:$/.test(location.protocol);
const base = location.href.split('#')[0];
const blank = () => ({ screen: 'home', cards: [], guests: [], teams: ['Team 1', 'Team 2'], secs: 60, topUp: 0, game: null, saved: [], used: [], log: [] });
let S = blank();
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* first visit or blocked storage */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: play on, no resume */ } };
const log = (e, d) => { S.log = [...S.log, { t: Date.now(), e, d }].slice(-400); };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');

/* --- tiny DOM helper; text is always set as text, never HTML --- */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v; else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false)); return el;
}
const btn = (label, onclick, cls = '', ic) => h('button', { type: 'button', class: 'btn ' + cls, onclick }, ic && icon(ic), h('span', {}, label));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let cleanup = null;
function show(theme, ...kids) {
  cleanup?.(); cleanup = null;
  document.body.dataset.theme = theme;
  $app.replaceChildren(...kids.flat(9).filter(Boolean)); scrollTo(0, 0);
  const head = $app.querySelector('h1'); if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
}
const go = (screen, patch = {}) => { Object.assign(S, patch, { screen }); save(); render(); };
const setGame = g => { S.game = g; save(); render(); };
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2600);
}
const back = (label, screen) => h('button', { type: 'button', class: 'back', onclick: () => go(screen) }, icon('back'), label);

/* --- sound and screen lock --- */
let audio, lock;
const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* unsupported */ } };
const armSound = () => { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* silent */ } };
function beep(freq, len = .12, vol = .25) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = freq; o.type = 'triangle';
  g.gain.setValueAtTime(vol, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + len);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + len);
}

/* --- codes and sharing --- */
function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), px = Math.max(4, Math.floor(900 / (n + 8))), c = h('canvas', { width: (n + 8) * px, height: (n + 8) * px, class: 'qr' });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + 4) * px, (r + 4) * px, px, px);
  c.setAttribute('role', 'img'); return c;
}
const share = async (data, copy) => {
  try { if (navigator.share) return await navigator.share(data); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(copy); toast('Copied'); } catch { toast('Could not copy. Select it by hand.'); }
};

/* --- setup screens --- */
function home() {
  const live = S.game && S.game.phase !== 'over';
  show('home',
    h('header', { class: 'hero' }, bowl(28, 'hello', 'xl'), h('h1', {}, 'Bowlful'), h('p', { class: 'lead' }, 'The party game about the people in the room.')),
    h('div', { class: 'stack' },
      live && btn('Resume game', () => go('game'), '', 'play'),
      btn(live ? 'Start a new game' : 'Start a game', () => { log('setup'); go('fill', { cards: [], guests: [], topUp: 0 }); }, live ? 'quiet' : '')),
    h('p', { class: 'lead mid' }, 'Everyone adds names, places and inside jokes. Teams guess the same cards three ways.'),
    h('ol', { class: 'trio' }, R.ROUNDS.map((x, i) => h('li', { class: 'p' + i }, bowl(8, ROUND_MOODS[i]), h('b', {}, x.name)))),
    S.log.length > 0 && h('button', { type: 'button', class: 'link', onclick: () => go('notes') }, 'Test notes'));
}
const bowlCount = () => S.cards.length + S.topUp;
function fill() {
  const unused = S.saved.filter(t => !S.cards.some(c => c.text.toLowerCase() === t.toLowerCase()));
  const step = d => go('fill', { topUp: Math.max(0, Math.min(40, S.topUp + d)) });
  const n = bowlCount(), need = Math.max(0, R.MIN_CARDS - n);
  show('home', back('Home', 'home'), h('h1', {}, 'Fill the bowl'),
    h('p', { class: 'lead' }, 'Four or five each works well. Aim for 20 to 40 in total.'),
    bowl(n, n < R.MIN_CARDS ? 'hungry' : n < 20 ? 'calm' : 'happy'), h('p', { class: 'count big-count', role: 'status' }, plural(n, 'card') + ' in the bowl'),
    h('div', { class: 'stack' },
      btn('Pass this phone around', () => go('pass'), '', 'phone'),
      hosted ? btn('Join from other phones', () => go('scan'), 'quiet', 'scan') : h('p', { class: 'hint' }, 'Guests can join from their own phones once this page is online.'),
      unused.length > 0 && btn(`Add ${plural(unused.length, 'saved card')} from last time`, () => { const r = R.addCards(S.cards, unused, 'Last time'); go('fill', { cards: r.cards }); }, 'quiet', 'again')),
    h('div', { class: 'row panel' }, h('div', {}, h('b', {}, 'Starter cards'), h('span', { class: 'hint' }, 'Mix in everyday ones')),
      h('div', { class: 'stepper' }, h('button', { type: 'button', 'aria-label': 'Fewer starter cards', disabled: !S.topUp, onclick: () => step(-5) }, icon('minus')),
        h('output', {}, String(S.topUp)), h('button', { type: 'button', 'aria-label': 'More starter cards', disabled: S.topUp >= 40, onclick: () => step(5) }, icon('plus')))),
    S.cards.length > 0 && h('details', { class: 'panel' }, h('summary', {}, 'Check or remove cards (spoilers)'),
      h('ul', { class: 'list' }, S.cards.map(c => h('li', {}, h('span', {}, c.text, c.by && h('small', {}, ' ' + c.by)),
        h('button', { type: 'button', class: 'mini', 'aria-label': 'Remove ' + c.text, onclick: () => { go('fill', { cards: S.cards.filter(x => x.id !== c.id) }); $app.querySelector('details')?.setAttribute('open', ''); } }, 'Remove'))))),
    h('div', { class: 'foot' }, btn(need ? `Add ${need} more to play` : 'Choose teams', () => go('teams'), need ? 'off' : '')));
  if (need) $app.querySelector('.foot button').disabled = true;
}
const PROMPTS = ['Someone in this room', 'A place you all know', 'An inside joke', 'Something that happened once', 'Anything you like'];
function cardForm({ title, intro, submit, done, names = true }) {
  const name = h('input', { id: 'nm', maxLength: R.MAX_NAME, autocomplete: 'off', placeholder: 'First name' });
  const inputs = PROMPTS.map((p, i) => h('input', { id: 'c' + i, maxLength: R.MAX_TEXT, autocomplete: 'off', placeholder: p, oninput: () => { err.textContent = ''; }, 'aria-label': `Card ${i + 1}: ${p}`, enterkeyhint: 'next' }));
  const err = h('p', { class: 'error', role: 'alert' });
  const f = h('form', { onsubmit: e => {
    e.preventDefault(); const texts = inputs.map(i => R.clean(i.value)).filter(Boolean);
    if (!texts.length) { err.textContent = 'Write at least one card.'; inputs[0].focus(); return; }
    done(R.clean(name.value, R.MAX_NAME), texts);
  } }, names && h('label', { for: 'nm' }, 'Your name', name), h('fieldset', {}, h('legend', {}, 'Your cards'), inputs), err, h('button', { class: 'btn', type: 'submit' }, submit));
  return [h('h1', {}, title), h('p', { class: 'lead' }, intro), f];
}
function pass() {
  show('home', back('Bowl', 'fill'), cardForm({
    title: 'Write your cards', intro: 'Keep them secret. Fill in as many as you like.', submit: 'Drop them in the bowl',
    done(name, texts) {
      const r = R.addCards(S.cards, texts, name || 'Guest'); log('pass', r.added); S.cards = r.cards; save();
      const dup = texts.length - r.added;
      show('home', bowl(bowlCount(), 'happy', 'drop'), h('h1', {}, 'In the bowl'), h('p', { class: 'lead' }, dup ? `${plural(r.added, 'card')} added. ${plural(dup, 'card')} already in there, so someone thinks like you.` : `${plural(r.added, 'card')} added.`),
        h('div', { class: 'stack' }, btn('Next person', () => go('pass')), btn('Everyone is done', () => go('fill'), 'quiet')));
    },
  }));
}
function acceptGuest(raw) {
  const g = R.unpackGuest(raw);
  if (!g) return { bad: true };
  if (S.guests.includes(g.id)) return { dup: true, g };
  const r = R.addCards(S.cards, g.cards, g.name); S.cards = r.cards; S.guests = [...S.guests, g.id]; log('scan', r.added); save();
  return { g, added: r.added };
}
function scan() {
  const status = h('p', { class: 'count', role: 'status' }, plural(S.cards.length, 'card') + ' in the bowl');
  const video = h('video', { playsInline: true, muted: true, hidden: true }), url = base + '#join';
  video.setAttribute('playsinline', '');
  let stream, raf, stopped = false;
  const code = qr(url); code.setAttribute('aria-label', 'Code guests scan to join');
  const start = btn('Scan their finished codes', async () => {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }
    catch { toast('Camera is off. Guests can pass this phone instead.'); return; }
    if (stopped) return stream.getTracks().forEach(t => t.stop());
    code.hidden = true; step1.hidden = true; start.hidden = true; video.hidden = false; again.hidden = false; video.srcObject = stream; await video.play();
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let lastTry = 0, lastMsg = '', lastAt = 0;
    const tick = now => {
      if (stopped) return; raf = requestAnimationFrame(tick);
      if (now - lastTry < 150 || video.readyState < 2) return; lastTry = now;
      const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight)); c.width = video.videoWidth * k; c.height = video.videoHeight * k;
      x.drawImage(video, 0, 0, c.width, c.height);
      const hit = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
      if (!hit || (hit.data === lastMsg && now - lastAt < 4000)) return; lastMsg = hit.data; lastAt = now;
      const r = acceptGuest(hit.data);
      if (r.added != null) { beep(880); status.textContent = `${r.g.name}: ${plural(r.added, 'card')} added. ${S.cards.length} in the bowl.`; }
      else status.textContent = r.dup ? `${r.g.name} is already in the bowl.` : hit.data === url ? 'That is the join code. Scan the one on the guest’s phone after they finish.' : 'That code is not from this game.';
    };
    raf = requestAnimationFrame(tick);
  }, '', 'scan');
  start.addEventListener('click', armSound);
  const again = btn('Show the join code again', () => render(), 'quiet'); again.hidden = true;
  const step1 = h('p', { class: 'lead' }, 'Guests point their camera here and write their cards. Then you scan the code they get.');
  show('home', back('Bowl', 'fill'), h('h1', {}, 'Join from any phone'), step1, code, video, status,
    h('div', { class: 'stack' }, start, again, btn('Send the link instead', () => share({ title: 'Bowlful', text: 'Add your cards for the party game', url }, url), 'quiet', 'share'), btn('Everyone is in', () => go('fill'), 'quiet')));
  cleanup = () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); };
}
/* Guest side: runs on the guest's own phone, never touches the host's saved game. */
function join() {
  show('home', cardForm({
    title: 'Add your cards', intro: 'Names, places and jokes your group will know. Only the host’s phone gets them.', submit: 'Make my code',
    done(name, texts) {
      const url = base + '#c=' + R.packGuest(newId(), name || 'Guest', texts), c = qr(url); c.setAttribute('aria-label', 'Your finished code');
      show('home', h('h1', {}, 'Show this to the host'), h('p', { class: 'lead' }, 'They scan it and your cards drop in the bowl.'), c,
        h('p', { class: 'count' }, plural(texts.length, 'card')),
        h('div', { class: 'stack' }, btn('Not in the room? Send it', () => share({ title: 'My Bowlful cards', url }, url), 'quiet', 'share'), btn('Add different cards', join, 'quiet')));
    },
  }));
}
/* A guest link opened directly on the host's phone. */
function incoming(raw) {
  const g = R.unpackGuest(raw), leave = () => { history.replaceState(null, '', base); render(); };
  if (!g) return show('home', h('h1', {}, 'That link is broken'), h('p', { class: 'lead' }, 'Ask your guest to send it again.'), h('div', { class: 'stack' }, btn('Go to Bowlful', leave)));
  show('home', bowl(g.cards.length * 2, 'happy'), h('h1', {}, `${g.name} sent ${plural(g.cards.length, 'card')}`), h('p', { class: 'lead' }, 'Hosting the game on this phone? Add them to your bowl.'),
    h('div', { class: 'stack' }, btn('Add to my bowl', () => { const r = acceptGuest(raw); toast(r.dup ? 'Those are already in' : plural(r.added, 'card') + ' added'); S.screen = 'fill'; save(); leave(); }), btn('Not now', leave, 'quiet')));
}
function teams() {
  const n = S.teams.length;
  const opt = (label, val) => h('button', { type: 'button', 'aria-pressed': String(S.secs === val), onclick: () => go('teams', { secs: val }) }, label);
  show('home', back('Bowl', 'fill'), h('h1', {}, 'Teams'), h('p', { class: 'lead' }, 'Split up however you like. Uneven is fine.'),
    h('div', { class: 'names' }, S.teams.map((t, i) => h('div', { class: 'row' }, badge(i), h('input', { value: t, maxLength: R.MAX_NAME, 'aria-label': `Team ${i + 1} name`, onfocus: e => e.target.select(), oninput: e => { S.teams[i] = e.target.value; save(); } }),
      n > 2 && h('button', { type: 'button', class: 'mini', 'aria-label': 'Remove team ' + (i + 1), onclick: () => go('teams', { teams: S.teams.filter((_, k) => k !== i) }) }, 'Remove')))),
    n < 4 && btn('Add a team', () => go('teams', { teams: [...S.teams, 'Team ' + (n + 1)] }), 'quiet', 'plus'),
    h('h2', {}, 'Time per turn'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Time per turn' }, opt('30s', 30), opt('45s', 45), opt('60s', 60), opt('90s', 90), opt('Off', 0)),
    h('div', { class: 'foot' }, btn(`Play with ${plural(bowlCount(), 'card')}`, startGame, '', 'play')));
}
function startGame() {
  armSound();
  const own = S.cards.map(c => c.text.toLowerCase());
  let pool = STARTERS.filter(t => !own.includes(t.toLowerCase()) && !S.used.includes(t));
  if (pool.length < S.topUp) { S.used = []; pool = STARTERS.filter(t => !own.includes(t.toLowerCase())); }
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const extra = pool.slice(0, S.topUp); S.used = [...S.used, ...extra];
  const names = S.teams.map((t, i) => R.clean(t, R.MAX_NAME) || 'Team ' + (i + 1)); S.teams = names;
  log('start', { cards: bowlCount(), own: S.cards.length, teams: names.length });
  go('game', { game: R.newGame({ cards: R.addCards(S.cards, extra).cards, teams: names, secs: S.secs }) });
}

/* --- play --- */
const scores = g => h('div', { class: 'scores' }, g.teams.map((t, i) => h('div', { class: 'score' + (i === g.team ? ' on' : '') }, badge(i), h('span', {}, t.name), h('b', {}, String(R.total(t))))));
const quit = () => h('button', { type: 'button', class: 'back', onclick: () => go('home') }, icon('pause'), 'Pause');
const rounds = g => h('p', { class: 'pips' }, [0, 1, 2].map(i => h('i', { class: i < g.round ? 'done' : i === g.round ? 'now' : '' })), h('span', { class: 'eyebrow' }, `Round ${g.round + 1} of 3`));
function play() {
  const g = S.game; if (!g) return go('home');
  ({ round: roundIntro, ready, turn, review, over }[g.phase])(g, 'r' + g.round);
}
function roundIntro(g, th) {
  show(th, quit(), h('div', { class: 'middle' }, bowl(16, ROUND_MOODS[g.round], 'xl enter'), rounds(g), h('h1', { class: 'big' }, R.ROUNDS[g.round].name), h('p', { class: 'lead' }, R.ROUNDS[g.round].rule),
    g.round > 0 && h('p', { class: 'lead' }, 'Same cards as before. You know them now.')), g.round > 0 && scores(g), h('div', { class: 'foot' }, btn('Start round', () => setGame(R.begin(g)), '', 'play')));
}
function ready(g, th) {
  show(th, quit(), scores(g), h('div', { class: 'middle' }, bowl(g.bowl.length, ROUND_MOODS[g.round]), h('p', { class: 'eyebrow' }, 'Hand the phone to'), h('h1', { class: 'big' }, g.teams[g.team].name), h('p', { class: 'lead' }, h('b', {}, R.ROUNDS[g.round].name + '. '), R.ROUNDS[g.round].rule), h('p', { class: 'count' }, `${plural(g.bowl.length, 'card')} left`)),
    h('div', { class: 'foot' }, btn('Start the clock', () => { armSound(); wake(); clock = { left: g.secs * 1000, shown: 0 }; S.clock = null; setGame(R.startTurn(g)); }, '', 'play')));
}
let clock = null;
function turn(g, th) {
  clock ??= S.clock ? { ...S.clock } : { left: g.secs * 1000, shown: 0 }; // resumed after a reload
  const timed = g.secs > 0; let last = performance.now(), paused = document.hidden, busy = 0, timer, warned = Infinity;
  const fill = h('i'), bar = h('div', { class: 'bar', 'aria-hidden': 'true' }, fill), time = h('div', { class: 'time', role: 'timer' }), card = h('div', { class: 'slip', 'aria-live': 'assertive' }, R.cardOf(g, g.turn.current).text), deck = h('div', { class: 'deck' }, card), n = h('p', { class: 'tallying' }), un = h('button', { type: 'button', class: 'link', onclick: () => { S.game = R.undo(S.game); clock.shown = 0; save(); paint(); } }, icon('undo'), 'Undo');
  const drain = () => { const k = Math.max(0, clock.left / (g.secs * 1000)); fill.style.transform = `scaleX(${k})`; bar.classList.toggle('low', clock.left <= 10000); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toss = kind => { if (calm) return; const old = card.cloneNode(true); old.className = 'slip ghost'; old.setAttribute('aria-hidden', 'true'); old.removeAttribute('aria-live'); deck.append(old); const x = kind === 'got' ? '60%' : '-120%', y = kind === 'got' ? '-130%' : '10%'; old.animate([{ transform: 'rotate(-2deg)' }, { transform: `translate(${x}, ${y}) rotate(${kind === 'got' ? 18 : -16}deg)`, opacity: 0 }], { duration: 260, easing: 'ease-in' }).finished.finally(() => old.remove()); };
  const paint = () => { const G = S.game, t = R.cardOf(G, G.turn.current).text; if (card.textContent !== t) { card.textContent = t; if (!calm) card.animate?.([{ transform: 'translateY(50px) scale(.9) rotate(3deg)', opacity: 0 }, { transform: 'rotate(-2deg)', opacity: 1 }], { duration: 180, easing: 'ease-out' }); }
    n.replaceChildren(icon('check'), h('b', {}, String(G.turn.got.length)), h('span', { class: 'sr' }, ' guessed')); un.style.visibility = G.turn.history.length ? 'visible' : 'hidden'; };
  const end = () => { const G = R.endTurn(S.game, clock.shown); clock = null; S.clock = null; lock?.release?.().catch?.(() => {}); setGame(G); };
  const press = kind => () => {
    const now = performance.now(); if (now - busy < 250) return; busy = now; tick();
    if (S.game.phase !== 'turn') return;
    S.game = R.answer(S.game, kind, Math.round(clock.shown)); clock.shown = 0; beep(kind === 'got' ? 740 : 300, .08);
    if (S.game.phase === 'review') { clock = null; S.clock = null; save(); render(); } else { save(); toss(kind); paint(); }
  };
  function tick() {
    const now = performance.now(), d = now - last; last = now; if (paused || !clock) return;
    clock.shown += d; if (!timed) return; clock.left -= d; drain(); const s = Math.max(0, Math.ceil(clock.left / 1000));
    if (time.textContent !== String(s)) { time.textContent = s; time.classList.toggle('low', s <= 10); S.clock = { ...clock }; save(); if (s <= 5 && s > 0 && s < warned) { warned = s; beep(520, .06, .15); } }
    if (clock.left <= 0) { beep(180, .7, .4); navigator.vibrate?.(300); end(); }
  }
  const veil = h('button', { type: 'button', class: 'veil', hidden: true, onclick: () => { veil.hidden = true; last = performance.now(); paused = false; wake(); } }, bowl(12, 'hungry'), h('b', {}, 'Paused'), 'Tap to carry on');
  const pause = () => { tick(); paused = true; veil.hidden = false; S.clock = { ...clock }; save(); };
  const vis = () => { if (document.hidden && clock) pause(); };
  document.addEventListener('visibilitychange', vis);
  show(th, timed && bar, h('div', { class: 'row top' }, h('button', { type: 'button', class: 'back', onclick: pause }, icon('pause'), 'Pause'), timed ? time : h('button', { type: 'button', class: 'btn small', onclick: end }, 'End turn'), n),
    h('div', { class: 'middle' }, h('p', { class: 'eyebrow chip' }, R.ROUNDS[g.round].name), deck, un), h('div', { class: 'foot two' }, btn('Skip', press('skip'), 'quiet', 'skip'), btn('Got it', press('got'), 'yes', 'check')), veil);
  if (timed) { time.textContent = Math.ceil(clock.left / 1000); drain(); } paint();
  if (S.clock) { paused = true; veil.hidden = false; } // came back from a reload
  timer = setInterval(tick, 100);
  cleanup = () => { clearInterval(timer); document.removeEventListener('visibilitychange', vis); };
}
function review(g, th) {
  const won = g.turn.review.filter(r => r.got).length;
  show(th, h('div', { class: 'middle top-align' }, h('div', { class: 'row tallyhead' }, h('div', {}, h('p', { class: 'eyebrow' }, g.teams[g.team].name), h('h1', { class: 'big' }, `${won} guessed`)), bowl(10, won ? 'happy' : 'hungry', 'sm')), h('p', { class: 'lead' }, 'Tap a card to fix a mistake.'),
    h('ul', { class: 'checks' }, g.turn.review.map(r => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(r.got), onclick: () => { const y = scrollY; setGame(R.toggle(g, r.id)); scrollTo(0, y); } }, h('span', {}, R.cardOf(g, r.id).text), h('b', {}, icon(r.got ? 'check' : 'bowl'), r.got ? 'Got it' : 'Back in bowl')))))),
    h('div', { class: 'foot' }, btn('Pass the phone on', () => { const G = R.commitTurn(g); if (G.phase === 'over') { log('finish', { scores: G.teams.map(R.total) }); S.saved = [...new Set([...S.cards.map(c => c.text), ...S.saved])].slice(0, 200); } setGame(G); })));
}
const facts = g => { const r = R.results(g); return [
  r.fastest && ['Fastest guess', r.fastest.card.text, (r.fastest.ms / 1000).toFixed(1) + ' seconds'],
  r.hardest && ['Toughest card', r.hardest.text, r.hardest.by ? 'from ' + r.hardest.by : plural(g.stats[r.hardest.id].skips, 'skip')],
  r.bestTurn && ['Best turn', `${plural(r.bestTurn.n, 'card')} in one go`, g.teams[r.bestTurn.team].name]].filter(Boolean); };
const winText = r => r.winners.length > 1 ? 'It’s a tie' : `${r.winners[0].name} wins`;
function over(g) {
  const r = R.results(g);
  const again = same => { log('again', same ? 'same' : 'new'); same ? startGame() : go('fill', { cards: [], guests: [], game: null }); };
  const most = Math.max(1, R.total(r.ranked[0]));
  show('home', h('div', { class: 'finale' }, confetti(), bowl(12, 'win', 'xl enter')), h('div', { class: 'mid' }, h('p', { class: 'eyebrow' }, 'Final score'), h('h1', { class: 'big' }, winText(r))),
    h('ul', { class: 'bars' }, r.ranked.map(t => h('li', { 'aria-label': `${t.name}: ${R.total(t)} points. Rounds: ${t.rounds.join(', ')}` }, h('div', { class: 'row' }, badge(g.teams.indexOf(t)), h('span', {}, t.name), h('b', { class: 'sum' }, String(R.total(t)))),
      h('div', { class: 'track' }, t.rounds.map((x, i) => x > 0 && h('i', { class: 'p' + i, style: `width:${x / most * 100}%` }, String(x))))))),
    h('p', { class: 'key' }, R.ROUNDS.map((x, i) => h('span', {}, h('i', { class: 'p' + i }), x.name))),
    h('dl', { class: 'facts' }, facts(g).map(([a, b, c]) => h('div', {}, h('dt', {}, a), h('dd', {}, b, h('small', {}, c))))),
    h('div', { class: 'stack' }, btn('Play again, new cards', () => again(false), '', 'play'), btn('Rematch, same cards', () => again(true), 'quiet', 'again'), btn('Share the recap', () => shareRecap(g), 'quiet', 'share'), h('button', { type: 'button', class: 'link', onclick: () => go('home') }, 'Home')));
}
async function shareRecap(g) {
  const r = R.results(g), c = h('canvas', { width: 1080, height: 1350 }), x = c.getContext('2d'), body = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  await document.fonts?.load('40px "Bowlby One"').catch(() => {});
  const line = (t, y, w, s, col, left = 80, max = 920) => { x.fillStyle = col; do { x.font = w ? `${w} ${s}px ${body}` : `${s}px "Bowlby One", ${body}`; s -= 2; } while (x.measureText(t).width > max && s > 20); x.fillText(t, left, y); };
  x.fillStyle = '#07624a'; x.fillRect(0, 0, 1080, 1350); line('Bowlful', 125, 0, 52, '#ffd23f');
  try { x.drawImage(await toImage(bowl(12, 'win')), 660, 40, 370, 323); } catch { /* drawing is optional */ }
  line(winText(r), 330, 0, 92, '#fff', 80, 580);
  let y = 430; const most = Math.max(1, R.total(r.ranked[0]));
  for (const t of r.ranked) { line(t.name, y, 800, 40, '#fff', 80, 700); line(String(R.total(t)), y, 0, 44, '#fff', 900, 120); let px = 80; t.rounds.forEach((v, i) => { const w = v / most * 920; x.fillStyle = ['#2f7bff', '#ffb000', '#f0357f'][i]; x.fillRect(px, y + 18, Math.max(0, w - 4), 30); px += w; }); y += 108; }
  y += 30; const step = Math.min(200, (1310 - y) / 3);
  for (const [a, b, d] of facts(g)) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(60, y - 36, 960, step - 18, 14); x.fill(); line(a, y + 4, 700, 28, '#4a5a78'); line(b, y + 54, 800, 46, '#14213d'); line(d, y + step - 72, 600, 28, '#4a5a78'); y += step; }
  c.toBlob(async blob => {
    const file = new File([blob], 'bowlful-recap.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}
/* Local tally for the go / no-go test. Nothing leaves the phone unless the host shares it. */
function notes() {
  const c = e => S.log.filter(x => x.e === e), sum = e => c(e).reduce((a, x) => a + (x.d || 0), 0);
  const st = c('start'), waits = st.map(s => { const b = c('setup').filter(x => x.t <= s.t).pop(); return b && (s.t - b.t) / 60000; }).filter(x => x != null);
  const rows = [['Games started', st.length], ['Games finished', c('finish').length], ['Chose to play again', c('again').length], ['People who wrote cards on this phone', c('pass').length], ['Guests who joined by code', c('scan').length], ['Cards written by guests', sum('pass') + sum('scan')], ['First setup time', waits.length ? waits[0].toFixed(1) + ' min' : 'none yet']];
  show('home', back('Home', 'home'), h('h1', {}, 'Test notes'), h('p', { class: 'lead' }, 'Counted on this phone only. No names or card text are included.'), h('dl', { class: 'facts tally' }, rows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, String(b))))),
    h('p', { class: 'hint' }, 'Also write down: did guests need help adding cards, and did anyone ask where to get it?'),
    h('div', { class: 'stack' }, btn('Share these numbers', () => { const t = 'Bowlful test\n' + rows.map(r => r.join(': ')).join('\n'); share({ text: t }, t); }), btn('Reset for a new group', () => { if (confirm('Clear the tally, saved cards and current game?')) { S = blank(); go('home'); } }, 'quiet')));
}

const screens = { home, fill, pass, scan, teams, game: play, notes };
function render() {
  if (location.hash === '#join') return join();
  if (location.hash.startsWith('#c=')) return incoming(location.href);
  (screens[S.screen] ?? home)();
}
addEventListener('hashchange', render);
// Another tab on this phone added guest cards: pick them up unless a turn is running.
addEventListener('storage', e => { if (e.key === KEY && e.newValue && S.game?.phase !== 'turn') { try { S = { ...blank(), ...JSON.parse(e.newValue) }; if (S.screen !== 'pass') render(); } catch { /* ignore */ } } });
render();
