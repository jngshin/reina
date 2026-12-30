// Records a video on the glasses without Meta's one-minute limit: what the camera sees, Reina on top of it, your voice and hers.
// The real Reina page runs in a frame, unchanged. This page listens in on the microphone, camera and sound she opens, so the video
// starts with the pinch that wakes her and ends with the pinch that stops her. Every two seconds are stored on the glasses at once.
//
// On these glasses MP4 claims to work but writes empty files, so this is WebM (github.com/meta/meta-wearables-webapp/issues/50).
const W = 720, H = 1280, BOX = { x: 13, y: 333, s: 640 }; // the camera's own size; BOX: where her display sits in it, as on the phone's filming page
const TYPE = ['video/webm;codecs=vp8,opus', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t)), BITS = 2e6, RATES = [24, 15, 10], PIECE = 4e6;
const $ = (s) => document.querySelector(s), her = $('#her'), mark = $('#mark'), sheet = $('#sheet'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, mb = (n) => `${Math.max(0.1, n / 1e6).toFixed(1)} MB`;

/* ---------- what she opens ---------- */
let mic = null, eyes = null; const taps = new Map(); // taps: one per sound context, everything she plays
const view = document.createElement('video'); view.muted = view.playsInline = true;
function listenIn() {
  const win = her.contentWindow, md = win.navigator.mediaDevices, open = md?.getUserMedia; if (!open || win.filmed) return; win.filmed = true;
  md.getUserMedia = async (want) => { const s = await open.call(md, want); if (want.audio) mic = s; if (want.video) { eyes = s; view.srcObject = s; view.play().catch(() => {}); } return s; };
  const node = win.AudioNode.prototype, connect = node.connect;
  node.connect = function (to, ...rest) {
    if (to === this.context.destination) { let t = taps.get(this.context); if (!t) { t = this.context.createGain(); taps.set(this.context, t); } connect.call(this, t); }
    return connect.call(this, to, ...rest);
  };
}
her.addEventListener('load', () => { listenIn(); if (sheet.hidden) focusHer(); });
const focusHer = () => { try { her.contentWindow.focus(); her.contentWindow.document.querySelector('#pinch')?.focus(); } catch (_) {} };
const mind = () => { try { return her.contentWindow.document.querySelector('#brain')?.contentDocument?.body; } catch (_) { return null; } };
const awake = () => { const p = mind()?.dataset.phase; return !!p && p !== 'off' && p !== 'idle'; };

/* ---------- the takes, kept on the glasses until you delete them ---------- */
const db = new Promise((ok, no) => { const r = indexedDB.open('reina-lens-film', 1); r.onupgradeneeded = () => { r.result.createObjectStore('takes', { keyPath: 'id' }); r.result.createObjectStore('parts', { autoIncrement: true }).createIndex('take', 'take'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
db.catch(() => {});
async function store(names, mode, f) { const t = (await db).transaction(names, mode); let r; f(t, (x) => { r = x; }); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result ?? r); t.onerror = t.onabort = () => no(t.error); }); }
const put = (take) => store(['takes'], 'readwrite', (t) => t.objectStore('takes').put(take)), all = () => store(['takes'], 'readonly', (t, r) => r(t.objectStore('takes').getAll()));
const keep = (take, blob) => store(['parts'], 'readwrite', (t) => t.objectStore('parts').add({ take, blob }));
const whole = async (id) => new Blob((await store(['parts'], 'readonly', (t, r) => r(t.objectStore('parts').index('take').getAll(id)))).map((x) => x.blob), { type: 'video/webm' });
const drop = (id) => store(['takes', 'parts'], 'readwrite', (t) => { t.objectStore('takes').delete(id); const c = t.objectStore('parts').index('take').openKeyCursor(id); c.onsuccess = () => { if (c.result) { t.objectStore('parts').delete(c.result.primaryKey); c.result.continue(); } }; });

/* ---------- recording ---------- */
const pic = document.createElement('canvas'), pen = pic.getContext('2d', { alpha: false }); pic.width = W; pic.height = H;
let run = null; // the take being recorded
function paint() {
  const w = view.videoWidth, h = view.videoHeight;
  if (w && eyes?.active) { const k = Math.max(W / w, H / h); pen.globalCompositeOperation = 'source-over'; pen.drawImage(view, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); } // the camera doesn't always give the shape it promises
  else { pen.globalCompositeOperation = 'source-over'; pen.fillStyle = '#000'; pen.fillRect(0, 0, W, H); }
  const lens = her.contentWindow.document.querySelector('#hudView'); if (lens?.width) { pen.globalCompositeOperation = 'screen'; pen.drawImage(lens, BOX.x, BOX.y, BOX.s, BOX.s); } // black is clear glass
}
// your microphone is shut while she sounds, or she'd be heard twice; talking over her opens it
function mixer(ctx, tap) {
  const out = ctx.createMediaStreamDestination(), gate = ctx.createGain(), src = ctx.createMediaStreamSource(mic), hers = ctx.createAnalyser(), yours = ctx.createAnalyser(), b = new Float32Array(512); hers.fftSize = yours.fftSize = 512;
  src.connect(gate).connect(out); src.connect(yours); tap.connect(out); tap.connect(hers); let shut = 0;
  const loud = (a) => { a.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / b.length); };
  const id = setInterval(() => { shut = loud(hers) > 0.004 ? 5 : Math.max(0, shut - 1); gate.gain.setTargetAtTime(shut && loud(yours) < 0.12 ? 0 : 1, ctx.currentTime, 0.015); }, 50);
  return { stream: out.stream, end() { clearInterval(id); src.disconnect(); tap.disconnect(out); tap.disconnect(hers); } };
}
function begin() {
  const live = [...taps].filter(([c]) => c.state !== 'closed').at(-1); let ctx = live?.[0], tap = live?.[1];
  if (!ctx) { ctx = new her.contentWindow.AudioContext(); tap = ctx.createGain(); taps.set(ctx, tap); }
  const sound = mixer(ctx, tap), film = new MediaStream([...pic.captureStream().getVideoTracks(), ...sound.stream.getAudioTracks()]);
  const me = run = { take: { id: new Date().toISOString(), bytes: 0, secs: 0, log: [], camera: '' }, from: performance.now(), saved: Promise.resolve(), sound, film, rate: 0, n: 0, cost: 0, slow: 0, at: 0, mark: performance.now(), lost: '' };
  paint(); me.rec = new MediaRecorder(film, { mimeType: TYPE, videoBitsPerSecond: BITS, audioBitsPerSecond: 96e3 }); // no type is a clear error, shown below
  me.saved = put(me.take);
  me.rec.ondataavailable = (e) => { if (!e.data.size) return; me.take.bytes += e.data.size; me.take.secs = (performance.now() - me.from) / 1000; me.saved = me.saved.then(() => keep(me.take.id, e.data)).then(() => put(me.take)).catch((x) => { if (!me.lost) { me.lost = x?.name || 'error'; end(); } }); };
  me.rec.onerror = (e) => { me.lost = e.error?.name || 'error'; end(); };
  me.rec.start(2000); requestAnimationFrame(draw); navigator.wakeLock?.request('screen').then((l) => { if (run === me) me.lock = l; else l.release(); }).catch(() => {});
}
function draw(now) {
  const me = run; if (!me) return; requestAnimationFrame(draw);
  if (now - me.at >= 1000 / RATES[me.rate] - 6) { me.at = now; const t = performance.now(); try { paint(); } catch (x) { me.lost ||= x.name; } me.cost += performance.now() - t; me.n++; }
  if (now - me.mark < 5000) return;
  const secs = (now - me.mark) / 1000, fps = me.n / secs; // every five seconds: how it is keeping up, saved with the take
  me.take.log.push([Math.round((now - me.from) / 1000), RATES[me.rate], +fps.toFixed(1), +(me.cost / Math.max(1, me.n)).toFixed(1), Math.round(me.take.bytes / 1024)]); me.take.camera = `${view.videoWidth}x${view.videoHeight}`;
  me.slow = fps < RATES[me.rate] * 0.75 ? me.slow + 1 : 0; if (me.slow > 1 && me.rate < RATES.length - 1) { me.rate++; me.slow = 0; } // she comes first: fewer pictures in the video rather than a slower Reina
  me.mark = now; me.n = me.cost = 0;
}
async function end() {
  const me = run; if (!me) return; run = null; me.lock?.release().catch(() => {});
  if (me.rec && me.rec.state !== 'inactive') await new Promise((r) => { me.rec.onstop = r; me.rec.stop(); });
  me.sound.end(); me.film.getTracks().forEach((t) => t.stop()); await me.saved; mark.textContent = '';
  if (!me.take.bytes) { await drop(me.take.id).catch(() => {}); show('Nothing was recorded', `The glasses gave no video${me.lost ? ` (${me.lost})` : ''}.`, []); return; }
  done(me.take, me.lost ? `It stopped early (${me.lost}). Everything up to there is saved.` : 'It’s saved on the glasses.');
}
let failed = false, off = 0;
setInterval(() => {
  const on = awake(); if (!sheet.hidden && !sheet.contains(document.activeElement)) { window.focus(); $('#row button')?.focus(); } // her page takes the pinch for itself while it loads
  if (run) {
    off = on ? 0 : off + 1; if (off > 3) { end(); return; }
    const s = (performance.now() - run.from) / 1000; mark.textContent = s > 8 && !run.take.bytes ? 'Not recording: the glasses give no video' : `● ${clock(s)}`; return;
  }
  if (!on) { failed = false; since = 0; if (!sheet.hidden) return; mark.textContent = 'Pinch to talk. The video starts with it.'; return; }
  if (failed || !sheet.hidden || !mic?.active) return; since ||= performance.now(); // a moment for her camera to open; without one it still records her and the sound
  if (!(eyes?.active && view.videoWidth) && performance.now() - since < 6000) return;
  try { off = 0; begin(); } catch (x) { failed = true; run?.sound?.end(); run = null; mark.textContent = `Not recording: ${x.name}`; }
}, 200);
let since = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });

