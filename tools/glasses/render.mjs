// Films Reina for smart glasses: runs the real 3D model (avatar.js) frame by frame and saves small pictures of her,
// so that the glasses never have to load or draw the model. What each picture is for is explained in lens/figure.js.
//
//   MODEL_KEY=<file with the model key> NP=<node_modules with three and @pixiv/three-vrm> node tools/glasses/render.mjs [out folder]
//
// Run it again whenever her look changes. SIZE is the picture's side in pixels (264 is also the largest square Meta allows
// for a video sent from an iPhone app, so the same pictures fit that route).
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = path.resolve(process.argv[2] || path.join(root, 'lens/figure'));
const NP = process.env.NP, KEY = fs.readFileSync(process.env.MODEL_KEY, 'utf8').trim(), SIZE = +(process.env.SIZE || 264), ONLY = process.env.ONLY || '';
const LOOP = { seconds: 8, fps: 8 }, ACT_FPS = 12;

// Changes made to avatar.js on its way to the browser: the clock is ours, her idle movement repeats exactly every LOOP.seconds,
// and her eyes, lids and mouth go where we put them (window.R).
function forFilm(src) {
  const swap = (a, b) => { if (!src.includes(a)) throw new Error('avatar.js changed, update render.mjs: ' + a.slice(0, 60)); src = src.replace(a, b); };
  swap(/const drift = .*\n/.exec(src)[0], `const drift = (n, speed) => { const w = 6.28318 / ${LOOP.seconds}; return 0.6 * (Math.sin(t * w + phase[n * 3]) + 0.45 * Math.sin(t * w * 2 + phase[n * 3 + 1])); };\n`);
  swap('breathLen = rand(3.6, 5)', `breathLen = ${LOOP.seconds / 2}`); swap('breathLen = 4.2', `breathLen = ${LOOP.seconds / 2}`);
  swap('if (nextLean <= 0)', 'if (false)');
  swap('eyeX = e.x; eyeY = e.y; eyeGoalX = e.goalX; eyeGoalY = e.goalY;', 'if (R.eye) { [eyeX, eyeY] = R.eye; eyeGoalX = eyeGoalY = 0; } else { eyeX = e.x; eyeY = e.y; eyeGoalX = e.goalX; eyeGoalY = e.goalY; }');
  swap('look.set(Math.tan(eyeX * DEG)', 'look.set(Math.tan((eyeX - 6) * DEG)'); // turned as she is here, her irises would otherwise sit in the corners of her eyes
  swap('function doBlink() {', 'function doBlink() { if (R.eye) return;');
  swap("setExpr('blink', Math.max(", "setExpr('blink', Math.max(R.shut || 0, ");
  swap('voice = window.reinaVoice?.() || null;', 'voice = R.voice || null;');
  swap('pickMood(dt); moveIdle(dt); moveBody(dt); moveFace(dt);', 'pickMood(dt); if (!R.still) { moveIdle(dt); moveBody(dt); } moveFace(dt);');
  swap('hairDt += dt; hairTurn = !hairTurn;', 'if (!R.still) hairDt += dt; hairTurn = !hairTurn;');
  swap('if (!thinHair || hairTurn) {', 'if (!R.still) {'); swap('tie?.update(dt,', 'if (!R.still) tie?.update(dt,');
  swap('requestAnimationFrame(tick);\n    if', 'return;\n    if');
  swap('  return { setMood(m)', '  window.R.film = { step, draw() { renderer.render(scene, camera); finish?.(); }, camera, THREE, get vrm() { return vrm; } };\n  return { setMood(m)');
  return src;
}
const PAGE = `<!doctype html><body style="margin:0;background:#000"><div style="width:${SIZE * 2}px;height:${SIZE * 2}px"><canvas id="c"></canvas></div>
<script type="importmap">{"imports":{"three":"/np/three/build/three.module.js","three/addons/":"/np/three/examples/jsm/","@pixiv/three-vrm":"/np/@pixiv/three-vrm/lib/three-vrm.module.min.js"}}</script>
<script type="module">
let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
window.R = {}; window.reinaScene = () => ({ phase: 'speaking', live: true, you: false, youMs: 0, quietMs: 0 }); // 'speaking' keeps her idle habits away
const [{ view }, { startAvatar }] = await Promise.all([import('/hud.js'), import('/avatar.js')]);
const b = new Uint8Array(await (await fetch('/models/reina.vrm.enc')).arrayBuffer()), raw = Uint8Array.from(atob(window.KEY.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - window.KEY.length % 4) % 4)), (c) => c.charCodeAt(0));
const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b.slice(12));
R.av = startAvatar({ canvas: document.querySelector('#c'), data, view, onReady: () => { R.av?.setIntensity(1); R.ready = true; }, onFail: (e) => { R.failed = String(e); } });
</script>`;
const types = { '.js': 'text/javascript', '.html': 'text/html' };
const server = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  fs.readFile(u.startsWith('/np/') ? path.join(NP, u.slice(4)) : path.join(root, u), (e, d) => { if (e) return s.writeHead(404).end(); if (u === '/avatar.js') d = forFilm(String(d)); s.writeHead(200, { 'content-type': types[path.extname(u)] || 'application/octet-stream' }).end(d); });
}).listen(0);

