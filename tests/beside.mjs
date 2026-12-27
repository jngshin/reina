// She goes along at your side in ?space=1 (beside.js): at your speed, walking or jogging, never through you, and her feet hold still.
// node tests/beside.mjs
import { makeWalk } from '../walk.js';
import { makePace, makeBearing, makeStroll } from '../beside.js';
const parts = makeWalk({ left: { x: 0.05, z: 0.02, yaw: 0.24 }, right: { x: -0.05, z: 0, yaw: 0.1 } }).parts;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), up = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
let bad = 0, n = 0; const ok = (what, yes, got) => { n++; if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, got); };

// you: speed and turning over time; look: how far to the right of your way the phone points. Gives one row every 1/30 s.
function go({ speed, turn = () => 0, look = () => 0, seconds, act }) {
  const pace = makePace(), you = { x: 0, z: 0, h: Math.PI }, rows = [], dt = 1 / 30; let her = { x: 0, z: -2.1, h: 0 }, trip = null, tt = 0, was = {}, slide = 0, last = null, jerk = 0;
  for (let i = 1; i < seconds / dt; i++) {
    const t = i * dt, v = speed(t); you.h += turn(t) * dt; you.x += Math.sin(you.h) * v * dt; you.z += Math.cos(you.h) * v * dt; act?.(t, pace, you);
    const a = you.h - look(t), l = { x: Math.sin(a), z: Math.cos(a) }, bob = 0.02 * Math.sin(t * 6), g = pace.step(t, { x: you.x + l.x * 0.35 + Math.cos(you.h) * bob, z: you.z + l.z * 0.35 - Math.sin(you.h) * bob }, l, her);
    if (!trip && g.go) { trip = makeStroll(parts, her); tt = 0; was = {}; last = null; }
    if (trip) {
      trip.steer(tt, dt, g); tt += dt * trip.rate; const p = trip.at(tt), fast = Math.hypot(p.x - her.x, p.z - her.z) / dt; if (last !== null) jerk = Math.max(jerk, Math.abs(fast - last)); last = fast;
      const flat = JSON.stringify(p, (k, x) => (typeof x === 'number' && !Number.isFinite(x) ? 'BAD' : x)); if (flat.includes('BAD')) throw new Error('not a number at ' + t.toFixed(2));
      for (const s of ['left', 'right']) { const f = p[s], x = p.x + f.x * Math.cos(p.h) + f.z * Math.sin(p.h), z = p.z + f.z * Math.cos(p.h) - f.x * Math.sin(p.h), down = Math.abs(f.pitch) < 0.02 && f.y < 0.004; if (down && was[s]?.down) slide = Math.max(slide, Math.hypot(x - was[s].x, z - was[s].z)); was[s] = { x, z, down }; }
      her = { x: p.x, z: p.z, h: p.h }; if (tt >= trip.length) { her = trip.to; trip = null; }
    }
    const x = her.x - you.x, z = her.z - you.z; rows.push({ t, ahead: x * Math.sin(you.h) + z * Math.cos(you.h), right: z * Math.sin(you.h) - x * Math.cos(you.h), away: Math.hypot(x, z), turned: Math.abs(wrap(her.h - you.h)) * 57.3, jog: !!trip?.run, on: !!trip });
  }
  return { rows, slide, jerk, from: (a, b) => rows.filter((r) => r.t >= a && r.t < b) };
}
const most = (l, k) => Math.max(...l.map((r) => Math.abs(r[k]))), least = (l, k) => Math.min(...l.map((r) => r[k]));
const walk = (t) => 1.2 * up(t, 4, 4.7) * (1 - up(t, 16, 16.6));

const a = go({ speed: walk, seconds: 22 }), side = a.from(11, 16);
ok('beside you at a walk', most(side, 'ahead') < 0.5 && least(side, 'right') > 1.4 && most(side, 'right') < 1.9, `${most(side, 'ahead').toFixed(2)} m ahead or behind, ${least(side, 'right').toFixed(2)} m to the side`);
ok('she walks, and faces the way you go', !side.some((r) => r.jog) && most(side, 'turned') < 12, most(side, 'turned').toFixed(0) + ' deg');
ok('never through you', least(a.rows, 'away') > 0.7, least(a.rows, 'away').toFixed(2) + ' m at the nearest');
ok('her feet hold still on the floor', a.slide < 0.004, (a.slide * 1000).toFixed(1) + ' mm in a frame');
ok('no jumps in her speed', a.jerk < 0.25, a.jerk.toFixed(2) + ' m/s in a frame');
const end = a.from(16, 22); ok('stops soon after you do', most(end, 'ahead') < 1.5 && !end.at(-1).on, `${most(end, 'ahead').toFixed(2)} m past you at most`);

