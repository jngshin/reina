// Reina's light page for the Meta Ray-Ban Display. index.html shows a still picture of her at once; this then draws her live from
// her small 3D model (model.js) in the glasses layout (hud.js). Last, the phone app itself is opened out of sight (mind.bin, made
// from ../index.html) to do the thinking, the memory, the listening and the voice. There is one Reina: nothing about how she thinks lives here.
// tools/glasses/build.mjs packs this file and all it imports into her.bin, so run that after a change.
import { startHud } from '../hud.js?v=20261230030619';
import { makeModel } from './model.js?v=20261230030619';

const { base, V, body, text } = window.reinaStart, LOCK = 'reina.modelkey', KEYS = ['reina.apikey', 'reina.elkey'];
const has = (k) => { try { return !!localStorage.getItem(k); } catch (_) { return false; } };
let brain = null, frame = null, wanted = false, linking = null, newer = '';

const still = document.querySelector('#still'), said = { voice: () => brain?.win.reinaVoice?.() || null, scene: () => ({ phase: 'idle', live: false, you: false, youMs: 0, quietMs: 0, ...brain?.win.reinaScene?.(), small: true }) };
let figure = { canvas: document.createElement('canvas'), ready: false, avatar: null, update() {} }; figure.canvas.width = figure.canvas.height = 264; still.decode().then(() => figure.canvas.getContext('2d').drawImage(still, 0, 0, 264, 264)).catch(() => {}); // the still picture stands in until she moves
async function wear() { // her small model; without its key or without WebGL, the older filmed pictures (figure.js)
  try { const key = localStorage.getItem(LOCK); if (!key) throw new Error('no model key'); const live = makeModel(said); await live.load(await body, key); figure = live; }
  catch (e) { console.warn('filmed figure', e); const { makeFigure } = await import(`${base}figure.js?v=${V}`), film = makeFigure({ base: `${base}figure/`, version: V, ...said }); await film.load(await (await fetch(`${base}figure/figure.json?v=${V}`)).json()); figure = film; film.loadIdle().then(() => film.loadActs()); }
}
// what the wearer turned off: her (the picture), words (captions), eyes (the camera with the first pinch)
const OFF = 'reina.lens.off'; let off = {}; try { off = JSON.parse(localStorage.getItem(OFF)) || {}; } catch (e) {}
const flip = (k, on = !!off[k]) => { off[k] = !on; try { localStorage.setItem(OFF, JSON.stringify(off)); } catch (e) {} };
const settings = () => { if (!linking) import(`${base}settings.js?v=${V}`).then((m) => m.openSettings({ off, flip, volume: app.volume })).catch(() => hud.tell('Settings didn’t load. Check the connection.')); };
const app = { off,
  get canvas() { return figure.canvas; }, video: document.createElement('video'), ready: () => true, note: (w, e) => (brain ? brain.note(w, e) : console.warn(w, e)),
  phase: () => brain?.phase() || 'idle', live: () => !!brain?.live(),
  talk() { if (linking) return linking.go(); if (brain) return brain.talk(); wanted = true; hud.tell('One second, she’s waking up…'); wake(); },
  interrupt() { brain?.interrupt(); }, look() { if (brain && !linking) brain.look(); }, eyes: () => brain?.eyes(), volume: (d) => brain?.volume(d),
};
const hud = startHud(app); hud.draw(); document.querySelector('#shell').remove(); // hud.js shows the same from here on

window.reinaLens = {
  look: 'You have long, straight dark brown hair and light brown eyes. You are wearing a navy blazer with white piping, a white shirt, a teal and gray striped tie and small silver hoop earrings.',
  join(app) { brain = app; if (wanted) { wanted = false; setTimeout(() => app.talk(), 0); } return { hud, avatar: figure.avatar }; },
  off, flip, settings, needKeys: () => link(), outdated(v) { newer = v; },
};
let waiting = false;
function wake() {
  if (!mind) { waiting = true; return; }
  if (frame || !KEYS.every(has)) { if (!frame) link(); return; }
  const f = frame = document.createElement('iframe'); frame.id = 'brain'; frame.title = 'Reina’s mind'; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
  // the microphone, camera and sound are opened by this page, because that is where the wearer's pinch lands
  mind.then((html) => { if (frame !== f) return; f.srcdoc = `<!doctype html><base href="${new URL('../', base).href}"><style>[hidden]{display:none!important}</style><body class="hud"><script>window.LENS=parent.reinaLens;window.AudioContext=parent.AudioContext;try{Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:parent.navigator.mediaDevices})}catch(e){}</script>${html}`; document.body.append(f); })
    .catch(() => hud.tell('She couldn’t wake up. Check the connection and open the page again.'));
  setTimeout(() => { if (!brain) hud.tell('Still waking up. The connection is slow.'); }, 15000);
}

/* ---------- keys and memory from the phone, read off its screen with the camera (link.js) ---------- */
function link() {
  if (linking) return; const wait = linking = { go() {} };
  import(`${base}link.js?v=${V}`).then((m) => Object.assign(wait, m.startLink({ base, V, had: () => has(LOCK), done() { linking = null; frame?.remove(); frame = brain = null; wake(); hud.tell('Linked. Pinch and say hello.'); } }))).catch(() => { linking = null; hud.tell('Linking didn’t load. Check the connection and pinch again.'); });
}
if (new URLSearchParams(location.search).has('link')) link(); // to hand over fresh keys or memory

/* ---------- controls and clock ----------
   hud.js handles the pinch (Enter) and the swipe up (camera) and sideways (volume). A swipe down opens her settings. The test page has only its address, check.html. */
const pinch = document.querySelector('#pinch'); pinch.focus(); // a pinch may arrive as a click on what is focused instead of as Enter; Enter never becomes both
pinch.addEventListener('click', () => { if (/thinking|speaking/.test(app.phase())) app.interrupt(); else app.talk(); });
document.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && !e.repeat) { e.preventDefault(); settings(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && newer && !brain?.live()) { const u = new URL(location.href); if (u.searchParams.get('v') !== newer) { u.searchParams.set('v', newer); location.replace(u.href); } } });

// The display shows 30 pictures a second, so she is drawn 30 times a second: any slower and her slow movements visibly step.
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden) { last = now; return; }
  if (now - last < 30) return;
  if (!off.her) { figure.pace?.(now - last); figure.update(Math.min(0.1, (now - last) / 1000)); } last = now; hud.draw();
}

let mind = null;
(async () => {
  body.catch(() => {}).finally(() => { mind = text('mind.bin'); mind.catch(() => {}); if (waiting) wake(); }); // her looks first on a slow connection, then her mind
  try { await wear(); } catch (e) { hud.tell('She couldn’t load. Check the connection and open the page again.'); console.warn(e); return; }
  figure.update(1 / 30); hud.draw(); performance.mark('reina-visible'); last = performance.now(); requestAnimationFrame(tick);
  wake();
})();