/* ---------- runs in the page ---------- */
async function film({ SIZE, LOOP, ACT_FPS, ONLY }) {
  const { film: F, av } = R, { THREE } = F, src = document.querySelector('#c'), sheets = {}, info = { size: SIZE };
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const run = (sec, dt = 1 / 48) => { for (let i = Math.round(sec / dt); i > 0; i--) F.step(dt); };
  const small = canvas(SIZE, SIZE), sg = small.getContext('2d'); sg.imageSmoothingQuality = 'high';
  const shoot = () => { F.draw(); sg.fillStyle = '#000'; sg.fillRect(0, 0, SIZE, SIZE); sg.drawImage(src, 0, 0, SIZE, SIZE); return small; };
  const webp = (c, q) => c.toDataURL('image/webp', q).split(',')[1];
  // three points fixed to her face: they say where a picture of her eyes or mouth belongs when her head has moved
  const head = F.vrm.humanoid.getRawBoneNode('head'), eyeL = F.vrm.humanoid.getRawBoneNode('leftEye'), eyeR = F.vrm.humanoid.getRawBoneNode('rightEye'), v = new THREE.Vector3();
  F.vrm.scene.updateMatrixWorld(true);
  const L = eyeL.getWorldPosition(new THREE.Vector3()), Rt = eyeR.getWorldPosition(new THREE.Vector3()), mid = L.clone().add(Rt).multiplyScalar(0.5);
  const spot = (x, y, z) => head.worldToLocal(new THREE.Vector3(mid.x + x, mid.y + y, mid.z + z)), half = Math.abs(L.x - Rt.x) * 1.5; // the bones sit closer together than the eyes you see
  const local = [spot(half, 0, 0.02), spot(-half, 0, 0.02), spot(0, -0.053, 0.03)];
  const marks = () => { F.vrm.scene.updateMatrixWorld(true); F.camera.updateMatrixWorld(); return local.map((p) => { v.copy(p); head.localToWorld(v).project(F.camera); return [+((v.x + 1) / 2 * SIZE).toFixed(2), +((1 - v.y) / 2 * SIZE).toFixed(2)]; }); };
  const sheet = (pics, w, h, cols) => { const c = canvas(cols * w, Math.ceil(pics.length / cols) * h), g = c.getContext('2d'); pics.forEach((p, i) => g.drawImage(p, (i % cols) * w, Math.floor(i / cols) * h)); return c; };
  const copy = () => { const c = canvas(SIZE, SIZE); c.getContext('2d').drawImage(small, 0, 0); return c; };

  // 1. her idle loop: three rounds first, so that hair and tie have settled into it
  R.eye = [0, 0]; av.setMood('neutral'); run(LOOP.seconds * (ONLY ? 0.5 : 3));
  if (!ONLY || ONLY === 'idle') {
    const n = LOOP.seconds * LOOP.fps, blend = 5, pics = [], at = [];
    for (let i = 0; i < n + blend; i++) { shoot(); if (i < n) { pics.push(copy()); at.push(marks()); } else { const g = pics[i - n].getContext('2d'); g.globalAlpha = 1 - (i - n + 1) / (blend + 1); g.drawImage(small, 0, 0); } run(1 / LOOP.fps); }
    info.idle = { fps: LOOP.fps, at }; // in pieces, so that she can start moving before all of it is there
    info.idle.sheets = []; for (let i = 0; i < n; i += 16) { const k = 'idle-' + i / 16; info.idle.sheets.push(k); sheets[k] = webp(sheet(pics.slice(i, i + 16), SIZE, SIZE, 4), 0.62); }
    sheets.first = webp(pics[0], 0.8);
  }
  // 2. her face at rest, once for every mood: seven ways of looking, nine mouths. Her head doesn't move meanwhile.
  if (!ONLY || ONLY === 'face') {
    R.still = true; const ref = marks(), [a, b, m] = ref, wide = Math.abs(a[0] - b[0]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    const even = (n) => 2 * Math.round(n / 2), box = (x, y, w, h) => [Math.round(x - w / 2), Math.round(y - h / 2), even(w), even(h)];
    const eyes = box(cx, cy - wide * 0.1, wide * 2.5, wide * 1.35), mouth = box(m[0], m[1], wide * 1.25, wide * 0.95);
    const LOOKS = { you: [0, 0], half: [0, 0, 0.55], shut: [0, 0, 1], left: [-9, 0], right: [9, 0], up: [5, 9], down: [-2, -9] };
    const MOUTHS = { shut: {}, slight: { aa: 0.28, ih: 0.12, jaw: 0.22 }, aa: { aa: 0.95, jaw: 0.95 }, ae: { aa: 0.62, ee: 0.45, jaw: 0.75 }, ee: { ih: 0.95, ee: 0.2, jaw: 0.1 }, ih: { ih: 0.5, ee: 0.3, aa: 0.08, jaw: 0.25 }, ou: { ou: 1, jaw: 0.1 }, ro: { ro: 0.72, aa: 0.2, jaw: 0.75 }, tg: { ih: 0.2, aa: 0.24, tg: 1, jaw: 0.2 } };
    const moods = ['neutral', 'smug', 'annoyed', 'flustered', 'happy', 'thinking'], cut = (list, [x, y, w, h]) => { shoot(); const c = canvas(w, h); c.getContext('2d').drawImage(small, -x, -y); list.push(c); };
    const eyePics = [], mouthPics = [];
    for (const mood of moods) {
      av.setMood(mood); const talking = mood !== 'thinking'; R.shut = 0; R.eye = [0, 0];
      const say = (mouth) => { R.voice = talking ? { level: 0.2, mouth: { shut: false, ...mouth }, speech: null, next: null, left: null } : null; };
      say({}); run(0.9);
      for (const [x, y, s] of Object.values(LOOKS)) { R.eye = [x, y]; R.shut = s || 0; run(0.05); cut(eyePics, eyes); }
      R.eye = [0, 0]; R.shut = 0; const w = mood === 'thinking' ? { shut: {} } : MOUTHS;
      for (const [k, s] of Object.entries(w)) { say(k === 'shut' ? { shut: true } : s); run(0.3); cut(mouthPics, mouth); }
    }
    R.voice = null; R.still = false; R.eye = [0, 0];
    info.face = { at: ref, moods, looks: Object.keys(LOOKS), mouths: MOUTHS, eyes, mouth };
    sheets.eyes = webp(sheet(eyePics, eyes[2], eyes[3], Object.keys(LOOKS).length), 0.72); sheets.mouths = webp(sheet(mouthPics, mouth[2], mouth[3], Object.keys(MOUTHS).length), 0.72);
    av.setMood('neutral'); run(1);
  }
  // 3. her reactions (reactions.js), one version of each, played through once
  if (!ONLY || ONLY === 'acts') {
    info.acts = {}; R.eye = null;
    for (const [name, take, len] of [['surprised', 0, 1.8], ['ponder', 1, 2.7], ['aha', 0, 2], ['hmph', 0, 3.1]]) {
      run(2); const was = Math.random; Math.random = () => (name === 'aha' ? 0.49 : 0.5); // which side she plays it to, at its middle pace
      av.perform(name, take); const pics = [], at = []; for (let i = 0; i < len * ACT_FPS; i++) { run(1 / ACT_FPS); shoot(); pics.push(copy()); at.push(marks()); }
      Math.random = was; info.acts[name] = { fps: ACT_FPS, take, at }; sheets['act-' + name] = webp(sheet(pics, SIZE, SIZE, 6), 0.6);
    }
  }
  return { sheets, info };
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: SIZE * 2, height: SIZE * 2 } });
  page.on('pageerror', (e) => console.error('page:', e.message)); await page.addInitScript((k) => { window.KEY = k; }, KEY);
  await page.goto(`http://localhost:${server.address().port}/?hud=1`);
  await page.waitForFunction(() => window.R?.ready || window.R?.failed, null, { timeout: 120000, polling: 200 });
  const failed = await page.evaluate(() => R.failed); if (failed) throw new Error(failed);
  const { sheets, info } = await page.evaluate(film, { SIZE, LOOP, ACT_FPS, ONLY });
  fs.mkdirSync(out, { recursive: true });
  for (const [k, b] of Object.entries(sheets)) { const d = Buffer.from(b, 'base64'); fs.writeFileSync(path.join(out, k + '.webp'), d); console.log(k.padEnd(14), Math.round(d.length / 1024) + ' KB'); }
  if (!ONLY) fs.writeFileSync(path.join(out, 'figure.json'), JSON.stringify(info) + '\n'); else console.log(JSON.stringify(info).slice(0, 700));
} finally { await browser.close(); server.close(); }
