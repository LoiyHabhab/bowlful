// All drawings are inline SVG built from fixed strings. No user text ever goes in here.
const INK = '#14213d', SLIPS = ['#ffd23f', '#ff8fb8', '#7cc4ff', '#ffffff'];
const svg = (viewBox, cls, body) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', viewBox); el.setAttribute('class', cls); el.setAttribute('aria-hidden', 'true'); el.innerHTML = body; return el;
};
const PATHS = {
  check: '<path d="m4.5 12.5 5 5 10-11"/>', skip: '<path d="m5 6 7 6-7 6zM13 6l7 6-7 6z" fill="currentColor"/>', back: '<path d="m15 5-7 7 7 7"/>',
  pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.2h2"/>',
  scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8h3v3H8zM13 13h3v3h-3zM13.5 8.5h2M8.5 15h2"/>', share: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V20h14v-7.5"/>',
  again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3.5V8H15"/>', undo: '<path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  next: '<path d="m9 5 7 7-7 7"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" fill="currentColor"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',
  bolt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" fill="currentColor"/>',
  bowl: '<path d="M3 11h18c0 5-3.5 9-9 9s-9-4-9-9ZM8 7.5 10 4M13 7.5 15.5 4"/>',
};
export const icon = n => svg('0 0 24 24', 'ic', PATHS[n]);

const SHAPES = ['<circle cx="8" cy="8" r="7" fill="#ff5d8f"/>', '<rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="#2ed3b7"/>', '<path d="M8 1 15.5 14.5H.5z" fill="#ffd23f"/>', '<path d="m8 .5 7.5 7.5L8 15.5.5 8z" fill="#7cc4ff"/>'];
export const badge = i => svg('-1 -1 18 18', 'badge', `<g stroke="${INK}" stroke-width="1.2" stroke-linejoin="round">${SHAPES[i]}</g>`);

