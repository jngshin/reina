// What hide.js needs to turn the model's guess into real metres. No browser in here, so tests/hide.mjs can run it.
// eye: the camera when the picture was taken. p: [p0, p5, p8, p9] of its lens, up: how far a step to the right, up and back takes
// it off the floor (the middle row of its rotation), high: how far above the floor it is, in metres.
export const ray = (eye, u, v) => [(u * 2 - 1 + eye.p[2]) / eye.p[0], (1 - v * 2 + eye.p[3]) / eye.p[1]]; // u, v: 0 to 1 from the top left. Metres sideways and up for each metre ahead
const drop = (eye, u, v) => { const [a, b] = ray(eye, u, v); return eye.up[0] * a + eye.up[1] * b - eye.up[2]; }; // metres up for each metre ahead

// The model gets shapes right but not lengths: in one room everything came out 20% too far. The floor puts that right. How far off
// it is at each spot of the picture is known, because we know how high the phone is held, and nothing can be further off than the
// floor behind it. So of all the ways to stretch and shift the model's lengths, it takes the one that lays the most spots on the
// floor and puts the fewest below it. The points the tracking has found in the room count too.
// d: the model's lengths. points: [u, v, metres ahead]. before: the last answer. Gives {k, add, sure}, or null: nothing to go by
const NEAR = 0.5, FAR = 7;
export function fit(d, W, H, eye, points = [], before = null) {
  const s = []; for (let y = 3; y < H; y += 7) for (let x = 3; x < W; x += 7) { const v = (y + 0.5) / H, down = drop(eye, (x + 0.5) / W, v); if (down < -0.05) { const z = -eye.high / down; if (z > NEAR && z < FAR) s.push([d[y * W + x], z]); } }
  const own = []; for (const [u, v, z] of points) if (u > 0 && u < 1 && v > 0 && v < 1 && z > NEAR && z < FAR) own.push([d[Math.min(H - 1, v * H | 0) * W + Math.min(W - 1, u * W | 0)], z]);
  const all = Math.ceil(W / 7) * Math.ceil(H / 7), worth = own.length ? Math.min(3, 0.1 * all / own.length) : 0;
  const judge = (k, add) => { let on = 0, under = 0, a = Infinity, b = 0, hit = 0; for (const [m, z] of s) { const e = (k * m + add) / z - 1; if (e > 0.12) under++; else if (e > -0.07 && e < 0.07) { on++; if (z < a) a = z; if (z > b) b = z; } } for (const [m, z] of own) if (Math.abs((k * m + add) / z - 1) < 0.1) hit++; return { k, add, on, hit, wide: b / a, score: on - 1.5 * under + worth * hit }; };
  let best = null; const see = (k, add) => { if (!(k > 0.35 && k < 2.4 && Math.abs(add) < 1.2)) return; const j = judge(k, add); if (!best || j.score > best.score) best = j; };
  if (before) see(before.k, before.add); let z = 7; const pick = (l) => l[(z = z * 16807 % 2147483647) % l.length], pool = [...s, ...own, ...own];
  if (pool.length > 30) for (let i = 0; i < 260; i++) { const a = pick(pool), b = pick(pool); if (i % 4 === 0) { see(a[1] / a[0], 0); continue; } if (Math.abs(a[0] - b[0]) < 0.25 * Math.max(a[0], b[0])) continue; const k = (a[1] - b[1]) / (a[0] - b[0]); see(k, a[1] - k * a[0]); }
  // enough of the picture is floor, near and far, or enough points agree. Otherwise the last answer goes on for a while: it's still the same room
  if (best && (best.on > 0.08 * all && best.wide > 1.35 && best.score > 0.05 * all || own.length > 14 && best.hit > 0.6 * own.length)) {
    let n = 0, sm = 0, sz = 0, mm = 0, mz = 0; for (const [m, z] of [...s, ...own]) if (Math.abs((best.k * m + best.add) / z - 1) < 0.07) { const w = 1 / z / z; n += w; sm += w * m; sz += w * z; mm += w * m * m; mz += w * m * z; } // the best straight line through what agrees
    const k = (n * mz - sm * sz) / (n * mm - sm * sm), add = (sz - k * sm) / n; if (n && k > 0.35 && k < 2.4 && judge(k, add).score >= best.score) best = { ...best, k, add };
    return { k: +best.k.toFixed(4), add: +best.add.toFixed(4), sure: +(best.on / all).toFixed(2), hit: best.hit, held: 0 };
  }
  return before && before.held < 6 ? { ...before, held: before.held + 1 } : null;
}

// Puts the model's lengths into metres, in place, and says where one thing ends and another further off begins (0 to 1):
// between those two lies nothing that could hide her once you look at it from somewhere else.
export function spread(d, W, H, { k, add }) {
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0.1, k * d[i] + add);
  const out = new Float32Array(d.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, z = d[i], j = Math.max(Math.abs(d[y * W + Math.min(W - 1, x + 1)] - z), Math.abs(d[y * W + Math.max(0, x - 1)] - z), Math.abs(d[Math.min(H - 1, y + 1) * W + x] - z), Math.abs(d[Math.max(0, y - 1) * W + x] - z)) / z; out[i] = Math.min(1, Math.max(0, (j - 0.06) / 0.06)); }
  return out;
}
