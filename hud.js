// Reina as she'd look in smart glasses. Two pages of the same app:
//
//   ?hud=1   the glasses page: a square, black page (black is clear glass on these displays) with her, her words and a
//            small listening light. Made for the 600 x 600 display of the Meta Ray-Ban Display. Enter (a pinch) talks.
//   ?film=1  the filming page: the same picture added over a camera or a video, in a 9:16 frame with a Record button.
//            Everything she says is live; only the "through the lens" part is simulated, and the video says so.
//
// The display can only add light, so everything here is drawn by adding: her dark parts let the world through.
const q = new URLSearchParams(location.search);
export const FILM = q.get('film') === '1', HUD = FILM || q.get('hud') === '1';

// Her glasses look (the user's settings from the see-through tuner): brightness, lifted darks, edge glow, bottom fade.
const LOOK = { gain: 1, lift: 0.5, glow: 0.75, fade: 0.22 };
// How much of the world she blocks in the film (0 = pure added light, 1 = solid). Shin asked for less see-through. Real
// glasses can't block light, so she'd look fainter there in bright places; the glasses page stays at pure added light.
const SOLID = 0.88;
// Layout on the 600 x 600 display.
const D = 600, HER = { x: 320, y: 336, s: 264 }, WORDS = { right: 306, bottom: 584, size: 25, line: 33, max: 4, width: 280 };
// Where the display sits in the 1080 x 1920 film: clear of the buttons and captions TikTok and Instagram put on top.
const W = 1080, H = 1920, BOX = { x: 20, y: 500, s: 960 };
const FONT = 'Inter, system-ui, sans-serif';

/* ---------- how avatar.js draws her for the glasses ---------- */
export const view = HUD ? { zoom: 0.8, yaw: -0.22, finish } : null; // head to mid-chest, turned about 13 degrees towards the middle

// Runs after each frame: lifts her darks, adds a warm edge glow and fades out the bottom. Returns the step to call.
function finish(THREE, renderer) {
  const size = new THREE.Vector2(); let tex = null;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    uniforms: { t: { value: null }, look: { value: new THREE.Vector4(LOOK.gain, 1 - LOOK.lift * 0.45, LOOK.glow, LOOK.fade) }, solid: { value: FILM ? SOLID : 1 }, film: { value: FILM } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D t; uniform vec4 look; uniform float solid; uniform bool film; varying vec2 u;
      void main(){
        vec4 c = texture2D(t, u);
        vec3 lit = c.a > .002 ? pow(clamp(c.rgb / c.a, 0., 1.), vec3(look.y)) * c.a : vec3(0.);
        float near = 0., wide = 0.;
        for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 d = vec2(cos(a), sin(a)); near += texture2D(t, u + d * .011).a; wide += texture2D(t, u + d * .03).a; }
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
    if (!tex || tex.image.width !== size.x || tex.image.height !== size.y) { tex?.dispose(); tex = new THREE.FramebufferTexture(size.x, size.y); mat.uniforms.t.value = tex; }
    renderer.copyFramebufferToTexture(tex);
    renderer.render(scene, cam);
  };
}