const EYES = {
  open: `<g class="blink"><circle cx="92" cy="130" r="8.5"/><circle cx="148" cy="130" r="8.5"/><g fill="#fff"><circle cx="95" cy="127" r="2.8"/><circle cx="151" cy="127" r="2.8"/></g></g>`,
  up: `<g class="blink"><circle cx="92" cy="128" r="8.5"/><circle cx="148" cy="128" r="8.5"/><g fill="#fff"><circle cx="94" cy="123" r="3"/><circle cx="150" cy="123" r="3"/></g></g>`,
  happy: `<path d="M82 133q10-13 20 0M138 133q10-13 20 0" class="ln"/>`,
};
const MOUTH = {
  smile: '<path d="M106 146q14 15 28 0" class="ln"/>', small: '<ellipse cx="120" cy="153" rx="6" ry="7"/>',
  talk: '<path d="M101 145h38c0 15-7 24-19 24s-19-9-19-24Z"/><path d="M110 163c4-6 16-6 20 0-3 4-6 6-10 6s-7-2-10-6Z" fill="#ff5d8f"/>',
  zip: '<path d="M104 153h32" class="ln"/>',
};
const arm = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>`;
const bubble = inner => `<g class="pop"><path d="M176-44h60a16 16 0 0 1 16 16v32a16 16 0 0 1-16 16h-32l-20 20 2-20h-10a16 16 0 0 1-16-16v-32a16 16 0 0 1 16-16Z" fill="#fff"/>${inner}</g>`;
const MOODS = {
  hello: { e: 'open', m: 'smile', arms: `<g class="wave">${arm('M222 122q28-8 30-44')}</g>` + arm('M18 122q-22 10-22 34') },
  hungry: { e: 'up', m: 'small' }, happy: { e: 'happy', m: 'smile' }, calm: { e: 'open', m: 'smile' },
  talk: { e: 'open', m: 'talk', extra: bubble(`<path d="M178-24h56M178-10h56M178 4h34" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`), cut: 1 },
  one: { e: 'up', m: 'small', extra: bubble(`<path d="M196-23l12-9V10" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`), cut: 1 },
  mime: { e: 'open', m: 'zip', arms: `<g class="wave">${arm('M222 122q30-10 24-60')}</g><g class="wave l">${arm('M18 122q-30-10-24-60')}</g>` },
  sounds: { e: 'happy', m: 'talk', extra: `<g class="pop" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M192 34q16-14 14-36M214 46q28-24 24-60M48 34Q32 20 34-2M26 46Q-2 22 2-14"/></g>`, cut: 2 },
  freeze: { e: 'open', m: 'zip', still: 1, arms: `<g>${arm('M222 122q34 0 30-46')}${arm('M18 122q-32 4-38 40')}</g>`, extra: '<path d="M30 104v26l7 12 7-12v-26M62 104v14l6 10 6-10v-14M168 104v18l6 11 6-11v-18M198 104v28l7 13 7-13v-28" fill="#9fdcff"/><path d="M40 74 46 56M92 56l2-16M150 58l6-16" stroke="#9fdcff" stroke-width="7" stroke-linecap="round"/>' },
  blanket: { e: 'open', m: 'smile', over: `<path d="M8 204C-2 110 40-8 120-8s122 118 112 212q-14-14-28 0t-28 0-28 0-28 0-28 0-28 0-28 0-28 0Z" fill="#ff8fb8"/><path d="M60 24q-24 80-24 170M120-8v200M180 24q24 80 24 170M28 80q92-24 184 0M14 140q106-24 212 0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="7"/><g class="blink"><circle cx="92" cy="106" r="20" fill="#fff"/><circle cx="148" cy="106" r="20" fill="#fff"/><circle cx="94" cy="108" r="9"/><circle cx="150" cy="108" r="9"/></g>` },
  win: { e: 'happy', m: 'talk', arms: arm('M222 122q28-14 24-58') + arm('M18 122q-28-14-24-58'), extra: '<g transform="translate(0 30)"><path d="M84 20 76-26l24 18 20-30 20 30 24-18-8 46Z" fill="#ffd23f"/><path d="M84 20h72v10H84z" fill="#f2a900"/></g>', cut: 2 },
};
const HEART = '<path d="M206 8q-26-17-22-31 7-14 22-1 15-13 22 1 4 14-22 31Z" fill="#f0357f"/>';
const LITTLE = `<g transform="translate(150 122) scale(.44)"><path d="M22 96h196c0 58-32 96-76 99H98c-44-3-76-41-76-99Z" fill="#7cc4ff" stroke="#c4145c" stroke-width="16"/><rect x="12" y="78" width="216" height="27" rx="13" fill="#b5deff"/><g fill="${INK}"><circle cx="92" cy="132" r="11"/><circle cx="148" cy="132" r="11"/><path d="M102 150q18 20 36 0" class="ln" style="stroke-width:10"/></g></g>`;
// One prop each, so the crowds can be told apart at a glance.
Object.assign(MOODS, {
  friends: { ...MOODS.hello, extra: `<path d="M66 116h50v10q-3 20-24 20t-24-20zM124 116h50l-2 10q-3 20-24 20t-24-20zM112 116h16v8h-16z" fill="${INK}"/><path d="m80 122-5 11M138 122l-5 11" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` },
  family: { e: 'happy', m: 'smile', extra: LITTLE },
  work: { e: 'open', m: 'smile', extra: `<g fill="none" stroke="${INK}" stroke-width="5"><circle cx="92" cy="130" r="18"/><circle cx="148" cy="130" r="18"/><path d="M110 128q10-6 20 0"/></g><path d="M108 168h24l-5 12 9 22-16 13-16-13 9-22z" fill="#ffb000"/><path d="M113 180h14" stroke="${INK}" stroke-width="4"/>` },
  newyear: { e: 'happy', m: 'talk', arms: MOODS.win.arms, extra: '<path d="M82 66 120-34l38 100q-38 14-76 0Z" fill="#f0357f"/><path d="m108-2 24 0 9 24-42 0zM91 43h58l6 16q-35 10-70 0z" fill="#ffd23f"/><circle cx="120" cy="-34" r="13" fill="#7cc4ff"/>', cut: 2 },
  wedding: { e: 'happy', m: 'smile', extra: bubble(HEART) + `<path d="m120 178-26-13v26zM120 178l26-13v26z" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="120" cy="178" r="6" fill="#ff8fb8"/>`, cut: 1 },
  kids: { ...MOODS.mime, m: 'smile', extra: '<path d="M70 66q2-54 50-54t50 54Z" fill="#0a4fd6"/><path d="M100 66q-4-40 20-54 24 14 20 54Z" fill="#fff"/><path d="M120 12V-4" stroke="#14213d" stroke-width="6"/><path d="M120-6q-20-18-44-8 10 18 44 8ZM120-6q20-18 44-8-10 18-44 8Z" fill="#f0357f"/><rect x="58" y="58" width="124" height="13" rx="6.5" fill="#c4145c"/>', cut: 2 },
});
export const ROUND_MOODS = { describe: 'talk', word: 'one', act: 'mime', blanket: 'blanket', sounds: 'sounds', freeze: 'freeze' };
/** n = cards in the bowl; the pile grows with it. */
export function bowl(n, mood = 'calm', cls = '') {
  const k = MOODS[mood], count = n ? Math.min(k.cut === 2 ? 6 : 14, Math.max(2, Math.ceil(n / 2))) : 0; let s = '';
  for (let i = count - 1; i >= 0; i--) {
    const row = Math.floor(i / 7), x = 34 + (i % 7) * 23 + row * 10, y = 60 - row * 20 + (i * 5) % 9, a = (i * 53) % 60 - 30;
    if (k.cut === 1 && row && x > 130) continue;
    s += `<g transform="rotate(${a} ${x + 18} ${y + 16})"><rect x="${x}" y="${y}" width="36" height="34" rx="3" fill="${SLIPS[i % 4]}"/><path d="M${x + 8} ${y + 10}h20" stroke="${INK}" stroke-opacity=".3" stroke-width="3.5" stroke-linecap="round"/></g>`;
  }
  return svg('-30 -52 300 262', 'art ' + cls, `<style>.ln{fill:none;stroke:${INK};stroke-width:6;stroke-linecap:round}</style>${k.arms || ''}<g>${s}</g>
<path d="M22 96h196c0 58-32 96-76 99H98c-44-3-76-41-76-99Z" fill="#fff"/><path d="M184 96h34c0 58-32 96-76 99h-14c34-12 56-48 56-99Z" fill="#dce4f3"/><rect x="88" y="193" width="64" height="11" rx="5.5" fill="#ff5a36"/>
<rect x="12" y="84" width="216" height="21" rx="10.5" fill="#fff"/><path d="M22 105h196l-.6 9H22.6Z" fill="#dce4f3"/>
<g fill="${INK}">${EYES[k.e]}${MOUTH[k.m]}</g><g fill="#ff8fb8"><ellipse cx="73" cy="147" rx="9" ry="6"/><ellipse cx="167" cy="147" rx="9" ry="6"/></g>${k.extra || ''}${k.over ? `<g fill="${INK}">${k.over}</g>` : ''}`);
}
export const confetti = () => svg('0 0 400 260', 'confetti', Array.from({ length: 34 }, (_, i) =>
  `<rect x="${(i * 137) % 392}" y="${(i * 61) % 210}" width="${7 + i % 3 * 3}" height="${12 - i % 3 * 2}" rx="1.5" fill="${['#ffd23f', '#7cc4ff', '#2ed3b7', '#ff8fb8', '#fff'][i % 5]}" transform="rotate(${i * 41} ${(i * 137) % 392} ${(i * 61) % 210})" style="animation-delay:${(i % 9) * 40}ms"/>`).join(''));
export const toImage = async el => {
  const c = el.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', 600); c.setAttribute('height', 524);
  const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); await i.decode(); return i;
};
