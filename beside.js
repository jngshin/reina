// Reina going along with you (?space=1, "With me"). Four parts, no 3D in any:
//   makeSteps()  counts your steps and knows how long they are, so she keeps up even when the camera can't tell.
//   makePace()   works out from the phone where you are going and how fast, and so where her place beside you is.
//   makeBearing() keeps your heading true while you walk and film sideways.
//   makeStroll() walks her there without an end: each step is planned about a second ahead, and she speeds up, breaks into
//                a jog, slows and stops with you. Her steps get longer and quicker with her speed, so her feet never slide.
import { WALK, JOG, hipsAt } from './gait.js?v=20261230030603';
import { wrap } from './walk.js?v=20261230030603';
const DEG = Math.PI / 180, RATE = 60, mix = (a, b, k) => a + (b - a) * k, clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const ss = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * k * (k * (6 * k - 15) + 10); };

/* ---------- you ----------
   She stays where you put her until you walk. Then she walks along with you: as far off as she was, on the side she was on, whichever
   way the phone points. Filming her while you walk past sideways is the usual case, so where the phone looks says nothing about where you go. */
export const PLACE = { from: 50 * DEG, to: 115 * DEG, near: 1.1, far: 4, arm: 0.35 }; // how far round from straight ahead of you she may be while you walk, how near and how far off, and how far out a phone is held
export const AHEAD = { from: 38 * DEG, to: 100 * DEG, near: 1.5, far: 2.1, arm: 0.1 }; // the phone is strapped to your head: half a step ahead at your side, so that a small turn of your head has her in the picture, with her face to you
export function makePace(P = PLACE) {
  let path = [], v = { x: 0, z: 0 }, slow = { x: 0, z: 0 }, way = null, round = 0, far = 2, want = 0, dist = 2, last = 0, moving = false, since = 0, off0 = null, held = null, turnTo = 0, spot = null, room = 0;
  const reset = () => { path = []; v = { x: 0, z: 0 }; slow = { x: 0, z: 0 }; way = held = off0 = spot = null; last = turnTo = 0; moving = false; };
  // t: seconds. cam: {x, z} the phone, look: {x, z} level and one long, where it points. her: {x, z}
  function step(t, cam, look, her) {
    const dt = last ? Math.min(0.1, t - last) : 0; last = t;
    // where you are, not the phone: swinging the phone round to look at her moves it by an arm's length, but not you
    const u = { t, x: cam.x - look.x * P.arm, z: cam.z - look.z * P.arm }; path.push(u); while (path.length > 2 && path[0].t < t - 0.7) path.shift();
    let mt = 0, mx = 0, mz = 0, tt = 0, tx = 0, tz = 0; for (const p of path) { mt += p.t; mx += p.x; mz += p.z; } mt /= path.length; mx /= path.length; mz /= path.length;
    for (const p of path) { const d = p.t - mt; tt += d * d; tx += d * (p.x - mx); tz += d * (p.z - mz); }
    const e = 1 - Math.exp(-dt / 0.12); if (t - path[0].t > 0.35) { v.x += (tx / tt - v.x) * e; v.z += (tz / tt - v.z) * e; }
    // stopping shows first in the last third of a second, and she needs every bit of warning
    const near = path.find((p) => p.t > t - 0.35) || u, l = Math.hypot(v.x, v.z), lately = near.t < t - 0.2 && l > 0.3 ? ((u.x - near.x) * v.x + (u.z - near.z) * v.z) / l / (t - near.t) : l; if (lately < l * 0.7) { const k = Math.max(0, lately / l); v.x *= mix(1, k, e * 2); v.z *= mix(1, k, e * 2); }
    const speed = Math.hypot(v.x, v.z), at = { x: her.x - u.x, z: her.z - u.z }, face = Math.atan2(look.x, look.z); way ??= face;
    { const k = 1 - Math.exp(-dt / (Math.hypot(v.x - slow.x, v.z - slow.z) > 0.4 ? 0.12 : 0.6)); slow.x += (v.x - slow.x) * k; slow.z += (v.z - slow.z) * k; } // her speed eases into yours: only setting off and stopping go quickly
    // setting off: a step's length away from where you stood is enough, or she'd be left behind before she knows
    if (!moving) { spot ??= { ...u }; const k = 1 - Math.exp(-dt / 0.8); spot.x += (u.x - spot.x) * k; spot.z += (u.z - spot.z) * k; }
    const gone = moving ? 0 : Math.hypot(u.x - spot.x, u.z - spot.z), quick = !moving && near.t < t - 0.2 ? { x: (u.x - near.x) / (t - near.t), z: (u.z - near.z) / (t - near.t) } : null, setOff = quick && gone > 0.16 && Math.hypot(quick.x, quick.z) > 0.5;
    if (setOff) { v = { ...quick }; slow = { ...quick }; } if (moving ? speed < 0.28 : setOff || speed > 0.4) {
      moving = !moving; since = t;
      if (moving) { // you set off. Much the same way as before: her old place. Else the one she has now
        const w = Math.atan2(v.x, v.z); if (!held || Math.abs(wrap(w - held.way)) > 60 * DEG) held = null; way = w; off0 = held ? null : off0 || at;
      } else { held = { way }; spot = null; }
    }
    if (!moving && speed < 0.2) off0 = at; // as long as you stand, that's where she is to you
    if (moving) {
      const w = Math.atan2(v.x, v.z); way = wrap(way + wrap(w - way) * (1 - Math.exp(-dt / (t - since < 0.8 ? 0.15 : 0.5))));
      if (off0) { // the first moment only says which way you go: she just goes along
        round = wrap(way - Math.atan2(off0.x, off0.z)); far = Math.hypot(off0.x, off0.z); dist = clamp(far, P.near, P.far); want = (round < -4 * DEG ? -1 : 1) * clamp(Math.abs(round), P.from, P.to); if (t - since > 0.8) off0 = null;
      } else { const q = (Math.abs(round) < P.from ? 1.1 : 0.8) * dt; round += clamp(want - round, -q, q); far += clamp(dist - far, -0.5 * dt, 0.5 * dt); } // round you in an arc, never through you
    } else if (turnTo) { round += clamp(want - round, -1.2 * dt, 1.2 * dt); far += clamp(dist - far, -0.5 * dt, 0.5 * dt); }
    // you're about to walk into her: she makes room, forward and to her side
    const gap = Math.hypot(at.x, at.z), ahead = Math.abs(wrap(way - Math.atan2(at.x, at.z))) < 75 * DEG; room += ((moving && ahead ? clamp(1.5 - gap, 0, 0.8) * 1.5 : 0) - room) * (1 - Math.exp(-dt / 0.15));
    const aside = way - Math.sign(want || 1) * 60 * DEG, ox = Math.sin(way - round) * far + (Math.sin(way) + Math.sin(aside)) * room, oz = Math.cos(way - round) * far + (Math.cos(way) + Math.cos(aside)) * room, move = moving ? 1 : 0, off = Math.hypot(u.x + ox - her.x, u.z + oz - her.z);
    if (turnTo && (moving || Math.abs(want - round) < 0.02 && off < 0.5)) turnTo = 0;
    // 0.25: she always runs a touch late, so she aims a touch ahead
    return { way, speed: moving ? speed : 0, still: !moving, off, go: moving || !!turnTo, at: (s) => ({ x: u.x + ox + slow.x * (s + 0.25) * move, z: u.z + oz + slow.z * (s + 0.25) * move }), vx: slow.x * move, vz: slow.z * move };
  }
  // to: 1 your right, -1 your left, 0 the other one. She goes there at once, also while you stand
  function side(to, her) {
    const u = path.at(-1); if (!u) return; if (!moving && her) { const x = her.x - u.x, z = her.z - u.z; round = wrap(way - Math.atan2(x, z)); far = Math.hypot(x, z); dist = clamp(far, P.near, P.far); } off0 = null;
    const s = to || -(Math.sign(moving ? want : round) || 1); want = s * clamp(Math.abs(moving ? want : 75 * DEG), P.from, P.to); held = { way }; turnTo = s;
  }
  // the side that a place on the floor is on
  function over(p, her) { const u = path.at(-1); if (u && way !== null) side(wrap(way - Math.atan2(p.x - u.x, p.z - u.z)) < 0 ? -1 : 1, her); }
  return { step, reset, over, side, scale(k) { for (const p of path) { p.x *= k; p.z *= k; } for (const q of [v, slow, off0]) if (q) { q.x *= k; q.z *= k; } far *= k; }, get way() { return way ?? 0; }, get speed() { return Math.hypot(v.x, v.z); } };
}

