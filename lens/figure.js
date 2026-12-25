// Reina drawn from small pictures instead of her 3D model, for smart glasses. tools/glasses/render.mjs films the pictures from
// the real model. Nothing in here knows about web pages or glasses: it draws her into a canvas of `size` x `size` pixels.
//
//   idle-0..3   one breath-and-sway loop, 8 seconds, 8 pictures a second, faded into each other
//   eyes        her eyes and brows, one row for each mood: at you, half shut, shut, left, right, up, down
//   mouths      her mouth, one row for each mood: shut and eight shapes
//   act-*       her reactions, played through once
//
// Eyes and mouth are laid over the loop. Three points on her face (`at`) are known for every picture, so they follow her head.
import { makeEyes } from '../eyes.js?v=20261225201036';
import { makeReactions, LIBRARY } from '../reactions.js?v=20261225201036';

const LOOK_AT = { you: [0, 0], left: [-9, 0], right: [9, 0], up: [5, 9], down: [-2, -9] }; // degrees, as in render.mjs
const rand = (a, b) => a + Math.random() * (b - a), ease = (from, to, tau, dt) => from + (to - from) * (1 - Math.exp(-dt / tau));
const bump = (x) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI) ** 2), mix = (a, b, f) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * f, p[1] + (b[i][1] - p[1]) * f]);

// The transform that carries the three points `a` onto the three points `b`.
export function carry(a, b) {
  const [x0, y0] = a[0], ux = a[1][0] - x0, uy = a[1][1] - y0, vx = a[2][0] - x0, vy = a[2][1] - y0, d = ux * vy - vx * uy;
  const Ux = b[1][0] - b[0][0], Uy = b[1][1] - b[0][1], Vx = b[2][0] - b[0][0], Vy = b[2][1] - b[0][1];
  const A = (Ux * vy - Vx * uy) / d, C = (Vx * ux - Ux * vx) / d, B = (Uy * vy - Vy * uy) / d, D = (Vy * ux - Uy * vx) / d;
  return [A, B, C, D, b[0][0] - A * x0 - C * y0, b[0][1] - B * x0 - D * y0];
}

