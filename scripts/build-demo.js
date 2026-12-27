// Bundles the serverless demo into one HTML file: dist/kkscrap-demo.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, read = (p, enc = 'utf8') => readFileSync(root + p, enc);
const r = await build({ entryPoints: [root + 'scripts/demo-entry.js'], bundle: true, format: 'esm', write: false, target: 'es2022', plugins: [{ name: 'root', setup(b) { b.onResolve({ filter: /^\/(shared|vendor)\// }, (a) => ({ path: root + (a.path.startsWith('/vendor') ? 'public' : '') + a.path.slice(a.path.startsWith('/vendor') ? 0 : 1) })); } }] });
let css = read('public/css/style.css'); for (const f of ['bungee', 'lexend']) css = css.replace(`/fonts/${f}.woff2`, 'data:font/woff2;base64,' + read(`public/fonts/${f}.woff2`, 'base64'));
css += '\nhtml,body{height:100%}.demo{position:fixed;inset:0}.demo canvas{position:absolute;inset:0;width:100%;height:100%}.pick{position:relative;height:62%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;text-align:center}.pick .logo{--z:clamp(44px,11vw,120px)}.pick p{font-weight:700;font-size:clamp(17px,2.2vw,24px);margin-bottom:8px}';
mkdirSync(root + 'dist', { recursive: true });
writeFileSync(root + 'dist/kkscrap-demo.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>KKSCRAP</title><meta name="claude:search" content="A bright junkyard arcade party game. Draw your robot's face, win household junk in one-thumb mini-games, bolt it on, then fight robots in a slingshot sumo finale. Also has Magnet Rush, a one-button swinging climber with a new course every day. Bold cartoon look in yellow, red and teal. Similar to a Jackbox-style party game played solo."><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>${css}</style></head>
<body><main id="app"></main><script type="module">${r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`);
console.log('dist/kkscrap-demo.html', Math.round(readFileSync(root + 'dist/kkscrap-demo.html').length / 1024) + ' KB');