const b = go({ speed: (t) => walk(t) + 1.3 * up(t, 9, 10) * (1 - up(t, 15, 16)), seconds: 16 }), run = b.from(12.5, 15);
ok('jogs when you jog, and keeps up', run.every((r) => r.jog) && most(run, 'ahead') < 0.6, most(run, 'ahead').toFixed(2) + ' m ahead or behind');
ok('her feet hold still in a jog', b.slide < 0.006, (b.slide * 1000).toFixed(1) + ' mm in a frame');

const c = go({ speed: walk, look: (t) => 1.4 * up(t, 10, 10.4) * (1 - up(t, 13, 13.4)), seconds: 16 }), seen = c.from(10, 16);
ok('turning the phone to her doesn’t send her off', most(seen, 'ahead') < 0.6 && least(seen, 'right') > 1, `${most(seen, 'ahead').toFixed(2)} m ahead or behind, ${least(seen, 'right').toFixed(2)} m to the side`);

const d = go({ speed: () => 0, look: (t) => Math.sin(t), seconds: 12 }), idle = d.from(8, 12);
ok('you stand still and look around: she comes to your side and stays', most(idle, 'ahead') < 1.2 && !idle.some((r) => r.on), `${idle.at(-1).ahead.toFixed(2)} m ahead, ${idle.at(-1).right.toFixed(2)} m to the side`);

let told = false; const e = go({ speed: walk, seconds: 15.9, act: (t, p, you) => { if (t > 9 && !told) { told = true; p.over({ x: you.x + Math.cos(you.h), z: you.z - Math.sin(you.h) }); } } }), left = e.from(14.5, 15.9);
ok('tap your other side and she changes over, round the front', most(left, 'right') > 1 && left.every((r) => r.right < 0) && least(e.rows, 'away') > 0.7, `${left.at(-1).right.toFixed(2)} m, ${least(e.rows, 'away').toFixed(2)} m at the nearest`);
// the tracking takes a second of sliding by for a turn of 40 degrees, then finds itself again; the gyroscope says you never turned
const B = makeBearing(); let worst = 0, far = 0; for (let i = 0; i < 180; i++) { const t = i / 30, lie = -0.7 * up(t, 1, 3) * (t < 4 ? 1 : 0); B.feel(t - 0.03, 2); B.feel(t, 2); const b = B.step(t, { x: t < 4 ? 0 : 1.5, z: -t }, lie, true); worst = Math.max(worst, Math.abs(wrap(lie + b.off))); far = b; }
ok('a false turn of the tracking is taken out', worst < 0.2 && Math.abs(far.x) < 1.6 && far.z < -4, `${(worst * 57.3).toFixed(0)} deg off at most`);
// looking sideways, the tracking sees only a third of your walk; your steps still shake the phone until you stop at 7 s
const S = makeBearing(); let gone = 0, stop = 0; for (let i = 0, z = 0; i < 270; i++) { const t = i / 30, v = t < 7 ? 1.2 : 0, aside = t > 3; z -= v * (aside ? 0.33 : 1) / 30; const a = v ? 3 * Math.sin(t * 11) : 0.05; for (let k = 0; k < 2; k++) S.shook(t + k / 60, [0, a, 0]); const yaw = aside ? Math.PI - 1.4 : Math.PI; S.feel(t, yaw); const b = S.step(t, { x: 0, z }, yaw, true, Math.PI, 1.2); if (t < 7) gone = b.z; stop = b.z; }
ok('your steps keep her at your speed while you look at her', Math.abs(gone + 8.4) < 0.5 && Math.abs(stop - gone) < 0.7, `${-gone.toFixed(2)} m of 8.4, then ${(gone - stop).toFixed(2)} m more after you stop`);
console.log(bad ? 'FAIL' : 'PASS', n - bad, 'of', n); process.exit(bad ? 1 : 0);
