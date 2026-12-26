// The real Reina in a hidden browser, with the clock and her face in our hands. render.mjs films her here and model.mjs takes
// her measurements. Needs MODEL_KEY=<file with the model key> and NP=<node_modules with three and @pixiv/three-vrm>.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), NP = process.env.NP;

// Changes made to avatar.js on its way to the browser: the clock is ours, her idle movement repeats exactly every LOOP.seconds,
// and her eyes, lids and mouth go where we put them (window.R).
function forFilm(src, LOOP) {
  const swap = (a, b) => { if (!src.includes(a)) throw new Error('avatar.js changed, update render.mjs: ' + a.slice(0, 60)); src = src.replace(a, b); };
  swap(/const drift = .*\n/.exec(src)[0], `const drift = (n, speed) => { const w = 6.28318 / ${LOOP.seconds}; return 0.6 * (Math.sin(t * w + phase[n * 3]) + 0.45 * Math.sin(t * w * 2 + phase[n * 3 + 1])); };\n`);
  swap('breathLen = rand(3.6, 5)', `breathLen = ${LOOP.seconds / 2}`); swap('breathLen = 4.2', `breathLen = ${LOOP.seconds / 2}`);
  swap('if (nextLean <= 0)', 'if (false)');
  swap('eyeX = e.x; eyeY = e.y; eyeGoalX = e.goalX; eyeGoalY = e.goalY;', 'if (R.eye) { [eyeX, eyeY] = R.eye; eyeGoalX = eyeGoalY = 0; } else { eyeX = e.x; eyeY = e.y; eyeGoalX = e.goalX; eyeGoalY = e.goalY; }');
  swap('look.set(Math.tan(eyeX * DEG)', 'look.set(Math.tan((eyeX - 6) * DEG)'); // turned as she is here, her irises would otherwise sit in the corners of her eyes
  swap('function doBlink() {', 'function doBlink() { if (R.eye) return;');
  swap("setExpr('blink', Math.max(", "setExpr('blink', Math.max(R.shut || 0, ");
  swap('manual ? -1 : 0', '-1'); // the leg she stands on in the glasses
  swap('voice = window.reinaVoice?.() || null;', 'voice = R.voice || null;');
  swap('pickMood(dt); moveIdle(dt); moveBody(dt); moveFace(dt);', 'pickMood(dt); if (!R.still) { moveIdle(dt); moveBody(dt); } moveFace(dt);');
  swap('hairDt += dt; hairTurn = !hairTurn;', 'if (!R.still) hairDt += dt; hairTurn = !hairTurn;');
  swap('if (!thinHair || hairTurn) {', 'if (!R.still) {'); swap('tie?.update(dt,', 'if (!R.still) tie?.update(dt,');
  swap('requestAnimationFrame(tick);\n    if', 'return;\n    if');
  swap('  return { step, draw()', '  window.R.film = { talk, lamps, renderer, scene, step, draw() { renderer.render(scene, camera); finish?.(); }, camera, THREE, get vrm() { return vrm; }, get tie() { return tie; } };\n  return { step, draw()');
  return src;
}
const page = (SIZE) => `<!doctype html><body style="margin:0;background:#000"><div style="width:${SIZE * 2}px;height:${SIZE * 2}px"><canvas id="c"></canvas></div>
<script type="importmap">{"imports":{"three":"/np/three/build/three.module.js","three/addons/":"/np/three/examples/jsm/","@pixiv/three-vrm":"/np/@pixiv/three-vrm/lib/three-vrm.module.min.js"}}</script>
<script type="module">
let seed = 7; window.R = {}; Math.random = () => { seed = (seed * 16807) % 2147483647; return R.luck ?? seed / 2147483647; }; // R.luck: when chance shouldn't decide
 window.reinaScene = () => ({ phase: 'speaking', live: true, you: false, youMs: 0, quietMs: 0 }); // 'speaking' keeps her idle habits away
const [{ view }, { startAvatar }] = await Promise.all([import('/hud.js'), import('/avatar.js')]);
const b = new Uint8Array(await (await fetch('/models/reina.vrm.enc')).arrayBuffer()), raw = Uint8Array.from(atob(window.KEY.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - window.KEY.length % 4) % 4)), (c) => c.charCodeAt(0));
const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b.slice(12));
R.av = startAvatar({ canvas: document.querySelector('#c'), data, view, onReady: () => { R.av?.setIntensity(1); R.ready = true; }, onFail: (e) => { R.failed = String(e); } });
</script>`;
const types = { '.js': 'text/javascript', '.html': 'text/html' };

// Opens her at SIZE x SIZE points (drawn at twice that), calls work(page) and cleans up.
export async function onStage({ size, seconds = 8 }, work) {
  const KEY = fs.readFileSync(process.env.MODEL_KEY, 'utf8').trim();
  const server = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end(page(size));
    fs.readFile(u.startsWith('/np/') ? path.join(NP, u.slice(4)) : path.join(root, u), (e, d) => { if (e) return s.writeHead(404).end(); if (u === '/avatar.js') d = forFilm(String(d), { seconds }); s.writeHead(200, { 'content-type': types[path.extname(u)] || 'application/octet-stream' }).end(d); });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: size * 2, height: size * 2 } });
    p.on('pageerror', (e) => console.error('page:', e.message)); p.on('console', (m) => { if (m.type() === 'error' || process.env.LOUD || /WebGL: INVALID|Shader/.test(m.text())) console.error('page:', m.text().slice(0, 1500)); }); await p.addInitScript((k) => { window.KEY = k; }, KEY);
    await p.goto(`http://localhost:${server.address().port}/?hud=1`);
    await p.waitForFunction(() => window.R?.ready || window.R?.failed, null, { timeout: 120000, polling: 200 });
    const failed = await p.evaluate(() => R.failed); if (failed) throw new Error(failed);
    return await work(p);
  } finally { await browser.close(); server.close(); }
}
