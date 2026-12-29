// Lengths for hiding her behind real things: node tests/hide.mjs
import { fit, spread, ray } from '../hide-math.js'; import { makeCost } from '../hide.js';
let bad = 0; const ok = (c, m, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m, x); };
const W = 196, H = 350;
// a pretend room: floor, a back wall 5 m ahead, a couch 0.8 m high from 2.4 to 3.3 m ahead. The model sees it all stretched by k and shifted by add
function room({ pitch = -0.3, high = 1.45, k = 1.3, add = 0.2, noise = 0.03, couch = true, floor = true }) {
  const c = Math.cos(pitch), s = Math.sin(pitch), eye = { p: [3.25, 1.83, 0, 0], up: [0, c, -s], high }, z = new Float32Array(W * H), d = new Float32Array(W * H); let r = 5; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [a, b] = ray(eye, (x + 0.5) / W, (y + 0.5) / H), up = b * c + s, on = -b * s + c; let t = 5 / on; if (up < 0 && floor) t = Math.min(t, -high / up); if (couch && x > 60) { const f = 2.4 / on; if (high + up * f < 0.8 && high + up * f > 0) t = Math.min(t, f); } z[y * W + x] = t; d[y * W + x] = (t - add) / k * (1 + noise * rnd()); }
  return { eye, d, z };
}
const off = (f, { d, z }) => { let s = 0; for (let i = 0; i < d.length; i++) s += Math.abs((f.k * d[i] + f.add) / z[i] - 1); return s / d.length; };
for (const [name, o] of Object.entries({ 'a couch in the room': {}, 'an empty floor': { couch: false }, 'held low': { high: 1.08, pitch: -0.1 }, 'looking down': { pitch: -0.7 }, 'a model that comes out too short': { k: 0.8, add: -0.15 }, 'a noisy model': { noise: 0.12 } })) { const r = room(o), f = fit(r.d, W, H, r.eye); ok(f && off(f, r) < 0.05, name, f && off(f, r).toFixed(3)); }
{ const r = room({ pitch: 0.5 }); ok(fit(r.d, W, H, r.eye) === null, 'no floor in the picture: it says it doesn’t know'); let b = { k: 1.3, add: 0.2, held: 0 }, n = 0; while ((b = fit(r.d, W, H, r.eye, [], b))) n++; ok(n > 2 && n < 10, 'then the last answer goes on for a few looks, and no longer', n); }
{ const r = room({ pitch: 0.5 }), pts = []; for (let i = 0; i < 40; i++) { const x = i * 37 % W, y = i * 53 % H; pts.push([(x + 0.5) / W, (y + 0.5) / H, r.z[y * W + x]]); } const wide = pts.map((p, i) => [p[0], p[1], p[2]]); const f = fit(r.d, W, H, r.eye, wide); ok(!f || off(f, r) < 0.12, 'only the tracking’s points: right, or it doesn’t know', f && off(f, r).toFixed(3)); }
{ const r = room({}), f = fit(r.d, W, H, r.eye), s = spread(r.d, W, H, f), rim = s.reduce((a, b) => a + (b > 0.5), 0) / s.length; ok(rim > 0.0005 && rim < 0.06, 'edges are found, and only edges', rim.toFixed(4)); }
{ const c = makeCost(); for (let i = 0; i < 2000; i++) c.step(0.033, i % 3 > 0); ok(!c.over && c.rest === 1, 'a phone that keeps up: it goes on'); for (let i = 0; i < 2000; i++) c.step(i % 3 > 0 ? 0.05 : 0.033, i % 3 > 0); ok(c.over, 'the video gets choppier while it works: it rests longer, then stops', c.rest); }
{ const c = makeCost(); for (let i = 0; i < 2000; i++) c.step(0.05, i % 3 > 0); ok(!c.over, 'a phone that’s slow anyway isn’t its fault'); for (let i = 0; i < 3; i++) c.took(2500); ok(c.over, 'too slow to be of use: it stops'); }
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
