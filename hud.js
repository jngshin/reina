// Reina as she'd look in smart glasses. Two pages of the same app:
//
//   ?hud=1   the glasses page: a square, black page (black is clear glass on these displays) with her, her words and a
//            small listening light. Made for the 600 x 600 display of the Meta Ray-Ban Display. Enter (a pinch) talks.
//   ?film=1  the filming page: the same picture added over a camera or a video, in a 9:16 frame with a Record button.
//            Everything she says is live; only the "through the lens" part is simulated.
//   ?studio=1  the filming page without a camera: only her, filling the frame in one of her rooms, as in ?clip=1.
//   ?space=1  the same page with her standing in the room the camera sees, life-size (space.js). Nothing of the glasses' look.
//
// The display can only add light, so everything here is drawn by adding: her dark parts let the world through.
import { makeFire } from './fire.js?v=20261231212717';
import { makeSpace } from './space.js?v=20261231212717';
const q = new URLSearchParams(location.search);
const ROOM = q.get('studio') === '1';
const SPACE = q.get('space') === '1';
export const FILM = ROOM || SPACE || q.get('film') === '1', HUD = FILM || q.get('hud') === '1';

// Her glasses look (the user's settings from the see-through tuner): brightness, lifted darks, edge glow, bottom fade.
const LOOK = { gain: 1, lift: 0.5, glow: 0.75, fade: 0.22 };
// How much of the world she blocks in the film (0 = pure added light, 1 = solid). Shin asked for less see-through. Real
// glasses can't block light, so she'd look fainter there in bright places; the glasses page stays at pure added light.
const SOLID = 0.88;
// Layout on the 600 x 600 display.
const D = 600, HER = { x: 258, y: 262, s: 420 }, WORDS = { size: 25, line: 33, max: 4, width: 280 };
// Where the display sits in the 1080 x 1920 film: clear of the buttons and captions TikTok and Instagram put on top.
let W = 1080, H = 1920; const BOX = { x: 20, y: 500, s: 960 };
const FONT = 'Inter, system-ui, sans-serif';

/* ---------- how avatar.js draws her for the glasses ---------- */
// zoom: how much of her shows, counted down from just above her head (0.8 = mid-chest); 1 is 0.65 m of her
// in her room she faces the viewer and is drawn as on the normal page; else turned about 13 degrees towards the middle
const space = SPACE ? makeSpace({ width: W, height: H, note: (...a) => told(...a) }) : null; let told = () => {};
export const view = SPACE ? space.view : HUD ? (ROOM ? { zoom: 1, yaw: 0 } : { zoom: 0.8, yaw: -0.22, finish }) : null;

/* ---------- where she stands in the film, set in the "Move her" panel and remembered ---------- */
const WIDE = 0.95 / 0.65; // her picture is 0.95 m wide, so a raised hand never hits its edge
const PLACE = ROOM ? 'reina.studio.place' : 'reina.film.place';
// x: her middle; y: where she ends at the bottom; u: size, as pixels per 0.65 m of her; body: as view.zoom. All in the 1080 x 1920 film.
// In her room y is where her picture starts at the top, and she always reaches the bottom of the frame.
const START = ROOM ? { x: 540, y: 0, u: 1920, body: 1 } : { x: 715, y: 1680, u: 640, body: 1.2 }, CHEST = { x: 743, y: 1460, u: 528, body: 0.8 }; // Shin picked waist up as the start
const SAFE = { bottom: 1248, left: 56, right: 888 }; // what TikTok, Reels and Shorts leave uncovered, by their own ad templates: the description covers the bottom 35%, the buttons the right 192
const place = { ...START };
const FEET = 2.55; // the body value that reaches her shoes
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function settle() { // keep her in the picture, whatever is stored or dragged
  for (const k in START) if (!Number.isFinite(place[k])) place[k] = START[k];
  if (ROOM) {
    place.x = clamp(place.x, 90, W - 90); place.y = clamp(place.y, -300, 800); place.u = clamp(place.u, Math.max(870, (H - place.y) / 2.2), 3200); // 2.2: to her knees, as far as a room picture looks right
    place.body = (H - place.y) / place.u; view.zoom = place.body; view.aspect = Math.min(WIDE, (W + 2 * Math.abs(place.x - W / 2)) / place.u) / place.body; return; // no wider than the frame needs
  }
  place.body = clamp(place.body, 0.5, 2.7); place.u = clamp(place.u, 260, Math.min(1500, 1700 / place.body));
  place.x = clamp(place.x, 90, W - 90); place.y = clamp(place.y, Math.max(420, place.u * place.body * 0.6), H + place.u * place.body * 0.5);
  if (FILM) { view.zoom = place.body; view.aspect = WIDE / place.body; }
}
if (FILM) { try { Object.assign(place, JSON.parse(localStorage.getItem(PLACE) || '{}')); } catch (_) {} settle(); }
const keep = () => { try { localStorage.setItem(PLACE, JSON.stringify(place)); } catch (_) {} };

// Runs after each frame: lifts her darks, adds a warm edge glow and fades out the bottom. Returns the step to call.
function finish(THREE, renderer) {
  const size = new THREE.Vector2(); let tex = null;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    uniforms: { t: { value: null }, look: { value: new THREE.Vector4(LOOK.gain, 1 - LOOK.lift * 0.45, LOOK.glow, LOOK.fade) }, solid: { value: FILM ? SOLID : 1 }, shape: { value: new THREE.Vector2(1, 1) }, film: { value: FILM } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D t; uniform vec4 look; uniform float solid; uniform vec2 shape; uniform bool film; varying vec2 u;
      void main(){
        vec4 c = texture2D(t, u);
        vec3 lit = c.a > .002 ? pow(clamp(c.rgb / c.a, 0., 1.), vec3(look.y)) * c.a : vec3(0.);
        float near = 0., wide = 0.;
        for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 d = vec2(cos(a), sin(a)) * shape; near += texture2D(t, u + d * .011).a; wide += texture2D(t, u + d * .03).a; }
        near /= 12.; wide /= 12.;
        float rim = c.a * (1. - near) * 1.1 + (1. - c.a) * wide * .3;
        float low = smoothstep(0., look.w, u.y);
        vec3 o = min((lit + rim * look.z * vec3(1., .9, .78)) * look.x * low, 1.);
        gl_FragColor = vec4(o, film ? max(c.a * solid * low, max(o.r, max(o.g, o.b))) : 1.);
      }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(), cam = new THREE.Camera();
  quad.frustumCulled = false; scene.add(quad);
  return () => {
    renderer.getDrawingBufferSize(size);
    if (FILM) { // the glow and the fade keep their size on her, however much of her shows; standing on her feet, she doesn't fade
      const v = mat.uniforms, z = view.zoom; v.shape.value.set(0.8 / WIDE, 0.8 / z); v.look.value.w = Math.max(0.001, LOOK.fade * 0.8 / z * clamp((FEET - z) / 0.25, 0, 1));
    }
    if (!tex || tex.image.width !== size.x || tex.image.height !== size.y) { tex?.dispose(); tex = new THREE.FramebufferTexture(size.x, size.y); mat.uniforms.t.value = tex; }
    renderer.copyFramebufferToTexture(tex);
    renderer.render(scene, cam);
  };
}

/* ---------- filming through the glasses: a plain dark frame seen from behind, with her inside the right lens ---------- */
const LENS = { x: 170, y: 500, w: 880, h: 780, gap: 134 }, INLENS = { x: 196, y: 372, s: 834 }; // INLENS: where the display sits then
const WORN = 'reina.film.worn';
// One lens opening, seen from inside: flat and wide at the brow, rounder and narrower below. side 1 is the right lens, -1 the left.
function lens(c, side, grow) {
  const { w, h } = LENS, mid = LENS.x - LENS.gap / 2, X = (f) => mid + side * (LENS.gap / 2 + f * w), Y = (f) => LENS.y + f * h, G = grow / w, V = grow / h, I = G * 0.62; // the rim is thinner beside the nose
  c.moveTo(X(0.13), Y(0.035 - V));
  c.bezierCurveTo(X(0.4), Y(0.0 - V), X(0.72), Y(-0.02 - V), X(0.9), Y(-0.005 - V));
  c.bezierCurveTo(X(0.985 + G), Y(0.005 - V), X(1.01 + G), Y(0.09), X(0.995 + G), Y(0.22));
  c.bezierCurveTo(X(0.975 + G), Y(0.7), X(0.95 + G), Y(1 + V), X(0.64), Y(1 + V));
  c.lineTo(X(0.42), Y(1 + V));
  c.bezierCurveTo(X(0.12), Y(1 + V), X(0.035 - I), Y(0.8 + V * 0.6), X(0.01 - I), Y(0.3));
  c.bezierCurveTo(X(-0.005 - I), Y(0.13), X(0.02 - I), Y(0.05 - V), X(0.13), Y(0.035 - V));
  c.closePath();
}
function drawFrame() { // drawn once. It sits a finger's width from the eye, so it is slightly out of focus
  const sharp = document.createElement('canvas'), soft = document.createElement('canvas'); sharp.width = soft.width = W; sharp.height = soft.height = H;
  const c = sharp.getContext('2d'), s = soft.getContext('2d'), mid = LENS.x - LENS.gap / 2, top = LENS.y;
  const shade = c.createLinearGradient(0, top - 90, 0, top + LENS.h + 70); shade.addColorStop(0, '#2b2826'); shade.addColorStop(0.12, '#151312'); shade.addColorStop(0.8, '#0d0c0c'); shade.addColorStop(1, '#1d1a19');
  c.fillStyle = shade;
  for (const side of [1, -1]) { c.beginPath(); lens(c, side, 62); c.fill(); }
  c.beginPath(); c.moveTo(mid - 190, top - 42); c.quadraticCurveTo(mid, top + 2, mid + 190, top - 42); c.lineTo(mid + 130, top + 250); c.quadraticCurveTo(mid, top + 60, mid - 130, top + 250); c.closePath(); c.fill(); // bridge
  c.beginPath(); c.moveTo(LENS.x + LENS.w - 60, top - 62); c.lineTo(W + 20, top - 60); c.lineTo(W + 20, top + 210); c.lineTo(LENS.x + LENS.w - 10, top + 190); c.closePath(); c.fill(); // where the arm folds back
  c.globalCompositeOperation = 'destination-out'; for (const side of [1, -1]) { c.beginPath(); lens(c, side, 0); c.fill(); }
  c.globalCompositeOperation = 'source-atop'; c.lineWidth = 16; c.strokeStyle = 'rgba(150,140,132,.34)'; for (const side of [1, -1]) { c.beginPath(); lens(c, side, 4); c.stroke(); } // light catching the inner edge
  const small = document.createElement('canvas'); small.width = W / 6; small.height = H / 6; const m = small.getContext('2d'); m.imageSmoothingQuality = s.imageSmoothingQuality = 'high';
  m.drawImage(sharp, 0, 0, small.width, small.height); s.drawImage(small, 0, 0, W, H);
  return soft;
}

