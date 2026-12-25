import * as R from './rules.js';
import { bowl, icon, badge, confetti, toImage, ROUND_MOODS } from './art.js';
import { h, btn, link, show, toast, plural } from './ui.js';
import { S, save, go, log, setGame, startGame, quickGame, oneEach, crew, saveCrew, freshGame, MAX_CREWS } from './state.js';
import { arm, play as sound } from './sound.js';

const cls = i => 'p' + Math.min(i, 4);
const facts = g => {
  const r = R.results(g), night = S.night != null && R.cardOf(g, S.night), many = Object.keys(g.givers).length > 1; return [
    night && ['Card of the night', night.text, night.by ? 'written by ' + night.by : 'chosen by the room'],
    many && r.star && ['Star clue-giver', r.star.name, plural(r.star.n, 'card') + ' guessed'],
    r.fastest && ['Fastest guess', r.fastest.card.text, (r.fastest.ms / 1000).toFixed(1) + ' seconds' + (r.fastest.by ? ' with ' + r.fastest.by : '')],
    r.hardest && ['Toughest card', r.hardest.text, r.hardest.by ? 'written by ' + r.hardest.by : plural(g.stats[r.hardest.id].skips, 'skip')],
    !many && r.bestTurn && ['Best turn', `${plural(r.bestTurn.n, 'card')} in one go`, r.bestTurn.by ?? g.teams[r.bestTurn.team].name]].filter(Boolean);
};
const headline = g => { const r = R.results(g); return R.isCoop(g) ? `Done in ${plural(g.turns, 'turn')}` : r.winners.length > 1 ? 'It’s a tie' : `${r.winners[0].name} wins`; };
export function over(g) {
  const r = R.results(g), coop = R.isCoop(g), most = Math.max(1, R.total(r.ranked[0])), left = R.BONUS.filter(b => !g.rounds.includes(b));
  const again = same => { arm(); log('again', same ? 'same' : 'new'); same ? startGame(g.cards) : go('fill', { ...freshGame(), coop: S.coop }); };
  const save1 = h('form', { class: 'adder', onsubmit: e => { e.preventDefault(); const n = R.clean(nm.value, 24); if (!n) return nm.focus(); if (S.crews.length >= MAX_CREWS) return toast('That’s the limit. Delete an old group first.'); saveCrew(n, g); toast(n + ' saved'); go('game'); } });
  const nm = h('input', { id: 'crew', maxLength: 24, autocomplete: 'off', placeholder: 'Name this group', 'aria-label': 'Name this group' }); save1.append(nm, h('button', { type: 'submit', class: 'btn small quiet' }, 'Save'));
  show('home', 'over', h('div', { class: 'finale' }, confetti(), bowl(12, 'win', 'xl enter')), h('div', { class: 'mid' }, h('p', { class: 'eyebrow' }, coop ? 'You emptied the bowl' : 'Final score'), h('h1', { class: 'big' }, headline(g)),
    coop && h('p', { class: 'lead' }, `${r.pace.toFixed(1)} cards a turn. `, !g.secs ? '' : S.newBest ? 'Your best yet!' : S.bests[g.secs] > r.pace + .05 ? `Your best with this clock is ${S.bests[g.secs].toFixed(1)}.` : 'That’s the one to beat.')),
    coop ? h('div', { class: 'trio turns' }, g.rounds.map((id, i) => h('div', { class: cls(i) }, h('strong', {}, String(g.perRound?.[i] ?? 0)), h('b', {}, R.ROUNDS[id].name)))) : h('ul', { class: 'bars' }, r.ranked.map(t => h('li', { 'aria-label': `${t.name}: ${plural(R.total(t), 'point')}. By round: ${t.rounds.join(', ')}` }, !coop && h('div', { class: 'row' }, badge(g.teams.indexOf(t)), h('span', {}, t.name), h('b', { class: 'sum' }, String(R.total(t)))),
      h('div', { class: 'track' }, t.rounds.map((x, i) => x > 0 && h('i', { class: cls(i), style: `width:${x / most * 100}%` }, String(x))))))),
    !coop && h('p', { class: 'key' }, g.rounds.map((id, i) => h('span', {}, h('i', { class: cls(i) }), R.ROUNDS[id].name))),
    h('div', { class: 'stack' }, S.quick ? [btn('Another quick game', () => { arm(); log('again', 'quick'); quickGame(); }, '', 'play'), btn('Write our own cards', () => { log('again', 'write'); go('who', { ...freshGame(), people: [] }); }, 'quiet', 'plus')]
      : [btn('Play again', () => { arm(); log('again', 'one'); oneEach(g); }, '', 'play'), btn('Start with an empty bowl', () => again(false), 'quiet', 'bowl')],
      btn('Vote for card of the night', () => go('night', { nightAll: false }), 'quiet', 'star')),
    left.length > 0 && g.rounds.length < 5 && h('section', { class: 'panel bonus' }, h('b', {}, 'One more round?'), h('span', { class: 'hint' }, 'Same cards, new rule. Scores carry on.'), h('div', { class: 'trio' }, left.map((id, i) => h('button', { type: 'button', class: 'q' + i, onclick: () => { arm(); log('bonus', id); setGame(R.addRound(g, id)); } }, bowl(8, ROUND_MOODS[id]), h('b', {}, R.ROUNDS[id].name))))),
    h('dl', { class: 'facts' }, facts(g).map(([a, b, c]) => h('div', {}, h('dt', {}, a), h('dd', {}, b, h('small', {}, c))))),
    h('div', { class: 'stack' }, btn('Share the recap', () => shareRecap(g), 'quiet', 'share'), btn('Rematch, same cards', () => again(true), 'quiet', 'again')),
    crew() ? h('p', { class: 'count' }, `Saved to ${crew().name}: ${plural(crew().games, 'game')}`) : h('section', { class: 'panel' }, h('b', {}, 'Playing together again?'), h('span', { class: 'hint' }, 'Save the players, cards and wins on this phone.'), save1),
    link('Home', () => go('home')));
}
export function night() {
  const g = S.game; if (g?.phase !== 'over') return go('home');
  show('home', 'night', h('button', { type: 'button', class: 'back', onclick: () => go('game') }, icon('back'), 'Results'), h('h1', {}, 'Card of the night'), h('p', { class: 'lead' }, 'Read them out loud. The loudest cheer wins.'),
    h('ul', { class: 'checks' }, (S.nightAll ? g.cards : R.finalists(g)).map(c => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(S.night === c.id), onclick: () => { sound('win'); go('game', { night: c.id }); } }, h('span', {}, c.text), S.night === c.id && h('b', {}, icon('star')))))), !S.nightAll && g.cards.length > 4 && link('See all the cards', () => go('night', { nightAll: true })));
}
async function shareRecap(g) {
  const r = R.results(g), coop = R.isCoop(g), c = h('canvas', { width: 1080, height: 1350 }), x = c.getContext('2d'), body = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  await document.fonts?.load('40px "Bowlby One"').catch(() => {});
  const line = (t, y, w, s, col, left = 80, max = 920) => { x.fillStyle = col; do { x.font = w ? `${w} ${s}px ${body}` : `${s}px "Bowlby One", ${body}`; s -= 2; } while (x.measureText(t).width > max && s > 20); x.fillText(t, left, y); };
  x.fillStyle = '#07624a'; x.fillRect(0, 0, 1080, 1350); line(crew()?.name ?? 'Bowlful', 125, 0, 52, '#ffd23f', 80, 560);
  try { x.drawImage(await toImage(bowl(12, 'win')), 660, 40, 370, 323); } catch { /* the drawing is optional */ }
  line(headline(g), 330, 0, 92, '#fff', 80, 580);
  let y = 430; const most = Math.max(1, R.total(r.ranked[0]));
  for (const t of r.ranked) { line(coop ? `${r.pace.toFixed(1)} cards a turn` : t.name, y, 800, 40, '#fff', 80, 700); if (!coop) line(String(R.total(t)), y, 0, 44, '#fff', 900, 120); let px = 80; t.rounds.forEach((v, i) => { const w = v / most * 920; x.fillStyle = ['#2f7bff', '#ffb000', '#f0357f', '#8f5bff', '#2ed3b7'][i]; x.fillRect(px, y + 18, Math.max(0, w - 4), 30); px += w; }); y += 108; }
  y += 30; const f = facts(g).slice(0, r.ranked.length > 3 ? 2 : 3), step = Math.min(200, (1250 - y) / f.length);
  for (const [a, b, d] of f) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(60, y - 36, 960, step - 18, 14) : x.rect(60, y - 36, 960, step - 18); x.fill(); line(a, y + 4, 700, 28, '#4a5a78'); line(b, y + 54, 800, 46, '#14213d'); line(d, y + step - 72, 600, 28, '#4a5a78'); y += step; }
  if (/^https:/.test(location.protocol)) line('Play free at ' + location.host + location.pathname.replace(/\/$/, ''), 1310, 700, 32, '#c9efe0');
  c.toBlob(async blob => {
    const file = new File([blob], 'bowlful-recap.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  });
}
