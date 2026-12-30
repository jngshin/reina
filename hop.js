// Reina moves from one of your devices to another: out of the study on the computer, into your room on the phone, into the
// Ray-Bans, and back. There is one of her. Where she goes the talk goes along, and the place she left is empty.
//
// The devices leave each other one small note, hop.json, on a branch of its own in the private log repository, with the log key
// both have already. It says where she is and, while she moves, holds the last things said. It is locked with her model's key.
// Fetched on its own, so the glasses' first 300 KB don't grow by it.

export const NAMES = { study: 'computer', phone: 'phone', glasses: 'glasses' };
const PLACES = [['glasses', 'glasses|sunglasses|ray[- ]?bans?|lens|lenses|shades'], ['phone', 'phone|iphone|cell|my room|the room'], ['study', 'computer|pc|laptop|desktop|study|monitor']];
const FILL = "(?:(?:reina|hey|ok|okay|alright|so|well|now|then|and|just|please|yeah|yes|come on|can you|could you|will you|would you|do you want to|you wanna|wanna|want to|you can|you should|let's|let’s|go ahead and|why don.t you|quick|quickly)[\\s,]+)*", GO = '(?:hop|jump|leap|climb|get|come|move|go|switch|step|head|teleport|walk)';
const END = "(?:[\\s,]+(?:then|now|please|reina|with me|here|there|quick|real quick|girl|okay|ok|already|for me|again|too))*\\W*$";
const BARE = new RegExp(`^\\W*${FILL}(?:hop|jump|climb) (?:back )?(?:in|on|over)${END}`, 'i'), OUT = new RegExp(`^\\W*${FILL}(?:hop|jump|climb|get|come) (?:back )?(?:out|off)${END}`, 'i');
const AIM = PLACES.map(([k, w]) => [k, new RegExp(`^\\W*${FILL}${GO}\\b(?! (?:get|find|check|look|buy|grab|charge|fix|turn)\\b)[^.?!]{0,24}?\\b(?:in|into|inside|on|onto|to|over|through)(?: (?:my|the|your|these|those|this))?(?: (?:ray|meta|new|smart|other))? ?(?:${w})\\b(?! (?:case|charger|store|settings|screen|shop|bill|number))`, 'i')]);
const NEXT = { study: 'phone', phone: 'glasses' };
// Where they send her, if they do: "I'm going for a walk, hop in", "jump into my glasses", "come back to my phone". here: where she is now.
export function asksToHop(t, here) {
  if (!t || t.split(/\s+/).length > 32) return '';
  for (const s of t.split(/[.?!;]+|,|\b(?:so|and then|and)\b/i)) {
    if (/\b(don.t|didn.t|not|never|if|when|why|how)\b/i.test(s)) continue;
    for (const [k, r] of AIM) if (k !== here && r.test(s)) return k;
    if (BARE.test(s)) return NEXT[here] || ''; if (here === 'glasses' && OUT.test(s)) return 'phone';
  }
  return '';
}