/* ---------- her words, a few lines at a time ---------- */
function makeWords() {
  let pages = [], from = 0, over = 0, width = WORDS.width;
  const pen = document.createElement('canvas').getContext('2d');
  function lines(t) {
    pen.font = `600 ${WORDS.size}px ${FONT}`; const out = []; let l = '';
    for (const w of t.split(/\s+/)) { const n = l ? l + ' ' + w : w; if (l && pen.measureText(n).width > width) { out.push(l); l = w; } else l = n; }
    if (l) out.push(l); return out;
  }
  return {
    say(t) { // called as each phrase starts to sound; a long one is split into pages that turn at speaking pace
      const all = lines(t.trim()); if (!all.length) return; pages = []; from = performance.now(); over = 0; let at = 0;
      const n = Math.ceil(all.length / WORDS.max), per = Math.ceil(all.length / n);
      for (let i = 0; i < all.length; i += per) { const p = all.slice(i, i + per); pages.push({ at, p }); at += p.join(' ').length * 62; }
    },
    width(w) { width = w; }, // in the display's units; used from the next phrase on
    clear() { pages = []; },
    now(speaking) { // [lines, how visible]
      if (!pages.length) return [[], 0]; const t = performance.now();
      if (speaking) over = 0; else if (!over) over = t;
      const gone = over ? (t - over - 1200) / 400 : 0; if (gone >= 1) { pages = []; return [[], 0]; }
      let p = pages[0].p; for (const x of pages) if (t - from >= x.at) p = x.p;
      return [p, Math.min(1, (t - from) / 120) * (1 - Math.max(0, gone))];
    },
  };
}

/* ---------- takes, kept on this device second by second until they're deleted ----------
   A failed save, a reload or a crash can't lose one: every piece is stored the moment the recorder hands it over. */
const store = (() => {
  const wait = (q) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  let db = null;
  const open = () => db || (db = new Promise((ok, no) => { const q = indexedDB.open('reina-takes', 1); q.onupgradeneeded = () => { q.result.createObjectStore('takes', { keyPath: 'id' }); q.result.createObjectStore('parts', { autoIncrement: true }).createIndex('take', 'take'); }; q.onsuccess = () => ok(q.result); q.onerror = () => { db = null; no(q.error); }; }));
  const on = async (name, mode, f) => { const t = (await open()).transaction(name, mode); const out = await f(t.objectStore(name)); return out; };
  return {
    put: (take) => on('takes', 'readwrite', (o) => wait(o.put(take))),
    part: (take, blob) => on('parts', 'readwrite', (o) => wait(o.add({ take, blob }))),
    list: async () => (await on('takes', 'readonly', (o) => wait(o.getAll()))).sort((a, b) => (a.id < b.id ? 1 : -1)),
    pieces: async (take) => (await on('parts', 'readonly', (o) => wait(o.index('take').getAll(take.id)))).map((p) => p.blob),
    async video(take) { return new Blob(await this.pieces(take), { type: take.type }); },
    async drop(id) { await on('takes', 'readwrite', (o) => wait(o.delete(id))); const keys = await on('parts', 'readonly', (o) => wait(o.index('take').getAllKeys(id))); await on('parts', 'readwrite', (o) => Promise.all(keys.map((k) => wait(o.delete(k))))); },
  };
})();

