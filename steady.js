// Four small tools for the room page (space.js). No 3D library in here, so tests/steady.mjs can run them on their own.
//   makeSteady  takes the shake of a hand out of the picture. A phone's own camera app does this, a web page's camera doesn't.
//               The room and Reina are moved as one, so she never slides on the floor.
//   makeRuler   finds out how big the room really is. The tracking knows the phone's path only up to a scale; the motion sensor
//               feels the same path in metres. Their ratio is the scale, so nobody has to say how high the phone is held.
//   makeGround  finds the floor in the points the tracking has mapped. It starts out as a guess, and after a fast turn the
//               tracking can be a metre off; without this she sinks in, looks too tall, or floats.
//   makeTrust   notices when the tracking has lost its way. Turn fast, or fill the picture with a plain wall, and it stops
//               following: the room it reports stands still while you turn, and she's gone from where you left her.
const turn = (q, v) => { // v turned by the quaternion q
  const { x, y, z, w } = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
};
const just = (q) => ({ x: q.x, y: q.y, z: q.z, w: q.w }); // three.js keeps these behind getters, which {...q} would miss
const back = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const toward = (a, b, k) => { // from a a part k of the way to b
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, q = { x: a.x + (s * b.x - a.x) * k, y: a.y + (s * b.y - a.y) * k, z: a.z + (s * b.z - a.z) * k, w: a.w + (s * b.w - a.w) * k }, l = Math.hypot(q.x, q.y, q.z, q.w);
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
};

const ZOOM = 1.1, CALM = 0.4, TILT = 0.8 * Math.PI / 180; // how far the picture is blown up to leave room at the edges, seconds it takes to follow, most it is turned

export function makeSteady(W, H) {
  let q = null, p = null; const still = { x: 0, y: 0, roll: 0, zoom: ZOOM }, edgeX = W * (ZOOM - 1) / 2 - H / 2 * Math.sin(TILT) - 1, edgeY = H * (ZOOM - 1) / 2 - W / 2 * Math.sin(TILT) - 1;
  // where the picture has to go so that it looks as if a calmer hand held the phone
  function at(pos, rot, fx, fy, far) {
    const d = turn(rot, [0, 0, -far]), c = turn(back(q), [pos[0] - p[0] + d[0], pos[1] - p[1] + d[1], pos[2] - p[2] + d[2]]), u = turn(back(q), turn(rot, [0, 1, 0])), z = Math.max(0.1, -c[2]);
    return { x: fx * c[0] / z, y: -fy * c[1] / z, roll: Math.atan2(u[0], u[1]), zoom: ZOOM };
  }
  return {
    // pos, rot: where the camera is. fx, fy: its focal length in pixels. far: how far off the thing is that should hold still
    step(dt, pos, rot, fx, fy, far) {
      if (!q) { q = just(rot); p = [...pos]; return still; }
      let o = at(pos, rot, fx, fy, far); const push = Math.max(Math.abs(o.x) / edgeX, Math.abs(o.y) / edgeY);
      if (push > 6) { q = just(rot); p = [...pos]; return still; } // the tracking found its place anew
      // a real pan is followed at once, a tremble hardly at all
      const k = 1 - Math.exp(-dt / CALM * (1 + 5 * push * push)); q = toward(q, rot, k); p = p.map((v, i) => v + (pos[i] - v) * k); o = at(pos, rot, fx, fy, far);
      for (let i = 0; i < 12 && (Math.abs(o.x) > edgeX || Math.abs(o.y) > edgeY); i++) { q = toward(q, rot, 0.3); p = p.map((v, j) => v + (pos[j] - v) * 0.3); o = at(pos, rot, fx, fy, far); } // never past the edge of the picture
      const cut = (v, m) => Math.max(-m, Math.min(m, v)); return { x: cut(o.x, edgeX), y: cut(o.y, edgeY), roll: cut(o.roll, TILT), zoom: ZOOM };
    },
    reset() { q = p = null; },
  };
}

const SPAN = 6, SOFT = 0.08, STEP = 0.05; // seconds looked at, seconds both paths are smoothed over, seconds between the moments compared

