import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'safari15', write: false, charset: 'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = readFileSync('node_modules/@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2').toString('base64');
const css = `@font-face{font-family:"Bowlby One";src:url(data:font/woff2;base64,${font}) format("woff2")}` + readFileSync('src/style.css', 'utf8');
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><script>if(location.protocol==='http:'&&!/^(localhost|127\\.|192\\.168\\.|10\\.)/.test(location.hostname))location.replace('https:'+location.href.slice(5))</script><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Bowlful</title><meta name="description" content="A party game about the people in the room."><meta name="robots" content="noindex"><meta name="theme-color" content="#07624a"><meta name="referrer" content="no-referrer">
<meta property="og:title" content="Bowlful"><meta property="og:description" content="A party game about the people in the room. Write a few cards, then try to guess everyone else’s."><meta property="og:image" content="https://loiyhabhab.com/bowlful/share.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Bowlful"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="icon.png">
<style>${css}</style></head><body data-theme="home"><main id="app"></main><noscript>Bowlful needs JavaScript.</noscript><script>${js}</script></body></html>`);
const v = createHash('sha256').update(readFileSync('docs/index.html')).digest('hex').slice(0, 10);
writeFileSync('docs/sw.js', readFileSync('src/sw.js', 'utf8').replace('__V__', v));
writeFileSync('docs/manifest.webmanifest', JSON.stringify({ name: 'Bowlful', short_name: 'Bowlful', description: 'A party game about the people in the room.', start_url: './', scope: './', display: 'standalone', orientation: 'portrait', background_color: '#07624a', theme_color: '#07624a', icons: [{ src: 'icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }));
console.log('docs/index.html', Math.round(readFileSync('docs/index.html').length / 1024) + ' KB');