/* ---------- after a take ---------- */
function show(head, say, buttons) {
  $('#head').textContent = head; $('#say').textContent = say; $('#row').replaceChildren(...[...buttons, ['Back to Reina', () => { location.href = './'; }]].map(([t, f]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; return b; }));
  sheet.hidden = false; mark.textContent = ''; window.focus(); $('#row button').focus();
}
const again = () => { sheet.hidden = true; focusHer(); };
function done(take, say) { show(`Your video: ${clock(take.secs)}`, `${say} ${mb(take.bytes)}.`, [['Send it to Claude', () => send(take)], ['Record another', again], ['Delete it', () => show('Delete this video?', 'It can’t be brought back.', [['Keep it', () => done(take, 'Still saved.')], ['Yes, delete it', () => drop(take.id).then(again)]])]]); }
// to takes/ in the private log repository, in small pieces, so a dropped connection costs little
async function send(take) {
  const say = $('#say'); $('#row').replaceChildren(); let key = ''; try { key = localStorage.getItem('reina.logkey') || ''; } catch (_) {}
  const lock = await navigator.wakeLock?.request('screen').catch(() => null), t0 = performance.now(); $('#head').textContent = 'Sending'; say.textContent = 'Keep this open.';
  try {
    if (!key) throw new Error('these glasses have no log key: link Reina again');
    const film = await whole(take.id), n = Math.ceil(film.size / PIECE), name = `reina-lens-${take.id.slice(0, 19).replace(/[:T]/g, '-')}`, api = 'https://api.github.com/repos/jngshin/reina-logs/contents/takes/', headers = { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json' };
    const up = async (file, blob) => {
      const content = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
      for (let i = 0; ; i++) { try { const r = await fetch(api + file, { method: 'PUT', headers, body: JSON.stringify({ message: `take ${name}`, content }) }); if (r.ok || r.status === 422) return; throw new Error(`GitHub ${r.status}`); } catch (x) { if (i > 2 || /40[134]/.test(x.message)) throw x; await wait(3000); } } // 422: it is there from an earlier try
    };
    let from = take.sent || 0; const first = from;
    for (let i = from; i < n; i++) {
      const gone = (performance.now() - t0) / 1000, left = i > first ? gone / (i - first) * (n - i) : 0; say.textContent = `${Math.round(i / n * 100)}% of ${mb(film.size)}.${left ? ` About ${left < 60 ? 'a minute' : `${Math.ceil(left / 60)} minutes`} left.` : ''} Keep this open.`;
      await up(`${name}.webm${n > 1 ? `.part${String(i + 1).padStart(2, '0')}of${String(n).padStart(2, '0')}` : ''}`, film.slice(i * PIECE, (i + 1) * PIECE)); take.sent = i + 1; await put(take);
    }
    await up(`${name}.json`, new Blob([JSON.stringify({ ...take, sendSecs: Math.round((performance.now() - t0) / 1000), log0: 'seconds, asked fps, real fps, ms per picture, KB so far', agent: navigator.userAgent })]));
    take.all = true; await put(take); show('Claude has it', 'You can delete it here, or keep it.', [['Record another', again], ['Delete it', () => drop(take.id).then(again)]]);
  } catch (x) { show('It didn’t all go through', `${x.message}. Nothing is lost.`, [['Try again', () => send(take)], ['Record another', again]]); }
  lock?.release().catch(() => {});
}
document.addEventListener('keydown', (e) => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key], l = [...$('#row').children]; if (!d || sheet.hidden || !l.length) return; e.preventDefault(); l[Math.max(0, Math.min(l.length - 1, l.indexOf(document.activeElement) + d))].focus(); });
(async () => { const left = (await all().catch(() => [])).filter((t) => t.bytes && !t.all).at(-1); if (left && !awake()) done(left, 'You haven’t sent this one yet.'); })(); // also a take that was cut off