// How alike the two paths have to be. Outdoors, walking, they agreed to 0.98 and the size came out right. Indoors on Dec 27 the
// ruler was believed twice at 0.91 at best, and both times it made her too big: 5'4" became 6'3".
const SURE = 0.95;

export function makeRuler() {
  let felt = [], path = [], next = 0, found = [], last = null;
  const near = (list, t) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].t < t) a = m + 1; else b = m; } return a; };
  // both paths as accelerations, smoothed alike
  function seen(t) {
    let i = near(path, t - 4 * SOFT); const to = Math.min(path.length - 1, near(path, t + 4 * SOFT)), s = [0, 0, 0], m = [0, 0, 0]; let w0 = 0, w2 = 0; const part = [];
    for (i = Math.max(1, i); i < to; i++) { const u = (path[i].t - t) / SOFT, w = Math.exp(-u * u / 2) * (path[i + 1].t - path[i - 1].t) / 2; part.push([path[i].p, w, w * (u * u - 1)]); w0 += w; w2 += w * (u * u - 1); }
    if (part.length < 8) return null;
    for (const [p, w] of part) for (let c = 0; c < 3; c++) m[c] += p[c] * w / w0;
    for (const [p, w, d] of part) for (let c = 0; c < 3; c++) s[c] += (p[c] - m[c]) * (d - w * w2 / w0) / w0 / SOFT / SOFT;
    return s;
  }
  function sensed(t) { let w0 = 0; const s = [0, 0, 0]; for (let i = near(felt, t - 3 * SOFT); i < felt.length && felt[i].t < t + 3 * SOFT; i++) { const u = (felt[i].t - t) / SOFT, w = Math.exp(-u * u / 2); w0 += w; for (let c = 0; c < 3; c++) s[c] += felt[i].a[c] * w; } return w0 > 2 ? s.map((v) => v / w0) : null; }
  const plain = (rows) => { const m = [0, 0, 0]; for (const r of rows) for (let c = 0; c < 3; c++) m[c] += r[c] / rows.length; return rows.map((r) => r.map((v, c) => v - m[c])); };
  const dot = (a, b) => a.reduce((s, r, i) => s + r[0] * b[i][0] + r[1] * b[i][1] + r[2] * b[i][2], 0);
  function measure() {
    const end = Math.min(path.at(-1).t, felt.at(-1).t) - 0.45, from = Math.max(path[0].t, felt[0].t) + 0.45; if (end - from < 3) return null;
    const P = [], T = []; for (let t = from; t < end; t += STEP) { const s = seen(t); if (s) { P.push(s); T.push(t); } } if (P.length < 50) return null;
    const flat = plain(P), tall = flat.map((r) => [0, r[1], 0]); let best = null;
    for (let lag = -0.04; lag <= 0.201; lag += 0.02) { // the camera's picture comes a little later than the sensor's news
      const S = T.map((t) => sensed(t - lag)); if (S.some((s) => !s)) continue;
      const all = plain(S); // up and down alone as well: that's what a step does, and what the tracking is surest of
      for (const [a, b] of [[flat, all], [tall, all.map((r) => [0, r[1], 0])]]) {
        const aa = dot(a, a), bb = dot(b, b), match = Math.abs(dot(a, b)) / Math.sqrt(aa * bb || 1), force = Math.sqrt(bb / b.length); // iPhones count the other way round, hence no sign
        if (!best || match > best.match) best = { match, scale: Math.sqrt(bb / aa), force, lag };
      }
    }
    return best;
  }
  return {
    feel(t, a, rot) { if (!rot || a.some((v) => typeof v !== 'number' || !isFinite(v))) return; if (felt.length && t <= felt.at(-1).t) return; felt.push({ t, a: turn(rot, a) }); while (felt[0].t < t - SPAN) felt.shift(); }, // a: the phone's own acceleration without gravity
    see(t, p) { if (path.length && (t - path.at(-1).t > 0.4 || Math.hypot(...p.map((v, i) => v - path.at(-1).p[i])) > 0.5)) { path = []; found = []; } /* it lost its place, and what it finds next may be to another scale */ path.push({ t, p }); while (path[0].t < t - SPAN) path.shift(); },
    // metres in one step of the tracking, once several looks in a row agree; null until then
    read(t) {
      if (t < next || path.length < 40 || felt.length < 60) return null; next = t + 0.7;
      const m = last = measure(); if (!m || m.match < SURE || m.force < 0.25) return null; // too little movement to tell
      found.push(m.scale); if (found.length > 7) found.shift(); if (found.length < 3) return null;
      const s = [...found].sort((a, b) => a - b), mid = s[s.length >> 1], three = found.slice(-3); return three.every((v) => Math.abs(v / mid - 1) < 0.1) ? { scale: mid, match: m.match, lag: m.lag } : null;
    },
    get last() { return last; },
    reset() { felt = []; path = []; found = []; },
  };
}