/* ---------- the note ---------- */
const bytes = (t) => new TextEncoder().encode(t), b64 = (u) => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); }, unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
export function makeBox({ token, secret, repo, get = (...a) => fetch(...a) }) {
  const at = `https://api.github.com/repos/${repo}/`, file = `${at}contents/hop.json`, head = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  let tag = '', sha, last = null, key = null, line = Promise.resolve();
  const lock = () => (key ||= crypto.subtle.digest('SHA-256', bytes('hop ' + secret)).then((k) => crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt'])));
  async function read() { // the note as it is now; the same object as before when it hasn't changed
    const r = await get(`${file}?ref=hop`, { headers: { ...head, ...(tag && { 'If-None-Match': tag }) }, cache: 'no-store' });
    if (r.status === 304) return last; if (r.status === 404) { sha = undefined; return last = null; } if (!r.ok) throw new Error('GitHub ' + r.status);
    const j = await r.json(), d = JSON.parse(atob(j.content)); let more = {};
    if (d.x) { const u = unb64(d.x); try { more = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, await lock(), u.slice(12)))); } catch (_) { more = { unread: true }; } }
    tag = r.headers.get('etag') || ''; sha = j.sha; const { x, ...open } = d; return last = { ...open, ...more };
  }
  async function put(open, more) {
    let x; if (more) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lock(), bytes(JSON.stringify(more)))), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); x = b64(all); }
    for (let i = 0; ; i++) {
      const r = await get(file, { method: 'PUT', headers: head, cache: 'no-store', body: JSON.stringify({ message: 'Reina: ' + (open.place || 'away'), branch: 'hop', content: b64(bytes(JSON.stringify({ ...open, ...(x && { x }) }))), ...(sha && { sha }) }) });
      if (r.ok) { sha = (await r.json()).content.sha; tag = ''; last = { ...open, ...more }; return last; }
      if (i > 2) throw new Error('GitHub ' + r.status);
      if (r.status === 404 || r.status === 409 && !sha) { // the first time ever: the branch isn't there yet
        const main = await get(`${at}git/ref/heads/main`, { headers: head, cache: 'no-store' }); if (main.ok) await get(`${at}git/refs`, { method: 'POST', headers: head, body: JSON.stringify({ ref: 'refs/heads/hop', sha: (await main.json()).object.sha }) }); else if (r.status === 404) throw new Error('GitHub 404');
      }
      if (r.status === 409 || r.status === 422 || r.status === 404) { tag = ''; await read(); continue; } if (r.status < 500) throw new Error('GitHub ' + r.status);
    }
  }
  return { read, write: (open, more) => { const r = line.then(() => put(open, more)); line = r.catch(() => {}); return r; } };
}

/* ---------- the jump, as a picture ----------
   Drawn with her picture as it is, moved and scaled. b: {x, y, top}: her feet and the top of her head in the drawing; target: the lens she jumps into.
   'point': into or out of something held up in front of the camera. 'over': over the top of the picture, or down from there.
   'under': down out of the picture, or up from there, where only part of her shows and a jump up would show where she's cut off. */
