import * as setup from './setup.js';
import { game } from './play.js';
import { night } from './end.js';
import { join, draft } from './guest.js';
import { S, onRender, go } from './state.js';

const { incoming, ...rest } = setup, screens = { ...rest, game, night };
function render() {
  const m = /^#join(?:=(\w+)(?:\.(\w+))?)?$/.exec(location.hash);
  if (m) return join(m[1], m[2]);
  if (location.hash.startsWith('#c=')) return incoming(location.href);
  (screens[S.screen] ?? setup.home)();
  if (S.screen !== 'home' && !history.state?.inside) history.pushState({ inside: true }, '');
}
// The phone's Back button or swipe goes up one screen instead of leaving the game.
const UP = { pass: 'fill', scan: 'fill', teams: 'fill', night: 'game' };
addEventListener('popstate', () => { if (location.hash || history.state?.inside || S.screen === 'home') return; if (S.screen === 'pass') draft.set('pass' + S.gameId); go(UP[S.screen] ?? 'home'); });
document.addEventListener('touchstart', () => {}, { passive: true }); // lets Safari show pressed buttons
onRender(render);
addEventListener('hashchange', render);
render();
if (window.isSecureContext && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