export function makeGround() {
  let next = 0, seen = [];
  // points: [{ position: {x, y, z}, confidence }], cam: [x, y, z], unit: tracking steps in a metre. The floor's height, or null
  function find(points, cam, unit) {
    const low = []; for (const { position: p, confidence } of points) { const d = Math.hypot(p.x - cam[0], p.z - cam[2]) / unit, h = (cam[1] - p.y) / unit; if (d < 6 && h > 0.45 && h < 2.6) low.push([h, (0.3 + (confidence || 0)) / (1 + d * d / 6)]); }
    if (low.length < 12) return null;
    const bins = new Float64Array(56); for (const [h, w] of low) bins[Math.floor(h / 0.05)] += w; // five centimetres each
    const sum = (i) => (bins[i - 1] || 0) + bins[i] + (bins[i + 1] || 0); let top = 0; for (let i = 0; i < 56; i++) top = Math.max(top, sum(i));
    for (let i = 55; i >= 0; i--) { // the lowest thing with many points at one height: a table has them too, but it stands on something
      if (sum(i) < top * 0.5 || sum(i) < sum(i - 1)) continue;
      const near = low.filter(([h]) => Math.abs(h - (i + 0.5) * 0.05) < 0.08).sort((a, b) => a[0] - b[0]); if (near.length < 8) return null;
      const all = near.reduce((s, [, w]) => s + w, 0); let part = 0; for (const [h, w] of near) if ((part += w) >= all / 2) return cam[1] - h * unit;
    }
    return null;
  }
  return {
    find,
    read(t, points, cam, unit) { // the same, once three looks in a row agree
      if (t < next || !points?.length) return null; next = t + 0.25; const y = find(points, cam, unit); if (y === null) { seen = []; return null; }
      seen.push(y); if (seen.length > 3) seen.shift(); const s = [...seen].sort((a, b) => a - b); return s.length === 3 && s[2] - s[0] < 0.1 * unit ? s[1] : null;
    },
    reset() { seen = []; },
  };
}

// Look at a stove for a while and its top is the lowest thing mapped, so it passes for the floor and she climbs onto it.
// up: how high the phone would be above it. was: how high it was above the floor a moment ago. usual: how high it is held.
// The tracking slipping by a metre takes the floor along, and leaves the phone as high above it as before; a worktop doesn't.
// sure: the floor was found before, so it takes less to doubt a higher one. A couch seat, 0.33 up, once passed for it.
export const worktop = (up, was, usual, sure) => up < was - 0.15 && up < usual - (sure ? 0.2 : 0.35); // 0.15: a coffee table is only 0.28 high, and on top of that she towered over someone sitting