export const LEAP = { point: 0.95, over: 0.8, under: 0.6, glint: 0.5 };
const GOLD = '255,214,140', smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export function drawLeap(g, paint, { way, into, p, b, target, w, h }) { // into: she's leaving. p: 0 to 1, and a little beyond for the glint.
  const tall = Math.max(1, b.y - b.top), mid = { x: b.x, y: (b.y + b.top) / 2 }, k = into ? p : 1 - p;
  const pose = (q) => { // q: 0 on her feet, 1 gone
    if (way === 'over') { const up = q * q; return { x: mid.x, y: mid.y - up * (b.y + tall * 0.3), s: 1 + (into ? 0.55 * q * q : 0), r: 0, a: 1 }; }
    if (way === 'under') { const s = 1 + 0.05 * Math.sin(Math.PI * Math.min(1, q * 2.2)), sink = smooth((q - 0.25) / 0.75) * (h - b.top + tall * 0.08); return { x: mid.x, y: b.y - (b.y - mid.y) * s + sink, s, r: 0, a: 1 }; } // a small push up, then she drops
    const apex = { x: mid.x + (target.x - mid.x) * 0.45, y: Math.min(mid.y, target.y) - tall * 0.55 }, e = q * (0.55 + 0.45 * q), n = 1 - e;
    const x = n * n * mid.x + 2 * n * e * apex.x + e * e * target.x, y = n * n * mid.y + 2 * n * e * apex.y + e * e * target.y, s = 1 - 0.985 * smooth(q * 1.02) ** 1.5;
    return { x, y, s, r: Math.max(-0.5, Math.min(0.5, (target.x - mid.x) / w)) * smooth(q * 1.4) - 0.12 * Math.sin(Math.PI * q), a: q > 0.97 ? Math.max(0, (1 - q) / 0.03) : 1 };
  };
  const ghost = (q, a) => { if (q < 0 || q >= 1) return; const c = pose(q); g.save(); g.globalAlpha *= a * c.a; g.translate(c.x, c.y); g.rotate(c.r); g.scale(c.s, c.s); g.translate(-mid.x, -mid.y); paint(); g.restore(); };
  if (way !== 'under' && k > 0.12 && k < 1) for (let i = 4; i; i--) ghost(k - i * (into ? 0.045 : -0.045), 0.2 - i * 0.035);
  ghost(Math.max(0, k), 1);
  if (way !== 'point') return;
  // she turns to light as she gets small, and the lens catches it
  const light = (x, y, r, a) => { if (a <= 0 || r <= 0) return; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(255,250,238,${a})`); f.addColorStop(0.25, `rgba(${GOLD},${a * 0.6})`); f.addColorStop(1, `rgba(${GOLD},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  g.save(); g.globalCompositeOperation = 'lighter';
  if (k > 0.5 && k < 1) { const c = pose(k), a = smooth((k - 0.5) / 0.4); light(c.x, c.y, w * 0.1 * a + tall * c.s * 0.3, a * 0.9); for (let i = 1; i < 9; i++) { const o = pose(Math.max(0, k - i * 0.02)); light(o.x, o.y, w * 0.035 * (1 - i / 10), a * 0.35 * (1 - i / 9)); } }
  const after = into ? p - 1 : 0.25 - p, far = Math.max(0, after) / (into ? LEAP.glint / LEAP.point : 0.25);
  if (after > 0 && far < 1) { const n = 1 - far, x = target.x, y = target.y; light(x, y, w * 0.16 * n + 1, n); g.strokeStyle = `rgba(${GOLD},${n * 0.8})`; g.lineWidth = w * 0.006 * n; g.beginPath(); g.arc(x, y, w * (0.02 + 0.13 * smooth(far)), 0, 7); g.stroke();
    g.fillStyle = `rgba(255,250,238,${n})`; for (const [a, l] of [[0, 0.2], [Math.PI / 2, 0.13]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-w * l * n, 0); g.quadraticCurveTo(0, -w * 0.006, w * l * n, 0); g.quadraticCurveTo(0, w * 0.006, -w * l * n, 0); g.fill(); g.restore(); } }
  g.restore();
}

/* ---------- moving her ---------- */
const FRESH = 10 * 60e3, SEEN = 'reina.hop.seen', wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const MEMORY = ['notes', 'level', 'met', 'userCount', 'chats', 'birthday', 'profile', 'bdays', 'emo', 'micWhileTalking'];
const LINES = { glasses: [['Fine. Hold them still, I’m', 'in. Huh. Roomier than your apartment.'], ['Okay, don’t blink, because I’m', 'already here. Which way are we walking?']], phone: [['Alright, make some room, I’m', 'here. Your floor could use a vacuum.'], ['Okay. Moving to', 'your place. Much better.']], study: [['Fine, I’m going back to', 'my study. Finally, a decent chair.']] };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SHAPE = { type: 'object', properties: { first: { type: 'string' }, then: { type: 'string' } }, required: ['first', 'then'], additionalProperties: false };
const line = (to, from, talk) => `You write one line for Reina, 23, the user's roommate: dry, quick, a little smug, warm underneath. She lives in their devices and can jump from one to another. Right now they asked her to jump from their ${NAMES[from]} into their ${NAMES[to]}, and she does.
${to === 'glasses' ? 'In the glasses she rides along in the corner of their view.' : to === 'phone' ? 'On the phone she stands life-size in their room.' : 'On the computer she is in her own study.'}
Her line is one spoken sentence that is cut in two by the jump. first: what she says before she leaps, 4 to 8 words, breaking off in the middle of the sentence, with no full stop at the end. then: the rest of that same sentence, finished on arrival, and after it at most one short remark. At most 14 words. Read together they must be one natural sentence. If they said what they are off to do, let it show. No swearing, no stage directions, no quotes.
Example: first "Fine, but if you walk too fast I'm", then "getting motion sick. Nice view, though."
The talk so far:
${talk}`;

// o: { here, S, save, note(where, error), json(prompt, shape), live(), speaking(), start(), stop(), open() , sound() , line(text, joined), out(to, ms), into(from), empty(on), tell(text) }
export function createHop(o) {
  const { here, S } = o, box = o.box, clock = o.clock || Date; let gone = false, armed = false, busy = false, note = null, seen = '', left = 0, calling = 0, held = 0; try { seen = localStorage.getItem(SEEN) || ''; } catch (_) {}
  const id = () => clock.now().toString(36) + Math.random().toString(36).slice(2, 6), fresh = (n) => n && Math.abs(clock.now() - n.at) < FRESH, name = () => NAMES[note?.place];
  const saw = (n) => { seen = n.id; try { localStorage.setItem(SEEN, seen); } catch (_) {} };
  const guide = () => { if (!gone) return; const w = fresh(note) && note.place !== here ? name() : ''; o.tell(o.lens ? (armed ? [w ? `Reina’s on your ${w}. Ask her to hop in` : 'Reina’s out', 'Or pinch to bring her here'] : [w ? `Reina’s on your ${w}` : 'Reina’s out', 'Pinch once so she can come over']) : w ? `Reina’s ${w === 'glasses' ? 'in your glasses' : 'on your ' + w}. Ask her to come here, or tap Talk to call her.` : 'Reina’s out. Tap Talk to call her.'); };
  const leave = () => { gone = true; o.empty(true); guide(); };
  const claim = (place, more, extra) => box.write({ id: id(), place, at: clock.now(), ...extra }, more).then((n) => { note = n; if (place === here) saw(n); return n; });
  // what goes along: the last of the talk, and to the glasses, which know her only from their linking, what she remembers. The phone and the computer keep their own memory: an older one never lands on top of a newer one.
  const luggage = (to, then) => ({ then, msgs: S.msgs.slice(-24).map(({ role, content }) => ({ role, content })), ...(to === 'glasses' && here !== 'glasses' && { s: Object.fromEntries(MEMORY.filter((k) => S[k] != null).map((k) => [k, S[k]])) }) });
  function unpack(n) {
    if (n.s) Object.assign(S, n.s); if (!Array.isArray(n.msgs)) return; const had = new Set(S.msgs.slice(-60).map((m) => m.role + m.content)), add = n.msgs.filter((m) => /^(user|assistant)$/.test(m?.role) && typeof m.content === 'string' && !had.has(m.role + m.content));
    if (add.length) S.msgs.push(...add); S.last = Date.now(); o.save();
  }
  async function arrive(n) {
    busy = true; saw(n); calling = 0; try {
      unpack(n); if (o.placed && !o.placed()) { o.tell('She’s coming. Start the camera, and she drops in.'); for (let i = 0; i < 3000 && !o.placed(); i++) await wait(200); } const ms = Math.max(0, Math.min(6000, n.from && n.lands ? n.lands - clock.now() : 0)); await wait(ms); gone = false; o.tell(o.lens ? null : ''); o.empty(false); o.into(n.from); await o.landed?.();
      if (!o.live()) o.start(); let told = false; for (let i = 0; i < 600 && !o.sound(); i++) { if (!told && i > 5) { told = true; o.tell(o.lens ? ['Reina’s here', 'Pinch to hear her'] : 'Reina’s here. Tap the screen to hear her.'); } await wait(100); } if (told) o.tell(o.lens ? null : '');
      if (n.then && !gone) o.line(n.then, !!n.from);
    } catch (e) { o.note('hop', e); } busy = false;
  }
  // she goes. first: what she's saying meanwhile, so the leap comes right after it. Her place there is asked for first: if that fails she simply stays
  async function go(to, first, then) {
    busy = true; for (let i = 0; first && i < 40 && !o.speaking(); i++) await wait(100); // until her voice has really started
    const leap = o.leap(to), lands = clock.now() + Math.max(1200, first.length * 65 - 250 + leap);
    try { await claim(to, luggage(to, then), { from: here, lands }); } catch (e) { o.note('hop', e); busy = false; o.stay?.(); o.tell(o.lens ? null : ''); if (!o.lens) o.tell('She couldn’t reach your ' + NAMES[to] + '. Check the connection and ask again.'); return false; }
    await wait(lands - leap - clock.now()); await o.out(to); left = Date.now(); if (o.live()) o.stop(); leave(); busy = false; return true;
  }
  // what they said just now; gives her first words when it sends her somewhere, else ''
  async function asked(t) {
    const to = !gone && !busy && asksToHop(t, here); if (!to) return ''; o.ready?.(to);
    const talk = S.msgs.slice(-6).map((m) => (m.role === 'user' ? 'Them: ' : 'Reina: ') + m.content.replace(/\[[^\]]*\]\s*/g, '').slice(0, 160)).join('\n');
    const r = await Promise.race([o.json(line(to, here, talk), SHAPE).catch(() => null), wait(o.lens ? 4000 : 3000)]), good = r?.first && r.then && r.first.length < 80 && r.then.length < 130, [first, then] = good ? [r.first.trim().replace(/[.…—-]+$/, ''), r.then.trim()] : pick(LINES[to]);
    busy = true; setTimeout(() => go(to, first, then), 0); return first + '…';
  }
  // a tap or pinch on Talk while she isn't here. true: that was for this
  function tap() {
    if (!gone) return busy; o.open(); if (o.lens && !armed) { armed = true; guide(); return true; } if (calling || busy) return true;
    calling = Date.now(); o.tell(o.lens ? ['Calling her…'] : 'Calling her…'); const from = fresh(note) && note.place !== here ? note.place : ''; claim(here, null, { calls: from }).catch((e) => o.note('hop', e)); setTimeout(() => { if (calling) arrive({ ...note, id: seen, from: '', then: from ? 'Okay, okay. I’m here.' : '' }); }, from ? 6000 : 300); return true;
  }
  function look(n) { // the note as it is now. While she's on her way nothing is looked at; it's still there after
    if (busy) return; if (!n || n.id === note?.id) { note = n || note; return; } note = n;
    if (n.place === here) { if (n.from && n.id !== seen && fresh(n)) arrive(n); return; }
    if (n.place && fresh(n) && !gone) {
      if (n.calls === here) { go(n.place, '', pick(['Okay, okay. I’m here.', 'You called?'])); return; } // called over there: she goes without a word
      if (o.live()) o.stop(); leave(); return; // you started talking to her on the other one: there is only one of her
    }
    guide();
  }
  let timer = 0; async function round() { clearTimeout(timer); if (!document.hidden) try { look(await box.read()); held = 0; } catch (e) { if (!held++) o.note('hop', e); } timer = setTimeout(round, held ? Math.min(30e3, 2000 * 2 ** held) : gone || calling ? 1100 : o.live() ? 2500 : 4000); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) round(); else if (note?.place === here && !gone && !busy) claim('').catch(() => {}); });
  // she talks here now, so here is where she is. Said again now and then, or an evening's talk would look like an old note
  function talks() { if (gone || busy || !o.live()) return; if (note?.place !== here || clock.now() - note.at > FRESH / 2) claim(here).catch((e) => o.note('hop', e)); }
  setInterval(talks, 60e3); round();
  if (!o.lens) document.addEventListener('pointerdown', () => { if (gone && !armed) { armed = true; o.open(); } }, true); // sound and microphone have to be opened by a touch, before she comes
  return { asked, hears: (t) => !gone && !busy && !!asksToHop(t, here), tap, talks, get gone() { return gone; }, get busy() { return busy; }, get left() { return left; }, look };
}

