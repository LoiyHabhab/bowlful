import { createServer } from 'node:http'; import { readFileSync, mkdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import assert from 'node:assert/strict';
const { chromium, devices } = createRequire('/')('playwright');
const srv = createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end(readFileSync('docs/index.html')); }).listen(0); const url = `http://localhost:${srv.address().port}/`;
mkdirSync('shots', { recursive: true }); const b = await chromium.launch(); const errs = [];
const phone = async () => { const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
const tap = (p, n) => p.getByRole('button', { name: n }).first().click(); const shot = (p, n) => p.waitForTimeout(280).then(() => p.screenshot({ path: `shots/${n}.png` }));
const wide = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
try {
  // guest makes a code on their own phone
  const g = await phone(); await g.goto(url + '#join'); await tap(g, 'Make my code'); assert.ok(await g.getByText('Write at least one card.').isVisible());
  await g.getByLabel('Your name').fill('Zoë <b>'); await g.getByLabel(/Card 1/).fill('Tío José 🎉'); assert.equal(await g.getByText('Write at least one card.').count(), 0); await g.getByLabel(/Card 2/).fill('<img src=x onerror=alert(1)>'); await g.getByLabel(/Card 3/).fill('The lake house'); await shot(g, '1-guest-form'); await tap(g, 'Make my code'); await shot(g, '2-guest-code');
  // read the QR exactly as a camera would, then feed it to a fake camera on the host
  const png = await g.locator('canvas').evaluate(c => c.toDataURL());
  const p = await phone(); await p.addInitScript(src => { navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'); const i = new Image(); i.src = src; await i.decode(); setInterval(() => { x.fillStyle = '#777'; x.fillRect(0, 0, 1280, 720); x.save(); x.translate(640, 360); x.rotate(.12); x.drawImage(i, -230, -230, 460, 460); x.restore(); }, 50); return c.captureStream(20); }; }, png);
  await p.clock.install(); await p.goto(url); await shot(p, '3-home'); await tap(p, 'Start a game'); await tap(p, 'Join from other'); await shot(p, '4-join-code'); await tap(p, 'Scan their'); await p.getByText(/3 cards added/).waitFor({ timeout: 8000 }); await p.waitForTimeout(4300); assert.ok(await p.getByText(/already in the bowl/).isVisible(), 'second scan ignored'); await tap(p, 'Everyone is in');
  await tap(p, 'Pass this phone'); await p.getByLabel('Your name').fill('Sam'); for (const [i, t] of ['Karaoke disaster', 'the LAKE house', 'Coach Bill', 'Burnt lasagna'].entries()) await p.getByLabel(new RegExp('Card ' + (i + 1))).fill(t);
  await tap(p, 'Drop them'); assert.ok(await p.getByText(/3 cards added. 1 card already/).isVisible()); await tap(p, 'Everyone is done'); await tap(p, 'More starter'); await shot(p, '5-fill'); await wide(p); await tap(p, 'Choose teams'); await p.getByLabel('Team 1 name').fill('Cousins'); await tap(p, '30s'); await shot(p, '6-teams'); await tap(p, /Play with 11/);
  await shot(p, '7-round'); await tap(p, 'Start round'); await shot(p, '8-ready'); await tap(p, 'Start the clock'); await p.waitForTimeout(400);
  await tap(p, 'Got it'); await p.waitForTimeout(300); await tap(p, 'Undo'); await p.waitForTimeout(300); assert.ok(await p.locator('.tallying b', { hasText: /^0$/ }).isVisible()); await tap(p, 'Got it'); await p.waitForTimeout(300); await tap(p, 'Skip'); await shot(p, '9-turn'); await wide(p);
  // reload mid-turn: same card, clock paused
  const before = await p.locator('.slip:not(.ghost)').textContent(), t1 = +await p.locator('.time').textContent(); await p.reload(); assert.ok(await p.getByText('Paused', { exact: true }).isVisible()); await p.waitForTimeout(1500); await p.locator('.veil').click(); assert.equal(await p.locator('.slip:not(.ghost)').textContent(), before); assert.ok(t1 - +await p.locator('.time').textContent() <= 1, 'clock kept');
  // real time-out
  await p.clock.fastForward(31000); await p.getByText('Tap a card to fix').waitFor({ timeout: 5000 }); await shot(p, '10-review'); await p.locator('.checks button').last().click(); assert.ok(await p.getByText('2 guessed').isVisible()); await tap(p, 'Pass the phone on');
  for (let i = 0; i < 40 && !await p.getByText('Final score').isVisible(); i++) {
    if (await p.getByRole('button', { name: 'Start round' }).isVisible()) { await shot(p, 'round-' + await p.locator('.eyebrow').textContent().then(s => s[6])); await tap(p, 'Start round'); }
    await tap(p, 'Start the clock'); while (await p.locator('.slip:not(.ghost)').isVisible()) { await p.waitForTimeout(260); await p.getByRole('button', { name: 'Got it' }).click({ timeout: 800 }).catch(() => {}); } await tap(p, 'Pass the phone on');
  }
  await p.waitForTimeout(1200); await p.screenshot({ path: 'shots/11-over.png', fullPage: true }); await wide(p); const tot = (await p.locator('.sum').allTextContents()).map(Number); assert.equal(tot[0] + tot[1], 33);
  const [dl] = await Promise.all([p.waitForEvent('download'), tap(p, 'Share the recap')]); await dl.saveAs('shots/12-recap.png');
  await tap(p, 'Rematch'); await tap(p, 'Pause'); await tap(p, 'Test notes'); await shot(p, '13-notes'); await tap(p, 'Home'); await tap(p, 'Start a new'); assert.ok(await p.getByRole('button', { name: /Add 6 saved cards/ }).isVisible());
  // guest link opened on host phone; broken link
  const p2 = await phone(); await p2.goto(url + '#c=garbage!'); assert.ok(await p2.getByText('That link is broken').isVisible());
  assert.deepEqual(errs, []); console.log('E2E OK, scores', tot);
} catch (e) { console.error('FAIL', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.close(); }
