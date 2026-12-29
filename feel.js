// What Reina feels in your real room (?space=1): the light going out or coming on, sun in her eyes, and a phone pushed into her
// face. No 3D in here. makeDusk() reads the light from the camera's small picture, makeFeel() says what her face and back do
// about it, and avatar.js puts that on her body on top of whatever else she's doing.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);

/* ---------- the lights ----------
   A camera turns itself up in the dark, so a lamp going out shows as a sudden drop that is partly made up for within a second.
   Turning toward a dark corner looks the same in the picture, so only two looks the same way are compared, and a second look
   a moment later has to agree: a hand passing the lens is gone by then. */
const DROP = 0.42, STILL = 0.62, RISE = 2, SAME = Math.cos(9 * Math.PI / 180); // SAME: about 18 degrees of turning
export function makeDusk() {
  let was = null, off = null, maybe = null, outs = 0, ons = 0, dim = 1, jump = false;
  const alike = (a, b) => Math.abs(a.q.x * b.q.x + a.q.y * b.q.y + a.q.z * b.q.z + a.q.w * b.q.w) > SAME && Math.hypot(a.x - b.x, a.z - b.z) < 0.4;
  // px: the small picture, four numbers a dot. q: which way the phone looks, at: where it is
  function see(t, px, q, at) {
    const l = []; let sum = 0; for (let i = 0; i < px.length; i += 4) { const v = 0.21 * LINEAR[px[i]] + 0.72 * LINEAR[px[i + 1]] + 0.07 * LINEAR[px[i + 2]]; l.push(v); sum += v; } l.sort((a, b) => a - b);
    const now = { t, all: sum / l.length + 0.0004, top: l[Math.floor(l.length * 0.9)] + 0.0004, q: { x: q.x, y: q.y, z: q.z, w: q.w }, x: at.x, z: at.z };
    const fell = (a, k) => now.all < a.all * k && now.top < a.top * (k + 0.1);
    if (off) { // dark. Until it's as bright again as it was, or you look at something else that is
      const back = alike(off.before, now) ? now.all > off.before.all * 0.6 || now.all > off.low * RISE && now.all > 0.02 : now.all > 0.07;
      if (!back) { off.low += (now.all - off.low) * 0.3; if (t - off.t > 6) off.low = Math.min(off.low, now.all); maybe = null; dim = clamp(Math.sqrt(now.all / off.before.all), 0.34, 1); }
      else if (!maybe) { maybe = now; jump = alike(was, now) && now.all > was.all * 1.8 && t - off.t > 1.2; } else { if (jump) ons++; off = maybe = null; dim = 1; } // jump: a lamp came on, and not the camera finding its way in the dark
    } else if (maybe) { if (alike(maybe, now) && fell(maybe, STILL)) { outs++; off = { t, before: maybe, low: now.all }; dim = clamp(Math.sqrt(now.all / maybe.all), 0.34, 1); } maybe = null; }
    else if (was && t - was.t < 1.6 && was.all > 0.012 && alike(was, now) && fell(was, DROP)) { maybe = was; return; }
    was = now;
  }
  return { see, reset() { was = off = maybe = null; dim = 1; }, get unsure() { return !!maybe; }, get dark() { return !!off; }, get dim() { return dim; }, get outs() { return outs; }, get ons() { return ons; } };
}

/* ---------- what she does about it ----------
   Steps as in reactions.js: [second, amount], running smoothly into each other. */
const at = (steps, t) => { if (t <= steps[0][0]) return steps[0][1]; for (let i = 1; i < steps.length; i++) if (t < steps[i][0]) { const [a, u] = steps[i - 1], [b, v] = steps[i]; return u + (v - u) * smooth(a, b, t); } return steps[steps.length - 1][1]; };
const OUT = { // she stops, looks up at where the lamp was, then at you
  len: 4.2, say: 1.55, cover: [[0, 0], [0.12, 1], [3.5, 1], [4.2, 0]], wide: [[0, 0], [0.15, 0.7], [0.9, 0.5], [1.25, 0]], up: [[0, 0], [0.15, 0.7], [1, 0.45], [1.4, 0]], pitch: [[0, 0], [0.3, 0], [0.65, -13], [1.05, -12], [1.45, 2], [3.4, 2], [4.2, 0]],
  tilt: [[0, 0], [1.1, 0], [1.6, 5], [3.4, 4.5], [4.2, 0]], shut: [[0, 0], [1, 0], [1.15, 1], [1.3, 0.34], [3.5, 0.32], [4.2, 0]], stern: [[0, 0], [1.1, 0], [1.5, 0.75], [3.5, 0.7], [4.2, 0]], look: [[0.3, [4, 5]], [1.1, [0, 0]], [3.9, null]],
};
const ON = { len: 1.7, cover: [[0, 0], [0.1, 1], [1.2, 1], [1.7, 0]], shut: [[0, 0], [0.1, 1], [0.3, 0.9], [0.55, 0.55], [1.1, 0.4], [1.7, 0]], stern: [[0, 0], [0.1, 0.9], [1.1, 0.5], [1.7, 0]], pitch: [[0, 0], [0.18, 5], [0.7, 3], [1.7, 0]], turn: [[0, 0], [0.2, 5], [0.8, 3], [1.7, 0]], look: [[0, [0, 0]], [1.4, null]] }; // too bright all of a sudden
export const NEAR = { from: 0.52, full: 0.27, lean: 18 }; // metres from the phone to her face: where it starts to be too close, and where she can't lean any further (degrees)