// Once her size is locked the floor is as good as locked too: a room has one. From here on a new reading is an error until it
// proves otherwise. Small ones are followed. A jump counts only when it puts the phone back at the height it's usually held at,
// and nothing is left at the old height: then it was the tracking that slid, and not a couch or a table that passed for the floor.
// When the tracking runs off altogether (a shoe held up close did that: 12 metres up), the floor goes along with it.
export function makeLevel(floor, up, unit) { // up: how high the phone is held, in the tracking's own steps, like the floor. unit: such steps in a metre
  let usual = up, last = null, heights = [], next = 0, till = -1, from = null, other = null; // till: it ran off just now, so it isn't believed again before then
  return {
    get floor() { return floor; }, get usual() { return usual; },
    // y: a floor just read, or null. there: is anything still mapped at this height? Returns true while the tracking is running off
    step(t, cam, y, there = () => false, on = false) { // on: you're walking, so what stays the lowest thing in sight isn't furniture
      const dt = last ? t - last.t : 0, moved = last ? cam - last.cam : 0, was = cam - floor; last = { t, cam };
      if (dt > 0 && Math.abs(moved) > 0.12 * unit && Math.abs(moved) / dt > 3 * unit || was < 0.05 * unit || was > Math.max(2.05 * unit, usual + 0.6 * unit)) { if (t >= till) from = { t, cam }; till = Math.max(till, t + 0.5); }
      if (t < till) { if (t - from.t > 0.4) { if (Math.abs(cam - from.cam) > 0.15 * unit) till = t + 0.5; from = { t, cam }; } /* still on its way */ floor = cam - usual; return true; } // no hand is that fast, that low or that high
      let sure = false; if (y !== null) {
        const would = cam - y, off = Math.abs(y - floor);
        if (off <= 0.12 * unit || Math.abs(would - usual) < 0.15 * unit && Math.abs(was - usual) > Math.abs(would - usual) + 0.1 * unit && !there(floor)) floor = y;
        if (floor === y) other = null; else { if (!other || Math.abs(y - other.y) > 0.12 * unit || !on) other = { y, t }; if (t - other.t > 3 && !there(floor)) { floor = y; other = null; } }
        sure = floor === y;
      }
      if (sure && t >= next) { next = t + 0.5; heights.push(cam - floor); if (heights.length > 120) heights.shift(); if (heights.length >= 40) usual = [...heights].sort((a, b) => a - b)[heights.length >> 1]; } // over the last minute, and only while the floor itself is seen
      return false;
    },
  };
}

// A hot iPhone that records keeps up 20 pictures a second instead of 30, and drawing her coarser didn't change that. So after
// a slow take the next ones get a smaller picture, if that is smoother. Twenty minutes later it has cooled down, and they're full size again.
export function takeSize(past = {}, now = 0) { // past: pictures a second of the last take at each size, and when the full one ended (at, in ms)
  return past.full && past.full < 25 && now - (past.at || -1e13) < 20 * 60e3 && !(past.small && past.small < past.full * 1.15) ? 'small' : 'full';
}

// The tracking can also lose its measure: after a walk to another room one of its metres was only half of one, and she stood
// there ten feet tall with her feet on the floor. A camera can't see that. But whoever walks is standing, and then holds the
// phone about as high as ever. So a few seconds of walking tell how long the tracking's metre is by now. But only with the
// camera looking ahead: walking along while reading the phone, held low, once made her a third of her size. A quick rise or
// drop is the hand's doing and is left out; the metre changes slowly.
export function makeStandard(ref = null) { // ref: how high the phone is held standing up, in metres, if that's known
  let seen = [], ups = [], next = 0, on = false, hand = 0, sum = 1;
  return {
    get ref() { return ref; }, get walking() { return on; },
    // x, z, up: where the phone is and how high above the floor, by the tracking. floor: is the floor in sight? Returns by how much its metre has changed, or 0
    step(t, x, z, up, floor, usual = 1.43, ahead = true) {
      if (t < next) return 0; next = t + 0.25; if (seen.length) { const d = up - seen.at(-1).up; if (Math.abs(d) > 0.05) hand += d; } seen.push({ t, x, z, up }); while (seen[0].t < t - 2) seen.shift(); // 5 cm in a quarter of a second
      const from = seen[0]; on = t - from.t > 1.7 && Math.hypot(x - from.x, z - from.z) > 0.45 * Math.min(1, up / (ref || usual)); // walking
      if (!on || !floor || !ahead) { if (ups.length && t - ups.at(-1).t > 4) ups = []; return 0; }
      ups.push({ t, up, kept: up - hand }); if (ups.length > 14) ups.shift(); if (ups.length < 14) return 0;
      const s = ups.map((u) => u.up).sort((a, b) => a - b), mid = s[7]; if (s[12] - s[1] > 0.2 * mid) return 0; // still going up or down
      if (!ref) { ref = mid > 1.2 && mid < 1.75 ? mid : usual; }
      const a = mid / ref, b = ups.map((u) => u.kept).sort((a, b) => a - b)[7] / ref; if ((a - 1) * (b - 1) <= 0) return 0; const k = Math.abs(a - 1) < Math.abs(b - 1) ? a : b; // with and without what the hand did: both have to say so
      if (Math.abs(k - 1) < 0.13 || k < 0.3 || k > 3 || sum * k < 0.45 || sum * k > 2.2) return 0; ups = []; seen = []; hand = 0; sum *= k; return k; // sum: all of it since it was locked
    },
    reset() { seen = []; ups = []; on = false; hand = 0; },
  };
}

