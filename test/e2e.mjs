// Independent journeys run side by side. Real timers are fast-forwarded.
import { createServer } from 'node:http'; import { readFileSync, mkdirSync, existsSync } from 'node:fs'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium, devices } = createRequire('/')('playwright');
const types = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
const srv = createServer((q, s) => { let f = q.url.split('?')[0].slice(1) || 'index.html'; if (!existsSync('docs/' + f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', types[f.split('.').pop()] ?? 'text/plain'); s.end(readFileSync('docs/' + f)); }).listen(0);
const url = `http://localhost:${srv.address().port}/`; mkdirSync('shots', { recursive: true }); const b = await chromium.launch(), errs = [];
const phone = async (o = {}) => { const c = await b.newContext({ ...devices['iPhone 13'], ...o }); const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
const tap = (p, n) => p.getByRole('button', { name: n }).first().click(), see = async (p, t) => assert.ok(await p.getByText(t).first().isVisible(), 'should see ' + t);
const shot = async (p, n, full) => { await p.waitForTimeout(350); await p.screenshot({ path: `shots/${n}.png`, fullPage: !!full }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n + ': scrolls sideways'); };
const card = p => p.locator('.slip:not(.ghost)'), settle = p => p.locator('.curtain').waitFor({ state: 'detached' });
async function playOut(p, prefix) {
  for (let i = 0; i < 60; i++) {
    await settle(p); const v = await p.evaluate(() => document.body.dataset.view);
    if (v === 'over') return; if (v === 'intro') { if (prefix) await shot(p, `${prefix}-round-${await p.locator('.pips .done').count() + 1}`); await tap(p, 'Start round'); }
    else if (v === 'ready') await tap(p, /Start the (clock|turn)/); else if (v === 'review') await tap(p, /Next turn|Next round|See who won/);
    else { await p.waitForTimeout(620); for (let k = 0; k < 40 && await p.locator('.yes').isVisible() && !await p.locator('.curtain').count(); k++) { await p.locator('.yes').click({ timeout: 700 }).catch(() => {}); await p.waitForTimeout(255); } }
  } throw new Error('game never ended');
}
const journeys = {
  async party() {
    const g = await phone(); await g.goto(url + '#join=family'); await tap(g, 'Done, show'); await see(g, 'Write at least one card.');
    await g.locator('#nm').fill('Zoë <b>'); await g.locator('#c0').fill('Tío José 🎉'); await g.locator('#c0').press('Enter'); assert.equal(await g.evaluate(() => document.activeElement.id), 'c1', 'Enter moves on'); await g.locator('#c1').fill('<img src=x onerror=alert(1)>'); await g.locator('#c2').fill('The lake house');
    await shot(g, '01-guest-form'); await tap(g, 'New ideas'); assert.equal(await g.locator('#c2').inputValue(), 'The lake house'); await tap(g, 'Done, show'); await shot(g, '02-guest-code'); await g.reload(); await see(g, 'Now show this to the host');
    const png = await g.locator('canvas').evaluate(c => c.toDataURL()), p = await phone();
    await p.addInitScript(src => { navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'), i = new Image(); i.src = src; await i.decode(); setInterval(() => { x.fillStyle = '#777'; x.fillRect(0, 0, 1280, 720); x.save(); x.translate(640, 360); x.rotate(.12); x.drawImage(i, -230, -230, 460, 460); x.restore(); }, 50); return c.captureStream(20); }; }, png);
    await p.clock.install(); await p.goto(url); await shot(p, '03-home', true); await tap(p, 'Start a game'); await shot(p, '04-who'); await tap(p, 'Family'); await shot(p, '05-empty-bowl');
    await tap(p, 'Join from other'); await shot(p, '06-scan'); await tap(p, 'Scan a guest'); await p.getByText(/3 cards added/).waitFor({ timeout: 9000 }); await tap(p, 'Everyone is in');
    for (const [n, cs] of [['Sam', ['Karaoke disaster', 'the LAKE house', 'Coach Bill']], ['Ana', ['Burnt lasagna', 'Grandma’s parrot']], ['Leo', ['The blue van']]]) { await tap(p, /Pass this|Next person/); await p.locator('#nm').fill(n); for (const [i, t] of cs.entries()) await p.locator('#c' + i).fill(t); if (n === 'Sam') await shot(p, '07-pass'); await tap(p, 'Drop them'); if (n === 'Sam') { await see(p, /2 cards added. 1 card already/); await shot(p, '08-dropped'); } await tap(p, 'Everyone is done'); }
    await tap(p, 'More ready') .catch(async () => { await p.locator('#mix summary').click(); await tap(p, 'More ready'); }); await shot(p, '09-fill', true);
    await tap(p, /^Home$/); await tap(p, 'Keep filling the bowl (8 cards)'); await tap(p, 'Make teams'); await p.locator('#tn0').fill('Cousins'); assert.equal(await p.locator('.person').count(), 4); await tap(p, '30s'); await shot(p, '10-teams', true); await tap(p, /Play with 13/);
    await shot(p, '11-intro'); await tap(p, 'Start round'); await shot(p, '12-ready'); const who1 = await p.locator('h1').textContent(); await tap(p, 'Start the clock'); await p.locator('.yes').click(); await see(p, 'Describe it'); assert.equal(await p.locator('.tallying b').textContent(), '0', 'double tap ignored');
    await p.waitForTimeout(600); await tap(p, 'Got it'); await p.waitForTimeout(280); await tap(p, 'Undo'); assert.equal(await p.locator('.tallying b').textContent(), '0'); await p.waitForTimeout(280); await tap(p, 'Got it'); await p.waitForTimeout(280); await tap(p, 'Skip'); await shot(p, '13-turn');
    const before = await card(p).textContent(); await p.reload(); await see(p, 'The clock has stopped'.replace('The', 'the')); await shot(p, '14-paused'); await tap(p, 'Carry on'); assert.equal(await card(p).textContent(), before);
    await p.clock.fastForward(31000); await p.locator('.curtain').waitFor(); await p.screenshot({ path: 'shots/15-time.png' }); await settle(p); await shot(p, '16-review'); await p.locator('.checks button').last().click(); await see(p, '2 guessed'); await tap(p, 'Next turn'); assert.notEqual(await p.locator('h1').textContent(), who1);
    await tap(p, 'Fix the last turn'); await see(p, '2 guessed'); await tap(p, 'Next turn'); await playOut(p, '17');
    const sums = async () => (await p.locator('.sum').allTextContents()).reduce((a, x) => a + +x, 0); assert.equal(await sums(), 39); await p.waitForTimeout(900); await shot(p, '18-over', true);
    await tap(p, 'Vote for card'); await p.locator('.checks button', { hasText: 'Coach Bill' }).click(); await see(p, 'written by Sam'); const [dl] = await Promise.all([p.waitForEvent('download'), tap(p, 'Share the recap')]); await dl.saveAs('shots/19-recap.png');
    await p.locator('#crew').fill('The cousins'); await tap(p, /^Save$/); await see(p, /Saved to The cousins/); await tap(p, 'Under a blanket'); await playOut(p, '20'); assert.equal(await sums(), 52);
    await p.locator('.link', { hasText: 'Home' }).click(); await see(p, /1 game/); await shot(p, '21-home-crew', true); await tap(p, /The cousins/); await p.locator('#mix summary').click(); await tap(p, /Add 8 old cards/); await tap(p, 'Make teams'); assert.equal(await p.locator('.person').count(), 4);
    await tap(p, /^Bowl$/); await tap(p, /^Home$/); await p.locator('.link', { hasText: 'Test notes' }).click(); await shot(p, '22-notes');
  },
  async quickAndRematch() {
    const p = await phone({ ...devices['iPhone SE'] }); await p.goto(url); await shot(p, '30-se-home'); await tap(p, 'Quick game'); await tap(p, 'Start round'); await shot(p, '31-se-ready'); await tap(p, 'Start the clock'); await shot(p, '32-se-turn');
    const cards = () => p.evaluate(() => JSON.parse(localStorage.getItem('bowlful.v2')).game.cards.map(c => c.text).join()); const first = await cards(); await playOut(p); await tap(p, 'Rematch'); assert.equal(await cards(), first, 'rematch keeps the cards');
  },
  async together() {
    const p = await phone(); await p.goto(url); await tap(p, 'Start a game'); await tap(p, 'Kids'); await p.locator('#mix summary').click(); await tap(p, 'More ready'); await tap(p, 'More ready'); await tap(p, 'Make teams'); await tap(p, 'All together'); for (const n of ['Mia', 'Dad']) { await p.locator('#addp').fill(n); await p.locator('#addp').press('Enter'); } await tap(p, 'Off'); await shot(p, '40-together'); await tap(p, /Play with 10/);
    await tap(p, 'Start round'); await see(p, 'Mia'); await tap(p, 'Start the turn'); await p.waitForTimeout(620); await tap(p, 'Skip'); await tap(p, 'End turn'); await tap(p, 'Next turn'); await see(p, 'Dad'); await playOut(p); await see(p, 'Done in'); await p.waitForTimeout(900); await shot(p, '41-together-over', true);
  },
  async shapes() {
    const p = await phone({ viewport: { width: 750, height: 342 } }); await p.goto(url); await tap(p, 'Quick game'); await tap(p, 'Start round'); await tap(p, 'Start the clock'); await shot(p, '50-landscape');
    const box = await p.locator('.yes').boundingBox(); assert.ok(box.y + box.height <= 342, 'Got it is on screen in landscape');
    const z = await phone({ viewport: { width: 250, height: 443 } }); await z.goto(url); await shot(z, '51-zoom-home'); await tap(z, 'Quick game'); await tap(z, 'Start round'); await shot(z, '52-zoom-ready'); await tap(z, 'Start the clock'); await shot(z, '53-zoom-turn'); const zb = await z.locator('.yes').boundingBox(); assert.ok(zb.y + zb.height <= 444, 'Got it is on screen when zoomed in');
  },
  async offline() {
    const own = createServer(srv.listeners('request')[0]).listen(0), u = `http://localhost:${own.address().port}/`, p = await phone(); await p.goto(u);
    await p.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no service worker')), 5000))])); own.closeAllConnections(); own.close(); await p.waitForTimeout(200);
    await p.reload(); await see(p, 'Start a game'); await p.goto(u + '#join=kids'); await p.reload(); await see(p, 'Add your cards');
  },
  async oddities() {
    const p = await phone(); await p.goto(url + '#c=garbage!'); await see(p, 'That link is broken'); await tap(p, 'Go to Bowlful'); await see(p, 'Start a game');
    const c = await b.newContext({ ...devices['iPhone 13'] }), o = await c.newPage(); await o.addInitScript(() => localStorage.setItem('bowlful.v2', '{"screen":"nope"}')); await o.goto(url); await see(o, 'Start a game');
  },
};
const only = process.argv[2], t0 = Date.now(); let bad = 0;
await Promise.all(Object.entries(journeys).filter(([n]) => !only || n === only).map(async ([n, f]) => { try { await f(); console.log('ok  ', n, Math.round((Date.now() - t0) / 1000) + 's'); } catch (e) { bad++; console.error('FAIL', n, e.message.slice(0, 500), e.stack.split('\n').find(l => l.includes('e2e.mjs:'))); } }));
if (errs.length) { bad++; console.error('Page errors', [...new Set(errs)]); } await b.close(); srv.close(); process.exit(bad ? 1 : 0);
