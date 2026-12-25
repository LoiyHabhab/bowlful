// Small synthesised sounds: nothing to download, nothing to license.
let ctx, master, muted = false;
export const setMuted = m => { muted = m; };
/** Browsers only allow sound after a tap, so call this from tap handlers. */
export function arm() {
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume();
  } catch { /* silent */ }
}
function note(f, at = 0, len = .14, { type = 'triangle', vol = .5, to = f } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len + .02);
}
const FX = {
  // each correct card in a streak climbs a pentatonic scale
  got: n => { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(n, 9)] / 12); note(f, 0, .1); note(f * 1.5, .06, .18, { vol: .35 }); },
  skip: () => note(330, 0, .16, { to: 180, vol: .35 }),
  tick: () => note(880, 0, .05, { type: 'square', vol: .12 }),
  up: () => { note(196, 0, .5, { type: 'sawtooth', vol: .3, to: 150 }); note(247, 0, .5, { type: 'sawtooth', vol: .2, to: 190 }); },
  go: () => { note(392, 0, .1); note(587, .09, .2); },
  drop: () => { note(660, 0, .08, { to: 440 }); note(880, .1, .12, { vol: .3 }); },
  round: () => [392, 494, 587, 784].forEach((f, i) => note(f, i * .08, .22, { vol: .4 })),
  win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, [0, .12, .24, .36, .52, .62][i], i === 5 ? .7 : .2)); [262, 330, 392].forEach(f => note(f, .62, .8, { vol: .2 })); },
};
export const play = (name, n) => { if (!ctx || muted) return; try { FX[name](n); } catch { /* a failed sound never stops the game */ } };
