// Locked to the seat of a car. The phone's gyroscope can't tell a turn of your hand from a turn of the car, and the picture can:
// what's inside the car stays where it is when the car turns, and slides across when the phone does. So small copies of the picture
// are laid over the ones from when she was locked in, and she turns only by what the inside of the car did.
// How much bigger or smaller her seat has become in the picture says how much nearer or farther the phone is (big).
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (a) => [-a[0], -a[1], -a[2], a[3]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
const part = (q, k) => { const s = q[3] < 0 ? -1 : 1, w = Math.min(1, q[3] * s), h = Math.acos(w), d = Math.sin(h); if (d < 1e-7) return [0, 0, 0, 1]; const m = Math.sin(h * k) / d * s; return [q[0] * m, q[1] * m, q[2] * m, Math.cos(h * k)]; };
const tip = (a, b) => unit([Math.sin(b / 2), Math.sin(a / 2), 0, 1]); // a: to the left, b: up, small
const LATE = 0.06; // seconds the camera's picture is behind the gyroscope

export function makeHold(W, H, fx, fy, seat = [W / 2, H * 0.6]) { // the small picture, its focal lengths and where the seat is in it, in its own pixels
  const cx = W / 2, cy = H / 2, N = W * H, sum = new Float32Array((W + 1) * (H + 1)), sq = new Float32Array((W + 1) * (H + 1)), R = 4, px = 1 / fy;
  let car = null, first = null, last = null, keys = [], past = [], hand = 1, sawAt = 0, triedAt = 0, score = 0, lost = 0, big = 1, sure = 0; // big: her seat in the picture, against when she was locked in. car: the phone's camera, as the car sees it. hand: how much of what the gyroscope says is the phone's own, lately
  // Only what stands out from around it, however bright it is: clouds and street lights change the light all the time
  function lines(grey) {
    for (let y = 0; y < H; y++) for (let x = 0, a = 0, b = 0; x < W; x++) { const v = grey[y * W + x], i = (y + 1) * (W + 1) + x + 1; a += v; b += v * v; sum[i] = sum[i - W - 1] + a; sq[i] = sq[i - W - 1] + b; }
    const out = new Float32Array(N); let much = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1), n = (x1 - x0) * (y1 - y0), at = (s) => s[y1 * (W + 1) + x1] - s[y0 * (W + 1) + x1] - s[y1 * (W + 1) + x0] + s[y0 * (W + 1) + x0];
      const m = at(sum) / n, sd = Math.sqrt(Math.max(0, at(sq) / n - m * m)); much += sd; out[y * W + x] = (grey[y * W + x] - m) / (sd + 6);
    }
    return { v: out, much: much / N };
  }
  const aimed = (q) => { const [a, b, c, d] = mul(inv(q), first), x = (1 - 2 * (b * b + c * c)) * eyeX + 2 * (a * b - c * d) * eyeY - 2 * (a * c + b * d), y = 2 * (a * b + c * d) * eyeX + (1 - 2 * (a * a + c * c)) * eyeY - 2 * (b * c - a * d), z = -(2 * (a * c - b * d) * eyeX + 2 * (b * c + a * d) * eyeY - 1 + 2 * (a * a + b * b)); return z < 0.3 ? null : [x / z * fx + cx - 0.5, cy - y / z * fy - 0.5]; }; // where her seat is in the picture when the camera looks along q
  const eyeX = (seat[0] - cx) / fx, eyeY = (cy - seat[1]) / fy;
  const key = (q, l, s = big) => { const dots = []; for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) dots.push((x + 0.5 - cx) / fx, (cy - y - 0.5) / fy, l.v[y * W + x]); const [a, b, c, d] = mul(inv(first), q), least = new Float32Array(dots.length / 3); for (let i = 0; i < least.length; i++) { const X = dots[i * 3], Y = dots[i * 3 + 1], z = -(2 * (a * c - b * d) * X + 2 * (b * c + a * d) * Y - 1 + 2 * (a * a + b * b)), x = (1 - 2 * (b * b + c * c)) * X + 2 * (a * b - c * d) * Y - 2 * (a * c + b * d), y = 2 * (a * b + c * d) * X + (1 - 2 * (a * a + c * c)) * Y - 2 * (b * c - a * d); least[i] = z < 0.2 ? 0.05 : 0.05 + 0.35 * Math.exp(-(((x / z * fx + cx - seat[0]) / W) ** 2 + ((cy - y / z * fy - seat[1]) / H) ** 2) * 14); } return { q, s, dots, usual: 0.3, least, trust: least.map((x) => 0.3 + x * 1.75) }; }; // trust: the street going past a window never fits, so those dots soon count for little; the seat's own always count for something (least)
  function fits(k, q, v, s0 = big, learn = false) { // how well the picture v matches the one in k if the camera looks along q, -1 to 1
    const [a, b, c, d] = mul(inv(q), k.q), m = [1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d), 2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d), 2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)], p = k.dots; const at = aimed(q), zoom = at ? s0 / k.s : 1, mx = at ? at[0] * (1 - zoom) : 0, my = at ? at[1] * (1 - zoom) : 0; let far = 0, n = 0, ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i], Y = p[i + 1], z = -(m[6] * X + m[7] * Y - m[8]); if (z < 0.2) continue;
      const x = ((m[0] * X + m[1] * Y - m[2]) / z * fx + cx - 0.5) * zoom + mx, y = (cy - (m[3] * X + m[4] * Y - m[5]) / z * fy - 0.5) * zoom + my; if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue;
      const j = x | 0, o = y | 0, u = x - j, w = y - o, e = o * W + j, s = (v[e] * (1 - u) + v[e + 1] * u) * (1 - w) + (v[e + W] * (1 - u) + v[e + W + 1] * u) * w, r = p[i + 2], h = i / 3, g = k.trust[h]; if (learn) { const e = Math.abs(r - s); far += e; k.trust[h] += ((e < k.usual * 1.6 + 0.2 ? 0.3 + k.least[h] * 1.75 : k.least[h] * 0.6) - g) * 0.12; } n++; ab += g * r * s; aa += g * r * r; bb += g * s * s;
    }
    if (learn && n) k.usual += (far / n - k.usual) * 0.3;
    return n * 3 < p.length * 0.3 ? -1 : ab / (Math.sqrt(aa * bb) + 1e-6);
  }
  const ways = (k, q) => angle(k.q, q) + 0.8 * Math.abs(Math.log(k.s / big));
  function sized(k, o, v) { // the same for how big her seat is: o = { q, s, b }, made better
    const at = aimed(o.q); if (!at || at[0] < 0 || at[1] < 0 || at[0] > W || at[1] > H) return o;
    for (const step of [0.05, 0.02, 0.008]) for (let n = 0; n < (step > 0.03 ? 2 : 1); n++) { const c = o; for (const i of [-1, 1]) { const b = Math.max(0.3, Math.min(3, c.b * (1 + i * step))), r = b / c.b, f = fits(k, c.q, v, b); if (f > o.s + 0.005 && r !== 1) o = { q: c.q, s: f, b }; } if (o === c) break; if (step > 0.01) for (const a of [-0.6, 0, 0.6]) for (const e of [-0.6, 0, 0.6]) { if (!a && !e) continue; const t = unit(mul(o.q, tip(a * px, e * px))), f = fits(k, t, v, o.b); if (f > o.s) o = { q: t, s: f, b: o.b }; } }
    return o;
  }
  function near(k, from, v, reach, large = big) { // the best fit around there: { q, s, b }
    let q = from, s = fits(k, q, v, large);
    for (let step = reach > 6 ? 2 : 1.5, r = reach; step > 0.2; r = step, step /= 2) { const c = q; for (let a = -r; a <= r + 0.01; a += step) for (let b = -r; b <= r + 0.01; b += step) { if (!a && !b) continue; const t = unit(mul(c, tip(a * px, b * px))), f = fits(k, t, v, large); if (f > s) { s = f; q = t; } } }
    return sized(k, { q, s, b: large }, v);
  }
  const add = (q, l) => { keys.push(key(q, l)); if (keys.length > 9) keys.splice(1, 1); };
  const closest = (q) => keys.reduce((a, b) => (ways(a, q) < ways(b, q) ? a : b));
  function lookAt(t, was, mine, turn, grey) { // was: before this turn. mine: if all of it was the phone's
    const l = lines(grey); if (l.much < 2.5) { lost++; hand *= 0.8; if (t - sawAt > 3) car = unit(mul(car, part(mul(inv(car), first), 0.03))); return; } // too dark, or nothing there to go by: she comes back to where she was in the picture
    if (!keys.length) { keys.push(key(car, l)); sawAt = t; return; }
    const a = near(closest(mine), mine, l.v, 3), b = turn > 0.01 ? near(closest(was), was, l.v, 3) : a; let best = b.s > a.s + 0.02 ? b : a;
    if (best.s < 0.4 && t - sawAt > 1 && t - triedAt > 0.7 && turn < 0.03) { triedAt = t; for (const k of keys) for (const g of [car, k.q]) { const c = near(k, g, l.v, 14, g === car ? big : k.s); if (c.s > 0.6 && c.s > best.s) best = c; } }
    score = best.s; if (best.s < 0.4) { lost++; if (triedAt === t && angle(closest(car).q, car) > 0.35) add(car, l); return; } sawAt = t; { const by = best.b / big, d = Math.abs(Math.log(by)); if (Math.abs(Math.log(best.b / kept)) > 0.025) sure++; else sure = 0; big = best.b; if (sure > 1 || d > 0.04) kept = big; } fits(closest(best.q), best.q, l.v, big, true);
    if (turn > 0.012) { const all = mul(inv(was), mine), got = mul(inv(was), best.q), s = Math.sign(all[3] * got[3]) || 1, k = s * (all[0] * got[0] + all[1] * got[1] + all[2] * got[2]) / (all[0] ** 2 + all[1] ** 2 + all[2] ** 2); hand += (Math.max(0, Math.min(1, k)) - hand) * 0.4; }
    const off = angle(car, best.q); if (off > 0.007) car = unit(mul(car, part(mul(inv(car), best.q), off > 0.02 ? 0.8 : 0.3))); // less than half a degree isn't worth a twitch
    if (best.s > 0.5 && (angle(closest(car).q, car) > 0.24 || Math.abs(Math.log(closest(car).s / big)) > 0.2) && turn < 0.05) add(best.q, l);
  }
  let from = null, mine = null, turned = 0, kept = 1, shown = 1, then = 0; // since the last small picture
  return {
    // q: the gyroscope's, [x, y, z, w]. grey: a small picture, or null. Returns which way the camera looks inside the car; it starts as it was given
    step(t, q, grey = null, start = null) {
      past.push([t, q]); while (past.length > 2 && past[1][0] <= t - LATE) past.shift(); q = past[0][1];
      if (!car) { car = first = start || q; last = q; from = mine = car; }
      const d = mul(inv(last), q); last = q; turned += angle([0, 0, 0, 1], d); mine = unit(mul(mine, d)); car = unit(mul(car, part(d, hand)));
      if (sawAt && t - sawAt > 2) hand *= 0.99; // nothing to go by for a while: she stays where she is in the picture, as she does in a mount
      if (grey) { lookAt(t, from, mine, turned, grey); from = mine = car; turned = 0; }
      shown *= (kept / shown) ** (1 - Math.exp(-Math.min(0.1, t - then) / 0.1)); then = t;
      return car;
    },
    get big() { return shown; }, // her seat is this much bigger in the picture than when she was locked in: the phone is that much nearer
    get log() { return { big: +shown.toFixed(2), hand: +hand.toFixed(2), fit: +score.toFixed(2), keys: keys.length, lost }; },
  };
}