// How high a phone can really be held. The ruler can be wrong and sure of it: over a stove it said 1.09 for someone standing,
// which made her a third too big, and that was remembered for the next visit.
const HELD = { stand: [1.3, 1.9], sit: [0.8, 1.4] };
export const likely = (posture, h) => { const [a, b] = HELD[posture] || HELD.stand; return h >= a && h <= b; };

const FAST = 110 * Math.PI / 180, OFF = 20 * Math.PI / 180, CALMED = 60 * Math.PI / 180, around = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // turning this fast can throw it; this far from the gyroscope is wrong; this slow again before it's believed
export function makeTrust() {
  let g = null, rate = 0, fastAt = -9, apart = null, lost = false, since = 0, okAt = null, was = 0;
  return {
    feel(t, yaw) { if (g && t > g.t) { const r = Math.abs(around(yaw - g.yaw)) / Math.max(0.008, t - g.t); rate += (r - rate) * (1 - Math.exp(-(t - g.t) / 0.08)); if (rate > FAST) fastAt = t; } g = { t, yaw }; }, // the gyroscope's heading, from any start
    // normal: the tracking says it's fine. yaw: the heading it gives. Returns 'good', 'lost', or 'back' once, the moment it can be believed again
    step(t, normal, yaw) {
      if (!g) return 'good';
      if (!lost) {
        const d = around(yaw - g.yaw), slip = apart === null ? 0 : Math.abs(around(d - apart));
        if (apart !== null && (!normal || slip > OFF && t - fastAt < 1)) { lost = true; since = t; okAt = null; return 'lost'; }
        if (normal) apart = apart === null ? d : apart + around(d - apart) * (t - was > 0 ? 1 - Math.exp(-(t - was) / 0.6) : 0); was = t; return 'good';
      }
      if (!normal || rate > CALMED) okAt = null; else okAt ??= t;
      if (okAt === null || t - okAt < 0.35) return 'lost'; lost = false; was = t; apart = around(yaw - g.yaw); return 'back';
    },
    get yaw() { return g ? around(g.yaw + (apart ?? 0)) : null; }, // where the phone points, by the gyroscope alone
    get lost() { return lost; }, get since() { return since; },
    calm: (t) => !lost && t - fastAt > 1, // no fast turn just now, so what the tracking says about height counts too
    reset() { g = null; apart = okAt = null; lost = false; rate = 0; fastAt = -9; },
  };
}

// A phone that can't keep up draws her a little coarser, as long as that really makes it faster. Pictures come in whole ticks of
// the screen, 2 or 3 of them, so a first step can help and not show: it takes both steps before it gives up.
export function makeEase() {
  let fine = 1, good = 1, slow = [], before = 0, done = false; // good: the size that is known to have helped
  return {
    get fine() { return fine; },
    again() { done = false; slow = []; before = 0; }, // recording starts, and that's extra work: worth another try
    step(dt) { // true: `fine` changed
      if (done || dt > 0.25) return false; slow.push(dt); if (slow.length < 90) return false;
      const mean = slow.reduce((a, b) => a + b) / slow.length, was = fine; slow = [];
      if (before && mean < before * 0.95) { before = 0; good = fine; if (fine < 0.75) done = true; return false; }
      if (!before && mean <= 0.036) return false;
      before ||= mean; if (fine > 0.75) fine = +(fine - 0.15).toFixed(2); else { fine = good; done = true; } return fine !== was;
    },
  };
}