/* ---------- your steps ----------
   Over a long walk the room tracking loses its way now and then, and its metre slowly grows or shrinks. Your own steps don't: they
   shake the phone just as well in the rain, facing the water or in a fast turn, and at one pace they stay as long as they were. */
const LONG = 0.71; // metres: what most people's steps are, at an easy walk
export function makeSteps() {
  let fast = 0, slow = 0, last = 0, up = false, at = [], n = 0, row = 0, afoot = false, usual = null, seen = { d: 0, n: 0, t: 0 };
  const beat = () => (at.length < 3 ? 0 : (at.length - 1) / (at.at(-1) - at[0])), pace = () => { const b = beat(), u = usual || { long: LONG, beat: 1.8 }; return b * u.long * clamp(b / u.beat, 0.6, 1.5); }; // people take longer steps when they take quicker ones
  const steps = {
    // a: how hard the phone is pushed up or down just now, without gravity, in m/s2
    shook(t, a) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t; fast += (a - fast) * (1 - Math.exp(-dt / 0.045)); slow += (fast - slow) * (1 - Math.exp(-dt / 0.6)); const x = fast - slow;
      if (up && x < -0.3) up = false; else if (!up && x > 0.3) { up = true; if (!at.length || t - at.at(-1) > 0.27) { if (at.length && t - at.at(-1) > 1.1) { at = []; row = 0; } at.push(t); if (at.length > 7) at.shift(); n++; row++; if (t - seen.t < 0.15) seen.n++; } }
    },
    going: (t) => at.length >= 3 && t - at.at(-1) < Math.min(0.9, 1.35 / beat()),
    get known() { return usual !== null; }, get log() { return { n, long: usual && +usual.long.toFixed(2), afoot }; },
    // how fast you walk, 0 if you don't. A nod shakes the phone too, so either the tracking saw you go as well, or it's many steps in a row
    speed(t, saw = 0) { if (!steps.going(t)) { afoot = false; return 0; } const v = pace(); afoot ||= saw > v * 0.4 || row >= 6 && beat() > 1.45; return afoot ? v : 0; },
    // the tracking saw you go d metres, looking ahead. Your first minute settles how long your steps are, eight at a time, without looking away in between
    went(t, d) {
      if (!steps.going(t) || t - seen.t > 0.15) { seen = { d: 0, n: 0, t }; return; } seen.t = t; seen.d += d; if (seen.n < 8) return; const b = beat(), long = seen.d / seen.n; seen = { d: 0, n: 0, t }; if (b < 1.3 || long < 0.2) return;
      if (!usual) usual = { long: LONG + (clamp(long, 0.5, 0.9) - LONG) * 0.35, beat: clamp(b, 1.5, 2.2), n: 1 }; else if (usual.n < 8) { const off = long / (usual.long * clamp(b / usual.beat, 0.6, 1.5)); if (off > 0.75 && off < 1.33) usual.long = clamp(usual.long * (1 + (off - 1) * 0.5 / ++usual.n), 0.58, 0.82); } // a tracking that's off by a third at the start mustn't settle it
    },
    reset() { fast = slow = row = 0; at = []; up = afoot = false; seen = { d: 0, n: 0, t: 0 }; },
  };
  return steps;
}

