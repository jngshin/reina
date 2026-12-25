// Hands Reina's keys and memory from the phone to the glasses without typing, a server or a web address that holds a secret:
// the phone shows them as a series of small QR codes (pair.html) and the glasses read them with their camera.
// Codes are kept small so that a wide camera can read them off a phone. Each is "R1|id|number|total|piece".
const PIECE = 96, KEYS = { a: 'reina.apikey', e: 'reina.elkey', l: 'reina.logkey', m: 'reina.modelkey' }, STATE = 'reina.v1';
// what she knows, most important first; whatever no longer fits in LIMIT stays behind. Chats stay on the phone, but for the last few lines.
const KEEP = ['notes', 'level', 'met', 'userCount', 'chats', 'last', 'lastTalk', 'talkMs', 'birthday', 'profile', 'bdays', 'emo', 'micWhileTalking', 'voice', 'height', 'lenBias', 'avgWords', 'dayMood', 'reading', 'booksRead', 'quirkNext', 'holWished', 'bdWished', 'msgs', 'gameUsed', 'gameUsedWho', 'gameUsed2T', 'trivAsked', 'quirks'];
const LIMIT = 5200;
const pipe = async (bytes, t) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer());
const b64 = (u) => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); };
const idOf = async (u) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].slice(0, 3).map((b) => b.toString(16).padStart(2, '0')).join('');

export async function pieces(store = localStorage) {
  const out = { k: {}, s: {} }; for (const k in KEYS) { const v = store.getItem(KEYS[k]); if (v) out.k[k] = v; }
  const pack = () => pipe(new TextEncoder().encode(JSON.stringify(out)), new CompressionStream('deflate-raw'));
  let S = {}; try { S = JSON.parse(store.getItem(STATE) || '{}'); } catch (_) {}
  let bytes = await pack();
  for (const k of KEEP) { if (S[k] == null) continue; out.s[k] = k === 'msgs' ? S.msgs.slice(-8) : S[k]; const b = await pack(); if (b.length > LIMIT) delete out.s[k]; else bytes = b; }
  const id = await idOf(bytes), text = b64(bytes), n = Math.ceil(text.length / PIECE);
  return { missing: ['a', 'e'].filter((k) => !out.k[k]), list: Array.from({ length: n }, (_, i) => `R1|${id}|${i}|${n}|${text.slice(i * PIECE, (i + 1) * PIECE)}`) };
}

// Collects pieces in any order. add() gives [how many, of how many]; save() checks them all and stores them.
export function collector() {
  let id = '', n = 0, got = new Map();
  return {
    add(t) { const m = /^R1\|(\w+)\|(\d+)\|(\d+)\|([\w+/=]+)$/.exec(t || ''); if (m) { if (m[1] !== id) { id = m[1]; n = +m[3]; got = new Map(); } got.set(+m[2], m[4]); } return [got.size, n]; },
    async save(store = localStorage) {
      const bytes = Uint8Array.from(atob(Array.from({ length: n }, (_, i) => got.get(i)).join('')), (c) => c.charCodeAt(0)); if (await idOf(bytes) !== id) throw new Error('The code didn’t arrive whole');
      const d = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'))));
      for (const k in KEYS) if (d.k[k]) store.setItem(KEYS[k], d.k[k]);
      let S = {}; try { S = JSON.parse(store.getItem(STATE) || '{}'); } catch (_) {} store.setItem(STATE, JSON.stringify({ ...S, ...d.s }));
    },
  };
}

export async function receive(video, progress, seconds = 120) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } } });
  try {
    video.srcObject = stream; video.classList.add('on'); await video.play();
    let own = null; try { if ((await window.BarcodeDetector?.getSupportedFormats?.())?.includes('qr_code')) own = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (_) {}
    const jsQR = own ? null : (await import('./vendor/jsqr.js')).default, box = collector(), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), end = Date.now() + seconds * 1000;
    progress(0, 0);
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 25)); const w = video.videoWidth, h = video.videoHeight; if (!w) continue;
      let text = '';
      if (own) { try { text = (await own.detect(video))[0]?.rawValue || ''; } catch (_) {} }
      else { const s = Math.min(w, h); c.width = c.height = Math.min(720, s); g.drawImage(video, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.height); text = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.width, { inversionAttempts: 'dontInvert' })?.data || ''; }
      const [n, of] = box.add(text); if (n) progress(n, of); if (n && n === of) return await box.save();
    }
    throw new Error('She couldn’t read the code in two minutes');
  } finally { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; video.classList.remove('on'); }
}
