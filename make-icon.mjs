// Renders the bowl character to docs/icon.png and the link preview to docs/share.png. Only needed if the drawing changes.
import { build } from 'esbuild'; import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/')('playwright');
const r = await build({ stdin: { contents: "import{bowl}from'./src/art.js';document.body.append(bowl(14,'calm'))", resolveDir: '.' }, bundle: true, write: false });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.setContent('<body style="margin:0;background:#07624a;height:512px;display:grid;place-items:center"><style>svg{width:490px;overflow:visible;margin-top:-60px}</style>');
await p.addScriptTag({ content: r.outputFiles[0].text }); await p.screenshot({ path: 'docs/icon.png' });
const q = await build({ stdin: { contents: "import{bowl}from'./src/art.js';const r=document.querySelector('#r');for(const[m,c,t]of[['talk','#0a4fd6','Describe it'],['one','#ffb000','One word'],['mime','#c4145c','Act it out']]){const d=document.createElement('div');d.style.background=c;if(m==='one')d.style.color='#14213d';d.append(bowl(12,m),t);r.append(d)}", resolveDir: '.' }, bundle: true, write: false });
const html = readFileSync('docs/index.html', 'utf8'), face = /@font-face\s*{[^}]+}/.exec(html)[0];
await p.setViewportSize({ width: 1200, height: 630 });
await p.setContent(`<style>${face}body{margin:0;background:#07624a;color:#fff;height:630px;display:grid;align-content:center;justify-items:center;gap:26px;font:800 34px system-ui,sans-serif}h1{font:400 150px/1 "Bowlby One";margin:0}#r{display:flex;gap:24px}#r div{border-radius:24px;width:320px;padding:40px 0 22px;text-align:center}svg{display:block;width:210px;margin:0 auto 14px;overflow:visible}</style><h1>Bowlful</h1><div id="r"></div>`);
await p.addScriptTag({ content: q.outputFiles[0].text }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: 'docs/share.png' }); await b.close();