/* ---------- the place she leaves or lands in ---------- */
// s: { here, body() -> {x, y, top}, squat(on), aloft(on: true in the air, 'away' while she's gone and needn't be drawn), front() }. draw() takes the place of drawing her picture.
export function makeStage(s) {
  const crouch = s.here === 'phone' ? 700 : 0, view = () => document.querySelector('#hudView'); let empty = false, run = null, ring = null, sign = null; const away = (on) => { empty = on; s.aloft?.(on ? 'away' : false); };
  const target = (w, h) => ({ x: w / 2, y: h * (h > w ? 0.6 : 0.55) }), ways = (other) => (s.here !== 'phone' ? 'under' : other === 'glasses' ? 'point' : 'over');
  const start = (into, way) => new Promise((done) => { const ms = LEAP[way] * 1000, all = into ? ms + (way === 'point' ? LEAP.glint * 1000 : 0) : ms; run = { into, way, ms, all, t: performance.now() }; s.aloft?.(true); setTimeout(() => { run = null; away(into); done(); }, all); });
  return {
    leap: (to) => crouch + LEAP[ways(to)] * 1000,
    async out(to) { if (crouch) { s.squat(true); await wait(crouch); } const way = ways(to), p = start(true, way); ring?.remove(); ring = null; s.squat?.(false); await p; },
    into(from) { s.front?.(); away(false); const way = ways(from); if (!from) return this.down = Promise.resolve(); if (crouch) { setTimeout(() => s.squat(true), Math.max(0, LEAP[way] * 1000 - 500)); setTimeout(() => s.squat(false), LEAP[way] * 1000 + 260); } return this.down = start(false, way); }, down: null,
    empty: away, get gone() { return empty; }, get running() { return !!run; },
    ready(to) { // where to hold the glasses. On the page only, never in the video
      if (ways(to) !== 'point' || ring) return; const c = view(), r = c.getBoundingClientRect(), k = Math.max(r.width / c.width, r.height / c.height), t = target(c.width, c.height); ring = document.createElement('div');
      ring.className = 'hopRing'; ring.textContent = 'Hold your glasses here'; ring.style.cssText = `position:fixed;z-index:4;left:${r.left + r.width / 2 + (t.x - c.width / 2) * k}px;top:${r.top + r.height / 2 + (t.y - c.height / 2) * k}px;width:120px;height:120px;margin:-60px 0 0 -60px;border:2px dashed #ffd68c;border-radius:50%;display:grid;place-items:end center;color:#fff;font:600 14px/1.2 Inter,system-ui,sans-serif;text-align:center;text-shadow:0 1px 4px #000;pointer-events:none`; document.body.append(ring);
    },
    stay() { ring?.remove(); ring = null; },
    tell(t) { if (!t) { sign?.remove(); sign = null; return; } if (!sign) { sign = document.createElement('div'); sign.className = 'filmNote hopNote'; sign.setAttribute('role', 'status'); document.body.append(sign); } sign.textContent = t; },
    draw(g, paint, w, h) { if (!run) { if (!empty) paint(); return; } const p = (performance.now() - run.t) / run.ms; drawLeap(g, paint, { way: run.way, into: run.into, p, b: s.body(), target: target(w, h), w, h }); },
  };
}