export function makeFeel(rnd = Math.random) {
  let act = null, t = 0, clock = 0, outs = 0, ons = 0, close = 0, speed = 0, since = 0, side = 1, squint = 0, used = 0, told = false; const log = [];
  /* c: {d: metres from the phone to her face, or null when that doesn't count, sun: 0 to 1 how much of it is in her eyes, outs and ons: from makeDusk,
     busy: she's in the middle of a reaction, calm: a serious moment, sit: she sits, say(): says something about the lights} */
  function update(dt, c) {
    clock += dt; const o = { cover: 0, wide: 0, up: 0, stern: 0, shut: 0, pitch: 0, turn: 0, tilt: 0, lean: 0, small: 0, gaze: null };
    if (c.outs !== outs) { outs = c.outs; if (!c.busy && !c.calm) { act = OUT; t = 0; told = false; log.push('out'); } }
    if (c.ons !== ons) { ons = c.ons; act = ON; t = 0; log.push('on'); }
    if (act) { t += dt; if (act.say && t >= act.say && !told) { told = true; c.say?.(); } if (t >= act.len) act = null; else { for (const k in act) if (k in o) o[k] = at(act[k], t); for (const [s, v] of act.look) if (t >= s) o.gaze = v; } }
    // too close: she goes back quickly, with a little give, and comes forward again slowly once there's room
    const goal = c.d === null ? 0 : smooth(NEAR.from, NEAR.full, c.d), h = Math.min(dt, 0.05), k = goal > close ? 70 : 16; speed += ((goal - close) * k - speed * 2 * Math.sqrt(k) * 0.8) * h; close = clamp(close + speed * h, 0, 1.08); if (close === 0) speed = Math.max(0, speed);
    if (close < 0.12) { if (since > 0) since = 0; side = c.side || side; } else { if (!since) log.push('close'); since += dt; }
    if (close > 0.002) { const p = close, startled = p * at([[0, 0], [0.08, 1], [0.35, 0.8], [0.7, 0]], since), look = p * at([[0, 0], [0.4, 0], [0.8, 1]], since) * (c.calm ? 0.3 : 1); // first a start, then the look
      o.lean = NEAR.lean * p * (c.sit ? 0.55 : 1); o.turn += side * 7 * look; o.tilt -= side * 3 * look; o.cover = Math.max(o.cover, Math.min(1, startled + look)); o.wide = Math.max(o.wide, 0.8 * startled); o.up = Math.max(o.up, 0.7 * startled); o.stern = Math.max(o.stern, 0.85 * look); o.shut = Math.max(o.shut, 0.36 * look); o.small = 0.6 * p; if (p > 0.3) o.gaze ||= [0, 0]; }
    // sun in her eyes: tight at first, then she gets used to it
    if (c.sun > 0.3) used = Math.min(1, used + dt / 5); else used = Math.max(0, used - dt / 8);
    const want = c.sun * (1 - 0.25 * used); squint += (want - squint) * (1 - Math.exp(-dt / (want > squint ? 0.18 : 0.6))); if (squint > 0.02) { o.shut = Math.max(o.shut, 0.5 * squint); o.stern = Math.max(o.stern, 0.9 * squint); o.pitch += 4 * squint; o.turn += side * 5 * squint; o.small = Math.max(o.small, 0.8 * squint); }
    o.squint = squint; return o;
  }
  return { update, log, get close() { return close; }, get lights() { return act === OUT; } };
}
