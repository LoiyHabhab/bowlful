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
    if (v === 'over') return; if (v === 'intro') { if (prefix) { const fits = await p.evaluate(() => { const a = document.querySelector('.tough')?.getBoundingClientRect(), b = document.querySelector('.foot').getBoundingClientRect(); return !a || a.bottom <= b.top + 4; }); assert.ok(fits, 'toughest card is not covered'); await shot(p, `${prefix}-round-${await p.locator('.pips .done').count() + 1}`); } await tap(p, 'Start round'); }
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
    for (const [n, cs] of [['Sam', ['Karaoke disaster', 'the LAKE house', 'Coach Bill']], ['Ana', ['Grandma’s burnt lasagna disaster of 1998', 'Grandma’s parrot']], ['Leo', ['The blue van']]]) { await tap(p, /Pass this|Next person/); await p.locator('#nm').fill(n); for (const [i, t] of cs.entries()) await p.locator('#c' + i).fill(t); if (n === 'Sam') await shot(p, '07-pass'); await tap(p, 'Drop them'); if (n === 'Sam') { await see(p, /2 cards added. 1 card already/); await shot(p, '08-dropped'); } await tap(p, 'Everyone is done'); }
    await tap(p, 'More ready') .catch(async () => { await p.locator('#mix summary').click(); await tap(p, 'More ready'); }); await shot(p, '09-fill', true);
    await tap(p, /^Home$/); await tap(p, 'Keep filling the bowl (8 cards)'); await tap(p, 'Make teams'); await p.locator('#tn0').fill('Cousins'); assert.equal(await p.locator('.person').count(), 4); await p.locator('#clock summary').click(); await tap(p, '30s'); await shot(p, '10-teams', true); await tap(p, /Play with 13/);
    await shot(p, '11-intro'); await tap(p, 'Start round'); await shot(p, '12-ready'); const who1 = await p.locator('h1').textContent(); await tap(p, 'Start the clock'); await p.locator('.yes').click({ force: true }); await see(p, 'Describe it'); assert.equal(await p.locator('.tallying b').textContent(), '0', 'double tap ignored');
    await p.waitForTimeout(600); await tap(p, 'Got it'); await p.waitForTimeout(280); await tap(p, 'Undo'); assert.equal(await p.locator('.tallying b').textContent(), '0'); await p.waitForTimeout(280); await tap(p, 'Got it'); await p.waitForTimeout(280); await tap(p, 'Skip'); await shot(p, '13-turn');
    const before = await card(p).textContent(); await p.reload(); await see(p, 'The clock has stopped'.replace('The', 'the')); await shot(p, '14-paused'); await tap(p, 'Carry on'); assert.equal(await card(p).textContent(), before);
    for (let i = 0; i < 70 && !await p.locator('.curtain').count(); i++) await p.clock.runFor(500); await p.locator('.curtain').waitFor(); await p.screenshot({ path: 'shots/15-time.png' }); await settle(p); await shot(p, '16-review'); await p.locator('.checks button').last().click(); await see(p, '2 guessed'); await tap(p, 'Next turn'); assert.notEqual(await p.locator('h1').textContent(), who1);
    await tap(p, 'Fix the last turn'); await see(p, '2 guessed'); await tap(p, 'Next turn'); await playOut(p, '17');
    const sums = async () => (await p.locator('.sum').allTextContents()).reduce((a, x) => a + +x, 0); assert.equal(await sums(), 39); await p.waitForTimeout(900); await shot(p, '18-over', true);
    await tap(p, 'Vote for card'); await shot(p, '23-night'); await tap(p, 'See all the cards'); await p.locator('.checks button', { hasText: 'Coach Bill' }).click(); await see(p, 'written by Sam'); const [dl] = await Promise.all([p.waitForEvent('download'), tap(p, 'Share the recap')]); await dl.saveAs('shots/19-recap.png');
    await p.locator('#crew').fill('The cousins'); await tap(p, /^Save$/); await see(p, /Saved to The cousins/); await tap(p, 'Under a blanket'); await playOut(p, '20'); assert.equal(await sums(), 52); await tap(p, /^Play again$/); await shot(p, '24-one-each'); await p.locator('#c0').fill('Leo fell off the chair'); await tap(p, 'Drop it'); await tap(p, 'Everyone is done'); await see(p, '14 cards in the bowl'); await tap(p, /^Home$/);
    await see(p, /1 game/); await shot(p, '21-home-crew', true); await tap(p, /The cousins/); await p.locator('#mix summary').click(); await tap(p, /Add 8 old cards/); await tap(p, 'Make teams'); assert.equal(await p.locator('.person').count(), 4);
    await tap(p, /^Bowl$/); await tap(p, /^Home$/); await p.locator('.link', { hasText: 'Test notes' }).click(); await shot(p, '22-notes');
  },
  async quickAndRematch() {
    const p = await phone({ ...devices['iPhone SE'] }); await p.goto(url); await shot(p, '30-se-home'); await tap(p, 'Quick game'); await shot(p, '33-split'); await tap(p, 'We’re ready'); await tap(p, 'Start round'); await shot(p, '31-se-ready'); await tap(p, 'Start the clock'); await shot(p, '32-se-turn');
    const cards = () => p.evaluate(() => JSON.parse(localStorage.getItem('bowlful.v2')).game.cards.map(c => c.text).join()); const first = await cards(); await playOut(p, '34-se'); await tap(p, 'Rematch'); assert.equal(await cards(), first, 'rematch keeps the cards'); await tap(p, /^Home$/); await tap(p, 'Quick game'); await tap(p, 'We’re ready'); await see(p, 'Describe it');
  },
  async together() {
    const p = await phone(); await p.goto(url); await tap(p, 'Start a game'); await tap(p, 'Kids'); await p.locator('#mix summary').click(); await tap(p, 'More ready'); await tap(p, 'More ready'); await tap(p, 'Make teams'); await tap(p, 'All together'); for (const n of ['Mia', 'Dad']) { await p.locator('#addp').fill(n); await p.locator('#addp').press('Enter'); } await p.locator('#clock summary').click(); await tap(p, 'Off'); await shot(p, '40-together'); await tap(p, /Play with 10/);
    await tap(p, 'Start round'); await see(p, 'Mia'); await tap(p, 'Start the turn'); await p.waitForTimeout(620); await tap(p, 'Skip'); await tap(p, 'End turn'); await tap(p, 'Next turn'); await see(p, 'Dad'); await playOut(p); await see(p, 'Done in'); await p.waitForTimeout(900); await shot(p, '41-together-over', true);
  },
  async shapes() {
    const p = await phone({ viewport: { width: 750, height: 342 } }); await p.goto(url); await tap(p, 'Quick game'); await tap(p, 'We’re ready'); await tap(p, 'Start round'); await tap(p, 'Start the clock'); await shot(p, '50-landscape');
    const box = await p.locator('.yes').boundingBox(); assert.ok(box.y + box.height <= 342, 'Got it is on screen in landscape');
    const z = await phone({ viewport: { width: 250, height: 443 } }); await z.goto(url); await shot(z, '51-zoom-home'); await tap(z, 'Quick game'); await tap(z, 'We’re ready'); await tap(z, 'Start round'); await shot(z, '52-zoom-ready'); await tap(z, 'Start the clock'); await shot(z, '53-zoom-turn'); const zb = await z.locator('.yes').boundingBox(); assert.ok(zb.y + zb.height <= 444, 'Got it is on screen when zoomed in');
  },
  async twoGames() {
    const c = await b.newContext({ ...devices['iPhone 13'] }), a = await c.newPage(), g = await phone(); a.setDefaultTimeout(6000); a.on('dialog', d => d.accept()); a.on('pageerror', e => errs.push(e.message));
    await a.goto(url); await tap(a, 'Start a game'); await tap(a, 'Friends'); const joinUrl = async () => { await tap(a, 'Join from other'); const u = await a.evaluate(() => { const s = JSON.parse(localStorage.getItem('bowlful.v2')); return `#join=${s.occasion}.${s.gameId}`; }); await tap(a, 'Everyone is in'); return url + u; };
    const link1 = await joinUrl(), made = async () => { const m = await g.evaluate(() => JSON.parse(localStorage.getItem('bowlful.mine'))); return url + '#c=' + Buffer.from([m.id, m.name || 'Guest', ...m.texts].join('\n')).toString('base64url'); };
    await g.goto(link1); await g.locator('#nm').fill('Kim'); await g.locator('#c0').fill('Purple tractr'); await g.reload(); assert.equal(await g.locator('#c0').inputValue(), 'Purple tractr', 'typing survives a reload'); await tap(g, 'Done, show');
    const tab = await c.newPage(); tab.setDefaultTimeout(6000); await tab.goto(await made()); await tap(tab, 'Add to my bowl'); await a.bringToFront(); await see(a, '1 card in the bowl');
    await tap(g, 'Change my cards'); await g.locator('#c0').fill('Purple tractor'); await tap(g, 'Done, show'); await tab.goto('about:blank'); await tab.goto(await made()); await tap(tab, 'Add to my bowl'); await tab.close(); await see(a, '1 card in the bowl');
    assert.deepEqual(await a.evaluate(() => JSON.parse(localStorage.getItem('bowlful.v2')).cards.map(c => c.text)), ['Purple tractor']);
    if (!await a.locator('#mix').evaluate(d => d.open)) await a.locator('#mix summary').click(); await tap(a, 'More ready'); await tap(a, 'Choose how to play'); await tap(a, /Play with 6/); await playOut(a); await a.locator('.link', { hasText: 'Home' }).click(); await tap(a, 'Back to the last results'); await tap(a, 'Start with an empty bowl'); assert.notEqual(await joinUrl(), link1);
    await g.goto('about:blank'); await g.goto(await joinUrl()); await see(g, 'Add your cards');
    await tap(a, /Pass this/); await a.locator('#c0').fill('x'); await tap(a, 'Drop them'); await a.getByRole('button', { name: 'Everyone is done' }).dblclick(); await see(a, '1 card in the bowl');
  },
  async denseCodes() { // the biggest codes a guest can make, seen by a shaky 1080p camera
    const tries = [['Аня', 'Очень длинная карточка про бабушку номер'], ['Maximiliana Longname', 'A very long card about grandma, number '], ['小明', '我们去年夏天在湖边度假的时候发生的那件非常好笑的事情你还记得吗真的太好笑了']];
    await Promise.all(tries.map(async ([name, text], k) => {
      const g = await phone(); await g.goto(url + '#join=friends.t' + k); await g.locator('#nm').fill(name); for (let i = 0; i < 4; i++) await tap(g, 'Add another card'); for (let i = 0; i < 8; i++) await g.locator('#c' + i).fill([...text].slice(0, 39).join('') + i); await tap(g, 'Done, show'); const png = await g.locator('canvas').evaluate(c => c.toDataURL());
      const p = await phone(); await p.addInitScript(src => { navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d'), i = new Image(); i.src = src; await i.decode(); let n = 0; setInterval(() => { n++; x.filter = 'none'; x.fillStyle = '#665'; x.fillRect(0, 0, 1920, 1080); x.save(); x.translate(960 + Math.sin(n) * 12, 540 + Math.cos(n) * 9); x.rotate(.05 * Math.sin(n / 3)); x.filter = 'blur(1px) contrast(.8)'; x.drawImage(i, -390, -390, 780, 780); x.restore(); }, 80); return c.captureStream(12); }; }, png);
      await p.goto(url); await tap(p, 'Start a game'); await tap(p, 'Friends'); await tap(p, 'Join from other'); const t = Date.now(); await tap(p, 'Scan a guest'); await p.getByText(/8 cards added/).waitFor({ timeout: 15000 }); console.log('     dense code', k + 1, 'read in', ((Date.now() - t) / 1000).toFixed(1) + 's');
    }));
  },
  async edges() {
    const c = await b.newContext({ ...devices['iPhone 13'] }), a = await c.newPage(); a.setDefaultTimeout(6000); a.on('dialog', d => d.accept()); a.on('pageerror', e => errs.push(e.message));
    const st = f => a.evaluate('(' + f + ')(JSON.parse(localStorage.getItem("bowlful.v2")))'), code = (id, n, ...t) => url + '#c=' + Buffer.from([id, n, ...t].join('\n')).toString('base64url');
    await a.goto(url); await tap(a, 'Start a game'); await tap(a, 'Friends'); await tap(a, /Pass this/); await a.locator('#nm').fill('Secret'); await a.locator('#c0').fill('hidden'); await tap(a, /^Bowl$/); await tap(a, /Pass this/); assert.equal(await a.locator('#c0').inputValue(), '', 'drafts are private'); await tap(a, /^Bowl$/);
    for (const u of [code('abcdef', 'Kmi', 'one', 'two', 'three'), code('abcdef', 'Kim', 'one', 'two', 'three')]) { await a.goto('about:blank'); await a.goto(u); await tap(a, 'Add to my bowl'); } assert.deepEqual(await st('s => s.people'), ['Kim'], 'no ghost player');
    await a.locator('#mix summary').click(); await tap(a, 'More ready'); await tap(a, 'Choose how'); await tap(a, 'All together'); await tap(a, /Play with/); await playOut(a);
    await tap(a, 'Play again'); await a.locator('#nm').fill('Kim'); await a.locator('#c0').fill('new one'); await tap(a, 'Drop it'); assert.equal(await a.getByText(/Two people called/).count(), 0); assert.equal(await st('s => s.coop'), true); await tap(a, 'Everyone is done');
    await tap(a, /^Home$/); await tap(a, 'Quick game'); await tap(a, 'We’re ready'); assert.equal(await st('s => s.coop'), false); assert.deepEqual(await st('s => s.loose'), ['one', 'two', 'three'], 'quick games keep old cards');
    await tap(a, 'Start round'); await tap(a, 'Start the clock'); await a.waitForTimeout(2300); const two = await c.newPage(); two.setDefaultTimeout(6000); await two.goto(url); await tap(two, 'End this turn now'); await tap(two, 'Next turn'); await tap(two, 'Start the clock'); await two.waitForTimeout(1200); await two.close(); await a.bringToFront(); await a.waitForTimeout(200); assert.ok(+await a.locator('.time').textContent() >= 58, 'clock follows the other tab');
  },
  async phoneHabits() {
    const p = await phone(); await p.goto(url); await see(p, 'Playing on an iPhone?'); await tap(p, 'Start a game'); await tap(p, 'Friends'); await tap(p, 'Join from other'); await p.goBack(); await see(p, 'Fill the bowl');
    await tap(p, 'Join from other'); await p.locator('details summary').click(); await p.locator('#paste').fill(url + '#c=' + Buffer.from(['zzzzzz', 'Lin', ...'abcdef'].join('\n')).toString('base64url')); await tap(p, /^Add$/); await p.locator('.count', { hasText: 'Lin: 6 cards added' }).waitFor(); await tap(p, 'Everyone is in');
    await tap(p, 'Choose how'); await p.goBack(); await see(p, 'Fill the bowl'); await tap(p, 'Choose how'); await tap(p, /Play with/); await see(p, 'Turn off silent mode'); await p.goBack(); await tap(p, 'Resume game'); await see(p, 'Describe it'); await tap(p, /^Home$/);
    await tap(p, 'Sound'); assert.equal(await p.evaluate(() => document.activeElement.id), 'snd', 'focus stays put');
    const big = await phone({ viewport: { width: 390, height: 664 } }); await big.goto(url); await big.addStyleTag({ content: 'html{font-size:200%}' }); await tap(big, 'Quick game'); await tap(big, 'We’re ready'); await tap(big, 'Start round'); await tap(big, 'Start the clock'); await shot(big, '60-text-200'); const y = await big.locator('.yes').boundingBox(); assert.ok(y.y + y.height <= 666, 'Got it visible at 200% text');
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
