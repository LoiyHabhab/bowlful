import * as setup from './setup.js';
import { game } from './play.js';
import { night } from './end.js';
import { join } from './guest.js';
import { S, onRender } from './state.js';

const { incoming, ...rest } = setup, screens = { ...rest, game, night };
function render() {
  const m = /^#join(?:=(\w+)(?:\.(\w+))?)?$/.exec(location.hash);
  if (m) return join(m[1], m[2]);
  if (location.hash.startsWith('#c=')) return incoming(location.href);
  (screens[S.screen] ?? setup.home)();
}
onRender(render);
addEventListener('hashchange', render);
render();
if (window.isSecureContext && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
