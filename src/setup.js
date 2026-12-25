import * as R from './rules.js';
import jsQR from 'jsqr';
import { DECKS, OCCASIONS } from './decks.js';
import { bowl, icon, badge, ROUND_MOODS } from './art.js';
import { h, btn, link, pick, show, toast, qr, share, hosted, base, plural, onLeave, ios, installed } from './ui.js';
import { S, save, go, redraw, log, newId, bowlCount, addPerson, seatPeople, acceptGuest, startGame, quickGame, crew, leader, same, decksFor, freshGame } from './state.js';
import { cardForm, occasion, draft } from './guest.js';
import { arm, play, setMuted } from './sound.js';

const back = (label, screen) => h('button', { type: 'button', class: 'back', onclick: () => go(screen) }, icon('back'), label);

export function home() {
  const live = S.game && S.game.phase !== 'over', filling = !live && !S.game && S.cards.length > 0;
  const sure = () => (!live && !filling) || confirm(live ? 'Leave the game in progress?' : `Empty the bowl? ${plural(S.cards.length, 'card')} will be lost.`);
  show('home', 'home',
    h('div', { class: 'row topbar' }, h('span'), h('button', { type: 'button', class: 'mini plain', id: 'snd', 'aria-pressed': String(!S.muted), 'aria-label': 'Sound', onclick: () => { S.muted = !S.muted; setMuted(S.muted); save(); if (!S.muted) { arm(); play('go'); } redraw(); } }, icon(S.muted ? 'mute' : 'sound'), S.muted ? 'Sound off' : 'Sound on')),
    h('header', { class: 'hero' }, bowl(28, 'hello', 'xl'), h('h1', {}, 'Bowlful'), h('p', { class: 'lead' }, 'The party game about the people in the room.')),
    h('div', { class: 'stack' }, live && btn('Resume game', () => go('game'), '', 'play'), S.game?.phase === 'over' && btn('Back to the last results', () => go('game'), 'quiet', 'star'),
      filling && btn(`Keep filling the bowl (${plural(S.cards.length, 'card')})`, () => go('fill'), '', 'bowl'),
      btn(live || filling ? 'Start a new game' : 'Start a game', () => { if (!sure()) return; arm(); log('setup'); S.crewId = null; go('who', { ...freshGame(), people: [] }); }, live || filling ? 'quiet' : ''),
      btn('Quick game, no writing', () => { if (!sure()) return; arm(); log('setup'); go('split'); }, 'quiet', 'bolt')),
    S.crews.length > 0 && h('section', { class: 'crews' }, h('h2', {}, 'Your groups'), S.crews.map(c => { const top = leader(c); return h('button', { type: 'button', class: 'crew', onclick: () => {
      if (!sure()) return; arm(); log('setup'); S.crewId = c.id; go('fill', { ...freshGame(), occasion: c.occasion, decks: decksFor(c.occasion), people: [...c.people] }); } },
      bowl(10, 'happy'), h('span', {}, h('b', {}, c.name), h('small', {}, plural(c.games, 'game') + (top ? ` · ${top.name} leads with ${plural(top.n, 'win')}` : c.people.length ? ` · ${plural(c.people.length, 'player')}` : ''))), icon('next')); }),
      link('Manage groups', () => go('groups'))),
    h('section', { class: 'how' }, h('p', { class: 'lead mid' }, 'Everyone writes a few cards. Then you guess the same cards three ways, and it gets sillier each time.'),
      h('ol', { class: 'trio' }, R.CLASSIC.map((id, i) => h('li', { class: 'p' + i }, bowl(8, ROUND_MOODS[id]), h('b', {}, R.ROUNDS[id].name))))),
    ios && hosted && !installed() && h('p', { class: 'panel hint' }, h('b', {}, 'Playing on an iPhone? '), 'Tap Share, then Add to Home Screen, and open Bowlful from there. Safari may clear saved groups after a week without a visit.'),
    S.log.length > 0 && link('Test notes', () => go('notes')));
}
export function split() {
  show('home', 'split', back('Home', 'home'), h('div', { class: 'middle' }, bowl(14, 'talk'), h('h1', {}, 'Split into two teams'), h('ol', { class: 'nums' }, ['Sit so you can see your teammates.', 'One player holds the phone and gives clues. Their team guesses as many cards as they can.', 'When time runs out, pass the phone to the other team.'].map(t => h('li', {}, t)))),
    h('div', { class: 'foot' }, btn('We’re ready', () => { arm(); quickGame(); }, '', 'play')));
}
export function groups() {
  show('home', 'groups', back('Home', 'home'), h('h1', {}, 'Your groups'), S.crews.length ? h('ul', { class: 'list panel' }, S.crews.map(c => h('li', {}, h('span', {}, c.name, h('small', {}, ' ' + plural(c.games, 'game'))),
    h('button', { type: 'button', class: 'mini', 'aria-label': 'Delete ' + c.name, onclick: () => { if (confirm(`Delete ${c.name} and its saved cards?`)) go('groups', { crews: S.crews.filter(x => x.id !== c.id), crewId: S.crewId === c.id ? null : S.crewId }); } }, 'Delete')))) : h('p', { class: 'lead' }, 'Save a group at the end of a game and it shows up here.'));
}
export function who() {
  show('home', 'who', back('Home', 'home'), h('h1', {}, 'Who’s in the room?'), h('p', { class: 'lead' }, 'So the card ideas fit your crowd.'),
    h('div', { class: 'tiles' }, OCCASIONS.map((o, i) => h('button', { type: 'button', class: 'tile k' + i, onclick: () => go('fill', { occasion: o.id, decks: decksFor(o.id) }) }, bowl(8, o.id), h('b', {}, o.name)))));
}
export function fill() {
  const has = t => S.cards.some(c => same(c.text, t)), unused = S.saved.filter(t => !has(t)), n = bowlCount(), need = Math.max(0, R.MIN_CARDS - n);
  const step = d => go('fill', { topUp: Math.max(0, Math.min(40, S.topUp + d)) });
  const by = Object.entries(S.cards.reduce((a, c) => ({ ...a, [c.by || 'Guest']: (a[c.by || 'Guest'] ?? 0) + 1 }), {}));
  const hint = !S.cards.length ? 'Everyone writes about four cards. Keep them secret until they come up.' : n < 12 ? 'Good start. Keep going.' : n < 20 ? (S.people.length && S.people.length < 5 ? 'Plenty for a small group.' : 'Nearly there. 24 to 32 cards is ideal.') : n <= 45 ? `Great bowl. About ${Math.round(n * .85 / 5) * 5} minutes of play.` : 'That’s a big bowl. Expect a long game.';
  show('home', 'fill', back('Home', 'home'), h('h1', {}, crew() ? crew().name : 'Fill the bowl'), h('p', { class: 'lead' }, hint),
    h('div', { class: 'bowlbox' }, bowl(n, n < R.MIN_CARDS ? 'hungry' : n < 16 ? 'calm' : 'happy'), h('p', { class: 'count big-count', role: 'status' }, plural(n, 'card') + ' in the bowl')),
    by.length > 0 && h('ul', { class: 'who', 'aria-label': 'Who has added cards' }, by.map(([p, k]) => h('li', {}, p, h('b', {}, String(k))))),
    h('div', { class: 'stack' }, btn(S.cards.length ? 'Next person writes cards' : 'Pass this phone around', () => go('pass'), n >= 16 ? 'quiet' : '', 'phone'),
      hosted ? btn('Join from other phones', () => go('scan'), 'quiet', 'scan') : h('p', { class: 'hint' }, 'Guests can join from their own phones once this page is online.')),
    h('details', { class: 'panel', id: 'mix', open: S.topUp > 0 || S.mixOpen, ontoggle: e => { S.mixOpen = e.target.open; } }, h('summary', {}, 'Mix in ready-made cards', S.topUp > 0 && h('b', {}, ' +' + S.topUp)),
      h('div', { class: 'row' }, h('span', {}, 'How many?'), h('div', { class: 'stepper' }, h('button', { type: 'button', id: 'less', 'aria-label': 'Fewer ready-made cards', disabled: !S.topUp, onclick: () => step(-5) }, icon('minus')), h('output', {}, String(S.topUp)), h('button', { type: 'button', id: 'moar', 'aria-label': 'More ready-made cards', disabled: S.topUp >= 40, onclick: () => step(5) }, icon('plus')))),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Kinds of cards' }, DECKS.map(d => pick(d.name, S.decks.includes(d.id), () => { const on = S.decks.includes(d.id); if (on && S.decks.length === 1) return toast('Keep at least one kind'); go('fill', { decks: on ? S.decks.filter(x => x !== d.id) : [...S.decks, d.id], topUp: S.topUp || 10 }); }, null, 'd-' + d.id))),
      unused.length > 0 && btn(`Add ${plural(Math.min(unused.length, 30), 'old card')} from last time`, () => { const r = R.addCards(S.cards, R.deal(unused, 1)[0].slice(0, 30), 'Last time'); go('fill', { cards: r.cards }); }, 'quiet', 'again')),
    S.cards.length > 0 && h('details', { class: 'panel', id: 'peek', open: S.peekOpen, ontoggle: e => { S.peekOpen = e.target.open; } }, h('summary', {}, 'Check or remove cards (spoilers)'), h('ul', { class: 'list' }, S.cards.map(c => h('li', {}, h('span', {}, c.text, c.by && h('small', {}, ' ' + c.by)),
      h('button', { type: 'button', class: 'mini', 'aria-label': 'Remove ' + c.text, onclick: () => go('fill', { cards: S.cards.filter(x => x.id !== c.id) }) }, 'Remove'))))),
    h('div', { class: 'foot' }, h('button', { type: 'button', class: 'btn' + (n >= 16 ? '' : ' quiet'), disabled: need > 0, onclick: () => { S.peekOpen = false; if (S.occasion === 'kids' && !S.kidsAsked && (S.kidsAsked = true) && S.people.length && S.people.length < 4) S.coop = true; go('teams'); } }, need ? `Add ${need} more to play` : S.people.length && S.people.length < 4 ? 'Choose how to play' : 'Make teams')));
}
export function pass() {
  const id = 'pass' + S.gameId;
  show('home', 'pass', h('button', { type: 'button', class: 'back', onclick: () => { draft.set(id); go('fill'); } }, icon('back'), 'Bowl'), cardForm({ id, occ: occasion(S.occasion), few: S.oneEach, tonight: S.oneEach || S.log.some(x => x.e === 'finish' && Date.now() - x.t < 6 * 36e5), title: S.oneEach ? 'One new card each' : 'Write your cards', submit: S.oneEach ? 'Drop it in the bowl' : 'Drop them in the bowl', done(name, texts) {
    const twin = name && !S.oneEach && S.cards.some(c => c.by && same(c.by, name)); arm(); const r = R.addCards(S.cards, texts, name || 'Guest'), dup = texts.length - r.added; log('pass', r.added); S.cards = r.cards; if (name) addPerson(name); save(); play('drop');
    show('home', 'dropped', h('div', { class: 'middle' }, bowl(bowlCount(), 'happy', 'drop xl'), h('h1', {}, 'In the bowl!'), h('p', { class: 'lead' }, dup ? `${plural(r.added, 'card')} added. ${plural(dup, 'card')} already in there. Great minds.` : `${plural(r.added, 'card')} added. ${plural(bowlCount(), 'card')} in total.`), twin && h('p', { class: 'hint' }, `Two people called ${name}? Add the second one as “${name} 2” on the teams screen.`)),
      h('div', { class: 'foot' }, btn('Pass to the next person', () => go('pass'), '', 'phone'), btn('Everyone is done', () => go('fill'), 'quiet')));
  } }));
}
export function scan() {
  S.gameId ||= newId(); const url = base + `#join=${S.occasion}.${S.gameId}`, status = h('p', { class: 'count', role: 'status' }, plural(S.cards.length, 'card') + ' in the bowl');
  const paste = h('input', { id: 'paste', autocomplete: 'off', placeholder: 'https://…', 'aria-label': 'Guest’s link' });
  const video = h('video', { muted: true, hidden: true, playsinline: '' }); let stream, raf, stopped = false;
  const code = qr(url, 'Code guests scan to join'), step = h('ol', { class: 'nums' }, h('li', {}, 'Guests scan this with their camera and write cards.'), h('li', {}, 'Each guest gets a code. You scan it here.'));
  const start = btn('Scan a guest’s code', async () => {
    arm(); try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); } catch { toast('No camera access. Guests can pass this phone instead.'); return; }
    if (stopped) return stream.getTracks().forEach(t => t.stop());
    code.hidden = step.hidden = start.hidden = true; video.hidden = again.hidden = false; video.srcObject = stream; await video.play();
    status.textContent = 'Point at a guest’s finished code';
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let wide = false, lastTry = 0, lastMsg = '', lastAt = 0;
    const tick = now => {
      if (stopped) return; raf = requestAnimationFrame(tick);
      if (now - lastTry < 150 || video.readyState < 2) return; lastTry = now;
      // Alternate a sharp centre crop, for dense codes, with the whole view, for codes off to one side.
      const W = video.videoWidth, H = video.videoHeight; wide = !wide;
      if (wide) { const k = Math.min(1, 720 / Math.max(W, H)); c.width = W * k; c.height = H * k; x.drawImage(video, 0, 0, c.width, c.height); }
      else { const m = Math.min(W, H, 1080); c.width = c.height = m; x.drawImage(video, (W - m) / 2, (H - m) / 2, m, m, 0, 0, m, m); }
      const hit = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
      if (!hit || (hit.data === lastMsg && now - lastAt < 4000)) return; lastMsg = hit.data; lastAt = now;
      const r = acceptGuest(hit.data);
      if (r.added != null) { play('drop'); navigator.vibrate?.(60); video.classList.remove('hit'); void video.offsetWidth; video.classList.add('hit'); status.textContent = `${r.g.name}: ${plural(r.added, 'card')} ${r.changed ? 'updated' : 'added'}. ${S.cards.length} in the bowl.`; }
      else status.textContent = r.dup ? `${r.g.name} is already in the bowl.` : hit.data === url ? 'That’s the join code. Scan the one on the guest’s phone after they finish.' : 'That code isn’t from this game.';
    };
    raf = requestAnimationFrame(tick);
  }, '', 'scan');
  const again = btn('Show the join code again', redraw, 'quiet'); again.hidden = true;
  show('home', 'scan', back('Bowl', 'fill'), h('h1', {}, 'Join from any phone'), step, code, video, status,
    h('div', { class: 'stack' }, start, again, btn('Everyone is in', () => go('fill'), 'quiet'), h('details', { class: 'panel' }, h('summary', {}, 'Paste a guest’s link'), h('form', { class: 'adder', onsubmit: e => { e.preventDefault(); const r = acceptGuest(paste.value.trim()); paste.value = ''; if (r.bad) return toast('That isn’t a finished Bowlful link'); play('drop'); status.textContent = r.dup ? `${r.g.name} is already in the bowl.` : `${r.g.name}: ${plural(r.added, 'card')} ${r.changed ? 'updated' : 'added'}. ${S.cards.length} in the bowl.`; toast(status.textContent); } }, paste, h('button', { type: 'submit', class: 'btn small quiet' }, 'Add'))), link('Send the link instead', () => share({ title: 'Bowlful', text: 'Add your cards for the party game', url }, url), 'share')));
  onLeave(() => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); });
}
export function incoming(raw) {
  const g = R.unpackGuest(raw), leave = () => { history.replaceState(null, '', base); redraw(); };
  if (!g) return show('home', 'bad', h('h1', {}, 'That link is broken'), h('p', { class: 'lead' }, 'Ask your guest to send it again.'), h('div', { class: 'stack' }, btn('Go to Bowlful', leave)));
  const busy = S.game && S.game.phase !== 'over';
  show('home', 'incoming', bowl(g.cards.length * 2, 'happy'), h('h1', {}, `${g.name} sent ${plural(g.cards.length, 'card')}`), h('p', { class: 'lead' }, busy ? 'You’re in the middle of a game, so these have to wait for the next one.' : 'Hosting the game on this phone? Add them to your bowl.'),
    h('div', { class: 'stack' }, !busy && btn('Add to my bowl', () => { const r = acceptGuest(raw); toast(r.dup ? 'Those are already in' : plural(r.added, 'card') + ' added'); S.screen = 'fill'; save(); leave(); }), btn(busy ? 'Back to the game' : 'Not now', leave, 'quiet')));
}
export function teams() {
  seatPeople(); const n = S.teams.length, few = S.people.length > 0 && S.people.length < 4;
  const sec = (label, val) => h('button', { type: 'button', id: 's' + val, 'aria-pressed': String(S.secs === val), onclick: () => go('teams', { secs: val }) }, label);
  const mode = (label, v) => h('button', { type: 'button', id: 'm' + v, 'aria-pressed': String(S.coop === v), onclick: () => go('teams', { coop: v }) }, label);
  const add = h('form', { class: 'adder', onsubmit: e => { e.preventDefault(); if (addPerson(who.value)) { redraw(); document.getElementById('addp')?.focus(); } else if (who.value.trim()) toast(S.people.length >= 24 ? 'That’s the most players a game can hold' : 'That name is already here');  } });
  const who = h('input', { id: 'addp', maxLength: R.MAX_NAME, autocomplete: 'off', placeholder: 'Add a player', 'aria-label': 'Add a player' }); add.append(who, h('button', { type: 'submit', class: 'btn small quiet' }, 'Add'));
  const chip = (p, t) => h('span', { class: 'person' }, h('button', { type: 'button', id: 'pl-' + p, disabled: S.coop, 'aria-label': S.coop ? p : `${p}, move to the next team`, onclick: () => { const to = (t + 1) % n; S.teams = S.teams.map((x, i) => ({ ...x, players: i === t ? x.players.filter(y => y !== p) : i === to ? [...x.players, p] : x.players })); redraw(); save(); } }, p), h('button', { type: 'button', 'aria-label': 'Remove ' + p, onclick: () => { S.people = S.people.filter(x => x !== p); go('teams'); } }, icon('x')));
  show('home', 'teams', back('Bowl', 'fill'), h('h1', {}, S.coop ? 'All together' : 'Teams'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'How to play' }, mode('Teams', false), mode('All together', true)),
    h('p', { class: 'lead' }, S.coop ? 'One team against the bowl. Empty it in as few turns as you can. Best for two or three people.' : S.people.length ? 'Tap a name to switch teams. The phone goes to each player in turn.' : 'Add names and the game says whose turn it is. Or skip that and just play.', few && !S.coop && ' With so few of you, try All together.'),
    S.coop ? h('div', { class: 'panel team' }, h('div', { class: 'people' }, S.people.map(p => chip(p, 0))))
      : h('div', { class: 'names' }, S.teams.map((t, i) => h('div', { class: 'panel team' }, h('div', { class: 'row' }, badge(i), h('input', { id: 'tn' + i, value: t.name, maxLength: R.MAX_NAME, 'aria-label': `Team ${i + 1} name`, onfocus: e => e.target.select(), oninput: e => { S.teams[i].name = e.target.value; save(); } }),
        n > 2 && h('button', { type: 'button', class: 'mini plain', 'aria-label': 'Remove team ' + (i + 1), onclick: () => go('teams', { teams: S.teams.filter((_, k) => k !== i) }) }, icon('x'))), t.players.length > 0 && h('div', { class: 'people' }, t.players.map(p => chip(p, i)))))),
    add, !S.coop && h('div', { class: 'links' }, S.people.length > 2 && link('Shuffle teams', () => { const d = R.deal(S.people, n); go('teams', { teams: S.teams.map((t, i) => ({ ...t, players: d[i] })) }); play('drop'); }, 'again'), n < 4 && link('Add a team', () => go('teams', { teams: [...S.teams, { name: 'Team ' + [1, 2, 3, 4].find(k => !S.teams.some(t => t.name === 'Team ' + k)), players: [] }] }), 'plus')),
    h('details', { class: 'panel', id: 'clock', open: S.clockOpen, ontoggle: e => { S.clockOpen = e.target.open; } }, h('summary', {}, S.secs ? `${S.secs} seconds per turn` : 'No clock'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Time per turn' }, sec('30s', 30), sec('45s', 45), sec('60s', 60), sec('90s', 90), sec('Off', 0)), ios && h('p', { class: 'hint' }, 'Turn off silent mode to hear the buzzer.')),
    h('div', { class: 'foot' }, btn(`Play with ${plural(bowlCount(), 'card')}`, () => { arm(); if (!S.coop && S.people.length && S.teams.some(t => !t.players.length)) toast('Tip: one team has no names yet'); startGame(); }, '', 'play')));
}
/** Local tally for the test. Nothing leaves the phone unless the host shares it. */
export function notes() {
  const c = e => S.log.filter(x => x.e === e), sum = e => c(e).reduce((a, x) => a + (x.d || 0), 0);
  const waits = c('start').map(s => { const b = c('setup').filter(x => x.t <= s.t).pop(); return b && (s.t - b.t) / 60000; }).filter(x => x != null);
  const rows = [['Games started', c('start').length], ['Games finished', c('finish').length], ['Chose to play again', c('again').length], ['Bonus rounds', c('bonus').length], ['People who wrote cards on this phone', c('pass').length], ['Guests who joined by code', c('scan').length], ['Cards written by guests', sum('pass') + sum('scan')], ['First setup time', waits.length ? waits[0].toFixed(1) + ' min' : 'none yet']];
  show('home', 'notes', back('Home', 'home'), h('h1', {}, 'Test notes'), h('p', { class: 'lead' }, 'Counted on this phone only. No names or card text are included.'), h('dl', { class: 'facts tally' }, rows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, String(b))))),
    h('p', { class: 'hint' }, 'Also write down: did guests need help adding cards, and did anyone ask where to get it?'),
    h('div', { class: 'stack' }, btn('Share these numbers', () => { const t = 'Bowlful test\n' + rows.map(r => r.join(': ')).join('\n'); share({ text: t }, t); }, '', 'share'), btn('Clear these numbers', () => { if (confirm('Clear the tally? Your groups stay.')) go('home', { log: [] }); }, 'quiet')));
}
