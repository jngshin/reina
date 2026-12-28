// node tests/steady.mjs : the room page's steady picture and its ruler (steady.js), on made-up hands and sensors.
import { makeBearing } from '../beside.js';
import { makeSteady, makeRuler, makeGround, makeTrust, worktop, likely, makeEase, makeLevel, makeStandard, makePin, takeSize } from '../steady.js';
let bad = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, x); };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, noise = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
class Quat { constructor(q) { this._x = q.x; this._y = q.y; this._z = q.z; this._w = q.w; } get x() { return this._x; } get y() { return this._y; } get z() { return this._z; } get w() { return this._w; } } // like three.js, whose numbers are getters
const quat = (...a) => new Quat(spin(...a)), spin = (yaw, pitch, roll) => { const m = (p, r) => ({ x: p.w * r.x + p.x * r.w + p.y * r.z - p.z * r.y, y: p.w * r.y - p.x * r.z + p.y * r.w + p.z * r.x, z: p.w * r.z + p.x * r.y - p.y * r.x + p.z * r.w, w: p.w * r.w - p.x * r.x - p.y * r.y - p.z * r.z }); return m(m({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, { x: Math.sin(pitch / 2), y: 0, z: 0, w: Math.cos(pitch / 2) }), { x: 0, y: 0, z: Math.sin(roll / 2), w: Math.cos(roll / 2) }); };
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length), steps = (a) => rms(a.slice(1).map((v, i) => v - a[i]));