// She sits, and she's to stay on that seat, whatever the tracking makes of it. Say you sit beside her on a bench by a lake: far
// water gives the tracking next to nothing to hold on to, so while you look out over it, it wanders off, and she'd be gone from the
// bench when you turn back to her. But someone sitting doesn't go anywhere. So as long as the phone feels no steps, you're taken to
// be where you were, and the gyroscope says which way you look. While she's in the picture, so is the bench, and the tracking is
// believed, except when it jumps. Lengths come in the tracking's own metres, `size` of them to a real one.
const LONG = 0.35, TURNED = 6 * Math.PI / 180; // how far a phone is held out from you, in real metres; how far round is still the same place
export function makePin() {
  let shake = 0, shookAt = 0, steps = 1, gone = 0, up = true, body = null, apart = 0, last = null, g0 = 0, t0 = 0, out = null, base = null, until = 0, times = 0;
  const from = (p, size) => ({ x: p.x - Math.sin(p.yaw) * LONG * size, z: p.z - Math.cos(p.yaw) * LONG * size, high: p.high }), at = (b, yaw, size) => ({ x: b.x + Math.sin(yaw) * LONG * size, z: b.z + Math.cos(yaw) * LONG * size, high: b.high, yaw });
  const sees = (p, her, size) => { const x = her.x - p.x, z = her.z - p.z; return Math.abs(around(Math.atan2(x, z) - p.yaw)) < 0.35 + Math.atan2(0.45 * size, Math.hypot(x, z)); }; // any of her in the picture
  return {
    shook(t, a) { const k = 1 - Math.exp(-Math.min(0.1, Math.max(0, t - shookAt)) / 0.2); shake += (a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - shake) * k; shookAt = t; }, // the phone's own acceleration
    // here: where the tracking puts you, {x, z, yaw, high}, or null while it's lost. gyro: the gyroscope's heading, from any start. her: {x, z}
    // null: go by the tracking. Or where you are instead; keep: and from now on the tracking's place means this one
    step(t, here, gyro, her, size) {
      if (gyro === null || !shookAt) return null; const dt = Math.min(0.1, t - t0), gap = t - t0 > 0.5, spun = around(gyro - g0); t0 = t; g0 = gyro;
      const yaw = around(gyro + apart); steps = shake > 0.3 ? Math.min(2.2, steps + dt) : Math.max(0, steps - dt * 1.5); // a quick turn or a laugh is over sooner than that
      gone = out && here && shake > 0.08 && Math.hypot(here.x - out.x, here.z - out.z) > 1.2 * size ? gone + dt : 0; // walking softly
      if (up) { if (steps || !here) { last = here; return null; } up = false; body = from(here, size); apart = around(here.yaw - gyro); last = here; out = base = null; return null; }
      if (steps > 2 || gone > 2) { up = true; steps = 2.2; const p = base && last && { ...at(base, yaw, size), keep: true }; out = base = null; return p || null; } // you got up
      if (!out && !base && last) { // she's in the picture
        const most = Math.max(0.08, 2 * dt) * size; if (!here || gap || Math.hypot(here.x - last.x, here.z - last.z) > most || Math.abs(here.high - last.high) > most || Math.abs(around(here.yaw - last.yaw - spun)) > TURNED) { base = from(last, size); until = t + 0.6; times++; }
      }
      if (sees(out || base ? at(body, yaw, size) : here, her, size)) {
        if (out) { out = null; const p = at(body, yaw, size); if (!here || Math.hypot(here.x - p.x, here.z - p.z) > 0.2 * size || Math.abs(here.high - p.high) > 0.12 * size || Math.abs(around(here.yaw - yaw)) > TURNED) { base = body; until = t + 1.5; times++; } else base = null; }
      } else if (!out) { out = here || at(base || body, yaw, size); if (base) body = base; base = null; }
      if (!here) until = Math.max(until, t + 1.5);
      if (out) return at(body, yaw, size);
      if (base) { const p = at(base, yaw, size); if (t < until) return p; base = null; last = p; return { ...p, keep: true }; } // it had a moment to find its way again
      const k = 1 - Math.exp(-dt / 4), b = from(here, size); for (const n in body) body[n] += (b[n] - body[n]) * k; apart = around(apart + around(here.yaw - yaw) * (1 - Math.exp(-dt / 1))); last = here; return null;
    },
    get up() { return up; }, get times() { return times; }, // up: you're on your feet. times: how often she would have moved
  };
}
