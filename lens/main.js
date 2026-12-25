// Reina's light page for the Meta Ray-Ban Display: her filmed pictures (figure.js) and the glasses layout (hud.js) come first,
// so she is on screen within about a second. Then the phone app itself is opened out of sight (../?brain=1) to do the thinking,
// the memory, the listening and the voice. There is one Reina: nothing about how she thinks lives in this folder.
import { startHud } from '../hud.js?v=20261225200923';
import { makeFigure } from './figure.js?v=20261225200923';

const V = '20261225200923', KEYS = ['reina.apikey', 'reina.elkey'];
const has = (k) => { try { return !!localStorage.getItem(k); } catch (_) { return false; } };
let brain = null, frame = null, wanted = false, linking = null, newer = '';

const figure = makeFigure({ base: './figure/', version: V, voice: () => brain?.win.reinaVoice?.() || null, scene: () => brain?.win.reinaScene?.() || {} });
const app = {
  canvas: figure.canvas, video: document.createElement('video'), ready: () => figure.ready, note: (w, e) => (brain ? brain.note(w, e) : console.warn(w, e)),
  phase: () => brain?.phase() || 'idle', live: () => !!brain?.live(),
  talk() { if (linking) return linking.go(); if (brain) return brain.talk(); wanted = true; hud.tell('One second, she’s waking up…'); wake(); },
  interrupt() { brain?.interrupt(); }, look() { if (brain && !linking) brain.look(); },
};
const hud = startHud(app);

window.reinaLens = {
  look: 'You have long, straight dark brown hair and light brown eyes. You are wearing a navy blazer with white piping, a white shirt, a teal and gray striped tie and small silver hoop earrings.',
  join(app) { brain = app; if (wanted) { wanted = false; setTimeout(() => app.talk(), 0); } return { hud, avatar: figure.avatar }; },
  needKeys: () => link(), outdated(v) { newer = v; },
};
function wake() {
  if (frame || !KEYS.every(has)) { if (!frame) link(); return; }
  frame = document.createElement('iframe'); frame.id = 'brain'; frame.title = 'Reina’s mind'; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1; frame.src = `../?brain=1&v=${V}`;
  frame.onerror = () => hud.tell('She couldn’t wake up. Check the connection and open the page again.'); document.body.append(frame);
  setTimeout(() => { if (!brain) hud.tell('Still waking up. The connection is slow.'); }, 15000);
}

/* ---------- keys and memory from the phone, read off its screen with the camera (handover.js) ---------- */
function link() {
  if (linking) return;
  const box = document.querySelector('#link'), text = document.querySelector('#linkText'), video = document.querySelector('#linkView');
  const say = (t) => { text.textContent = t; }; let busy = false;
  box.hidden = false; say('On your phone or computer, open jngshin.github.io/reina/lens/pair.html. Then pinch here and look at the moving code.');
  box.onclick = () => linking?.go();
  linking = { async go() {
    if (busy) return; busy = true;
    try {
      say('Opening the camera…'); const { receive } = await import(`./handover.js?v=${V}`);
      await receive(video, (n, of) => say(n ? `Keep looking at the code: ${n} of ${of}` : 'Look at the code, about a forearm away.'));
      box.hidden = true; linking = null; frame?.remove(); frame = brain = null; wake(); hud.tell('Linked. Pinch and say hello.');
    } catch (e) { say(e.name === 'NotAllowedError' ? 'She needs the camera once to read the code. Allow it, then pinch to try again.' : e.name === 'NotFoundError' ? 'This page can’t reach the camera. On the glasses that means Developer Mode is off, or the glasses software is older than version 131.' : `${e.message}. Pinch to try again.`); }
    busy = false;
  } };
}
if (new URLSearchParams(location.search).has('link')) link(); // to hand over fresh keys or memory

/* ---------- controls and clock ----------
   hud.js handles the pinch (Enter) and the swipe up (camera). A swipe down opens the test page. */
const pinch = document.querySelector('#pinch'); pinch.focus(); // a pinch may arrive as a click on what is focused instead of as Enter; Enter never becomes both
pinch.addEventListener('click', () => { if (/thinking|speaking/.test(app.phase())) app.interrupt(); else app.talk(); });
document.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && !e.repeat) { e.preventDefault(); location.href = 'check.html'; } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && newer && !brain?.live()) { const u = new URL(location.href); if (u.searchParams.get('v') !== newer) { u.searchParams.set('v', newer); location.replace(u.href); } } });

// The display shows 30 pictures a second. That is only used while something moves quickly; waiting, 12 are plenty and save battery.
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden) { last = now; return; }
  const lively = figure.busy || (brain && brain.phase() !== 'idle' && brain.phase() !== 'listening'); if (now - last < (lively ? 30 : 80)) return;
  figure.update(Math.min(0.1, (now - last) / 1000)); last = now; hud.draw();
}

(async () => {
  try { await figure.load(await (await fetch(`./figure/figure.json?v=${V}`)).json()); } catch (e) { hud.tell('Her pictures couldn’t load. Check the connection and open the page again.'); console.warn(e); return; }
  requestAnimationFrame(tick); performance.mark('reina-visible');
  wake(); // her mind before her movement: a still picture can talk
  await new Promise((r) => { const t = Date.now(), w = setInterval(() => { if (brain || linking || Date.now() - t > 20000) { clearInterval(w); r(); } }, 100); });
  await figure.loadIdle(); performance.mark('reina-moving'); await figure.loadActs(); performance.mark('reina-complete');
})();
