// Where her voice and footsteps come from, and that the microphone's rules know her steps (sound.js). Run: node tests/sound.mjs
import { from, ear, stepAt, makeSteps } from '../sound.js'; import { makeWalk } from '../walk.js'; import { JOG } from '../gait.js';
let bad = 0; const ok = (c, t, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t, x); };
ok(from({ right: 0, ahead: 1 }).gain === 1, 'close by she is as loud as ever'); ok(from({ right: 0, ahead: 6 }).gain < 0.5 && from({ right: 0, ahead: 30 }).gain === 0.35, 'far off quieter, never lost');
ok(from({ right: -1, ahead: 1 }).angle < -1 && from({ right: 1, ahead: 1 }).angle > 1, 'left is left, right is right'); ok(Math.abs(from({ right: 0.01, ahead: -2 }).angle) < 0.05, 'right behind you: the middle'); ok(from({ right: 0, ahead: 0 }).angle === 0, 'no place too near');
{ let worst = 0, was = null; for (let a = 0; a <= Math.PI; a += 0.02) { const s = from({ right: Math.sin(a) * 2, ahead: Math.cos(a) * 2 }).angle; if (was !== null) worst = Math.max(worst, Math.abs(s - was)); was = s; } ok(worst < 0.05, 'no jump on the way round', worst.toFixed(3)); }
{ const w = stepAt({ m: 1, run: 0, right: 0, ahead: 1.3 }), j = stepAt({ m: 1, run: 1, right: 0, ahead: 1.3 }), f = stepAt({ m: 1, run: 0, right: 0, ahead: 6 }); ok(j.gain > 2.4 * w.gain && f.gain < w.gain / 2, 'a walk is softer than a jog, and far is softer', [w, j, f].map((x) => x.gain.toFixed(3)).join()); }
{ const l = ear(-1.5, 0), r = ear(-1.5, 1), m = ear(0, 0); ok(m.gain === 1 && !m.late && l.gain === 1 && r.gain < 0.65 && r.late > 0.0005 && r.high < -8, 'on your left: the right ear gets it later, softer and duller'); }
// a whole walk and a whole jog against a pretend clock, drawn unevenly
const rest = { left: { x: 0.05, z: 0, yaw: 0 }, right: { x: -0.05, z: 0, yaw: 0 } };
for (const [name, G, late] of [['walk', undefined, 0], ['jog', JOG, 0], ['walk with slow earbuds', undefined, 0.2]]) {
  const trip = makeWalk(rest, G).plan({ x: 0, z: -6, h: 0 }, { x: 0, z: 0, h: 0 }); let now = 0, speakers = [], taken = [];
  const node = (o = {}) => ({ connect() {}, gain: {}, pan: {}, playbackRate: {}, ...o }), outs = [];
  const ctx = { state: 'running', get currentTime() { return now; }, createGain() { const g = node(); outs.push(g); return g; }, createStereoPanner: () => node(), createBufferSource() { const s = node(); s.start = (t) => (speakers.length > taken.length ? taken : speakers).push(t); return s; } };
  let tripT = 0, at = 0; const s = makeSteps(ctx, {}, () => ({ now: tripT, rate: 1.2, at, list: trip.all.map((p) => ({ key: p, t: p.t, m: p.m, run: G ? 1 : 0, right: 0, ahead: 2 })) }), { every: 0, clock: () => now * 1000, lag: () => late });
  let drawn = 0, loud = 0, ticks = 0; for (; now < trip.length / 1.2; now += 0.005) { if (now - drawn > 0.03 + 0.02 * Math.abs(Math.sin(now * 40))) { tripT += (now - drawn) * 1.2; drawn = now; at = now * 1000; } if (Math.round(now / 0.005) % 8 === 0) s.look(); ticks++; if (s.loud() > 0) loud++; }
  const due = trip.all.map((p) => p.t / 1.2), off = (l, d) => Math.max(...due.map((t, i) => Math.abs(l[i] - (t - d)))); ok(taken.length === due.length, `${name}: every landing is heard once`, taken.length); ok(off(taken, 0) < 0.02, `${name}: in a take, right as the foot lands`, (off(taken, 0) * 1000).toFixed(0) + ' ms at most'); ok(off(speakers, late) < 0.02, `${name}: in the ears too`);
}
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