// base: address of the picture folder. voice(): what she is saying now (window.reinaVoice in index.html), or null.
// scene(): {phase, you, youMs, quietMs, calm}. fetchPicture can be replaced where there is no fetch.
export function makeFigure({ base, version = '', voice = () => null, scene = () => ({}), fetchPicture }) {
  const get = fetchPicture || (async (name) => { const r = await fetch(`${base}${name}.webp?v=${version}`); if (!r.ok) throw new Error(name + ' ' + r.status); return createImageBitmap(await r.blob()); });
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { alpha: false });
  let info = null, S = 264, first = null, eyePics = null, mouthPics = null, keyMouth = [];
  const idle = [], acts = {};

  /* ---------- loading: a still picture and her face first, then the loop, then the reactions ---------- */
  async function load(figure) {
    info = figure; S = info.size; canvas.width = canvas.height = S;
    keyMouth = Object.values(info.face.mouths);
    [first, eyePics, mouthPics] = await Promise.all([get('first'), get('eyes').then((p) => soften(p, info.face.eyes, 9)), get('mouths').then((p) => soften(p, info.face.mouth, 7))]);
    api.ready = true; paint();
  }
  // Each later piece is tried three times: on a weak connection she simply moves a little less.
  const again = async (name) => { for (let i = 0; ; i++) try { return await get(name); } catch (e) { if (i > 1) return null; await new Promise((r) => setTimeout(r, 2000 * (i + 1))); } };
  async function loadIdle() { for (const [i, n] of info.idle.sheets.entries()) idle[i] = await again(n); api.moving = idle.every(Boolean); }
  async function loadActs() { for (const n in info.acts) acts[n] = await again('act-' + n); }
  // Fades the edges of every small picture in a sheet, so that it melts into the one below.
  function soften(sheet, [, , w, h], edge) {
    const c = document.createElement('canvas'); c.width = sheet.width; c.height = sheet.height; const x = c.getContext('2d'), one = document.createElement('canvas'); one.width = w; one.height = h; const o = one.getContext('2d');
    const px = o.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = Math.min(i, j, w - 1 - i, h - 1 - j) / edge, a = Math.min(1, d); px.data[(j * w + i) * 4 + 3] = 255 * a * a * (3 - 2 * a); }
    for (let j = 0; j < sheet.height; j += h) for (let i = 0; i < sheet.width; i += w) { o.globalCompositeOperation = 'copy'; o.putImageData(px, 0, 0); o.globalCompositeOperation = 'source-in'; o.drawImage(sheet, i, j, w, h, 0, 0, w, h); x.drawImage(one, i, j); }
    sheet.close?.(); return c;
  }

  /* ---------- what she does ---------- */
  const eyes = makeEyes(), reactions = makeReactions();
  let mood = 'neutral', shown = 'neutral', moodAge = 99, hush = 9, talks = false, sinceTalk = 99;
  let clock = 0, blinkT = -1, nextBlink = 2, look = 'you', lastLook = 'you', lookMix = 1, seen = 0, act = null;
  let mouth = 0, lastMouth = 0, mouthMix = 1, open = 0, peak = 0.08, fast = 0, slow = 0, beatT = 9, beatSize = 0, sinceBeat = 9, nodT = 9, nodSize = 0, lastNod = 9, nodded = false, sway = 0, nod = 0;
  const moves = [];

  function play(name, take = 0) { if (!info?.acts[name] || !acts[name]) return false; act = { name, t: 0, fps: info.acts[name].fps, n: info.acts[name].at.length }; moves.push({ name, take: info.acts[name].take ?? take, at: Date.now() }); if (moves.length > 8) moves.shift(); return true; }
  function nearestMouth(m, level) { // the picture closest to the shape her mouth should have now
    if (!m) { if (level < 0.012) return 0; const k = Math.min(1, level / (peak * 0.6)); return k > 0.7 ? 3 : k > 0.3 ? 5 : 1; } // no letter timings: by loudness
    if (m.shut || open < 0.15) return 0;
    let best = 0, near = Infinity;
    keyMouth.forEach((k, i) => { let d = 0; for (const n of ['aa', 'ih', 'ou', 'ee', 'ro', 'jaw', 'tg']) d += (((m[n] || 0) + (n === 'ro' ? m.oh || 0 : 0)) * open - (k[n] || 0)) ** 2 * (n === 'tg' ? 0.4 : 1); if (d < near) { near = d; best = i; } });
    return best;
  }
  function update(dt) {
    if (!api.ready) return; clock += dt; const v = voice(), s = scene(), level = v?.level || 0;
    // her mood shows while she talks and just after a reply arrives; waiting, she wears her resting face (as in avatar.js)
    moodAge += dt; hush = v && level > 0.006 ? 0 : hush + dt; talks = !!v && hush < 2.5; sinceTalk = talks ? 0 : sinceTalk + dt;
    if (talks) shown = mood === 'thinking' ? 'neutral' : mood; else if (mood === 'thinking') shown = s.phase === 'thinking' ? 'thinking' : 'neutral'; else if (sinceTalk >= 0.5) shown = moodAge < 2.5 && sinceTalk > moodAge ? mood : 'neutral';
    // reactions: reactions.js decides when, the filmed one plays
    reactions.update(dt, { on: talks, words: v?.next || null, thinking: s.phase === 'thinking', stop: s.you, calm: s.calm });
    while (seen < reactions.log.length) play(reactions.log[seen++][1]);
    if (act && ((act.t += dt) * act.fps >= act.n - 1 || (s.you && act.t > 0.4))) act = null;
    // eyes
    const e = eyes.update(dt, { talking: talks, listening: s.you, thinking: shown === 'thinking', mood: shown, ending: talks ? v.left ?? null : null, aim: null });
    let to = 'you', d = 5.5 ** 2; for (const k in LOOK_AT) if (k !== 'you') { const q = (e.goalX - LOOK_AT[k][0]) ** 2 + (e.goalY - LOOK_AT[k][1]) ** 2; if (q < d || (Math.hypot(e.goalX, e.goalY) > 6 && q < 400 && to === 'you')) { d = q; to = k; } }
    if (to !== look) { lastLook = look; look = to; lookMix = 0; } lookMix = Math.min(1, lookMix + dt / 0.05);
    nextBlink -= dt; if ((e.blink || nextBlink <= 0) && blinkT < 0) { blinkT = 0; nextBlink = talks ? rand(1.4, 3.6) : rand(2, 5.4); } if (blinkT >= 0 && (blinkT += dt) > 0.29) blinkT = -1;
    // mouth
    peak = Math.max(level, 0.05, peak * Math.exp(-dt / 4)); open = ease(open, talks ? Math.min(1, level / (peak * 0.12)) : 0, level > open * peak ? 0.02 : 0.06, dt);
    const m = talks ? nearestMouth(v.mouth, level) : 0; if (m !== mouth) { lastMouth = mouth; mouth = m; mouthMix = 0; } mouthMix = Math.min(1, mouthMix + dt / 0.055);
    // small nods: on stressed words while she talks, at your pauses while she listens
    fast = ease(fast, level, 0.05, dt); slow = ease(slow, level, 0.6, dt); sinceBeat += dt; beatT += dt; nodT += dt; lastNod += dt;
    if (talks && sinceBeat > 0.55 && fast > 0.02 && fast > slow * 1.2 && (v.speech ? v.speech.strong : true)) { sinceBeat = rand(-0.5, 0.1); beatT = 0; beatSize = rand(1, 2.4); }
    if (!s.you || s.quietMs < 60) nodded = false;
    if (s.you && !nodded && s.quietMs >= 260 && s.youMs > 900 && lastNod > 2.2) { nodded = true; if (Math.random() < 0.75) { nodT = lastNod = 0; nodSize = rand(2, 3.4); } }
    nod = bump(beatT / 0.42) * beatSize + bump(nodT / 0.55) * nodSize;
    sway = 0.008 * (Math.sin(clock * 0.23) + 0.6 * Math.sin(clock * 0.37 + 1)); // slow, and never in step with the loop, so the loop doesn't show
    paint();
  }

  /* ---------- drawing ---------- */
  const work = document.createElement('canvas'), w = work.getContext('2d', { alpha: false });
  const cell = (sheet, i, cols, alpha) => { w.globalAlpha = alpha; w.drawImage(sheet, (i % cols) * S, Math.floor(i / cols) * S, S, S, 0, 0, S, S); w.globalAlpha = 1; };
  function patch(sheet, [x, y, pw, ph], row, col, alpha) { w.globalAlpha = alpha; w.drawImage(sheet, col * pw, row * ph, pw, ph, x, y, pw, ph); w.globalAlpha = 1; }
  function paint() {
    if (work.width !== S) work.width = work.height = S;
    const F = info.face, whole = api.moving, per = 16, n = info.idle.at.length, p = whole ? (clock * info.idle.fps) % n : 0, i = Math.floor(p), j = (i + 1) % n, f = p - i;
    let at = whole ? mix(info.idle.at[i], info.idle.at[j], f) : info.idle.at[0], acting = 0;
    w.setTransform(1, 0, 0, 1, 0, 0); w.globalAlpha = 1;
    if (whole) { cell(idle[Math.floor(i / per)], i % per, 4, 1); if (f > 0.02) cell(idle[Math.floor(j / per)], j % per, 4, f); } else w.drawImage(first, 0, 0);
    if (act) { // in over a tenth of a second, out over a quarter
      const q = act.t * act.fps, a = Math.min(act.n - 1, Math.floor(q)), b = Math.min(act.n - 1, a + 1), P = info.acts[act.name].at; acting = Math.min(1, act.t / 0.12, (act.n / act.fps - act.t) / 0.25);
      cell(acts[act.name], a, 6, acting); if (b > a && q - a > 0.02) cell(acts[act.name], b, 6, acting * (q - a)); at = mix(at, mix(P[a], P[b], q - a), acting);
    }
    w.setTransform(...carry(F.at, at));
    const row = F.moods.indexOf(shown), plain = shown === 'neutral', C = F.looks, on = 1 - acting;
    // a reaction brings its own eyes; its mouth gives way only while there are words
    if (on > 0.02) {
      const lid = blinkT < 0 ? '' : blinkT < 0.05 ? 'half' : blinkT < 0.14 ? 'shut' : blinkT < 0.22 ? 'half' : '';
      if (lid) patch(eyePics, F.eyes, row, C.indexOf(lid), on);
      else if (!plain || look !== 'you' || lookMix < 1) { if (lookMix < 1) patch(eyePics, F.eyes, row, C.indexOf(lastLook), on); patch(eyePics, F.eyes, row, C.indexOf(look), on * lookMix); }
    }
    const mr = shown === 'thinking' ? 0 : row, speaking = talks && (mouth || lastMouth || hush < 0.3);
    if (speaking || (!plain && on > 0.02)) { const a = speaking ? 1 : on; if (mouthMix < 1) patch(mouthPics, F.mouth, mr, lastMouth, a); patch(mouthPics, F.mouth, mr, mouth, a * mouthMix); }
    // a nod: her head dips, her neck gives way
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.translate(S / 2, S); g.rotate(sway); g.translate(-S / 2, -S); g.imageSmoothingQuality = 'medium';
    const chin = Math.round(at[2][1] + S * 0.065), neck = Math.round(S * 0.24), dip = nod * S / 264;
    if (dip < 0.1) g.drawImage(work, 0, 0);
    else { g.drawImage(work, 0, chin, S, S - chin, 0, chin, S, S - chin); g.drawImage(work, 0, chin, S, neck, 0, chin + dip, S, neck - dip); g.drawImage(work, 0, 0, S, chin, 0, dip, S, chin + 0.5); }
  }

  const api = {
    canvas, ready: false, moving: false, load, loadIdle, loadActs, update, get busy() { return talks || !!act || blinkT >= 0 || nodT < 0.6 || lookMix < 1; },
    // the same calls index.html makes on the 3D figure (avatar.js), so her brain doesn't know the difference
    avatar: {
      setMood(m) { m = info?.face.moods.includes(m) ? m : 'neutral'; if (m !== mood) { mood = m; moodAge = clock < 1 ? 99 : 0; } },
      react(name, after) { if (LIBRARY[name]) reactions.mark(name, after); }, dropReactions() { reactions.clear(); }, perform: (name, take) => play(name, take), get moves() { return moves.slice(); },
      setIntensity() {}, setLight() {}, setClipZoom() {}, snapshot: () => null, height: () => 0, stats: () => 'light figure', glasses: () => false,
    },
  };
  return api;
}
