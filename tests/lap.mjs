// A whole lap round a pretend lake with the phone strapped to your head (?space=1, "With me"): glances to all sides, and a tracking
// that loses its way, freezes, jumps, turns slowly and lets its metre shrink or grow. Is she still a step ahead at your side?
// node tests/lap.mjs [minutes] [seed]
import { makeWalk } from '../walk.js';
import { makePace, makeBearing, makeStroll, makeSteps, AHEAD } from '../beside.js';
import { makeTrust } from '../steady.js';
const parts = makeWalk({ left: { x: 0.05, z: 0.02, yaw: 0.24 }, right: { x: -0.05, z: 0, yaw: 0.1 } }).parts;
const MIN = +(process.argv[2] || 25), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), D = 57.3; let bad = 0, n = 0;
const ok = (what, yes, got) => { n++; if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, got); };
export function lap({ seed = 1, minutes = MIN, faults = true, old = false, unit = 1 }) {
  let z = seed * 7919 + 1; const R = () => (z = (z * 16807) % 2147483647) / 2147483647, dt = 1 / 30;
  const steps = makeSteps(), bearing = makeBearing(old ? null : steps), trust = makeTrust(), pace = makePace(AHEAD); bearing.arm = AHEAD.arm;
  const you = { x: 0, z: 0, h: Math.PI }, eye = { x: 0, z: 0, yaw: Math.PI }, raw = { x: 0, z: 0, lie: 0 }; let her = { x: 0, z: -2.1, h: 0 }, trip = null, tt = 0, foot = 0, last = null;
  let look = 0, aim = 0, nextLook = 5, stop = 0, v = 0, fault = null, nextFault = 20, scale = 1, drift = 0, turnTo = 0; const rows = [];
  for (let i = 1; i < minutes * 60 / dt; i++) {
    const t = i * dt; if (t > nextLook) { const r = R(); aim = r < 0.35 ? 0 : r < 0.75 ? 0.5 + R() * 0.9 : -0.3 - R() * 1.1; nextLook = t + 1 + R() * (aim ? 5 : 8); } look += Math.max(-4 * dt, Math.min(4 * dt, aim - look));
    if (R() < dt / 90) stop = t + 4 + R() * 6; const to = t < 4 || t < stop ? 0 : 1.15 + 0.2 * Math.sin(t / 37); v += Math.max(-2 * dt, Math.min(2 * dt, to - v));
    if (R() < dt / 6) turnTo = (R() - 0.35) * 0.16; you.h += turnTo * dt * (v > 0.3); you.x += Math.sin(you.h) * v * dt; you.z += Math.cos(you.h) * v * dt; const beat = 1.85 * Math.sqrt(Math.max(0.5, v) / 1.25); foot += v > 0.3 ? beat * dt : 0;
    const yaw = you.h - look, cam = { x: you.x + Math.sin(yaw) * 0.1, z: you.z + Math.cos(yaw) * 0.1 }, bob = v > 0.3 ? Math.sin(foot * 2 * Math.PI) : 0;
    // the tracking
    if (faults) {
      if (t > nextFault) { const r = R(); fault = { kind: r < 0.45 ? 'limited' : r < 0.8 ? 'frozen' : 'jump', till: t + 2 + R() * 9 }; nextFault = fault.till + 15 + R() * 45; if (fault.kind === 'jump') { raw.x += (R() - 0.5) * 6; raw.z += (R() - 0.5) * 6; } }
      if (fault && t > fault.till) { if (fault.kind === 'limited') { raw.x += (R() - 0.5) * 3; raw.z += (R() - 0.5) * 3; raw.lie += (R() - 0.5) * 0.6; } fault = null; }
      drift += (R() - 0.5) * 0.004; raw.lie += drift * dt * 0.2; scale = Math.exp(0.55 * Math.sin(t / 170));
    }
    const k = (fault?.kind === 'frozen' ? 0.05 : Math.abs(look) > 0.7 ? 0.5 : 1) * scale * unit, c = Math.cos(raw.lie), s = Math.sin(raw.lie), dx = last ? cam.x - last.x : 0, dz = last ? cam.z - last.z : 0; last = cam; raw.x += (dx * c + dz * s) * k; raw.z += (dz * c - dx * s) * k;
    const normal = fault?.kind !== 'limited', ryaw = wrap(yaw + raw.lie);
    for (let j = 0; j < 2; j++) { const u = t - dt + (j + 1) * dt / 2, a = v > 0.3 ? 2.2 * Math.sin((foot - (1 - j) * beat * dt / 2) * 2 * Math.PI) + (R() - 0.5) * 0.8 : (R() - 0.5) * 0.2; steps.shook(u, a); bearing.shook(u, [0.3 * a, a, 0]); trust.feel(u, wrap(yaw + 1)); bearing.feel(u, wrap(yaw + 1)); }
    // as space.js does it
    const state = trust.step(t, normal, ryaw); let steer = true;
    if (state === 'lost') { eye.yaw = wrap(trust.yaw + bearing.off); if (old) steer = false; else { bearing.lean(eye.yaw, dt); const b = bearing.blind(t, dt, eye, pace.way, unit); eye.x = b.x; eye.z = b.z; } }
    else { if (state === 'back') bearing.adopt(t, raw, ryaw, { x: eye.x, z: eye.z, yaw: eye.yaw }); const b = bearing.step(t, raw, ryaw, true, pace.way, pace.speed, unit); eye.x = b.x; eye.z = b.z; eye.yaw = wrap(ryaw + b.off); if (!old && state === 'good') bearing.lean(eye.yaw, dt * 0.2, false); }
    const l = { x: Math.sin(eye.yaw), z: Math.cos(eye.yaw) };
    if (steer) { const g = pace.step(t, { x: eye.x / unit, z: eye.z / unit }, l, her); if (!trip && g.go) { trip = makeStroll(parts, her); tt = 0; } if (trip) trip.steer(tt, dt, g); }
    if (trip) { tt += dt * trip.rate; const p = trip.at(tt); her = { x: p.x, z: p.z, h: p.h }; if (tt >= trip.length) { her = trip.to; trip = null; } }
    const ax = her.x - eye.x / unit + l.x * 0.1, az = her.z - eye.z / unit + l.z * 0.1, away = Math.hypot(ax, az), dir = wrap(Math.atan2(ax, az) - eye.yaw + yaw - you.h); // where she is to you in the picture, from the way you really go
    rows.push({ t, v, away, dir: -dir * D, x: her.x, z: her.z, jog: !!trip?.run, state, fault: fault?.kind, faces: Math.abs(wrap(her.h - eye.yaw + yaw - you.h)) * D, look });
  }
  return rows;
}
const share = (l, f) => l.filter(f).length / l.length, pct = (x) => (x * 100).toFixed(1) + '%';
function judge(rows) {
  const on = rows.filter((r, i) => r.t > 20 && r.v > 0.9 && rows[Math.max(0, i - 180)].v > 0.9), pace = []; for (let i = 150; i < rows.length; i += 30) if (rows[i].t > 20 && rows[i].v > 0.9 && rows[i - 150].v > 0.9) pace.push(Math.hypot(rows[i].x - rows[i - 150].x, rows[i].z - rows[i - 150].z) / 5 / rows[i].v);
  pace.sort((a, b) => a - b);
  return { there: share(on, (r) => r.away > 1.2 && r.away < 3.8 && r.dir > -5 && r.dir < 90), mid: on.map((r) => r.dir).sort((a, b) => a - b)[on.length >> 1], far: Math.max(...on.map((r) => r.away)), near: Math.min(...rows.map((r) => r.away)), jog: share(on, (r) => r.jog), faces: share(on, (r) => r.faces < 30), slow: pace[pace.length * 0.05 | 0], quick: pace[pace.length * 0.95 | 0] };
}
if (process.env.SHOW) { for (const old of [true, false]) for (const s of [+(process.argv[3] || 1)]) console.log(old ? 'before' : 'now   ', JSON.stringify(judge(lap({ seed: s, old })), (k, x) => typeof x === 'number' ? +x.toFixed(2) : x)); process.exit(); }
const first = +(process.argv[3] || 1), all = [first, first + 1, first + 2].map((seed) => judge(lap({ seed }))), worst = (k, f = Math.min) => f(...all.map((a) => a[k]));
ok('beside you, a bit ahead, nearly all the way', worst('there') > 0.87, pct(worst('there')) + ' of the walk');
ok('never far off and never on top of you', worst('far', Math.max) < 5 && worst('near') > 0.4, `${worst('near').toFixed(2)} to ${worst('far', Math.max).toFixed(2)} m`);
ok('she faces the way you go', worst('faces') > 0.85, pct(worst('faces')));
ok('walks, and hardly ever breaks into a jog (it used to, a third of the time)', worst('jog', Math.max) < 0.11, pct(worst('jog', Math.max)));
ok('at your speed over the ground', worst('slow') > 0.7 && worst('quick', Math.max) < 1.5, `${worst('slow').toFixed(2)} to ${worst('quick', Math.max).toFixed(2)} of it`);
const calm = judge(lap({ seed: first, faults: false })); ok('and with a good tracking', calm.there > 0.98 && calm.jog < 0.01 && calm.slow > 0.85 && calm.quick < 1.2, `${pct(calm.there)}, ${calm.slow.toFixed(2)} to ${calm.quick.toFixed(2)} of your speed`);
console.log(bad ? 'FAIL' : 'PASS', n - bad, 'of', n); process.exit(bad ? 1 : 0);