{ // a trembling hand: the thing she stands on should hold much stiller in the finished picture than in the camera's
  const S = makeSteady(1080, 1920), f = 1430, raw = [], out = []; let most = 0;
  for (let i = 0; i < 300; i++) { const t = i / 30, yaw = 0.004 * Math.sin(t * 19) + 0.003 * Math.sin(t * 31 + 1), o = S.step(1 / 30, [0, 1.5, 0], quat(yaw, 0.004 * Math.sin(t * 23), 0), f, f, 2); const at = f * Math.tan(yaw); raw.push(at); out.push((at + o.x) * o.zoom); most = Math.max(most, Math.abs(o.x)); }
  ok(steps(out.slice(60)) < steps(raw.slice(60)) * 0.35, 'a tremble is mostly gone', (steps(out.slice(60)) / steps(raw.slice(60))).toFixed(2));
  // the direction is right: the picture is moved against the shake, up and down too
  const V = makeSteady(1080, 1920); V.step(1 / 30, [0, 0, 0], quat(0, 0, 0), f, f, 2); const o = V.step(1 / 30, [0, 0, 0], quat(0.02, 0, 0), f, f, 2), u = V.step(1 / 30, [0, 0, 0], quat(0, 0.03, 0), f, f, 2);
  ok(o.x < -12 && o.x > -f * 0.021 && u.y < -12, 'moved the right way', [o.x.toFixed(1), u.y.toFixed(1)]);
}
{ // a fast pan and a jump of the tracking: never past the edge
  const S = makeSteady(1080, 1920); let edge = 0; for (let i = 0; i < 200; i++) { const t = i / 30, o = S.step(1 / 30, [t * 0.5, 1.5 + 0.03 * Math.sin(t * 12), i > 150 ? 3 : 0], quat(t * 1.5, 0.2 * Math.sin(t * 3), 0.05 * Math.sin(t * 9)), 1430, 1430, 2);
    const s = Math.sin(Math.abs(o.roll)); edge = Math.max(edge, Math.abs(o.x) + 960 * s - 1080 * (o.zoom - 1) / 2, Math.abs(o.y) + 540 * s - 1920 * (o.zoom - 1) / 2); }
  ok(edge <= 1, 'no black edge', edge.toFixed(1));
}
// the ruler: a phone carried by someone, seen by a tracking that thinks it is EYE = 1.5 high, felt by a sensor in metres
function hold(real, move, { sign = 1, delay = 0.05, shaky = 0.0005, gap = 1 / 28 } = {}) {
  const R = makeRuler(), k = 1.5 / real; let got = null, at = null; const pos = (t) => move(t), acc = (t) => { const h = 0.004, a = pos(t - h), b = pos(t), c = pos(t + h); return a.map((v, i) => (v - 2 * b[i] + c[i]) / h / h); }, rot = (t) => quat(0.3 + 0.1 * Math.sin(t), -0.2, 0.05), into = (q, v) => { const r = { x: -q.x, y: -q.y, z: -q.z, w: q.w }, [a, b, c] = [2 * (r.y * v[2] - r.z * v[1]), 2 * (r.z * v[0] - r.x * v[2]), 2 * (r.x * v[1] - r.y * v[0])]; return [v[0] + r.w * a + r.y * c - r.z * b, v[1] + r.w * b + r.z * a - r.x * c, v[2] + r.w * c + r.x * b - r.y * a]; };
  let tp = 0; for (let t = 0; t < 14; t += 1 / 60) { R.feel(t, into(rot(t), acc(t)).map((v) => sign * (v + 0.05 * noise()) + 0.04), rot(t - delay)); while (tp + delay < t) { R.see(tp + delay, pos(tp).map((v) => v * k + shaky * noise())); tp += gap * (0.8 + 0.4 * rnd()); } const g = R.read(t); if (g) { got = g; at ??= t; } }
  return got && { held: 1.5 * got.scale, at, match: got.match };
}
const walk = (t) => [0.02 * Math.sin(t * 5.6), 1.4 + 0.018 * Math.sin(t * 11.2) + 0.004 * Math.sin(t * 22), 0.9 * t], sway = (t) => [0.05 * Math.sin(t * 4.1), 1.1 + 0.02 * Math.sin(t * 5.3), 0.03 * Math.sin(t * 3.7)], still = (t) => [0.002 * Math.sin(t * 2), 1.2, 0.001 * Math.sin(t * 5)];
for (const [name, real, move, o] of [['standing and walking', 1.45, walk, {}], ['sitting, moving the phone about', 1.08, sway, {}], ['an iPhone, which counts the other way', 1.45, walk, { sign: -1 }], ['slow pictures', 1.3, walk, { gap: 1 / 21, delay: 0.09 }]]) { const r = hold(real, move, o); ok(r && Math.abs(r.held / real - 1) < 0.05, name, r && `${r.held.toFixed(2)} for ${real} m after ${r.at.toFixed(1)} s, match ${r.match.toFixed(2)}`); }
ok(hold(1.45, still) === null, 'a phone held still says nothing');
{ // the floor in the tracking's points
  const G = makeGround(), pt = (x, y, z) => ({ position: { x, y, z }, confidence: 0.5 }), cloud = (floor, n = 120, u = 1) => [...Array.from({ length: n }, () => pt((rnd() * 5 - 2.5) * u, floor + 0.03 * noise() * u, (-1 - rnd() * 3) * u)), ...Array.from({ length: 90 }, () => pt((0.6 + rnd()) * u, floor + 0.74 * u + 0.01 * noise(), (-2 - rnd()) * u)), ...Array.from({ length: 150 }, () => pt(rnd() * 6 - 3, floor + rnd() * 2.6 * u, -4.5 * u)), pt(0, floor - 0.8, -2), pt(1, floor - 0.7, -2)];
  for (const [name, f, u] of [['where it was guessed', 0, 1], ['20 cm higher', 0.2, 1], ['a metre off after a fast turn', -1.1, 1], ['another scale', 0.3, 1.3]]) { const y = G.find(cloud(f, 120, u), [0, f + 1.4 * u, 0], u); ok(y !== null && Math.abs(y - f) < 0.03 * u, 'the floor, ' + name + ', with a table in the room', y?.toFixed(2)); }
  ok(G.find(cloud(0, 120).slice(0, 5), [0, 1.4, 0], 1) === null, 'a handful of points says nothing');
  // the numbers of a real take, Dec 27: over the stove the phone was 0.64 and 0.80 above "the floor", held at 1.63
  ok(worktop(0.64, 1.55, 1.63) && worktop(0.8, 1.5, 1.63) && worktop(0.45, 1.3, 1.63), 'a stove is not the floor');
  ok(!worktop(1.45, 1.5, 1.63) && !worktop(1.5, 2.5, 1.63), 'the floor is, also a metre off after a fast turn');
  ok(!worktop(0.6, 0.65, 1.63) && !worktop(0.95, 1.05, 1.08), 'and with the phone held low, or sitting down');
  ok(worktop(0.5, 0.79, 1.44), 'nor is a coffee table, with the phone held low');
  ok(worktop(1.1, 1.43, 1.43, true) && !worktop(1.1, 1.4, 1.43), 'nor a couch, once the floor was found; before that, the first guess may be off');
  ok(!worktop(1.35, 1.45, 1.43, true) && !worktop(1.43, 1.7, 1.43, true), 'small corrections still count');
  { // work: how long a picture takes at full size; it is shown at the next tick of a 60 Hz screen, and coarser drawing saves some of it
    const run = (work, save, n = 900) => { const e = makeEase(); for (let i = 0; i < n; i++) e.step(Math.ceil((work - save * (1 - e.fine)) * 60) / 60); return e; };
    ok(run(0.037, 0.02).fine === 0.7, 'drawing her coarser is tried twice before it is given up'); ok(run(0.034, 0.02).fine === 0.85, 'no coarser than it has to be');
    const e = run(0.045, 0); ok(e.fine === 1, 'and not at all when it does not help'); ok(run(0.03, 0.02).fine === 1, 'nor when all is well');
    e.again(); for (let i = 0; i < 90; i++) e.step(0.05); ok(e.fine === 0.85, 'recording tries again');
  }
  ok(!likely('stand', 1.09) && !likely('stand', 1.19) && likely('stand', 1.63) && likely('stand', 1.35), 'nobody stands with the phone at 1.09 or 1.19');
  ok(likely('sit', 1.08) && !likely('sit', 1.63), 'sitting has its own range');
}
{ // her size is locked: does the floor stay? ys: [seconds, phone's height, floor read (or null), is anything left at the old floor]
  const run = (ys, up = 1.43) => { const L = makeLevel(0, up, 1); let t = 0, slips = 0, worst = 0, at = up; for (const [s, cam, y, there] of ys) for (const end = t + s; t < end; t += 0.05) { at += Math.abs(cam - at) > 2 ? cam - at : Math.max(-0.08, Math.min(0.08, cam - at)); /* a hand takes its time */ if (L.step(t, at, y === null ? null : y, () => !!there)) slips++; worst = Math.max(worst, Math.abs(L.floor)); } return { L, slips, worst }; };
  ok(run([[30, 1.43, 0.02], [20, 1.43, 0.33, true], [10, 1.1, 0.33, true], [10, 0.79, 0.28, false]]).worst < 0.05, 'locked: a couch, or a table with the phone held low, moves nothing');
  ok(run([[30, 1.43, 0], [20, 1.95, 0.5, true]]).worst < 0.05, 'nor does holding the phone up high over a table');
  const slid = run([[30, 1.43, 0], [5, 1.85, 0.42, false]]); ok(Math.abs(slid.L.floor - 0.42) < 0.01, 'the tracking slides, all of it: the floor goes along', slid.L.floor);
  const off = run([[30, 1.43, 0], [3, 10.4, null], [3, 13.7, null], [3, 7, 12.3], [5, 7, 5.57]]); ok(off.slips >= 3 && Math.abs(off.L.floor - 5.57) < 0.01, 'the shoe held up close: metres off, and she still stands as far below the phone', off.L.floor);
  ok(run([[30, 1.43, 0], [5, 0.3, null], [5, 1.43, 0]]).slips === 0, 'a phone held low by hand is no such thing', 0);
}
ok([{}, { full: 29 }, { full: 20 }, { full: 20, small: 28 }, { full: 20, small: 21 }].map((p) => takeSize({ ...p, at: 1e12 }, 1e12 + 5 * 60e3)).join() === 'full,full,small,small,full', 'a slow take makes the next one smaller, and that stays only if it helped');
ok(takeSize({ full: 20, small: 30, at: 1e12 }, 1e12 + 25 * 60e3) === 'full' && takeSize({ full: 20, small: 30 }, 1e12) === 'full', 'and once the phone has cooled down it is full size again');
{ // the tracking's metre changes: only walking tells. runs: [seconds, metres a second, how high the phone is, floor in sight]
  const run = (S, runs) => { let t = 0, x = 0; const out = []; for (const [s, v, up, floor = true] of runs) for (const end = t + s; t < end; t += 0.05) { x += v * 0.05; const k = S.step(t, x, 0, up, floor); if (k) out.push(+k.toFixed(2)); } return out; };
  ok(!run(makeStandard(1.43), [[20, 0.9, 1.4], [20, 0, 0.8], [10, 0.9, 1.5], [30, 0, 1.9], [10, 0.9, 1.35]]).length, 'walking, sitting down, holding it up: her size stays');
  ok(run(makeStandard(1.4), [[20, 0.5, 0.69]])[0] === 0.49, 'half a metre for a metre, as in the take of 2:15: noticed');
  ok(run(makeStandard(1.39), [[10, 0.9, 1.72]])[0] === 1.24, 'and the other way, after a finger on the lens');
  ok(!run(makeStandard(1.4), [[30, 0, 0.69], [2, 0.9, 0.69], [10, 0.9, 1.4]]).length, 'low for a moment is nothing'); ok(!run(makeStandard(1.4), [[20, 0.9, 0.69, false]]).length, 'nor without the floor in sight');
  ok(!run(makeStandard(1.4), [[10, 0.9, 1.4], [30, 0.9, 0.9], [10, 0.9, 1.4]]).length, 'phone lowered while walking on, as at the mall: her size stays');
  { const M = makeStandard(1.4); let t = 0, x = 0, n = 0, up = 1.4; for (; t < 60; t += 0.05) { x += 0.045; up = Math.max(0.9, up - 0.002); if (M.step(t, x, 0, up, true, 1.43, false)) n++; } ok(!n, 'nor with the camera on the ground, however slowly it sinks'); }
  { const M = makeStandard(1.4); let t = 0, x = 0, up = 1.4, k = 1; for (; t < 200; t += 0.05) { x += 0.045; up = Math.max(0.2, up - 0.0008); k *= M.step(t, x, 0, up / k, true) || 1; } ok(k >= 0.45, 'and never below half', +k.toFixed(2)); }
  { const M = makeStandard(1.4); let t = 0, x = 0, up = 1.4, k = 1; for (; t < 60; t += 0.05) { x += 0.045; up = Math.max(0.7, up - 0.002); k *= M.step(t, x, 0, up / k, true) || 1; } ok(Math.abs(k - 0.5) < 0.08, 'a metre that shrinks to half as you walk is followed', +k.toFixed(2)); }
  const S = makeStandard(null); ok(!run(S, [[20, 0, 0.9], [8, 0.9, 1.38]]).length && S.ref === 1.38, 'locked sitting down: the first walk tells how high it is held');
}
{ // the tracking loses its way: turning(t) is where you look, seen(t) what the tracking makes of it
  const go = (turning, seen, normal = () => true) => { const T = makeTrust(), out = []; for (let t = 0; t < 10; t += 1 / 60) { T.feel(t, turning(t) + 1); const s = T.step(t, normal(t), seen(t)); out.push({ t, s, by: T.yaw - turning(t) }); } return out; }, wide = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const spin = (t) => 5 * Math.max(0, Math.min(1.2, t - 3)), slow = (t) => 0.4 * t;
  ok(go(slow, slow).every((o) => o.s === 'good') && go(spin, spin).every((o) => o.s === 'good'), 'all is well: always believed, also in a fast turn that it follows');
  const stuck = go(spin, (t) => (t < 6 ? spin(Math.min(t, 3.1)) : spin(t))), lost = stuck.filter((o) => o.s === 'lost'), first = lost[0]?.t; ok(first > 3 && first < 3.5, 'it stops following a fast turn: noticed', first?.toFixed(2));
  const dark = go(slow, (t) => slow(t < 3 ? t : t < 6 ? 3 : t), (t) => t < 3 || t > 6), d = dark.filter((o) => o.s === 'lost'), b = dark.filter((o) => o.s === 'back'); ok(Math.abs(d[0].t - 3) < 0.05 && b.length === 1 && b[0].t > 6.3 && b[0].t < 6.5, 'it says so itself: lost until it has been fine for a moment', b[0]?.t.toFixed(2));
  ok(d.every((o) => Math.abs(wide(o.by)) < 0.02), 'and all the while the gyroscope says where you look');
  ok(go((t) => 0, (t) => 0.12 * Math.min(4, t)).every((o) => o.s === 'good'), 'a slow drift while you walk is no reason');
}
{ // she sits on a bench and you beside her, facing a lake. bad(t, away): what the tracking does wrong, added to the truth; null: it's lost
  const DEG = Math.PI / 180, her = { x: 0.75, z: 0.1 }, near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // where: where you really look and sit, by the second. shakes: how hard the phone is shaken, in m/s²
  const go = (secs, look, bad, { body = () => [0, 0], shakes = () => 0.12, size = 1.1 } = {}) => {
    const P = makePin(), B = makeBearing(); let most = 0, moved = 0, was = null, ups = 0;
    for (let t = 1; t < secs; t += 1 / 30) {
      const yaw = look(t), [bx, bz] = body(t), true_ = { x: (bx + Math.sin(yaw) * 0.35) * size, z: (bz + Math.cos(yaw) * 0.35) * size, high: (1.1 + 0.01 * Math.sin(t)) * size }, off = Math.abs(near(Math.atan2(her.x - bx, her.z - bz) - yaw)), e = bad(t);
      for (const d of [0.02, 0.04]) P.shook(t - 0.04 + d, [shakes(t), 0, 0]); B.feel(t - 0.03, yaw + 2);
      const c = Math.cos(e?.[2] || 0), s = Math.sin(e?.[2] || 0), T = e && { x: true_.x * c + true_.z * s + e[0] * size, z: true_.z * c - true_.x * s + e[1] * size }, b = e && B.step(t, T, yaw + (e[2] || 0), false);
      const p = P.step(t, b && { x: b.x, z: b.z, yaw: near(yaw + (e[2] || 0) + b.off), high: true_.high + (e[3] || 0) * size + (go.lift || 0) }, near(yaw + 2), { x: her.x * size, z: her.z * size }, size);
      let used = p || b && { ...b, yaw: near(yaw + (e[2] || 0) + b.off), high: true_.high + (e[3] || 0) * size + (go.lift || 0) }; if (p?.keep) { B.adopt(t, T, yaw + (e[2] || 0), p); go.lift = p.high - true_.high - (e[3] || 0) * size; }
      if (!used) continue; ups += P.up ? 1 : 0;
      if (off < 30 * DEG && t > 3) { // where she is in the picture, against where the bench is: metres
        const seen = (c, y) => { const x = her.x * size - c.x, z = her.z * size - c.z; return [x * Math.cos(y) - z * Math.sin(y), x * Math.sin(y) + z * Math.cos(y)]; }, a = seen(used, used.yaw), r = seen(true_, yaw), d = Math.hypot(a[0] - r[0], a[1] - r[1], used.high - true_.high) / size;
        most = Math.max(most, d); if (was && was.t > t - 0.05) moved = Math.max(moved, Math.hypot(a[0] - r[0] - was.x, a[1] - r[1] - was.z)); was = { t, x: a[0] - r[0], z: a[1] - r[1] };
      }
    } go.lift = 0; return { off: +most.toFixed(2), hop: +moved.toFixed(3), times: P.times, up: P.up };
  };
  const smooth = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, HER = Math.atan2(her.x, her.z), glance = (t) => { const s = t % 20; return HER * (s < 8 ? 1 : s < 9 ? 1 - smooth(s - 8) : s < 18 ? 0 : s < 19 ? smooth(s - 18) : 1); }; // 8 s at her, 9 s at the lake, and back
  const since = (t) => Math.max(0, Math.min(9.5, t % 20 - 8.5)), rounds = (t) => Math.floor((t + 11.5) / 20);
  let r = go(200, glance, () => [0, 0]); ok(r.off < 0.02 && !r.times, 'the bench by the lake, tracking fine: ten looks away and back, nothing touched', JSON.stringify(r));
  r = go(200, glance, (t) => { const n = rounds(t), k = since(t) / 9.5 * (t % 20 > 8.5 ? 1 : 0), d = n - (t % 20 > 8.5 ? 1 : 0) + k; return [1.5 * d, -0.8 * d, 12 * DEG * d, 0.3 * d]; }); ok(r.off < 0.12 && r.hop < 0.03 && r.times >= 9, 'it wanders off 1.7 m, turns and sinks every time you look at the lake: she stays on the bench', JSON.stringify(r));
  r = go(200, glance, (t) => (t % 20 > 9 && t % 20 < 19.4 ? [2, 1, 0.3, 0.2] : [0, 0])); ok(r.off < 0.12 && r.hop < 0.03, 'and it finds the bench again only once you look at it', JSON.stringify(r));
  r = go(200, glance, (t) => (t % 20 > 10 && t % 20 < 19.5 ? null : [Math.floor((t + 9) / 20) * 0.7, 0])); ok(r.off < 0.12 && r.hop < 0.03, 'and when the lake makes it lose its way altogether', JSON.stringify(r));
  r = go(60, () => HER, (t) => (t < 20 ? [0, 0] : [0.6, 0.3, 0.2])); ok(r.off < 0.05, 'a jump while you look at her: she stays', JSON.stringify(r));
  r = go(60, glance, () => [0, 0], { shakes: (t) => (Math.abs(t % 20 - 8.5) < 0.6 || Math.abs(t % 20 - 18.5) < 0.6 ? 2 : 0.12) }); ok(r.off < 0.02 && !r.up, 'a quick turn is no step', JSON.stringify(r));
  r = go(60, (t) => (t < 20 ? glance(t) : t < 40 ? HER + (Math.PI - HER) * smooth(t - 20) : Math.PI + (HER - Math.PI) * smooth(t - 40)), () => [0, 0], { body: (t) => { const k = smooth((t - 22) / 12); return [-6 * k, -3 * k]; }, shakes: (t) => (t > 21 && t < 35 ? 1.4 : 0.12) }); ok(r.off < 0.1, 'you get up and walk off, looking away: the bench stays behind', JSON.stringify(r));
  r = go(60, (t) => (t < 20 ? HER : HER + 0.2), () => [0, 0], { body: (t) => [0.25 * Math.sin(t / 3), 0.15 * Math.sin(t / 2)] }); ok(r.off < 0.03, 'leaning toward her still brings her closer', JSON.stringify(r));
}
{ // everything the room page asks of these is really there (a comment once swallowed two of them)
  const src = (await import('node:fs')).readFileSync(new URL('../space.js', import.meta.url), 'utf8'), all = { trust: makeTrust(), ground: makeGround(), ruler: makeRuler(), steady: makeSteady(1080, 1920) }, gone = [];
  for (const m of src.matchAll(/\b(trust|ground|ruler|steady)\.([a-z]+)\b(?!\.js)/gi)) if (m[2] !== 'js' && !(m[2] in all[m[1]])) gone.push(m[0]);
  ok(!gone.length, 'nothing the room page uses is missing', gone.join(' '));
}
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