/* ---------- which way you look, while you walk ----------
   Filmed sideways on the move, a wall sliding by looks the same as turning, and the room tracking takes some of the one for the
   other: she'd drift out of the picture just as you look at her. The phone's gyroscope can't be fooled that way, so while
   she's with you the tracking's slow drift against it is taken out again. It also takes some of the walking away. So as long as the phone still
   feels your steps, you're going as fast as you were when it last looked ahead. */
export function makeBearing(steps = null) { // steps: makeSteps(), where there is one
  let last = null, off = 0, drift = 0, x = 0, z = 0, on = false, shake = 0, shookAt = 0, good = null, owed = 0, saw = 0, course = null, odd = 0, turnAt = -9, seenV = { x: 0, z: 0 }, arm = PLACE.arm, held = null;
  // the phone swings round you at arm's length as you turn it. yaw: where it points now. Gives how far that took it
  const swing = (yaw) => { const h = { x: Math.sin(yaw) * arm, z: Math.cos(yaw) * arm }, d = held ? { x: h.x - held.x, z: h.z - held.z } : { x: 0, z: 0 }; held = h; return d; };
  const felt = [];
  return {
    feel(t, yaw) { felt.push({ t, yaw }); if (felt.length > 40) felt.shift(); }, // the gyroscope's own heading, from any start
    // the phone's own acceleration: how hard your steps shake it
    shook(t, a) { const k = 1 - Math.exp(-Math.min(0.1, Math.max(0, t - shookAt)) / 0.35); shookAt = t; shake += (a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - shake) * k; },
    // the tracking's camera at time t; along: she's going along with you. way, speed: how you went until now. Gives the camera to use, and how far to turn it
    step(t, p, yaw, along, way = 0, speed = 0, unit = 1) { // unit: the tracking's steps in one of the room's metres
      const g = felt.findLast((f) => f.t <= t - 0.02)?.yaw ?? null; if (!last) { x = p.x; z = p.z; last = { t, p: { ...p }, yaw, g }; return { x, z, off }; }
      let dx = p.x - last.p.x, dz = p.z - last.p.z; const dt = Math.min(0.1, t - last.t);
      if (along && g !== null && last.g !== null) {
        if (!on) drift = 0; const slip = wrap(wrap(yaw - last.yaw) - wrap(g - last.g)), jump = Math.abs(slip) > 6 * DEG; drift -= slip; const k = jump ? 1 : 1 - Math.exp(-dt / 0.35), d = drift * k; off = wrap(off + d); drift -= d;
        if (Math.hypot(dx, dz) > 0.35) dx = dz = 0; // it found its place again: no one moves like that, so she stays by you
      }
      const by = swing(yaw + off); on = along; let ax = dx * Math.cos(off) + dz * Math.sin(off), az = dz * Math.cos(off) - dx * Math.sin(off);
      // While the phone swings round, and just after, what the camera says about where you go is worthless
      if (g !== null && last.g !== null && dt > 0 && Math.abs(wrap(g - last.g)) / dt > 50 * DEG) turnAt = t; const still = t - turnAt > 0.5;
      const ahead = Math.abs(wrap(yaw + off - way)) < 35 * DEG, got = (ax - by.x * unit) * Math.sin(way) + (az - by.z * unit) * Math.cos(way); speed *= unit; saw = along ? saw + (got / Math.max(dt, 0.005) - saw) * (1 - Math.exp(-dt / 0.6)) : 0;
      if (along && steps && ahead) steps.went(t, got / unit);
      const foot = along && steps ? steps.speed(t, saw / unit) * unit : 0;
      if (!foot) course = null;
      if (foot) {
        // Your steps say how fast you go; the tracking only says how much more or less than usual. And where to: people keep walking the way
        // they walk, so a course is only given up when the camera, held still, says for a while that you go another way.
        course ??= way; const k = still ? 1 - Math.exp(-dt / 0.7) : 0; seenV.x += (ax / Math.max(dt, 0.005) - seenV.x) * k; seenV.z += (az / Math.max(dt, 0.005) - seenV.z) * k;
        const l = Math.hypot(seenV.x, seenV.z), d = wrap(Math.atan2(seenV.x, seenV.z) - course), sure = still && l > foot * 0.45; odd = !sure ? odd : Math.abs(d) > 35 * DEG ? odd + dt : Math.max(0, odd - 2 * dt);
        if (sure) course = wrap(course + d * (1 - Math.exp(-dt / (odd > 1.2 ? 0.4 : ahead ? 1.5 : 4))));
        const want = foot * (!steps.known ? clamp(saw / foot, 0.8, 1.2) : ahead ? clamp(saw / foot, 0.9, 1.1) : 1);
        ax = Math.sin(course) * want * dt + by.x * unit; az = Math.cos(course) * want * dt + by.z * unit; owed = 0;
      } else if (!along) good = null; else if (ahead) { owed = 0; const k = 1 - Math.exp(-dt / 0.5); good ||= { speed: 0, shake: 0 }; good.speed += (speed - good.speed) * k; good.shake += (shake - good.shake) * k; }
      else if (good?.speed > 0.4 && good.shake > 0.1 && shake > good.shake * 0.3) { owed = Math.max(-0.2, owed + good.speed * 0.97 * dt - (ax * Math.sin(way) + az * Math.cos(way))); if (owed > 0) { ax += Math.sin(way) * owed; az += Math.cos(way) * owed; owed = 0; } } // a balance: pictures come unevenly, and one that shows no movement is made up for by the next
      x += ax; z += az; last = { t, p: { ...p }, yaw, g }; return { x, z, off };
    },
    // it's lost: your steps alone, from (at) on. Gives where you are now
    blind(t, dt, at, way, unit = 1) { way = course ?? way; const v = (steps?.speed(t) || 0) * unit, by = at.yaw === undefined ? { x: 0, z: 0 } : swing(at.yaw); return { x: at.x + Math.sin(way) * v * dt + by.x * unit, z: at.z + Math.cos(way) * v * dt + by.z * unit }; },
    // the tracking found its way again: here it is now (p, yaw), and there you really are (at: {x, z, yaw}), as far as anyone knows
    adopt(t, p, yaw, at) { x = at.x; z = at.z; off = wrap(at.yaw - yaw); drift = owed = 0; last = { t, p: { ...p }, yaw, g: felt.findLast((f) => f.t <= t - 0.02)?.yaw ?? null }; },
    set arm(m) { arm = m; held = null; }, get course() { return course; }, lean(yaw, dt, far = true) { if (course !== null) { const d = wrap(yaw - course); if (far || Math.abs(d) < 40 * DEG) course = wrap(course + d * (1 - Math.exp(-dt / (Math.abs(d) < 40 * DEG ? 1.6 : 9)))); } }, // on your head the phone points where you go, but for a glance now and then
    get off() { return off; }, get last() { return last?.p || null; },
    reset() { last = null; off = drift = shake = saw = 0; on = false; good = course = held = null; odd = 0; },
  };
}

