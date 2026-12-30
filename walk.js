// Reina walking around a real room (?space=1). makeWalk() plans where each foot lands on the way from one spot to another
// and says, for any moment, where her body and feet are. No 3D in it: stance.js bends her legs to match.
//
// The floor is x and z in metres. A heading is an angle in radians: 0 faces +z, and it grows toward her left.
import { WALK, tip, along, above, hipsAt } from './gait.js?v=20261230023625';
const DEG = Math.PI / 180, RATE = 60;
const ss = (t, a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * k * (k * (6 * k - 15) + 10); };
const mix = (a, b, k) => a + (b - a) * k;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, m) => Math.max(-m, Math.min(m, x));

const BALL = [0.074, -0.048], HEEL = [-0.045, -0.089]; // from the ankle: [forward, up] to the ball of the foot and to the heel

// feet: where they rest while she stands, from the spot she stands on: {left: {x, z, yaw}, right: {...}}
export function makeWalk(feet, G = WALK) {
  const own = G;
  const STEP = G.stride / 2, PACE = G.time / 2, SWING = G.time * (1 - G.duty); // metres a step, seconds between landings, seconds a foot is in the air
  const mid = { x: (feet.left.x + feet.right.x) / 2, z: (feet.left.z + feet.right.z) / 2 };
  const turned = (x, z, h) => ({ x: x * Math.cos(h) + z * Math.sin(h), z: z * Math.cos(h) - x * Math.sin(h) });
  const resting = (side, p) => { const f = feet[side], o = turned(f.x, f.z, p.h); return { x: p.x + o.x, z: p.z + o.z, yaw: p.h + f.yaw, h: p.h }; };
  const passing = (side, p, G = own) => { const s = side === 'left' ? 1 : -1, o = turned(s * G.wide + mid.x, mid.z, p.h); return { x: p.x + o.x, z: p.z + o.z, yaw: p.h + s * 4 * DEG, h: p.h }; };

  // Every place a foot comes down, in order. She turns toward where she's going as she sets off, and to `to.h` on the last steps.
  function steps(from, to) {
    const p = { ...from }, plants = { left: [{ t: -9, m: 0, ...resting('left', p) }], right: [{ t: -9, m: 0, ...resting('right', p) }], all: [] };
    const far = Math.hypot(to.x - p.x, to.z - p.z), first = wrap((far > 0.45 ? Math.atan2(to.x - p.x, to.z - p.z) : to.h) - p.h);
    let side = first > 0.1 ? 'left' : 'right', t = 0.36 + SWING * 0.8, there = false, last = false, straight = 0; // straight: steps taken since she faced the right way
    for (let n = 0; n < 80 && !last; n++) {
      const dx = to.x - p.x, dz = to.z - p.z, left = Math.hypot(dx, dz), way = left > 1e-4 ? Math.atan2(dx, dz) : to.h;
      last = there;
      if (!there) {
        const want = far > 0.45 && left > STEP * (G.run ? 1.05 : 0.9) ? way : to.h; const bend = wrap(want - p.h); p.h += clamp(bend, (bend > 0) === (side === 'left') ? 65 * DEG : (G.run ? 40 : 22) * DEG); // the foot on the inside of a turn opens it, the other one only follows, or her legs would cross
        const off = Math.abs(wrap(way - p.h)), long = STEP * (n ? 1 : 0.8), go = G.run && off < 0.5 ? (left < 0.55 * STEP ? left : Math.min(STEP * [0.55, 0.8, 1][Math.min(2, straight++)], left * 0.58)) : Math.min(left, off < 0.5 ? (left < 14 * STEP ? left / Math.max(1, Math.round(left / long + (left > 3 * STEP ? 0 : 0.3))) : long) : off < 1.2 ? 0.3 : far > 0.45 ? 0.1 : 0.22); // the same length all the way, short sideways and backward; a jog builds up and winds down over a few steps
        p.x += Math.sin(way) * go; p.z += Math.cos(way) * go;
        there = left - go < 1e-3 && Math.abs(wrap(to.h - p.h)) < 1e-3;
      }
      const spot = (there ? resting : passing)(side, p), was = plants[side].at(-1), m = Math.min(1, Math.hypot(spot.x - was.x, spot.z - was.z) / G.stride) ** 0.8, full = Math.min(1, m * 1.6), quick = G.run ? 1.3 - 0.3 * full : 0.78 + 0.22 * Math.min(1, m * 1.3); // short steps are quicker too, but out of a jog they are a calm walk's
      if (n) t += PACE * quick;
      const plant = { t, m, air: G.run ? PACE * quick * mix(0.95, SWING / PACE, full) : SWING * (n ? quick : 0.8), side, ...spot }; plants[side].push(plant); plants.all.push(plant);
      if (m > 0.5) plants.fast = t;
      side = side === 'left' ? 'right' : 'left';
    }
    plants.over = t; return plants;
  }

  // one foot at one moment: ankle place, its height above where it rests, and how it's turned and tipped
  function foot(plants, side, t, G = own) {
    const l = plants[side]; let i = 0; while (i + 1 < l.length && l[i + 1].t <= t) i++;
    const a = l[i], b = l[i + 1];
    let { x, z, yaw, h } = a, y = 0, pitch = 0, toe = 0;
    if (i && t - a.t < G.time * G.duty * 0.6) pitch = tip(G, (t - a.t) / G.time) * a.m; // the heel lands first, then the sole rolls down
    if (b) {
      const lift = b.t - b.air;
      if (t < lift) { const p = G.duty - (lift - t) / G.time; if (p > G.duty * 0.6) pitch += tip(G, p) * b.m; toe = -Math.max(0, pitch); } // the heel peels off over the ball of the foot
      else {
        const k = (t - lift) / b.air, e = along(G, k);
        x = mix(x, b.x, e); z = mix(z, b.z, e); yaw += wrap(b.yaw - yaw) * ss(k, 0.05, 0.95); h += wrap(b.h - h) * ss(k, 0.05, 0.95);
        pitch = tip(G, G.duty + (1 - G.duty) * Math.min(k, 0.9999)) * b.m; y = above(G, k) * b.m + 0.035 * (1 - b.m) * Math.sin(Math.PI * k) ** 1.2; if (k < 1) { const low = mix(mix(0.45, 1, ss(a.m, 0, 0.6)), 1, ss(k, 0.4, 1)); y *= low; if (pitch > 0) pitch *= low; } // after standing or a small step there is no swing behind it yet, so that foot stays low
        toe = -Math.max(0, pitch) * (1 - ss(k, 0, 0.3));
      }
    }
    // tipping turns the foot about its ball or its heel, so that part stays where it is on the floor
    const [f, u] = pitch > 0 ? BALL : HEEL, c = Math.cos(pitch * DEG), s = Math.sin(pitch * DEG), out = f - (f * c + u * s);
    return { x: x + Math.sin(yaw) * out, z: z + Math.cos(yaw) * out, y: y + u - (u * c - f * s), yaw, h, pitch: pitch * DEG, toe: toe * DEG, bx: x, bz: z };
  }

  const seen = (f, p) => { const o = turned(f.x - p.x, f.z - p.z, -p.h); return { x: o.x, y: f.y, z: o.z, yaw: wrap(f.yaw - p.h), pitch: f.pitch, toe: f.toe }; };
  // where she is in the cycle, and how much of a full stride she is making
  const cycleOf = (all, t, G = own) => { const s = (p) => (p.side === 'left' ? 0 : 0.5); if (t <= all[0].t) return s(all[0]) + (t - all[0].t) / G.time; let i = 0; while (i + 1 < all.length && all[i + 1].t <= t) i++; const a = all[i], b = all[i + 1]; return s(a) + 0.5 * (b ? (t - a.t) / (b.t - a.t) : (t - a.t) / PACE); };
  const sizeOf = (all, t) => { let y = 0; for (const [i, p] of all.entries()) { const b = all[i + 1], prev = i ? all[i - 1].t : p.t - p.air; y += p.m ** 0.7 * (ss(t, prev - (i ? 0.16 : 0.34), prev + 0.2) - (b ? ss(t, p.t - 0.16, p.t + 0.2) : ss(t, p.t - 0.1, p.t + 0.45))); } return Math.max(0, Math.min(1, y)); };

  // from, to: {x, z, h}. Gives { length, at(t) }; at(t) is her spot and heading, and her feet and hips seen from that spot.
  function plan(from, to) {
    const plants = steps(from, to), all = plants.all, length = plants.over + 0.75, n = Math.ceil(length * RATE) + 1, track = [], W = Math.round(PACE * RATE);
    const both = Array.from({ length: n + 2 * W }, (_, i) => { const t = (i - W) / RATE; return { left: foot(plants, 'left', t), right: foot(plants, 'right', t) }; });
    // her spot glides along the middle of her feet, averaged over the steps around each moment
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0, sin = 0, cos = 0, w = 0;
      const wide = Math.max(6, Math.min(W, i + 14, n - i + 14)); // she waits for her weight to be over a foot before she sets off
      for (let j = -wide; j <= wide; j++) { const f = both[i + W + j]; if (!f) continue; const k = 1 + Math.cos(j / (wide + 1) * Math.PI); w += 2 * k; for (const side of ['left', 'right']) { x += f[side].bx * k; z += f[side].bz * k; sin += Math.sin(f[side].h) * k; cos += Math.cos(f[side].h) * k; } }
      const h = Math.atan2(sin, cos), o = turned(mid.x, mid.z, h); track.push({ x: x / w - o.x, z: z / w - o.z, h });
    }
    const turn = (t) => cycleOf(all, t), size = (t) => sizeOf(all, t);
    function at(t) {
      const i = Math.max(0, Math.min(n - 1, t * RATE)), a = track[Math.floor(i)], b = track[Math.min(n - 1, Math.floor(i) + 1)], k = i % 1;
      const p = { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), h: a.h + wrap(b.h - a.h) * k }, big = size(t), cycle = turn(t), hips = hipsAt(G, cycle);
      return { ...p, left: seen(foot(plants, 'left', t), p), right: seen(foot(plants, 'right', t), p), gait: G, cycle, big, hips: { x: hips.x * big, y: hips.y, z: (hips.z + G.ahead + mid.z) * big },
        go: ss(t, 0, 0.5) * (1 - ss(t, length - 0.95, length - 0.05)),
        arms: ss(t, 0, 1.15) * (G.run && plants.fast ? 1 - ss(t, plants.fast, Math.min(length, plants.fast + 1.1)) : 1 - ss(t, plants.over - 0.35, length)) }; // her hands take longer to come out from behind her
    }
    return { length, at, to, all };
  }
  return { plan, parts: { foot, resting, passing, turned, seen, cycleOf, sizeOf, mid } }; // parts: for beside.js
}
