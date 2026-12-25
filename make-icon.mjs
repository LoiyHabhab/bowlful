// Renders the bowl character to docs/icon.png. Only needed if the drawing changes.
import { build } from 'esbuild'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const r = await build({ stdin: { contents: "import{bowl}from'./src/art.js';document.body.append(bowl(14,'calm'))", resolveDir: '.' }, bundle: true, write: false });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.setContent('<body style="margin:0;background:#07624a;height:512px;display:grid;place-items:center"><style>svg{width:490px;overflow:visible;margin-top:-60px}</style>');
await p.addScriptTag({ content: r.outputFiles[0].text }); await p.screenshot({ path: 'docs/icon.png' }); await b.close();