/* ---------- her ---------- */
// every shade between a walk and a jog. k: 0 a walk, 1 a jog
const shades = new Map(), blend = (a, b, k) => (typeof a === 'number' ? mix(a, b, k) : a.map((x, i) => blend(x, b[i], k)));
function gaitOf(k) {
  k = Math.round(k * 32) / 32; if (k <= 0) return WALK; if (k >= 1) return JOG; let g = shades.get(k); if (g) return g; g = { J: {} };
  for (const n of new Set([...Object.keys(WALK), ...Object.keys(JOG)])) if (n !== 'J') g[n] = blend(WALK[n] ?? (Array.isArray(JOG[n]) ? JOG[n].map(() => 0) : 0), JOG[n] ?? 0, k);
  for (const n in WALK.J) { const [a, ...p] = WALK.J[n], [b, ...q] = JOG.J[n], s = a.reduce((y, x, i) => y + x * b[i], 0) < 0 ? -1 : 1; g.J[n] = [a.map((x, i) => mix(x, b[i] * s, k)), ...blend(p, q, k)]; }
  shades.set(k, g); return g;
}

// feet: where they rest while she stands (stance.js). parts: what walk.js knows about one foot. from: {x, z, h}
export function makeStroll({ foot, resting, passing, turned, seen, cycleOf, sizeOf, mid }, from) {
  const p = { ...from }, plants = { left: [{ t: -9, m: 0, run: 0, ...resting('left', p) }], right: [{ t: -9, m: 0, run: 0, ...resting('right', p) }], all: [] }, all = plants.all;
  let goal = null, side = '', length = Infinity, run = false, rate = 1, long = 0, stops = 0, track = new Map(), leaving = false, still = false, soft = null;
  const shade = (t) => { let i = all.length - 1; while (i > 0 && all[i - 1].t > t) i--; const b = all[i], a = all[i - 1]; return !b ? 0 : a ? mix(a.run, b.run, ss(t, a.t, b.t)) : b.run; };
  const pace = (g) => ({ step: g.stride / 2, time: g.time / 2, air: g.time * (1 - g.duty) });

  function next(now, lands0 = 0) { // one more step. lands0: when it has to land, if that's settled
    const before = { ...p, side, long, stops }; const was = all.at(-1), k = clamp((was?.run || 0) + (run ? 0.5 : -0.5), 0, 1), g = gaitOf(k), { step, time, air } = pace(g);
    const lands = (was ? was.t : 0.36 + air * 0.8 - time) + time, g0 = goal.at((lands - now) / rate + time / 2 / rate), dx = g0.x - p.x, dz = g0.z - p.z;
    // as far as you go in that time, and about half of what she is off by
    const cx = goal.vx * time / rate, cz = goal.vz * time / rate; let sx = cx + (dx - cx) * 0.55, sz = cz + (dz - cz) * 0.55, go = Math.hypot(sx, sz);
    const settle = leaving || goal.still && Math.hypot(dx, dz) < 0.75;
    let way = go > 0.05 ? Math.atan2(sx, sz) : p.h; if (!leaving && !goal.still && Math.abs(wrap(way - goal.way)) < 25 * DEG) way = mix(0, wrap(way - goal.way), 0.35) + goal.way; // a small drift sideways doesn't turn her
    if (!side) side = wrap(way - p.h) > 0.1 ? 'left' : 'right';
    let quick = 1, spot;
    if (settle) { stops++; const ahead = stops === 1 ? Math.min(long * 0.45, step * 0.5) : 0; p.x += Math.sin(p.h) * ahead; p.z += Math.cos(p.h) * ahead; spot = resting(side, p); long = ahead; }
    else {
      stops = 0; const bend = wrap(way - p.h); p.h = wrap(p.h + ((bend > 0) === (side === 'left') ? clamp(bend, -65 * DEG, 65 * DEG) : clamp(bend, -22 * DEG, 22 * DEG)));
      const to = Math.atan2(sx, sz), off = Math.abs(wrap(to - p.h)); go = Math.min(go, off < 0.5 ? step * mix(1.2, 1.15, k) : off < 1.2 ? 0.3 : 0.12, long + mix(0.42, 0.5, k)); long = go;
      p.x += Math.sin(to) * go; p.z += Math.cos(to) * go; spot = passing(side, p, g);
    }
    const old = plants[side].at(-1), m = Math.min(1, Math.hypot(spot.x - old.x, spot.z - old.z) / g.stride) ** 0.8; quick = 0.78 + 0.22 * Math.min(1, m * 1.3);
    const t = lands0 || (was ? was.t + time * mix(quick, 1, k) : lands), plant = { t, m, run: k, air: Math.min(air * (was ? mix(quick, 1, k) : 0.8), t - (plants[side].at(-1).t) - 0.05), side, before, ...spot };
    plants[side].push(plant); all.push(plant); side = side === 'left' ? 'right' : 'left';
    if (stops >= 2) length = t + 0.75;
    for (const l of [plants.left, plants.right]) if (l.length > 8) l.shift(); if (all.length > 12) all.shift();
  }

  // You stopped: steps she hasn't begun yet are planned anew. Her body leans into the change instead of jumping.
  function rethink(now) {
    const i = all.findIndex((f) => f.t - f.air > now + 0.2); if (i < 1) return; const a = at(now), b = at(now + 0.02), first = all[i], { x, z, h, ...s } = first.before;
    for (const f of all.splice(i)) { const l = plants[f.side]; l.splice(l.indexOf(f), 1); } Object.assign(p, { x, z, h }); ({ side, long, stops } = s); track.clear(); soft = null;
    next(now, first.t); while (length === Infinity && all.at(-1).t < now + 0.8) next(now);
    const c = at(now), d = at(now + 0.02), was = {}; for (const k of ['x', 'z', 'big']) { const gap = a[k] - c[k]; was[k] = [gap, (b[k] - a[k] - d[k] + c[k]) / 0.02 + 7 * gap]; } soft = { t: now, was };
  }
  // her spot at one sixtieth of a second: the middle of her feet, averaged over the steps around that moment
  function spot(i) {
    let s = track.get(i); if (s) return s; const g = gaitOf(shade(i / RATE)), W = g.time / 2 * RATE, n = Math.ceil(length * RATE) + 1, wide = Math.max(6, Math.min(W, i + 14, n - i + 14)); let x = 0, z = 0, sin = 0, cos = 0, w = 0;
    for (let j = -Math.floor(wide); j <= wide; j++) { const t = (i + j) / RATE, k = 1 + Math.cos(j / (wide + 1) * Math.PI), gt = gaitOf(shade(t)); w += 2 * k; for (const side of ['left', 'right']) { const f = foot(plants, side, t, gt); x += f.bx * k; z += f.bz * k; sin += Math.sin(f.h) * k; cos += Math.cos(f.h) * k; } }
    const h = Math.atan2(sin, cos), o = turned(mid.x, mid.z, h); s = { x: x / w - o.x, z: z / w - o.z, h }; track.set(i, s); if (track.size > 8) track.delete(track.keys().next().value); return s;
  }
  function at(t) {
    const i = Math.max(0, t * RATE), a = spot(Math.floor(i)), b = spot(Math.floor(i) + 1), k = i % 1, q = { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), h: a.h + wrap(b.h - a.h) * k };
    let big = sizeOf(all, t); if (soft && t - soft.t < 1.5) { const s = t - soft.t, f = Math.exp(-7 * s), w = (k) => (soft.was[k][0] + soft.was[k][1] * s) * f; q.x += w('x'); q.z += w('z'); big = clamp(big + w('big'), 0, 1); }
    const g = gaitOf(shade(t)), cycle = cycleOf(all, t, g), hips = hipsAt(g, cycle), out = (a, b) => (length < Infinity ? ss(t, a, b) : 0); // out: only once she has an end to go to
    return { ...q, left: seen(foot(plants, 'left', t, g), q), right: seen(foot(plants, 'right', t, g), q), gait: g, cycle, big, hips: { x: hips.x * big, y: hips.y, z: (hips.z + g.ahead + mid.z) * big },
      go: ss(t, 0, 0.5) * (1 - out(length - 0.95, length - 0.05)), arms: ss(t, 0, 1.15) * (1 - out(length - 1.1, length)) };
  }
  // now: her own time, dt: seconds since the last call. g: what makePace() says.
  function steer(now, dt, g) {
    goal = g; if (length < Infinity) { if (now < length - 1.1 && !leaving && g.go) { length = Infinity; stops = 0; } else return; }
    if (g.still && !still && all.length) rethink(now); still = g.still; if (length < Infinity) return;
    const me = all.length ? spot(Math.floor(now * RATE)) : p, to = g.at(0), need = Math.hypot(g.vx + (to.x - me.x) / 1.5, g.vz + (to.z - me.z) / 1.5); // how fast she has to be to be back at your side soon
    run = false; // at your side she never jogs
    const own = mix(WALK.stride / WALK.time, JOG.stride / JOG.time, shade(now)), want = clamp(Math.sqrt(need / own), 0.8, 1.4); rate += (want - rate) * (all.length ? 1 - Math.exp(-dt / 0.4) : 1);
    for (let n = 0; n < 6 && length === Infinity && (!all.length || all.at(-1).t < now + gaitOf(all.at(-1).run).time / 2 + 0.14); n++) next(now);
  }
  function scale(k) { for (const l of [plants.left, plants.right]) for (const f of l) { f.x *= k; f.z *= k; } p.x *= k; p.z *= k; for (const s of track.values()) { s.x *= k; s.z *= k; } } // all shares its entries with left and right
  return { steer, at, scale, all, halt() { leaving = true; }, get length() { return length; }, get to() { return { ...p }; }, get rate() { return rate; }, get run() { return run; } };
}