/* ---------- her words, a few lines at a time ---------- */
function makeWords() {
  let pages = [], from = 0, over = 0;
  const pen = document.createElement('canvas').getContext('2d');
  function lines(t) {
    pen.font = `600 ${WORDS.size}px ${FONT}`; const out = []; let l = '';
    for (const w of t.split(/\s+/)) { const n = l ? l + ' ' + w : w; if (l && pen.measureText(n).width > WORDS.width) { out.push(l); l = w; } else l = n; }
    if (l) out.push(l); return out;
  }
  return {
    say(t) { // called as each phrase starts to sound; a long one is split into pages that turn at speaking pace
      const all = lines(t.trim()); if (!all.length) return; pages = []; from = performance.now(); over = 0; let at = 0;
      const n = Math.ceil(all.length / WORDS.max), per = Math.ceil(all.length / n);
      for (let i = 0; i < all.length; i += per) { const p = all.slice(i, i + per); pages.push({ at, p }); at += p.join(' ').length * 62; }
    },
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

// app: { canvas, phase(), live(), talk(), look(), interrupt(), fresh(), sound() , ready(), camera(file or null), video, note(where, error) }
export function startHud(app) {
  const words = makeWords(), out = document.createElement('canvas'), g = out.getContext('2d', { alpha: false });
  out.id = 'hudView'; out.width = FILM ? W : D; out.height = FILM ? H : D; document.body.append(out);
  // she is drawn at the size she's shown, plus some for smooth edges, whatever the screen's own sharpness is
  document.body.style.setProperty('--her', (FILM ? 640 : 396) / Math.min(window.devicePixelRatio || 1, 2) + 'px');
  let hint = '', hintTill = 0, dim = 0.8, dimAt = 0;
  const tiny = document.createElement('canvas'); tiny.width = tiny.height = 16; const tg = tiny.getContext('2d', { willReadFrequently: true });

  function light(t) { // listening: a steady dot that breathes; thinking: a turning arc; speaking: three moving bars
    const p = app.live() || app.phase() === 'speaking' || app.phase() === 'thinking' ? app.phase() : 'off', x = 562, y = 352;
    g.strokeStyle = g.fillStyle = 'rgb(255,214,140)'; g.lineWidth = 3; g.lineCap = 'round';
    if (p === 'listening') { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.globalAlpha = 0.35 + 0.35 * Math.sin(t / 420); g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); g.globalAlpha = 1; }
    else if (p === 'thinking') { const a = t / 260; g.beginPath(); g.arc(x, y, 10, a, a + 4); g.stroke(); }
    else if (p === 'speaking') for (let i = -1; i < 2; i++) { const h = 4 + 5 * Math.abs(Math.sin(t / 130 + i * 1.3)); g.beginPath(); g.moveTo(x + i * 8, y - h); g.lineTo(x + i * 8, y + h); g.stroke(); }
  }
  function display(t) { // what the glasses show, in the display's own 600 x 600 units
    g.globalCompositeOperation = FILM ? 'source-over' : 'lighter'; // in the film her picture carries how solid she is
    g.drawImage(app.canvas, HER.x, HER.y, HER.s, HER.s); g.globalCompositeOperation = 'lighter';
    if (!app.ready()) { g.font = `500 22px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#d9c9b8'; g.fillText('Loading Reina…', HER.x + HER.s / 2, HER.y + HER.s / 2); }
    light(t);
    const speaking = app.phase() === 'speaking'; let [ls, a] = words.now(speaking);
    if (!ls.length && !FILM && !app.live() && !speaking) { ls = ['Pinch to talk to Reina']; a = 0.8; }
    if (ls.length) { g.globalAlpha = a; g.font = `600 ${WORDS.size}px ${FONT}`; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
      ls.forEach((l, i) => g.fillText(l, WORDS.right, WORDS.bottom - 60 - (ls.length - 1 - i) * WORDS.line)); g.globalAlpha = 1; }
    if (!FILM && hintTill > t) { g.font = `500 20px ${FONT}`; g.textAlign = 'left'; g.fillStyle = 'rgb(200,190,180)'; g.fillText(hint.slice(0, 54), 20, 34); }
    g.globalCompositeOperation = 'source-over';
  }
  function world(t) { // the camera or video, filling the frame; the lens darkens bright places the way tinted lenses do
    const v = app.video, vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || v.readyState < 2) { g.fillStyle = '#15110f'; g.fillRect(0, 0, W, H); g.fillStyle = '#b9aea4'; g.font = `500 40px ${FONT}`; g.textAlign = 'center'; g.fillText('Turn on the camera or pick a video', W / 2, 420); return; }
    const k = Math.max(W / vw, H / vh), w = W / k, h = H / k, sx = (vw - w) / 2, sy = (vh - h) / 2;
    if (t - dimAt > 400) { dimAt = t; tg.drawImage(v, sx + w * 0.45, sy + h * 0.5, w * 0.5, h * 0.27, 0, 0, 16, 16); const p = tg.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]; dim += (Math.min(0.92, Math.max(0.5, 0.38 / (s / 65280 + 0.01))) - dim) * 0.3; }
    g.drawImage(v, sx, sy, w, h, 0, 0, W, H); g.fillStyle = `rgba(0,0,0,${1 - dim})`; g.fillRect(0, 0, W, H);
  }
  let drawn = 0;
  function draw() {
    const t = drawn = performance.now(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (!FILM) { g.fillStyle = '#000'; g.fillRect(0, 0, D, D); display(t); return; }
    world(t); const k = BOX.s / D; g.setTransform(k, 0, 0, k, BOX.x, BOX.y); display(t); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `500 26px ${FONT}`; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.85)'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.fillText('simulated view', 48, 190); g.shadowBlur = 0;
  }

  const api = { draw, say: words.say, clear: words.clear, tell(t) { hint = t; hintTill = performance.now() + 6000; if (note) { note.textContent = t; clearTimeout(api.nt); api.nt = setTimeout(() => { note.textContent = ''; }, 9000); } } };
  let note = null;
  setInterval(() => { if (!document.hidden && performance.now() - drawn > 400) draw(); }, 200); // until her model is in, she isn't drawing frames yet
  const typing = () => /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName || '');
  const busy = () => app.phase() === 'thinking' || app.phase() === 'speaking';

  if (!FILM) { // the band's pinch arrives as Enter, its swipes as arrow keys
    document.addEventListener('keydown', (e) => {
      if (e.repeat || typing()) return;
      if (e.key === 'Enter') { e.preventDefault(); if (busy()) app.interrupt(); else app.talk(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); app.look(); }
    });
    out.addEventListener('click', () => { if (busy()) app.interrupt(); else app.talk(); });
    return api;
  }

  /* ---------- filming: buttons and the recorder (the buttons are never in the video) ---------- */
  const bar = document.createElement('div'); bar.className = 'filmBar'; note = document.createElement('div'); note.className = 'filmNote'; note.setAttribute('role', 'status');
  const button = (text, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.textContent = text; b.onclick = () => { act(); b.blur(); }; bar.append(b); return b; };
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'video/*'; pick.hidden = true;
  const bCam = button('Camera', () => app.camera(null)), bVid = button('Use a video', () => pick.click());
  const bTalk = button('Talk', () => (busy() ? app.interrupt() : app.talk())), bRec = button('Record', toggle), bFresh = button('Fresh take', () => app.fresh());
  bRec.classList.add('filmRec');
  pick.onchange = () => { const f = pick.files[0]; pick.value = ''; if (f) app.camera(f); };
  document.body.append(bar, note, pick);

  let rec = null, began = 0, wanted = false;
  const type = () => ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => window.MediaRecorder?.isTypeSupported?.(x));
  async function toggle() {
    if (rec) { rec.stop(); return; }
    if (wanted) { wanted = false; return; }
    const kind = type(); if (!kind || !out.captureStream) { api.tell('This browser can’t record here. Use your screen recorder instead.'); return; }
    wanted = true; if (!app.live()) app.talk(); // the sound is your microphone plus her voice, so both have to be on
    for (let i = 0; i < 80 && wanted && !app.sound(); i++) await new Promise((r) => setTimeout(r, 150));
    if (!wanted) return; wanted = false;
    const sound = app.sound(); if (!sound) { api.tell('The microphone didn’t start, so there would be no sound. Tap Talk, then Record.'); return; }
    if (app.video.src) app.video.currentTime = 0; // a chosen video starts from its beginning with each take
    const pic = out.captureStream(30), parts = [];
    try { rec = new MediaRecorder(new MediaStream([...pic.getVideoTracks(), ...sound.getAudioTracks()]), { mimeType: kind, videoBitsPerSecond: 12e6, audioBitsPerSecond: 160e3 }); }
    catch (e) { rec = null; app.note('film', e); api.tell('Recording didn’t start. Reload the page and try again.'); return; }
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onerror = (e) => app.note('film', e.error || e);
    rec.onstop = () => { const m = rec.mimeType || kind; rec = null; pic.getTracks().forEach((x) => x.stop()); if (parts.length) done(new Blob(parts, { type: m.split(';')[0] })); };
    began = Date.now(); rec.start(1000);
  }
  function done(blob) { // iPhone saves through its share sheet, which needs a tap of its own; computers download
    document.querySelector('.filmDone')?.close?.();
    const name = 'reina-glasses-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + (blob.type.includes('webm') ? '.webm' : '.mp4'), file = new File([blob], name, { type: blob.type }), url = URL.createObjectURL(blob);
    const box = document.createElement('dialog'); box.className = 'filmDone'; const v = document.createElement('video'); v.src = url; v.controls = true; v.playsInline = true;
    const row = document.createElement('div'); row.className = 'row'; const mk = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.textContent = t; b.onclick = f; row.append(b); };
    mk('Save video', async () => {
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    });
    mk('Close', () => box.close()); box.onclose = () => { box.remove(); URL.revokeObjectURL(url); };
    box.append(v, row); document.body.append(box); box.showModal();
  }
  setInterval(() => {
    const s = rec ? Math.floor((Date.now() - began) / 1000) : 0;
    bRec.textContent = rec ? `Stop ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : wanted ? 'Starting…' : 'Record'; bRec.classList.toggle('on', !!rec);
    const p = app.phase(); bTalk.textContent = busy() ? 'Cut in' : app.live() ? (p === 'listening' ? 'Listening' : 'Talking') : 'Talk'; bTalk.setAttribute('aria-pressed', app.live());
    bCam.textContent = app.video.srcObject ? 'Camera off' : 'Camera'; bVid.hidden = bCam.hidden = bFresh.hidden = !!rec;
  }, 200);
  document.addEventListener('visibilitychange', () => { if (document.hidden && rec) rec.stop(); }); // keep what was filmed
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || typing() || document.querySelector('.filmDone')) return;
    if (e.code === 'Space') { e.preventDefault(); if (busy()) app.interrupt(); else app.talk(); } else if (e.code === 'KeyR') toggle(); else if (e.code === 'KeyF' && !rec) app.fresh();
  });
  return api;
}