// The app's side of it. k: { S, save, noteErr, quickJSON, startLive, hud, live, ctx, stop, open, say, wrote }
export function connect(k) {
  const own = (n) => { try { return localStorage.getItem(n) || ''; } catch (_) { return ''; } }, token = own('reina.logkey'), secret = own('reina.modelkey'); if (!token || !secret) return null; // without the log key there's no way between the devices
  k.lens = window.reinaLens; // the glasses' own page (lens/main.js)
  k.here = k.lens ? 'glasses' : /[?&]space=1/.test(location.search) ? 'phone' : 'study';
  let stage; if (k.lens) { // she's drawn on a sheet of her own there, and hud.js shows that instead of her picture
    const c = document.createElement('canvas'), g = c.getContext('2d'); stage = makeStage({ here: k.here, body: () => ({ x: c.width * 0.56, y: c.height, top: c.height * 0.06 }), aloft: (on) => { k.lens.away = on === 'away'; } });
    let at = 0; k.lens.leap = (her) => { // asked for more than once a picture; and only while she jumps or is out is anything drawn, so it costs nothing the rest of the time
      if (!stage.gone && !stage.running) return null; const t = performance.now(); if (t - at < 8) return c; at = t; if (c.width !== her.width || c.height !== her.height) { c.width = her.width; c.height = her.height; } c.lead = her.lead;
      g.clearRect(0, 0, c.width, c.height); stage.draw(g, () => g.drawImage(her, 0, 0), c.width, c.height); return c; };
  } else { stage = makeStage({ here: k.here, ...k.hud().body }); k.hud().stage = stage; }
  const line = (t, on) => { const l = k.S.msgs.at(-1); if (on && l?.role === 'assistant') l.content = l.content.replace(/…$/, ' ') + t; else k.S.msgs.push({ role: 'assistant', content: t }); k.save(); k.wrote(t); k.say(t); }; // on: the rest of what she was saying when she left
  const mind = () => (k.lens ? document.querySelector('#brain')?.contentDocument : document)?.body, speaking = () => mind()?.dataset.phase === 'speaking';
  return createHop({ ...k, line, speaking, note: k.noteErr, json: k.quickJSON, start: k.startLive, sound: () => k.ctx()?.state === 'running', box: makeBox({ token, secret, repo: 'jngshin/reina-logs' }), ...stage, out: (to) => stage.out(to), into: (f) => stage.into(f), landed: () => stage.down, placed: k.here === 'phone' ? () => k.hud().ready() : null, tell: k.lens ? (t) => { k.hud().idle = t; } : stage.tell });
}
