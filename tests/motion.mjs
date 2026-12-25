// Watches Reina move on the glasses page and finds what an eye would call a glitch. Every picture she draws is kept, on a clock
// of our own, so a slow computer can't be mistaken for a jump in her animation.
//   node tests/motion.mjs [folder for pictures of the worst moments]      FIGURE=film picks the older filmed pictures instead of the
// live model, which needs MODEL_KEY=<file> and NP=<node_modules with esbuild>
// One act: waiting, blinking, listening with nods, talking in every mood, every reaction. Reported for each part of it:
//   jumps    a picture that differs from the last one far more than the ones around it do
//   repeats  two pictures the same while she should be moving
//   shimmer  how much her sharpness goes up and down from picture to picture, in percent
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), shots = process.argv[2], FIGURE = process.env.FIGURE || 'live', FPS = +(process.env.FPS || 30);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const model = FIGURE === 'live' && await (await import('../tools/glasses/build.mjs')).bundle('lens/model.js');
const server = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><body style="background:#000">'); if (model && u === '/lens/model.js') return s.writeHead(200, { 'content-type': 'text/javascript' }).end(model); fs.readFile(path.join(root, u), (e, d) => (e ? s.writeHead(404).end() : s.writeHead(200, { 'content-type': types[path.extname(u)] || 'application/octet-stream' }).end(d))); }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function watch({ FIGURE, FPS, KEY }) {
  let seed = 11; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let now = 0, voice = null, scene = { phase: 'idle', live: true, you: false, youMs: 0, quietMs: 0, small: true }; const clock = () => now;
  let fig; if (FIGURE === 'live') { performance.now = clock; const at = Date.now(); Date.now = () => at + now; const { makeModel } = await import('/lens/model.js'); fig = makeModel({ size: 264, voice: () => voice, scene: () => scene}); await fig.load(await (await fetch('/lens/reina.bin')).arrayBuffer(), KEY); }
  else { const { makeFigure } = await import('/lens/figure.js'); fig = makeFigure({ base: '/lens/figure/', voice: () => voice, scene: () => scene }); await fig.load(await (await fetch('/lens/figure/figure.json')).json()); await fig.loadIdle(); await fig.loadActs(); }
  const S = 264, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); let last = null, before = null; const log = [], keep = [];
  const step = (part) => {
    now += 1000 / FPS; fig.update(1 / FPS); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); const lead = S * (fig.canvas.lead || 0); g.drawImage(fig.canvas, -lead, 0, S + lead, S); const d = g.getImageData(0, 0, S, S).data, y = new Float32Array(S * S); for (let i = 0; i < y.length; i++) y[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    // the change in each 12-pixel square: a glitch is often small, like an eyelid; and how sharp she is
    const n = 22, box = new Float32Array(n * n); let sharp = 0; for (let j = 1; j < S - 1; j++) for (let i = 1; i < S - 1; i++) { const k = j * S + i; if (last) box[Math.floor(j / 12) * n + Math.floor(i / 12)] += Math.abs(y[k] - last[k]) / 144; if (j < 190) sharp += Math.abs(4 * y[k] - y[k - 1] - y[k + 1] - y[k - S] - y[k + S]); }
    log.push({ part, box, sharp }); keep.push(c.toDataURL('image/jpeg', 0.8)); last = y;
  };
  const run = (part, sec, each) => { for (let i = 0; i < sec * FPS; i++) { each?.(i / FPS); step(part); } };
  // speech: syllables with letter shapes, a stress now and then, a breath between phrases
  const MOUTHS = [{ aa: 0.9, jaw: 0.9 }, { ih: 0.7, ee: 0.2, jaw: 0.2 }, { shut: true }, { ou: 0.9, jaw: 0.1 }, { ro: 0.7, aa: 0.2, jaw: 0.7 }, { aa: 0.55, ee: 0.4, jaw: 0.6 }, { ih: 0.2, aa: 0.2, tg: 1, jaw: 0.2 }];
  const talk = (t) => { const k = Math.floor(t / 0.11), in_ = (t % 0.11) / 0.11, gap = t % 2.6 > 2.2, a = MOUTHS[(k * 5) % 7], b = MOUTHS[(k * 5 + 5) % 7], mix = {}; for (const n of ['aa', 'ih', 'ou', 'ee', 'oh', 'ro', 'jaw', 'tg']) mix[n] = (a[n] || 0) * (1 - in_) + (b[n] || 0) * in_; mix.shut = !!(in_ < 0.5 ? a : b).shut; voice = { level: gap ? 0 : 0.06 + 0.1 * Math.abs(Math.sin(t * 14)) * (k % 4 ? 0.6 : 1), mouth: gap ? null : mix, speech: { strong: k % 4 === 0, question: false, ended: gap }, next: null, left: 9 }; };
  run('start', 1); log.length = keep.length = 0; run('waiting', 18);
  scene = { ...scene, phase: 'listening' }; run('listening', 9, (t) => { scene.you = t % 3 < 2.4; scene.youMs = (t % 3) * 1000; scene.quietMs = t % 3 > 1.9 ? (t % 3 - 1.9) * 1000 : 0; }); scene = { ...scene, you: false, quietMs: 0 };
  for (const m of ['neutral', 'smug', 'annoyed', 'flustered', 'happy']) { fig.avatar.setMood(m); scene.phase = 'speaking'; run('talking ' + m, 5, talk); voice = null; scene.phase = 'listening'; run('after ' + m, 2); }
  fig.avatar.setMood('thinking'); scene.phase = 'thinking'; run('thinking', 4); fig.avatar.setMood('neutral'); scene.phase = 'idle';
  for (const r of ['surprised', 'ponder', 'aha', 'hmph']) { fig.avatar.perform(r, r === 'ponder' ? 1 : 0); run(r, 4); }
  // a jump: a square that changes much more than it did just before and just after
  const around = (b, k) => { let m = 0; for (const j of [-22, 0, 22]) for (const i of [-1, 0, 1]) m = Math.max(m, b[k + j + i] || 0); return m; }; // a hand passing through a square was next to it just before
  const bad = [], parts = {}; for (let i = 3; i < log.length - 3; i++) {
    let worst = 0, where = 0; for (let k = 0; k < log[i].box.length; k++) { const near = [log[i - 2], log[i - 1], log[i + 1], log[i + 2]].map((l) => around(l.box, k)).sort((a, b) => a - b), x = log[i].box[k] - 1.6 * near[2]; if (x > worst) { worst = x; where = k; } }
    const p = parts[log[i].part] ||= { pictures: 0, jumps: 0, worst: 0, repeats: 0, sharp: [] }, sum = log[i].box.reduce((a, b) => a + b); p.pictures++; if (sum < 0.05) p.repeats++; p.worst = Math.max(p.worst, worst); p.sharp.push(log[i].sharp); if (worst > 6) { p.jumps++; bad.push({ i, part: log[i].part, worst: +worst.toFixed(1), x: (where % 22) * 12, y: Math.floor(where / 22) * 12 }); }
  }
  for (const p of Object.values(parts)) { let s = 0; for (let i = 1; i < p.sharp.length; i++) s += Math.abs(p.sharp[i] - p.sharp[i - 1]) / p.sharp[i]; p.shimmer = +(100 * s / p.sharp.length).toFixed(2); p.worst = +p.worst.toFixed(1); delete p.sharp; }
  bad.sort((a, b) => b.worst - a.worst); return { parts, bad, worst: bad.slice(0, 8).map((b) => keep.slice(b.i - 2, b.i + 3)), film: window.FILM ? keep : null };
}
try {
  const p = await browser.newPage(); p.on('pageerror', (e) => console.log('page:', e.message)); await p.goto(`http://localhost:${server.address().port}/`); if (process.env.FILM) await p.evaluate(() => { window.FILM = 1; });
  const r = await p.evaluate(watch, { FIGURE, FPS, KEY: process.env.MODEL_KEY && fs.readFileSync(process.env.MODEL_KEY, 'utf8').trim() }); console.table(r.parts); const n = r.bad.length; console.log(n, 'jumps in all; the worst:', r.bad.slice(0, 8).map((b) => `${b.part} #${b.i} (${b.worst} at ${b.x},${b.y})`).join('; '));
  if (process.env.FILM) { fs.mkdirSync(process.env.FILM, { recursive: true }); r.film.forEach((f, i) => fs.writeFileSync(path.join(process.env.FILM, String(i).padStart(5, '0') + '.jpg'), Buffer.from(f.split(',')[1], 'base64'))); }
  if (shots && n) { await p.setViewportSize({ width: 1320, height: 264 * r.worst.length }); await p.setContent(`<body style="margin:0;background:#000;line-height:0">${r.worst.map((w) => w.map((s) => `<img src="${s}">`).join('')).join('<br>')}`); fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: path.join(shots, 'worst.png') }); }
} finally { await browser.close(); server.close(); }