// app: { rooms(), light(l), canvas, phase(), live(), talk(), look(), interrupt(), fresh(), take(), sound() , ready(), camera(file or null), video, send(name, blob, progress), note(where, error) }
export function startHud(app) {
  const words = makeWords(), out = document.createElement('canvas'), g = out.getContext('2d', { alpha: false });
  out.id = 'hudView'; out.width = FILM ? W : D; out.height = FILM ? H : D; document.body.append(out);
  // she is drawn at the size she's shown, plus some for smooth edges, whatever the screen's own sharpness is
  const px = (n) => n / Math.min(window.devicePixelRatio || 1, 2) + 'px', css = document.body.style;
  function fitHer() { // called when her size or how much of her shows changes
    if (SPACE) return;
    settle(); if (!FILM) { css.setProperty('--her', px(396)); return; }
    const h = ROOM ? clamp(H - place.y, 420, H) : clamp(place.u * place.body * 1.3, 420, 1500); css.setProperty('--her', px(h * view.aspect)); css.setProperty('--herh', px(h)); view.refit?.();
  }
  fitHer();
  let where = null, hint = '', hintTill = 0, dim = 0.8, dimAt = 0;
  const tiny = document.createElement('canvas'); tiny.width = tiny.height = 16; const tg = tiny.getContext('2d', { willReadFrequently: true });

  // where everything goes: her picture, her words and the small light. The glasses page keeps the display's own 600 x 600 layout.
  function layout() {
    if (!FILM) return { x: HER.x, y: HER.y, w: HER.s, h: HER.s, k: 1, light: [566, app.off?.her ? 566 : 284], words: { align: 'center', x: 300, y: app.off?.her ? 530 : 236, width: 560 } }; // low in the right corner, out of the middle of the view; her words over her head
    let { x, y, u, body } = place, k = BOX.s / D;
    if (worn) { const m = INLENS.s / BOX.s, h0 = u * m * body; k *= m; u *= m; x = INLENS.x + (x - BOX.x) * m; y = INLENS.y + (y - BOX.y) * m; // the same spot, seen inside the lens
      const f = Math.min(1, (LENS.h - 90) / h0); u *= f; x = clamp(x, LENS.x + 0.3 * u, LENS.x + LENS.w - 0.5 * u); y = clamp(y, LENS.y + 60 + u * body, LENS.y + LENS.h - 24); }
    const h = u * body, w = u * WIDE, top = y - h, half = u * (body > 1 ? 0.35 : 0.3), L = worn ? LENS.x + 70 : SAFE.left, R = worn ? LENS.x + LENS.w - 60 : SAFE.right, gap = 26 * k / 1.6;
    const left = x - half - gap - L, right = R - (x + half + gap), full = WORDS.width * k, need = 180 * k, wide = Math.min(full * 1.5, R - L), rows = WORDS.max * WORDS.line * k;
    // beside her where there's room, below where she raises a hand; else under her, else over her head
    const words = Math.max(left, right) >= need ? (left >= right || left >= full
      ? { align: 'right', x: x - half - gap, width: Math.min(full, left) } : { align: 'left', x: x + half + gap, width: Math.min(full, right) }) : { align: 'center', x: clamp(x, L + wide / 2, R - wide / 2), width: wide };
    words.y = words.align !== 'center' ? Math.min(top + Math.max(u * clamp(body - 0.16, 0.5, 1.1), rows + 10 * k), (worn ? LENS.y + LENS.h - 60 : SAFE.bottom)) : y + rows + 20 < (worn ? LENS.y + LENS.h - 40 : SAFE.bottom) ? y + rows : Math.min(top - 14 * k, worn ? LENS.y + LENS.h - 60 : SAFE.bottom);
    words.over = words.align === 'center';
    return { x: x - w / 2, y: top, w, h, k, light: [x + u * 0.27, top + u * 0.03], words };
  }
  /* her room: the picture, its slow drift and its wavering lamps, as rooms.js shows them on the normal page */
  let room = null, asked = 0;
  async function enter(next, keepIt) {
    const turn = ++asked, img = new Image(); let fire = null;
    if (next.src) { img.src = next.src; try { await img.decode(); if (next.fire) fire = await makeFire(next.fire, next.src.split('r=')[1]); } catch (e) { app.note('room', e); if (turn === asked) api.tell('That room couldn’t load. Check your connection and try again.'); return; } if (turn !== asked) return; }
    const glow = (next.glow || []).map((l) => { const c = document.createElement('canvas'), n = c.getContext('2d'); c.width = c.height = 256; const f = n.createRadialGradient(128, 128, 0, 128, 128, 128); f.addColorStop(0, `rgba(${l.color},.26)`); f.addColorStop(0.45, `rgba(${l.color},.09)`); f.addColorStop(1, `rgba(${l.color},0)`); n.fillStyle = f; n.fillRect(0, 0, 256, 256); return { ...l, c }; });
    room = { ...next, img: next.src ? img : null, glow, fire }; app.light(next.light); if (keepIt) next.keep(); marks();
  }
  const spot = { x: 0, y: 0, w: 0, h: 0 }, waver = (l, s) => calm ? 1 : l.flame ? room.fire.level(s) : l.still ? 0.85 : 0.8 + 0.13 * Math.sin(s * Math.PI / l.slow) + 0.07 * Math.sin(s * 7.3 / l.slow + 2); // where the room's picture was last drawn, and how bright a lamp is now
  function studio(t) {
    const s = t / 1000; g.fillStyle = '#2c1220'; g.fillRect(0, 0, W, H);
    if (!room?.img) { const f = g.createRadialGradient(W / 2, H * 0.3, 0, W / 2, H * 0.3, H * 0.75); f.addColorStop(0, '#4b2236'); f.addColorStop(0.55, '#2c1220'); f.addColorStop(1, '#1a0c14'); g.fillStyle = f; g.fillRect(0, 0, W, H); return; }
    const { img, focus = 50 } = room, k = 1.07 * Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k, spare = Math.max(0, (w - W * 1.07) / 2);
    const drift = calm ? 0 : (Math.sin(s * 0.27) + 0.6 * Math.sin(s * 0.43 + 1)) * 0.002 * w, x = (W - w) / 2 + clamp((50 - focus) / 100 * w, -spare, spare) + drift, y = (H - h) / 2;
    Object.assign(spot, { x, y, w, h }); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h);
    if (room.fire) { const f = room.fire, fw = f.w / 100 * w, fh = fw * f.canvas.height / f.canvas.width; f.draw(calm ? 0 : s); g.drawImage(f.canvas, x + f.x / 100 * w, y + f.y / 100 * h - fh, fw, fh); }
    for (const l of room.glow) { const d = l.size / 100 * w; g.globalAlpha = waver(l, s); g.drawImage(l.c, x + l.x / 100 * w - d / 2, y + l.y / 100 * h - d / 2, d, d); } g.globalAlpha = 1;
  }
  function air(t) { // lamplight in front of her, where rooms.js says it spills over her
    if (!room?.img || !room.glow.some((l) => l.air)) return; const s = t / 1000, { w, h, x, y } = spot;
    for (const l of room.glow) if (l.air) { const d = l.size / 100 * w; g.globalAlpha = l.air * waver(l, s); g.drawImage(l.c, x + l.x / 100 * w - d / 2, y + l.y / 100 * h - d / 2, d, d); } g.globalAlpha = 1;
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let marks = () => {}, shade = null;
  const hers = (paint) => (api.stage ? api.stage.draw(g, paint, W, H) : paint()); // jumping to another device, or gone there (hop.js)
  function inRoom(t) { // nothing but her and the room: no words, no light
    studio(t);
    if (!app.ready()) { g.font = `500 40px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#d9c9b8'; g.fillText('Loading Reina…', W / 2, H / 2); return; }
    const w = place.u * place.body * view.aspect; hers(() => g.drawImage(app.canvas, place.x - w / 2, place.y, w, H - place.y)); air(t);
    if (room?.img) { if (!shade) { shade = g.createLinearGradient(0, 0, 0, H * 0.24); shade.addColorStop(0, 'rgba(0,0,0,.467)'); shade.addColorStop(1, 'rgba(0,0,0,0)'); } g.globalAlpha = room.shade ?? 1; g.fillStyle = shade; g.fillRect(0, 0, W, H * 0.24); g.globalAlpha = 1; }
  }
  function light(t, [x, y], k) { // listening: a steady dot that breathes; thinking: a turning arc; speaking: three moving bars
    const p = app.live() || app.phase() === 'speaking' || app.phase() === 'thinking' ? app.phase() : 'off';
    g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = g.fillStyle = 'rgb(255,214,140)'; g.lineWidth = 3; g.lineCap = 'round';
    if (p === 'listening') { g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.globalAlpha = 0.35 + 0.35 * Math.sin(t / 420); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.stroke(); }
    else if (p === 'thinking') { const a = t / 260; g.beginPath(); g.arc(0, 0, 10, a, a + 4); g.stroke(); }
    else if (p === 'speaking') for (let i = -1; i < 2; i++) { const h = 4 + 5 * Math.abs(Math.sin(t / 130 + i * 1.3)); g.beginPath(); g.moveTo(i * 8, -h); g.lineTo(i * 8, h); g.stroke(); }
    g.restore();
  }
  function display(t) { // her, her words and the light, as the glasses would add them to the view
    const a = layout(), { words: at, k } = a; words.width(at.width / k); where = a;
    g.globalCompositeOperation = FILM ? 'source-over' : 'lighter'; // in the film her picture carries how solid she is
    const lead = a.h * (app.canvas.lead || 0); // the glasses' model (lens/model.js) has room for her hand on that side
    if (worn) { g.save(); g.clip(holes); } if (!app.off?.her) g.drawImage(app.canvas, a.x - lead, a.y, a.w + lead, a.h); if (worn) g.restore(); if (!FILM) { const f = g.createLinearGradient(0, 510, 0, D); f.addColorStop(0, '#0000'); f.addColorStop(1, '#000'); g.globalCompositeOperation = 'source-over'; g.fillStyle = f; g.fillRect(a.x - lead, 510, D, 90); } g.globalCompositeOperation = 'lighter';
    if (!app.ready()) { g.font = `500 ${22 * k}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#d9c9b8'; g.fillText('Loading Reina…', a.x + a.w / 2, a.y + a.h / 2); }
    light(t, a.light, k);
    const speaking = app.phase() === 'speaking'; let [ls, see] = words.now(speaking); if (app.off?.words) ls = [];
    if (!ls.length && !FILM && !app.live() && !speaking) { ls = ['Pinch to talk to Reina', app.off ? 'Swipe down for settings' : 'Swipe up for her camera']; if (app.eyes?.()) ls.pop(); ls = api.idle || ls; see = 0.8; }
    if (ls.length) { g.globalAlpha = see; g.font = `600 ${WORDS.size * k}px ${FONT}`; g.textAlign = at.align; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
      ls.forEach((l, i) => g.fillText(l, at.x, at.y - (ls.length - 1 - i) * WORDS.line * k)); g.globalAlpha = 1; }
    if (!FILM && hintTill > t && ls.length < 3) { g.font = `500 20px ${FONT}`; g.textAlign = 'left'; g.fillStyle = 'rgb(200,190,180)'; let l = '', y = 34; for (const w of hint.split(/\s+/)) { const n = l ? l + ' ' + w : w; if (l && g.measureText(n).width > 560) { g.fillText(l, 20, y); y += 26; l = w; if (y > 90) break; } else l = n; } if (y <= 90) g.fillText(l, 20, y); }
    g.globalCompositeOperation = 'source-over';
  }
  function world(t) { // the camera or video, filling the frame; the lens darkens bright places the way tinted lenses do
    const v = app.video, vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || v.readyState < 2) { g.fillStyle = '#15110f'; g.fillRect(0, 0, W, H); g.fillStyle = '#b9aea4'; g.font = `500 40px ${FONT}`; g.textAlign = 'center'; g.fillText('Turn on the camera or pick a video', W / 2, 420); return; }
    const k = Math.max(W / vw, H / vh), w = W / k, h = H / k, sx = (vw - w) / 2, sy = (vh - h) / 2;
    if (t - dimAt > 400) { dimAt = t; const b = where || { x: 480, y: 960, w: 540, h: 520 }, bx = clamp(b.x, 0, W - 100), by = clamp(b.y, 0, H - 100); tg.drawImage(v, sx + bx / k, sy + by / k, Math.min(b.w, W - bx) / k, Math.min(b.h, H - by) / k, 0, 0, 16, 16); const p = tg.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]; dim += (Math.min(0.92, Math.max(0.5, 0.38 / (s / 65280 + 0.01))) - dim) * 0.3; }
    g.drawImage(v, sx, sy, w, h, 0, 0, W, H); g.fillStyle = `rgba(0,0,0,${1 - dim})`; g.fillRect(0, 0, W, H);
  }
  let drawn = 0;
  let worn = false, rim = null, holes = null; try { worn = FILM && !ROOM && localStorage.getItem(WORN) === '1'; } catch (_) {}
  const far = document.createElement('canvas'), farther = document.createElement('canvas'); far.width = W / 8; far.height = H / 8; farther.width = W / 24; farther.height = H / 24;
  function glasses() { // called with the plain view already drawn: soften what's outside the lenses, keep the inside sharp, add the frame
    if (!rim) { rim = drawFrame(); holes = new Path2D(); lens(holes, 1, 2); lens(holes, -1, 2); }
    const f = far.getContext('2d'), ff = farther.getContext('2d'); f.imageSmoothingQuality = ff.imageSmoothingQuality = 'high';
    f.drawImage(out, 0, 0, far.width, far.height); ff.drawImage(far, 0, 0, farther.width, farther.height); f.drawImage(farther, 0, 0, far.width, far.height);
    const outside = new Path2D(); outside.rect(0, 0, W, H); outside.addPath(holes);
    g.save(); g.clip(outside, 'evenodd'); g.imageSmoothingQuality = 'high'; g.drawImage(far, 0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, W, H); g.restore();
    const sheen = g.createLinearGradient(LENS.x, LENS.y, LENS.x + LENS.w * 0.7, LENS.y + LENS.h); sheen.addColorStop(0, 'rgba(210,225,255,.10)'); sheen.addColorStop(0.35, 'rgba(210,225,255,.02)'); sheen.addColorStop(1, 'rgba(210,225,255,0)');
    g.fillStyle = sheen; g.fill(holes); g.drawImage(rim, 0, 0);
  }
  function inSpace() { // what the camera sees, and her in it
    g.setTransform(out.width / W, 0, 0, out.height / H, 0, 0); // a take can be smaller than the page
    const f = space.feed; if (!f) { g.fillStyle = '#15110f'; g.fillRect(0, 0, W, H); return; }
    const c = space.calm; if (c) { g.translate(W / 2, H / 2); g.scale(c.zoom, c.zoom); g.translate(c.x, c.y); g.rotate(c.roll); g.translate(-W / 2, -H / 2); } // steadied: the room and her together
    const w = f.videoWidth || f.width, h = f.videoHeight || f.height, k = Math.max(W / w, H / h); if (w) g.drawImage(f, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
    const l = space.light(); if (l) app.light(l);
    if (space.placed) hers(() => g.drawImage(app.canvas, 0, 0, W, H));
  }
  function draw() {
    const t = drawn = performance.now(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (!FILM) { g.fillStyle = '#000'; g.fillRect(0, 0, D, D); display(t); return; }
    if (ROOM) { inRoom(t); return; }
    if (SPACE) { inSpace(); return; }
    world(t); if (worn) glasses(); display(t);
  }

  const api = { busy: () => false, draw, say: words.say, clear: words.clear, tell(t) { hint = t; hintTill = performance.now() + 6000; if (note) { note.textContent = t; clearTimeout(api.nt); api.nt = setTimeout(() => { note.textContent = ''; }, 9000); } } };
  let note = null, bPlace = null;
  setInterval(() => { if (!space?.kind && !document.hidden && performance.now() - drawn > (app.ready() ? 3000 : 400)) draw(); }, 200); // until her model is in, she isn't drawing frames yet
  const typing = () => /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName || '');
  const busy = () => app.phase() === 'thinking' || app.phase() === 'speaking';

  if (!FILM) { // the band's pinch arrives as Enter, its swipes as arrow keys
    document.addEventListener('keydown', (e) => {
      if (e.repeat || typing()) return;
      if (e.key === 'Enter') { e.preventDefault(); if (busy()) app.interrupt(); else app.talk(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); app.look(); }
      else if (/^Arrow(Lef|Righ)t$/.test(e.key) && app.volume) { e.preventDefault(); app.volume(e.key === 'ArrowRight' ? 1 : -1); }
    });
    out.addEventListener('click', () => { if (busy()) app.interrupt(); else app.talk(); });
    return api;
  }

  /* ---------- filming: buttons and the recorder (the buttons are never in the video) ---------- */
  const bar = document.createElement('div'); bar.className = 'filmBar'; note = document.createElement('div'); note.className = 'filmNote'; note.setAttribute('role', 'status');
  const button = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.textContent = text; b.onclick = () => { act(); b.blur(); }; bar.append(b); return b; };
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'video/*'; pick.hidden = true;
  const bCam = button('Turn on camera', () => app.camera(null)), bVid = button('Use a video', () => pick.click());
  const bTalk = button('Talk', () => (busy() ? app.interrupt() : app.talk())), bRec = button('Record', () => toggle()), bWorn = button('Through glasses', () => { worn = !worn; try { localStorage.setItem(WORN, worn ? '1' : '0'); } catch (_) {} }), bFresh = button('Fresh take', () => app.fresh()), bTakes = button('Takes', () => list()); bTakes.hidden = true;
  const count = () => store.list().then((l) => { bTakes.textContent = `Takes (${l.length})`; bTakes.dataset.n = l.length; }).catch((e) => app.note('takes', e)); count();
  bRec.classList.add('filmRec'); let jog = null, squat = null, beside = null, seatB = null, sitB = null, chairB = null, brolly = null, hatB = null, fixB = null;
  /* ---------- the "Move her" panel: drag her on the picture, pinch or slide for size, and how much of her shows ---------- */
  const panel = document.createElement('div'); panel.className = 'filmPlace'; panel.hidden = true; panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Move Reina');
  const zones = document.createElement('div'); zones.className = 'filmZones'; zones.hidden = true; zones.innerHTML = '<i></i><b></b><span>apps cover this</span>';
  const sliders = {}, slide = (key, text, min, max, ends) => { const l = document.createElement('label'), i = document.createElement('input'), n = document.createElement('span'); n.textContent = text; i.type = 'range'; i.min = min; i.max = max; i.step = max > 10 ? 5 : 0.05; i.setAttribute('aria-label', text);
    const e = document.createElement('small'); e.textContent = ends; i.oninput = () => { move({ [key]: +i.value }); }; l.append(n, i, e); panel.append(l); sliders[key] = i; };
  const show = () => { for (const k in sliders) sliders[k].value = place[k]; };
  function move(p) { Object.assign(place, p); fitHer(); show(); keep(); }
  const say = document.createElement('p'); say.textContent = 'Drag her on the picture. Pinch to resize.'; panel.append(say);
  slide('u', 'Size', ROOM ? 870 : 260, ROOM ? 3200 : 1500, 'small to big'); if (!ROOM) slide('body', 'Body', 0.5, 2.7, 'face to feet');
  const row2 = document.createElement('div'); row2.className = 'row'; const small = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.textContent = t; b.onclick = () => { f(); b.blur(); }; row2.append(b); return b; };
  const presets = ROOM ? { 'Close up': { x: 540, y: 0, u: 2700 }, Normal: START, 'More body': { x: 540, y: 60, u: 1150 } } : { 'Chest up': CHEST, 'Waist up': START, 'Full body': { x: 745, y: 1700, u: 560, body: 2.6 } };
  for (const n in presets) small(n, () => move({ ...presets[n] })); small('Done', () => arrange(false)).classList.add('done'); panel.append(row2);
  function arrange(on) { panel.hidden = zones.hidden = !on; bar.hidden = on; if (on) { show(); outline(); } }
  function outline() { const r = out.getBoundingClientRect(); Object.assign(zones.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); }
  addEventListener('resize', () => { if (!zones.hidden) outline(); });
  bPlace = button('Move her', () => arrange(true));
  const fingers = new Map(); let grip = null;
  const spread = () => { const [a, b] = [...fingers.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const regrip = () => { const l = [...fingers.values()], s = W / out.getBoundingClientRect().width; grip = l.length ? { mx: l.reduce((n, f) => n + f.x, 0) / l.length, my: l.reduce((n, f) => n + f.y, 0) / l.length, d: spread(), s: s * (worn ? BOX.s / INLENS.s : 1), ...place } : null; };
  out.style.touchAction = 'none';
  out.addEventListener('pointerdown', (e) => { if (panel.hidden || fingers.size > 1) return; e.preventDefault(); try { out.setPointerCapture(e.pointerId); } catch (_) {} fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); regrip(); });
  out.addEventListener('pointermove', (e) => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const l = [...fingers.values()], mx = l.reduce((n, f) => n + f.x, 0) / l.length, my = l.reduce((n, f) => n + f.y, 0) / l.length;
    move({ x: grip.x + (mx - grip.mx) * grip.s, y: grip.y + (my - grip.my) * grip.s, u: grip.d > 20 ? grip.u * spread() / grip.d : grip.u }); });
  for (const n of ['pointerup', 'pointercancel']) out.addEventListener(n, (e) => { if (fingers.delete(e.pointerId)) regrip(); });
  out.addEventListener('wheel', (e) => { if (panel.hidden) return; e.preventDefault(); move({ u: place.u * Math.exp(-e.deltaY * 0.0015) }); }, { passive: false });
  pick.onchange = () => { const f = pick.files[0]; pick.value = ''; if (f) app.camera(f); };
  document.body.append(bar, note, pick, zones, panel);
  let bRoom = null;
  if (ROOM) api.body = { body: () => ({ x: place.x, y: H, top: place.y + 0.04 * place.u }) };
  if (ROOM) { // no camera here; instead, a choice of her rooms
    bCam.remove(); bVid.remove(); bWorn.remove();
    const box = document.createElement('div'); box.className = 'filmPlace filmRooms'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Rooms');
    const pickRoom = (on) => { box.hidden = !on; bar.hidden = on; }, row = document.createElement('div'); row.className = 'row'; box.append(row); document.body.append(box);
    bRoom = button('Room', () => pickRoom(true));
    app.rooms().then(({ list, now }) => {
      for (const r of list) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.textContent = r.name; b.dataset.room = r.id; b.onclick = () => { enter(r, true); b.blur(); }; row.append(b); }
      const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ib done'; ok.textContent = 'Done'; ok.onclick = () => pickRoom(false); row.append(ok);
      marks = () => { for (const b of row.children) if (b.dataset.room) b.setAttribute('aria-pressed', b.dataset.room === room?.id); };
      enter(now);
    }).catch((e) => app.note('room', e));
  }

  if (SPACE) {
    bCam.remove(); bVid.remove(); bWorn.remove(); bPlace.remove(); document.body.classList.add('space'); told = app.note;
    const near = button('Come here', () => space.near(1.1)), tall = button('Height', () => sizing()), speed = button('Walk speed', () => { walkS.value = space.brisk; speedy(); walker.hidden = false; bar.hidden = true; }), behind = button('Hide behind things', () => { space.hide.on = !space.hide.on; api.tell(space.hide.on ? 'Real things will hide her in a few seconds. The first time takes longer, because it downloads 42 MB.' : 'She’s drawn in front of everything.'); }), over = button('Start over', () => { card.hidden = false; bar.hidden = true; say.textContent = why; both('I’m standing', 'I’m sitting'); }); near.hidden = over.hidden = tall.hidden = speed.hidden = behind.hidden = true; setInterval(() => { behind.setAttribute('aria-pressed', space.hide.on); }, 300); for (const b of [near, tall, speed, behind, over]) b.dataset.room = '1';
    // her moves, also while recording (the video is the picture alone, so no button is ever in it): Jog stays on until it's tapped again, Squat until she's told to get up or sent somewhere
    jog = button('Jog', () => { space.jogs = !space.jogs; if (space.jogs) api.tell('Tap the floor and she jogs there.'); }); squat = button('Squat', () => space.squat(!space.squatting));
    beside = button('With me', () => { space.beside = !space.beside; if (space.beside) api.tell('Start walking, any way you like. She waits there and then walks beside you, wherever you point the camera. Tap the floor on your other side to move her there.'); });
    const hear = button('Footsteps', () => heard(!app.steps())), heard = (on) => { hear.setAttribute('aria-pressed', app.steps(on)); }; heard(); hear.dataset.room = '1'; hear.hidden = true;
    let picking = false; const pickSeat = (on) => { picking = on; api.tell(on ? 'Tap the middle of a chair or couch, right where she should sit.' : ''); };
    sitB = button('Sit', () => { if (space.sitting || space.seating) space.getUp(); else pickSeat(!picking); }); Object.defineProperty(sitB, 'on', { get: () => picking || space.sitting || space.seating });
    brolly = button('Umbrella', () => app.umbrella(!app.umbrella())); // no words, so it can be tapped in the middle of a take
    hatB = button('Party hat', () => app.hat(!app.hat()));
    fixB = button('Lock facing', () => { space.fixed = !space.fixed; if (!rec) api.tell(space.fixed ? 'She keeps facing that way now, body, head and eyes, wherever you go. Swipe sideways to turn her.' : ''); });
    for (const b of [jog, squat, beside, sitB, brolly, hatB, fixB]) { b.classList.add('filmMove'); b.hidden = true; } bRec.after(jog, beside, squat, sitB, fixB, brolly, hatB);
    const card = document.createElement('div'); card.className = 'spaceStart'; card.innerHTML = '<h1>Reina, in your room</h1><p></p><div><button type="button" class="ib"></button><button type="button" class="ib" hidden></button><button type="button" class="ib ride" hidden>Passenger seat</button><button type="button" class="ib films" hidden>Takes</button><button type="button" class="ib strap" hidden>On my head</button><button type="button" class="ib wide" aria-pressed="false">Sideways video</button></div><small>Room tracking by 8th Wall, © 2026 Niantic Spatial, Inc., provided as is under the <a href="https://github.com/8thwall/engine/blob/main/LICENSE" target="_blank" rel="noopener">XR Engine License</a>.</small>';
    const say = card.querySelector('p'), [start, seated, riding, films, strapB, wideB] = card.querySelectorAll('button'), both = (a, b = '') => { start.textContent = a; seated.textContent = b; seated.hidden = riding.hidden = strapB.hidden = !b; wideB.hidden = !b || !!space.kind; start.disabled = seated.disabled = false; }; document.body.append(card); bar.hidden = true;
    const phone = matchMedia('(pointer:coarse)').matches, why = 'Point your phone at an open bit of floor, about two big steps away. She’ll stand there. Are you standing or sitting? That sets her height. In a parked car, put the phone in a mount that faces the passenger seat.';
    say.textContent = why; both('I’m standing', 'I’m sitting');
    // one heavy thing at a time: her model first, the room tracking once it's in. Both at once is more than a phone browser may hold
    async function prepare() {
      both('Getting Reina ready…'); start.disabled = true; for (let i = 0; i < 150 && !app.ready(); i++) await new Promise((r) => setTimeout(r, 200));
      app.step?.('tracking'); await Promise.race([space.load().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]); app.step?.('ready'); if (!space.kind) both('I’m standing', 'I’m sitting');
    }
    space.hasHeadset.then((y) => { if (y) { say.textContent = 'She’ll stand in front of you. Point at the floor and pinch to send her there, or at her to talk.'; both('Step into the room'); } else if (phone) prepare(); else { say.textContent = 'Open this page on your iPhone. A computer can’t tell where its camera is in the room.'; start.hidden = seated.hidden = riding.hidden = strapB.hidden = wideB.hidden = !q.has('any'); } });
    if (q.has('any')) space.view.any = true; // for tests on a computer
    let look = 0; const find = () => { clearInterval(look); const at = Date.now(); api.tell('Move your phone slowly from side to side, so it can find your floor.'); look = setInterval(() => { if (space.placed && app.ready()) { clearInterval(look); near.hidden = over.hidden = tall.hidden = false; api.tell(''); sizing(); } else if (!app.ready() && Date.now() - at > 4000) api.tell('Reina is still loading…'); }, 400); };
    // the passenger seat: set up once while parked, and after that there is nothing to touch on the road
    const belt = document.createElement('div'); belt.className = 'filmPlace'; belt.hidden = true; belt.setAttribute('role', 'group'); belt.setAttribute('aria-label', 'Her seat');
    belt.innerHTML = '<p>While you’re parked: drag her onto the seat and pinch for size. Turn her with the arrows, or twist with two fingers. Then tap Lock in.</p><div class="spin"><button type="button" class="ib" aria-label="Turn her to the left">↶</button><label><span>Turn her</span><input type="range" min="-180" max="180" step="1" aria-label="Which way she faces"></label><button type="button" class="ib" aria-label="Turn her to the right">↷</button></div><div class="spaceSize"><button type="button" class="ib">Seat on the left</button><button type="button" class="ib">Selfie camera</button><button type="button" class="ib done">Lock in</button></div>'; document.body.append(belt);
    const [spinL, spinR, other, turnB, buckled] = belt.querySelectorAll('button'), faces = belt.querySelector('input'); faces.oninput = () => space.seatAt({ turn: -faces.value });
    const spin = (by) => { if (!space.seat) return; const to = space.seat.turn - by; space.seatAt({ turn: to - 360 * Math.round(to / 360) }); faces.value = -space.seat.turn; }; // degrees, to the right of the picture
    for (const [b, by] of [[spinL, -1], [spinR, 1]]) { let going = 0; const off = () => { clearInterval(going); going = 0; }; b.onpointerdown = () => { off(); spin(3 * by); let at = Date.now() + 300; going = setInterval(() => { const t = Date.now(); if (belt.hidden) off(); else if (t > at) { spin(by * Math.min(8, (t - at) * 0.04)); at = t; } }, 30); }; b.onpointerup = b.onpointerleave = b.onpointercancel = off; b.onclick = (e) => { if (!e.detail) spin(3 * by); }; b.oncontextmenu = (e) => e.preventDefault(); } // a tap is a little, holding it goes on
    const sides = () => { turnB.textContent = flipB.textContent = space.selfie ? 'Back camera' : 'Selfie camera'; faces.value = -(space.seat?.turn ?? 0); other.textContent = space.seat?.side === 'left' ? 'Seat on the right' : 'Seat on the left'; }; other.onclick = () => { space.ride(space.seat?.side === 'left' ? 'right' : 'left'); sides(); };
    const board = (again) => { clearInterval(look); if (!again) space.ride(); bar.hidden = true; api.tell('Hold on, she’s getting in…'); look = setInterval(() => { if (!space.placed || !space.seat?.on || !app.ready()) return; clearInterval(look); api.tell(''); sides(); belt.hidden = false; over.hidden = false; }, 300); };
    const turnRound = () => { if (rec) return; clearInterval(look); belt.hidden = true; bar.hidden = true; api.tell('Turning the camera around…'); const was = space.selfie; space.flip().then((now) => { board(true); if (now === was) api.tell('The other camera didn’t start. Reload the page and try again.'); }, (e) => { app.note('camera', e); bar.hidden = false; api.tell('The camera didn’t start. Reload the page and try again.'); }); }; turnB.onclick = turnRound;
    buckled.onclick = () => { space.buckle(true); belt.hidden = true; bar.hidden = false; if (!app.live()) app.talk(); api.tell('She’s locked to her seat and listening. Just talk. Leave the phone alone while you drive.'); };
    // the seat she's on: nobody told her how high it is or where it faces, so it can be put right by hand
    const cosy = document.createElement('div'); cosy.className = 'filmPlace'; cosy.hidden = true; cosy.setAttribute('role', 'group'); cosy.setAttribute('aria-label', 'Where she sits');
    cosy.innerHTML = '<p>Drag her to where she should sit.</p><label><span>Turn</span><input type="range" min="-180" max="180" step="1" aria-label="Which way she faces"><small>left to right</small></label><label><span>Seat</span><input type="range" min="0.2" max="0.8" step="0.005" aria-label="How high the seat is"><small>low to high</small></label><div class="row"><button type="button" class="ib done">Done</button></div>'; document.body.append(cosy);
    const [turnS, highS] = cosy.querySelectorAll('input'); let faced = 0; turnS.oninput = () => space.nudge({ h: faced + turnS.value * Math.PI / 180 }); highS.oninput = () => space.nudge({ height: +highS.value });
    const cosyOff = () => { cosy.hidden = true; bar.hidden = false; }; cosy.querySelector('button').onclick = cosyOff;
    chairB = button('Move her', () => { if (!space.sitting) return; faced = space.chair.h; turnS.value = 0; highS.value = space.chair.height; api.tell(''); cosy.hidden = false; bar.hidden = true; }); chairB.hidden = true; chairB.classList.add('filmMove'); squat.after(chairB);
    seatB = button('Locked in', () => { space.buckle(false); api.tell(''); sides(); belt.hidden = false; bar.hidden = true; }); seatB.hidden = true; const flipB = button('Selfie camera', turnRound); flipB.hidden = true; flipB.classList.add('filmFlip');
    // Sideways: a wide video, for YouTube. It's chosen before the camera starts, and it has to be asked for, so a video for Shorts never comes out wide by accident
    let wide = false; const turnedOk = () => innerWidth > innerHeight, shapes = () => { wideB.setAttribute('aria-pressed', wide); wideB.textContent = wide ? 'Sideways video: on' : 'Sideways video'; [W, H] = wide ? [1920, 1080] : [1080, 1920]; out.width = W; out.height = H; space.shape(W, H); };
    wideB.onclick = () => { wide = !wide; shapes(); say.textContent = wide ? (turnedOk() ? 'Wide video, for YouTube. Keep the phone sideways.' : 'Wide video, for YouTube. Turn your phone sideways first. If the page doesn’t turn with it, swipe down from the top right corner and tap the lock with the arrow around it.') : why; };
    // On your head: you can't see or touch the screen then, so everything after Start goes by itself or by voice
    const TALL = 'reina.space.tall', strap = document.createElement('div'); strap.className = 'spaceStart'; strap.hidden = true; strap.innerHTML = '<h1>Phone on your head</h1><p></p><label><span></span><input type="range" min="54" max="80" step="1" aria-label="How tall you are"></label><div><button type="button" class="ib go">Start</button><button type="button" class="ib">Back</button></div>'; document.body.append(strap);
    const tallS = strap.querySelector('input'), tallT = strap.querySelector('span'), [strapGo, strapBack] = strap.querySelectorAll('button'), tallNow = () => { tallT.textContent = `You’re ${Math.floor(tallS.value / 12)} foot ${tallS.value % 12}`; }; try { tallS.value = +localStorage[TALL] || 69; } catch (_) { tallS.value = 69; } tallNow(); tallS.oninput = tallNow;
    strapB.onclick = () => { strap.querySelector('p').textContent = 'Set your height and tap Start. Then strap the phone on, camera facing out, and look straight ahead. Three beeps: Reina is there. Then a high beep: it’s recording. Say “stop recording” to end it.'; strap.hidden = false; }; strapBack.onclick = () => { strap.hidden = true; };
    strapGo.onclick = () => { if (wide && !turnedOk()) { strap.querySelector('p').textContent = 'Turn your phone sideways first. If the page doesn’t turn with it, swipe down from the top right corner and tap the lock with the arrow around it.'; return; } try { localStorage[TALL] = tallS.value; } catch (_) {} strap.hidden = true; go('head'); };
    const cover = document.createElement('div'); cover.className = 'spaceLock'; cover.hidden = true; cover.innerHTML = '<p></p><button type="button">Hold to unlock the screen</button>'; document.body.append(cover);
    const lockSay = cover.querySelector('p'), locks = (on) => { cover.hidden = !on; bar.hidden = on; awake(on); }; { let hold = 0; const b = cover.querySelector('button'), off = () => { clearTimeout(hold); b.classList.remove('on'); }; b.onpointerdown = (e) => { e.preventDefault(); b.classList.add('on'); hold = setTimeout(() => { off(); clearInterval(look); locks(false); }, 1500); }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, off); } // rain on the glass counts as taps
    const strapOn = () => { // waits until the phone sits level and still, then starts it all
      clearInterval(look); locks(true); lockSay.textContent = 'Strap the phone on and look straight ahead.'; if (!app.live()) app.talk(); let since = 0, at = Date.now(), stage = 0;
      look = setInterval(() => {
        const t = Date.now(), h = space.holding(), good = h && Math.abs(h.up) < 32 && Math.abs(h.tilt) < 22 && h.turning < 45; if (!good) since = 0; else since ||= t;
        if (!stage && app.ready() && t - at > 12000 && since && t - since > 2500) { stage = 1; at = t; app.beep?.(660, 3); space.strapped((tallS.value * 0.0254) - 0.1); lockSay.textContent = 'She’s coming. Look straight ahead.'; }
        else if (stage === 1 && space.beside) { stage = 2; at = t; }
        else if (stage === 2 && t - at > 2500) { clearInterval(look); lockSay.textContent = 'Say “stop recording” to end the video.'; near.hidden = over.hidden = false; if (!rec) toggle(true); }
      }, 200);
    };
    films.onclick = () => list(); store.list().then((l) => { films.hidden = !l.length; }).catch(() => {}); // also before the camera is on: sending long takes and tracking the room at once makes the phone hot
    start.onclick = () => go('stand'); seated.onclick = () => go('sit'); riding.onclick = () => go('ride');
    const go = (how) => {
      if (space.kind) { space.restart(how); card.hidden = true; bar.hidden = false; if (how === 'ride') board(); else if (how === 'head') strapOn(); else find(); return; }
      if (wide && !turnedOk()) { say.textContent = 'Turn your phone sideways first. If the page doesn’t turn with it, swipe down from the top right corner and tap the lock with the arrow around it.'; return; }
      both('Starting…'); start.disabled = true; app.step?.('camera'); const wasLive = app.live(); app.sound0?.(); // sound has to be unlocked inside the tap
      space.begin(how).then((kind) => { if (!kind) return; app.step?.('in the room'); card.hidden = true; bar.hidden = false; if (kind === 'headset') { if (!wasLive) app.talk(); return; } if (how === 'ride') { board(); app.eyes?.(); return; } if (how === 'head' && kind === 'phone') { strapOn(); app.eyes?.(); return; } if (kind === 'turning') { api.tell('Full room tracking didn’t load, so stay in one spot and look around. Reload to try again.'); setTimeout(find, 6000); } else find(); app.eyes?.(); },
        (e) => { app.note('space', e); say.textContent = e.name === 'MotionDenied' ? 'She needs your phone’s motion sensor to stay put in the room. Close this tab, open the page again and tap Allow.' : e.name === 'NotAllowedError' ? 'She needs your camera. Allow it for this page in your browser’s settings, then try again.' : `The camera didn’t start (${e.message}). Reload the page and try again.`; })
        .finally(() => { if (!card.hidden) both('I’m standing', 'I’m sitting'); });
    };
    space.on({ frame: draw, state() { if (!space.kind) { card.hidden = false; bar.hidden = true; both('Step into the room'); } }, tap: (h) => { if (h?.on === 'her') { if (busy()) app.interrupt(); else app.talk(); } else if (h) space.go(h.x, h.z); } });
    // api.grow(1.1): a tenth taller, 0.9: a tenth shorter. False when that can't be done
    api.body = { body: space.body, squat: space.squatNow, aloft: space.aloft, front: space.front }; api.ready = () => space.placed && app.ready(); api.wear = space.wear; api.photo = space.photo; api.where = space.where; api.steps = space.steps; api.near = space.near; api.grow = (k) => space.grow(k) && (range.value = Math.log2(space.size), true); api.sit = (where) => { const s = space.sitDown(where || (space.head ? 'there' : '')); if (s === 'going') api.tell('Once she sits, she’s locked there. Not quite on the seat? Tap Move her.'); if (s === 'which') pickSeat(true); return s; }; api.getUp = () => { if (space.squatting) space.squat(false); else if (space.sitting || space.seating) space.getUp(); else return false; return true; }; Object.defineProperty(api, 'sitting', { get: () => space.sitting }); Object.defineProperty(api, 'fixed', { get: () => space.fixed }); Object.defineProperty(api, 'wasLost', { get: () => space.wasLost });
    let told0 = false; setInterval(() => { const l = space.placed && !space.seat && !space.beside && space.lost; if (l && !told0) api.tell('Lost track of the room. Slow down and point at something with detail on it.'); else if (!l && told0) api.tell(''); told0 = l; }, 300); api.beside = (on) => { if (space.kind !== 'phone' || !space.placed || space.beside === on) return false; space.beside = on; return true; }; // true: that changed something
    api.side = (s) => space.side(s); Object.defineProperty(api, 'onHead', { get: () => space.head }); api.film = (on) => { if (on === (!!rec || wanted)) return false; toggle(true); return true; }; // on: start or stop the recording, asked by voice
    api.room = () => space.log; Object.defineProperty(api, 'riding', { get: () => !!space.seat }); Object.defineProperty(api, 'selfie', { get: () => !!space.seat && space.selfie });
    // her height: one slider, and her feet stay put. Once it's right you lock it, and then nothing changes it but this. It is remembered, for standing and for sitting
    const sizer = document.createElement('div'); sizer.className = 'filmPlace'; sizer.hidden = true; sizer.setAttribute('role', 'group'); sizer.setAttribute('aria-label', 'Her height');
    sizer.innerHTML = '<p>Get her size right, then lock it. Next to a normal door, her head reaches four fifths of the way up. Tap the floor to move her.</p><input type="range" min="-0.7" max="1.2" step="0.01" aria-label="Her height"><div class="spaceSize"><span>Shorter</span><button type="button" class="ib done">Lock her size</button><span>Taller</span></div>';
    const range = sizer.querySelector('input'); range.oninput = () => space.fit(2 ** range.value); document.body.append(sizer);
    const sizing = () => { space.lock(false, !space.locked); sizer.hidden = false; bar.hidden = true; range.value = Math.log2(space.size); };
    sizer.querySelector('button').onclick = () => { space.lock(true); sizer.hidden = true; bar.hidden = false; api.tell('Locked. Tap the floor and she walks there. To change her size, tap Height.'); };
    setInterval(() => { if (!sizer.hidden && !space.byHand) range.value = Math.log2(space.size); }, 300); // until you touch it, it follows what the page works out
    // how fast she walks where you send her. Beside you ("With me") she keeps to your own speed, so this doesn't touch it
    const walker = document.createElement('div'); walker.className = 'filmPlace'; walker.hidden = true; walker.setAttribute('role', 'group'); walker.setAttribute('aria-label', 'Her walking speed');
    walker.innerHTML = '<p></p><input type="range" min="0.5" max="1.3" step="0.05" aria-label="Her walking speed"><div class="spaceSize"><span>Slower</span><button type="button" class="ib done">Done</button><span>Faster</span></div>'; document.body.append(walker);
    const walkS = walker.querySelector('input'), speedy = () => { walker.querySelector('p').textContent = `She walks ${(walkS.value * 2.4).toFixed(1)} miles an hour. Tap the floor to try it. With me always matches your own speed.`; }; walkS.oninput = () => { space.brisk = +walkS.value; speedy(); };
    walker.querySelector('button').onclick = () => { walker.hidden = true; bar.hidden = false; };
    // left open and forgotten: ten minutes without a touch or a word and the camera stops, so the phone can cool down and lock its screen
    const nap = document.createElement('div'); nap.className = 'spaceStart'; nap.hidden = true; nap.innerHTML = '<h1>Reina’s taking a break</h1><p>Nobody touched the page or talked for ten minutes, so the camera is off and she stopped listening.</p><div><button type="button" class="ib">Wake her</button></div>'; document.body.append(nap);
    let used = Date.now(); const REST = 10 * 60000; document.addEventListener('pointerdown', () => { used = Date.now(); }, true);
    nap.querySelector('button').onclick = () => { nap.hidden = true; space.rest(false); app.step?.('in the room'); };
    setInterval(() => { if (!space.placed || space.seat || rec || wanted || busy() || document.querySelector('.filmDone')) used = Date.now(); else if (nap.hidden && Date.now() - used > REST) { if (app.live()) app.talk(); nap.hidden = false; space.rest(true); app.step?.('resting'); } }, 1000);
    let held = null; // where a finger on her seat was last
    // one finger: tap the floor and she walks there, tap her to talk or cut in. Two fingers: pinch for her height, while it isn't locked
    const down = new Map(); let two = null, moved = 0, from = null;
    const pair = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    const slant = () => { const [a, b] = [...down.values()]; return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; };
    out.addEventListener('pointerdown', (e) => { e.preventDefault(); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (down.size === 1) { moved = 0; from = [e.clientX, e.clientY]; } else if (down.size === 2) { moved = 99; two = { d: pair(), size: space.size, far: space.seat?.d, way: slant(), spun: 0 }; } });
    out.addEventListener('pointermove', (e) => { if (!down.has(e.pointerId)) return; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (space.seat) { if (belt.hidden) return; if (down.size === 2 && two) { space.seatAt({ d: two.far * two.d / pair() }); const w = slant(); let by = w - two.way; by -= 360 * Math.round(by / 360); two.way = w; two.spun += by; if (two.on) spin(-1.5 * by); else two.on = Math.abs(two.spun) > 9; } else if (held) { const r = out.getBoundingClientRect(); space.seatAt({ u: space.seat.u + (e.clientX - held[0]) / Math.max(r.width, r.height * W / H), v: space.seat.v + (e.clientY - held[1]) / Math.max(r.height, r.width * H / W) }); } held = down.size === 1 ? [e.clientX, e.clientY] : null; moved = 99; return; } if (!cosy.hidden) { if (down.size === 1 && held) space.nudge({ from: onPic(...held), to: onPic(e.clientX, e.clientY) }); held = down.size === 1 ? [e.clientX, e.clientY] : null; moved = 99; return; } if (down.size === 2 && two) { if (!sizer.hidden) space.fit(two.size * pair() / two.d); range.value = Math.log2(space.size); } else if (from) { if (space.fixed && !rec && down.size === 1 && !two) { if (moved >= 14 && held) space.turn((e.clientX - held[0]) / innerWidth * 3.7); held = [e.clientX, e.clientY]; } moved = Math.max(moved, Math.hypot(e.clientX - from[0], e.clientY - from[1])); } });
    const onPic = (x, y) => { const r = out.getBoundingClientRect(), k = Math.max(r.width / W, r.height / H); return [((x - r.left - r.width / 2) / k + W / 2) / W, ((y - r.top - r.height / 2) / k + H / 2) / H]; }; // a place on the screen, as part of the picture
    const end = (e) => { held = null; if (!down.delete(e.pointerId)) return; if (down.size) { two = null; return; } if (e.type === 'pointerup' && moved < 14) { const p = onPic(e.clientX, e.clientY); if (!cosy.hidden) return; if (picking) { if (space.sitAt(...p)) { pickSeat(false); ring(e.clientX, e.clientY); api.tell('Once she sits, she’s locked there. Not quite on the seat? Tap Move her.'); } else api.tell('That’s too far off. Tap the seat itself, from a few steps away.'); return; } const h = space.touch(...p); if (h?.on === 'her') { if (busy()) app.interrupt(); else if (!app.live()) app.talk(); } else if (h && space.sitting) api.tell('She’s locked to her seat. Tap Get up first.'); else if (h?.on === 'wall') api.tell('That looks like a wall. Tap the floor.'); else if (h) { space.go(h.x, h.z); ring(e.clientX, e.clientY); } } };
    out.addEventListener('pointerup', end); out.addEventListener('pointercancel', end);
    const ring = (x, y) => { const r = document.createElement('i'); r.className = 'spaceTap'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.append(r); setTimeout(() => r.remove(), 700); };
  }

  let rec = null, began = 0, wanted = false;
  api.busy = () => !!rec || wanted || !!outbox || !!document.querySelector('.filmDone'); // no page refresh in the middle of a take or a save
  // 4 Mbit/s: still clean at 1080p, and about 30 MB a minute, so a clip of around 35 seconds fits in an email (MAIL allows for the third that attachments grow by)
  const MAIL = 18e6, size = (n) => `${Math.max(.1, n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB, ${n <= MAIL ? 'small enough to email' : 'too big for most email'}. `;
  const type = () => ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => window.MediaRecorder?.isTypeSupported?.(x));
  const FAST = 'reina.takeSpeed';
  const PART = 180; let pic = null, ending = false, lamp = null; // PART: seconds. A long video is kept in parts of that length, so that nothing can cost more than the last one
  const awake = async (on) => { if (on) { try { lamp ||= await navigator.wakeLock?.request('screen'); lamp?.addEventListener?.('release', () => { lamp = null; }); } catch (_) { lamp = null; } } else if (!rec) { lamp?.release?.().catch(() => {}); lamp = null; } }; // or the phone locks its screen on a long walk without a touch
  async function toggle(spoken = false) { // spoken: asked by voice, so she still hears that and answers
    if (rec) { ending = true; rec.stop(); if (spoken === true) app.beep?.(440, 1); return; }
    if (wanted) { wanted = false; return; }
    const kind = type(); if (!kind || !out.captureStream) { api.tell('This browser can’t record here. Use your screen recorder instead.'); return; }
    wanted = true; if (!app.live()) app.talk(); // the sound is your microphone plus her voice, so both have to be on
    for (let i = 0; i < 80 && wanted && !app.sound(); i++) await new Promise((r) => setTimeout(r, 150));
    if (!wanted) return; wanted = false;
    const sound = app.sound(); if (!sound) { api.tell('The microphone didn’t start, so there would be no sound. Tap Talk, then Record.'); return; }
    if (app.video.src) app.video.currentTime = 0; // a chosen video starts from its beginning with each take
    let past = {}; try { past = JSON.parse(localStorage[FAST]) || {}; } catch (_) {} const how = SPACE ? space.takeSize(past, Date.now()) : 'full', first = space?.frames, since = performance.now();
    if (how === 'small') { out.width = W * 2 / 3; out.height = H * 2 / 3; } // before the stream starts: its size can't change after that
    pic = SPACE ? out.captureStream() : out.captureStream(30); // the room page draws once per camera picture; a clock of its own would skip some
    const film = new MediaStream([...pic.getVideoTracks(), ...sound.getAudioTracks()]), run = new Date().toISOString(); let no = 0, timer = 0; ending = false;
    const over = () => { clearInterval(timer); pic?.getTracks().forEach((x) => x.stop()); pic = null; if (!SPACE) return; const s = (performance.now() - since) / 1000; if (s > 40) { past[how] = Math.round((space.frames - first) / s); if (how === 'full') past.at = Date.now(); try { localStorage[FAST] = JSON.stringify(past); } catch (_) {} } out.width = W; out.height = H; };
    function part() { // one file. Gives its recorder, or throws
      const parts = []; let kept = Promise.resolve(); const take = { id: no ? new Date().toISOString() : run, type: kind.split(';')[0], saved: false, ...(no && { run, no: no + 1 }) };
      const r = new MediaRecorder(film, { mimeType: kind, videoBitsPerSecond: SPACE && how === 'full' ? 7e6 : 4e6, /* an iPhone makes about 7 of 4 */ audioBitsPerSecond: 128e3 });
      r.ondataavailable = (e) => { if (!e.data.size) return; const i = parts.push(e.data) - 1; kept = kept.then(() => store.part(take.id, e.data)).then(() => { parts[i] = null; }).catch((x) => { app.note('takes', x); take.lost = true; if (/quota/i.test(x?.name) && rec === r && !ending) { ending = true; r.stop(); app.beep?.(300, 4); api.tell('Your phone has no more room for this video, so the recording stopped. Everything up to here is safe.'); } }); }; // once it's stored, let go of it: a ten minute take is 400 MB, and holding all of that made the iPhone close the page
      r.onerror = (e) => app.note('film', e.error || e);
      r.onstop = () => { const m = r.mimeType || kind, last = rec === r; take.type = m.split(';')[0]; if (last) { app.step?.('recorded'); space?.taken(); rec = null; over(); if (!cover0()) awake(false); }
        if (!parts.length) { if (last) api.tell('Nothing was recorded. Try again.'); store.drop(take.id).then(count); return; }
        const stored = kept.then(() => store.put(take)).then(count).catch((x) => { app.note('takes', x); take.lost = true; }); if (!last) return;
        if (take.no) { stored.then(() => { app.step?.('parts kept'); if (!cover0()) list(`Your video is saved in ${take.no} parts of up to three minutes. They follow each other, with about a second twice at each seam.`); }); return; } // a long one: its parts are in the list
        stored.then(() => (parts.includes(null) ? store.pieces(take) : [])).catch((x) => { app.note('takes', x); return []; }).then((had) => { app.step?.('take read'); if (cover0()) return; let n = 0; done(take, new Blob(parts.map((p) => p || had[n++]).filter(Boolean), { type: take.type })); }); };
      store.put(take).catch((x) => { app.note('takes', x); take.lost = true; }); r.start(1000); return r;
    }
    try { rec = part(); }
    catch (e) { rec = null; over(); app.note('film', e); api.tell('Recording didn’t start. Reload the page and try again.'); return; }
    if (spoken !== true) app.take?.(); else app.beep?.(990, 1); // she forgets what was said before this take
    began = Date.now(); space?.faster(); app.step?.('recording'); awake(true); let cut = began;
    if (SPACE) { navigator.storage?.persist?.().catch(() => {}); timer = setInterval(() => { // the next part starts before the last one ends, so nothing is missing between them
      if (!rec || ending || Date.now() - cut < PART * 1000) return; cut = Date.now(); const old = rec; no++; try { rec = part(); } catch (e) { no--; rec = old; app.note('film', e); return; } setTimeout(() => { if (old.state !== 'inactive') old.stop(); }, 1000); app.step?.('recording'); }, 500); }
  }
  const cover0 = () => !!document.querySelector('.spaceLock:not([hidden])'); // the phone is on your head: no list or player over the picture
  const el = (tag, text, cls) => { const x = document.createElement(tag); if (text) x.textContent = text; if (cls) x.className = cls; return x; };
  function sheet() { document.querySelector('.filmDone')?.close(); const box = el('dialog', '', 'filmDone'); document.body.append(box); return box; }
  /* ---------- which takes Claude has ----------
     The private log itself says so, not this phone: every piece of a take has to be there. Sending goes on when the list is closed. */
  const went = new Set(); let there = null, outbox = null, painted = () => {}; // there: file names in the log; null: not known. outbox: {id, k, left} while takes are being sent
  const stamp = (t) => t.id.slice(0, 19).replace(/[:T]/g, '-'), nameOf = (t, type) => had(t).name || (ROOM ? 'reina-' : SPACE ? 'reina-room-' : 'reina-glasses-') + stamp(t) + (type.includes('webm') ? '.webm' : '.mp4');
  function had(t) { // k: how much of it is there, 0 to 1
    if (t.sent || went.has(t.id)) return { k: 1 }; const s = (there || []).filter((n) => n.includes(stamp(t))); if (!s.length) return { k: 0 };
    const parts = new Set(s.map((n) => /\.part(\d+)of(\d+)$/.exec(n)).filter(Boolean).map((m) => m[1])), of = +(/of(\d+)$/.exec(s[0])?.[1] || 1); return { k: parts.size ? parts.size / of : 1, name: s[0].replace(/\.part\d+of\d+$/, '') };
  }
  const check = async () => { try { there = await app.sent(); } catch (e) { app.note('takes', e); } painted(); };
  async function sendAll(takes) {
    if (outbox) return; outbox = { id: '', k: 0, left: takes.length, why: '' }; const awake = await navigator.wakeLock?.request('screen').catch(() => null); // or the phone would lock itself halfway
    let failed = 0, why = ''; for (const t of takes) {
      Object.assign(outbox, { id: t.id, k: had(t).k }); painted();
      for (let n = 0; ; n++) { // it goes on where it stopped, so another try costs little
        try { const v = await store.video(t); if (v.size) { await app.send(nameOf(t, v.type), v, (k) => { if (outbox) outbox.k = k; painted(); }); went.add(t.id); t.sent = t.saved = true; await store.put(t).catch(() => {}); } else { await store.drop(t.id); count(); } break; }
        catch (e) { why = e.message; if (n < 2 && !/log key/.test(why)) { await new Promise((ok) => setTimeout(ok, 3000)); continue; } app.note('send', e); failed++; break; }
      }
      outbox.left--;
    }
    outbox = null; awake?.release?.().catch(() => {}); if (failed) await check(); painted(failed ? `${failed === 1 ? 'One take' : failed + ' takes'} didn’t go through (${why}). Nothing is lost. Tap Send to go on where it stopped.` : 'All sent. Claude has them.');
  }
  async function list(first = '') { // every take still on this device
    const box = sheet(), top = el('p'), all = el('button', '', 'ib filmAll'), rows = el('div', '', 'filmTakes'), close = el('button', 'Close', 'ib'); all.type = close.type = 'button'; close.onclick = () => box.close(); top.setAttribute('role', 'status'); all.hidden = true;
    const takes = await store.list(), lines = []; let last = first; const missing = () => takes.filter((t) => had(t).k < 1);
    for (const t of takes) {
      const line = el('div', '', 'filmTake'), b = el('button', new Date(t.id).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) + (t.no ? `, part ${t.no}` : ''), 'ib'), mark = el('small'), s = el('button', 'Send', 'ib'); b.type = s.type = 'button'; b.append(mark);
      b.onclick = async () => { const v = await store.video(t); if (v.size) done(t, v); else { await store.drop(t.id); count(); list(); } }; s.onclick = () => sendAll([t]); line.append(b, s); rows.append(line); lines.push([t, mark, s, line]);
    }
    let checked = !!there; const paint = (say = '') => { last = outbox ? '' : say || last; const left = missing();
      for (const [t, mark, s, line] of lines) { const { k } = had(t), now = outbox?.id === t.id; line.classList.toggle('sent', k >= 1); s.hidden = k >= 1 || !!outbox || !checked;
        mark.textContent = now ? `Sending… ${Math.round(outbox.k * 100)}%` : k >= 1 ? '✓ Claude has it' : !checked ? 'Checking…' : !there ? 'Can’t check right now' : k ? `Only ${Math.round(k * 100)}% sent` : 'Not sent yet'; }
      top.textContent = !takes.length ? 'No takes on this device.' : outbox ? `Sending. ${outbox.left} to go. Keep this page open.` : last || (!checked ? 'Checking which ones Claude has…' : !there ? 'No connection to the log, so it isn’t sure which ones Claude has.' : left.length ? `${left.length} of ${takes.length} not sent yet.` : 'Claude has all of them.');
      all.hidden = !checked || !left.length || !!outbox; all.textContent = left.length === 1 ? 'Send it to Claude' : `Send all ${left.length} to Claude`; };
    painted = paint; box.onclose = () => { if (painted === paint) painted = () => {}; box.remove(); }; all.onclick = () => sendAll(missing());
    box.append(top, all, rows, close); paint(); box.showModal(); if (takes.length) { await check(); checked = true; paint(); }
  }
  function done(take, blob, send) { // send: start sending it at once
    const name = nameOf(take, blob.type), file = new File([blob], name, { type: blob.type }), url = URL.createObjectURL(blob);
    const box = sheet(), v = el('video'), row = el('div', '', 'row'), say = el('p', size(blob.size) + (take.lost ? 'This phone couldn’t keep a copy, so save it before you close this.' : 'Kept on this device until you delete it.')), more = el('div', '', 'row'), facts = el('p');
    const long = SPACE && blob.size > 30e6; if (!long) v.src = url; v.hidden = long; v.controls = true; v.playsInline = true; say.setAttribute('role', 'status'); more.hidden = true;
    const mk = (to, t, f) => { const b = el('button', t, 'ib'); b.type = 'button'; b.onclick = () => f(b); to.append(b); return b; };
    const saved = () => { take.saved = true; if (!take.lost) store.put(take).catch(() => {}); };
    const phone = matchMedia('(pointer:coarse)').matches;
    // iPhone browsers differ: some pass a video to the share menu, some refuse. The first try has to come straight from the tap.
    const plan = (why) => { more.hidden = false; say.textContent = why; };
    mk(row, 'Save video', () => {
      if (!phone) { const a = el('a'); a.href = url; a.download = name; a.click(); saved(); return; }
      if (!navigator.share) { plan('This browser has no share menu. Your take is safe. Try one of these:'); return; }
      const slow = setTimeout(() => plan('If no menu opened, try one of these. Your take is safe.'), 2500);
      navigator.share({ files: [file] }).then(() => { saved(); say.textContent = 'Shared. It stays here too until you delete it.'; more.hidden = true; }, (e) => {
        if (e.name === 'AbortError') { say.textContent = 'Not saved yet. Your take is still here.'; return; }
        app.note('save', e); plan(`The share menu refused the video (${e.name}). Your take is safe. Try one of these:`);
      }).finally(() => clearTimeout(slow));
    });
    const open = el('a', 'Open video', 'ib'); open.href = url; open.target = '_blank'; open.rel = 'noopener'; more.append(open);
    const down = el('a', 'Download', 'ib'); down.href = url; down.download = name; more.append(down);
    const bSend = mk(row, 'Send to Claude', async (b) => { // goes to the private log repository, with the key already saved in this browser
      if (outbox) { say.textContent = 'Your takes are being sent already. Tap Takes to see how far it is.'; return; }
      b.disabled = true; try { await app.send(name, blob, (k) => { say.textContent = `Sending… ${Math.round(k * 100)}%. Keep this page open.`; }); went.add(take.id); take.sent = true; saved(); say.textContent = 'Sent to your private log. Tell Claude “take sent” and it can give you the file.'; }
      catch (e) { app.note('send', e); say.textContent = `Sending failed (${e.message}). Your take is still here.`; } b.disabled = false; });
    // the video's own size, so a copy that some app shrank on the way can be told from the take itself
    v.onloadedmetadata = () => { if (v.videoWidth) facts.textContent = `${v.videoWidth} x ${v.videoHeight}`; };
    if (long) mk(row, 'Watch', (b) => { b.remove(); v.hidden = false; v.src = url; }); // a ten minute take plays only when asked: loading it by itself, on top of the room, may be what closed the page on the iPhone, last seen after 70 MB
    let sure = false; mk(row, 'Delete', async (b) => { if (!sure) { sure = true; b.textContent = 'Tap again to delete'; return; } await store.drop(take.id).catch(() => {}); count(); box.close(); });
    mk(row, 'Close', () => box.close()); box.onclose = () => { box.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
    box.append(v, facts, say, row, more); box.showModal(); app.step?.(long ? 'long take shown' : 'take shown'); if (send) bSend.click();
  }
  setInterval(() => {
    const s = rec ? Math.floor((Date.now() - began) / 1000) : 0;
    bRec.textContent = rec ? `Stop ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : wanted ? 'Starting…' : 'Record'; bRec.classList.toggle('on', !!rec);
    const p = app.phase(); bTalk.textContent = busy() ? 'Cut in' : app.live() ? (p === 'listening' ? 'Listening' : 'Talking') : 'Talk'; bTalk.setAttribute('aria-pressed', app.live());
    bWorn.setAttribute('aria-pressed', worn); bWorn.hidden = !!rec;
    document.body.classList.toggle('taking', api.busy() || !!space?.seat && !bar.hidden); // the switch between views goes away during a take and on the road
    bCam.textContent = app.video.srcObject ? 'Camera off' : 'Turn on camera'; bVid.hidden = bCam.hidden = bFresh.hidden = bPlace.hidden = !!rec; if (SPACE) { const car = !!space.seat; bar.querySelector('.filmFlip').hidden = seatB.hidden = !car || !!rec; seatB.setAttribute('aria-pressed', car); jog.hidden = brolly.hidden = !space.placed || car; brolly.setAttribute('aria-pressed', app.umbrella()); hatB.hidden = !space.placed; hatB.setAttribute('aria-pressed', app.hat()); fixB.hidden = !space.placed || car; fixB.setAttribute('aria-pressed', space.fixed); fixB.textContent = space.fixed ? 'Facing locked' : 'Lock facing'; beside.hidden = !space.placed || car || space.kind !== 'phone'; beside.setAttribute('aria-pressed', space.beside); squat.hidden = !space.placed || car || !space.canSquat || space.sitting; sitB.hidden = !space.placed || car || space.kind === 'headset' || space.squatting; sitB.textContent = space.sitting ? 'Get up' : 'Sit'; sitB.setAttribute('aria-pressed', sitB.on); chairB.hidden = !space.sitting; jog.setAttribute('aria-pressed', space.jogs); squat.setAttribute('aria-pressed', space.squatting); squat.textContent = space.squatting ? 'Get up' : 'Squat'; }
    if (SPACE) for (const b of bar.children) if (b !== bRec && b !== bTalk && b !== jog && b !== squat && b !== beside && b !== seatB && b !== sitB && b !== chairB && b !== brolly && b !== hatB && b !== fixB) { if (rec) b.hidden = true; else if (b.dataset.room) b.hidden = !space.placed || !!space.seat && b.textContent !== 'Start over'; } if (bRoom) bRoom.hidden = !!rec; bTakes.hidden = !!rec || !+bTakes.dataset.n;
  }, 200);
  document.addEventListener('visibilitychange', () => { if (document.hidden && rec) { ending = true; rec.stop(); } else if (!document.hidden && cover0()) awake(true); }); // keep what was filmed
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || typing() || document.querySelector('.filmDone')) return;
    if (e.code === 'Space') { e.preventDefault(); if (busy()) app.interrupt(); else app.talk(); } else if (e.code === 'KeyR') toggle(); else if (e.code === 'KeyF' && !rec) app.fresh(); else if (SPACE) return; else if (e.code === 'KeyG' && !rec && !ROOM) bWorn.click(); else if (e.code === 'KeyM' && !rec && (!bar.hidden || !panel.hidden)) arrange(panel.hidden);
  });
  return api;
}
