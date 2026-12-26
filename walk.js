// Reina walking around a real room (?space=1). makeWalk() plans where each foot lands on the way from one spot to another
// and says, for any moment, where her body and feet are. No 3D in it: stance.js bends her legs to match.
//
// The floor is x and z in metres. A heading is an angle in radians: 0 faces +z, and it grows toward her left.
const DEG = Math.PI / 180, RATE = 60;
const ss = (t, a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * k * (k * (6 * k - 15) + 10); };
const mix = (a, b, k) => a + (b - a) * k;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, m) => Math.max(-m, Math.min(m, x));

const STRIDE = 0.44, PACE = 0.53, SWING = 0.4; // metres a step, seconds between landings, seconds a foot is in the air
const BALL = [0.074, -0.048], HEEL = [-0.045, -0.089]; // from the ankle: [forward, up] to the ball of the foot and to the heel

// feet: where they rest while she stands, from the spot she stands on: {left: {x, z, yaw}, right: {...}}
export function makeWalk(feet) {
  const mid = { x: (feet.left.x + feet.right.x) / 2, z: (feet.left.z + feet.right.z) / 2 };
  const turned = (x, z, h) => ({ x: x * Math.cos(h) + z * Math.sin(h), z: z * Math.cos(h) - x * Math.sin(h) });
  const resting = (side, p) => { const f = feet[side], o = turned(f.x, f.z, p.h); return { x: p.x + o.x, z: p.z + o.z, yaw: p.h + f.yaw, h: p.h }; };
  const passing = (side, p) => { const s = side === 'left' ? 1 : -1, o = turned(s * 0.045 + mid.x, mid.z, p.h); return { x: p.x + o.x, z: p.z + o.z, yaw: p.h + s * 4 * DEG, h: p.h }; };

  // Every place a foot comes down, in order. She turns toward where she's going as she sets off, and to `to.h` on the last steps.
  function steps(from, to) {
    const p = { ...from }, plants = { left: [{ t: -9, ...resting('left', p) }], right: [{ t: -9, ...resting('right', p) }] };
    const far = Math.hypot(to.x - p.x, to.z - p.z), first = wrap((far > 0.45 ? Math.atan2(to.x - p.x, to.z - p.z) : to.h) - p.h);
    let side = first > 0.1 ? 'left' : 'right', t = 0.85, there = false;
    for (let n = 0; n < 80; n++) {
      const dx = to.x - p.x, dz = to.z - p.z, left = Math.hypot(dx, dz), way = left > 1e-4 ? Math.atan2(dx, dz) : to.h;
      if (!there) {
        const want = far > 0.45 && left > 0.4 ? way : to.h; p.h += clamp(wrap(want - p.h), 60 * DEG);
        const off = Math.abs(wrap(way - p.h)), go = Math.min(left, off < 0.5 ? STRIDE : off < 1.2 ? 0.26 : far > 0.45 ? 0.1 : 0.22); // sideways and backward steps are short
        p.x += Math.sin(way) * go; p.z += Math.cos(way) * go;
        there = left - go < 1e-3 && Math.abs(wrap(to.h - p.h)) < 1e-3;
      }
      const last = there && plants.end; if (there) plants.end = true;
      plants[side].push({ t, ...(there ? resting : passing)(side, p) });
      if (last) break;
      side = side === 'left' ? 'right' : 'left'; t += PACE;
    }
    plants.over = t; return plants;
  }

  // one foot at one moment: ankle place, its height above where it rests, and how it's turned and tipped
  function foot(plants, side, t) {
    const l = plants[side]; let i = 0; while (i + 1 < l.length && l[i + 1].t <= t) i++;
    const a = l[i], b = l[i + 1], far = (p, q) => Math.min(1, Math.hypot(p.x - q.x, p.z - q.z) / 0.5);
    let { x, z, yaw, h } = a, y = 0, pitch = 0, toe = 0;
    if (i) pitch = -17 * (1 - ss(t, a.t, a.t + 0.12)) * far(l[i - 1], a); // the heel lands first, then the sole rolls down
    if (b) {
      const lift = b.t - SWING, m = far(a, b);
      if (t < lift) { const r = ss(t, lift - 0.2, lift + 0.03); pitch += 32 * r * r * m; toe = -Math.max(0, pitch); } // the heel peels off over the ball of the foot
      else {
        const k = (t - lift) / SWING, e0 = ss(0, -0.08, 1.04), e = (ss(k, -0.08, 1.04) - e0) / (ss(1, -0.08, 1.04) - e0);
        x = mix(x, b.x, e); z = mix(z, b.z, e); yaw += wrap(b.yaw - yaw) * ss(k, 0.05, 0.95); h += wrap(b.h - h) * ss(k, 0.05, 0.95);
        pitch = (32 * (1 - ss(k, 0, 0.45)) + (k < 0.59 ? 12 * Math.sin(Math.PI * k * 1.7) : 0) - 17 * ss(k, 0.5, 1)) * m;
        y = (0.035 + 0.035 * m) * Math.sin(Math.PI * k) ** 1.2; toe = -Math.max(0, pitch) * (1 - ss(k, 0, 0.3));
      }
    }
    // tipping turns the foot about its ball or its heel, so that part stays where it is on the floor
    const [f, u] = pitch > 0 ? BALL : HEEL, c = Math.cos(pitch * DEG), s = Math.sin(pitch * DEG), out = f - (f * c + u * s);
    return { x: x + Math.sin(yaw) * out, z: z + Math.cos(yaw) * out, y: y + u - (u * c - f * s), yaw, h, pitch: pitch * DEG, toe: toe * DEG };
  }

  // from, to: {x, z, h}. Gives { length, at(t) }; at(t) is her spot and heading, and her feet and hips seen from that spot.
  function plan(from, to) {
    const plants = steps(from, to), length = plants.over + 0.5, n = Math.ceil(length * RATE) + 1, track = [];
    const both = Array.from({ length: n + 40 }, (_, i) => { const t = (i - 20) / RATE; return { left: foot(plants, 'left', t), right: foot(plants, 'right', t) }; });
    // her spot glides along the middle of her feet, averaged over the half second around each moment
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0, sin = 0, cos = 0, w = 0;
      for (let j = -18; j <= 18; j++) { const f = both[i + 20 + j], k = 1 + Math.cos(j / 19 * Math.PI); w += 2 * k; for (const side of ['left', 'right']) { x += f[side].x * k; z += f[side].z * k; sin += Math.sin(f[side].h) * k; cos += Math.cos(f[side].h) * k; } }
      const h = Math.atan2(sin, cos), o = turned(mid.x, mid.z, h); track.push({ x: x / w - o.x, z: z / w - o.z, h });
    }
    const seen = (f, p) => { const o = turned(f.x - p.x, f.z - p.z, -p.h); return { x: o.x, y: f.y, z: o.z, yaw: wrap(f.yaw - p.h), pitch: f.pitch, toe: f.toe }; };
    function at(t) {
      const i = Math.max(0, Math.min(n - 1, t * RATE)), a = track[Math.floor(i)], b = track[Math.min(n - 1, Math.floor(i) + 1)], k = i % 1;
      const p = { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), h: a.h + wrap(b.h - a.h) * k }, left = seen(foot(plants, 'left', t), p), right = seen(foot(plants, 'right', t), p);
      // whose weight is on it: 1 left, -1 right
      let load = 0; for (const side of ['left', 'right']) for (const s of plants[side].slice(1)) load += (side === 'left' ? -1 : 1) * ss(t, s.t - SWING - 0.14, s.t - SWING * 0.55) * (1 - ss(t, s.t - SWING * 0.45, s.t + 0.14));
      return { ...p, left, right, load: Math.max(-1, Math.min(1, load)), stride: Math.max(-1, Math.min(1, (left.z - right.z) / 0.5)), go: ss(t, 0.2, 0.75) * (1 - ss(t, length - 0.75, length - 0.1)) };
    }
    return { length, at, to };
  }
  return { plan };
}
