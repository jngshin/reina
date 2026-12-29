// Locked in: she stays on the real seat, in the hand and in a mount, while the car turns
import { makeHold } from '../hold.js';
const W = 36, H = 64, F = 1.493 * H / 2, D = Math.PI / 180; let bad = 0; const ok = (y, w, x) => { if (!y) bad++; console.log(y ? 'ok  ' : 'FAIL', w, x ?? ''); };
const rnd = (seed) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const Q = (yaw, pitch, roll = 0) => mul(mul([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], [Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2)]), [0, 0, Math.sin(roll / 2), Math.cos(roll / 2)]);
const turn = (q, v) => { const p = mul(mul(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]); return p.slice(0, 3); };
function world(seed, n) { const r = rnd(seed), blobs = Array.from({ length: n }, () => [r() * 2 * Math.PI, (r() - 0.5) * 2.4, 0.04 + r() * 0.2, 0.04 + r() * 0.16, 30 + r() * 190]); const T = 720, U = 280, map = new Float32Array(T * U).fill(100); for (const [a, e, w, h, v] of blobs) for (let y = 0; y < U; y++) { const el = (y / U - 0.5) * 2.8; if (Math.abs(el - e) > h) continue; for (let x = 0; x < T; x++) { let d = Math.abs(x / T * 2 * Math.PI - a); d = Math.min(d, 2 * Math.PI - d); if (d < w) map[y * T + x] = v; } } return (az, el) => map[Math.max(0, Math.min(U - 1, Math.round((el / 2.8 + 0.5) * U))) * T + ((Math.round(az / (2 * Math.PI) * T) % T) + T) % T]; }
const inside = world(7, 900), outside = world(77, 1500), noise = rnd(5);
// what the camera sees: the inside of the car, and through its window (a third of the picture) a street going by
let man = null; // the driver, next to her in the selfie picture: [azimuth, elevation]
function see(q, heading, gone, light, shift = 0) { const out = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (const [i, j] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const [a, b, c] = turn(q, [(x + i - W / 2) / F, (H / 2 - y - j) / F, -1]), az = Math.atan2(-a, -c), el = Math.atan2(b, Math.hypot(a, c)); v += man && Math.hypot((az - man[0]) / 0.3, (el - man[1]) / 0.55) < 1 ? 70 + 120 * (Math.sin((az - man[0]) * 22) * Math.sin((el - man[1]) * 17) > 0) : az > -0.35 && az < 0.3 && el > 0.02 && el < 0.5 ? outside(az + heading + gone, el) * 1.1 : inside(az + shift, el); } out[y * W + x] = v / 4 * light + (noise() - 0.5) * 5; } return out; }
// phone(t): [yaw, pitch, roll] in the car, degrees. car(t): its heading. Returns how far she is off the seat, in degrees
function drive(secs, phone, car, { light = () => 1, speed = 0, shift = () => 0, driver = null } = {}) {
  man = driver?.(0) || null;
  const h = makeHold(W, H, F, F, driver ? [W * 0.3, H * 0.62] : undefined), offs = []; let n = 0; const at = (t) => Q(...phone(t).map((x) => x * D)); const base = at(0);
  for (let t = 0; t < secs; t += 1 / 30) { const gyro = mul(Q(car(t) * D, 0), at(t)), c = h.step(t, gyro, n++ % 2 ? null : see(at(Math.max(0, t - 0.06)), car(t) * D, speed * t, light(t), shift(t) * D), base); if (driver) man = driver(t); const w = at(Math.max(0, t - 0.06)); offs.push(2 * Math.acos(Math.min(1, Math.abs(c.reduce((s, x, i) => s + x * w[i], 0)))) / D); }
  const s = [...offs].sort((a, b) => a - b); return { most: +s.at(-1).toFixed(1), usual: +s[s.length >> 1].toFixed(1), end: +offs.at(-1).toFixed(1), ...h.log };
}
const S = Math.sin, corner = (t) => t < 3 ? 0 : t < 7 ? -90 * (t - 3) / 4 : t < 12 ? -90 : t < 16 ? -90 + 90 * (t - 12) / 4 : 0, wave = (t) => { const k = Math.min(1, t / 1.5); return [18 * k * S(t * 1.1), 8 * k * S(t * 1.7), 4 * k * S(t * 0.9)]; }, still = () => [0, 0, 0];
const only = process.argv[2], go = (n, f) => { if (!only || only === n) f(); };
go('hand', () => { const r = drive(15, wave, () => 0); ok(r.most < 4 && r.usual < 1.2, 'parked, phone in the hand: she stays on the seat', r); });
go('mount', () => { const r = drive(20, still, corner, { speed: 0.5 }); ok(r.most < 3 && r.end < 1, 'in a mount, the car goes round two corners: she stays on the seat', r); });
go('both', () => { const r = drive(20, wave, corner, { speed: 0.5 }); ok(r.most < 6 && r.usual < 1.5, 'in the hand while the car turns', r); });
go('away', () => { const r = drive(14, (t) => [t < 2 ? 0 : t < 3.5 ? 75 * (t - 2) / 1.5 : t < 7 ? 75 : t < 8.5 ? 75 * (8.5 - t) / 1.5 : 0, 0, 0], () => 0); ok(r.end < 1.2, 'you look at the road and back: she is still on the seat', r); });
go('dark', () => { const r = drive(16, still, corner, { speed: 0.5, light: (t) => t < 2 ? 1 : 0.004 }); ok(r.end < 25, 'in the dark, in a mount: she comes to rest near the seat', r); });
go('road', () => { const r = drive(24, (t) => { const k = t < 2 ? 0 : t < 4 ? (t - 2) / 2 : t < 18 ? 1 : t < 20 ? (20 - t) / 2 : 0; return [75 * k, 0, 0]; }, (t) => t < 8 ? 0 : t < 12 ? -90 * (t - 8) / 4 : -90, { speed: 0.5 }); ok(r.end < 1.5, 'you film the road through a corner, then turn back to her', r); });
const busy = (t) => [-0.4 + 0.09 * S(t * 2.1) + 0.05 * S(t * 5), -0.1 + 0.05 * S(t * 1.3)];
go('selfie', () => { const r = drive(24, still, corner, { speed: 0.5, driver: busy }), h = drive(15, wave, () => 0, { driver: busy }); ok(r.most < 2 && r.end < 1, 'selfie, in a mount: the driver moves about next to her', r); ok(h.usual < 1.5 && h.most < 10, 'selfie, in the hand: near the seat, though less exact when only the driver is in view', h); });
go('light', () => { const r = drive(15, wave, () => 0, { light: (t) => 0.75 + 0.5 * S(t * 1.3), speed: 0.5 }); ok(r.most < 4.5, 'sun and shade', r); });
go('lean', () => { const r = drive(12, still, () => 0, { shift: (t) => 5 * Math.min(1, t / 6) }); ok(Math.abs(r.end - 5) < 1, 'your hand moves aside without turning: she follows the seat in the picture', r); });
{ const h = makeHold(W, H, F, F), g = see(Q(0, 0), 0, 0, 1); const t0 = performance.now(); for (let i = 0; i < 60; i++) h.step(i / 15, Q(S(i / 5) * 0.2, 0), g, Q(0, 0)); console.log('ms a look', ((performance.now() - t0) / 60).toFixed(1)); }
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
