// She goes along at your side in ?space=1 (beside.js): from where you put her, at your speed, never jogging, never through you, and her feet hold still.
// node tests/beside.mjs
import { makeWalk } from '../walk.js';
import { makePace, makeBearing, makeStroll } from '../beside.js';
const parts = makeWalk({ left: { x: 0.05, z: 0.02, yaw: 0.24 }, right: { x: -0.05, z: 0, yaw: 0.1 } }).parts;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), up = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
let bad = 0, n = 0; const ok = (what, yes, got) => { n++; if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, got); };

// you: speed and turning over time; look: how far to the right of your way the phone points. Gives one row every 1/30 s.
function go({ speed, turn = () => 0, look = () => 0, seconds, act, side = null }) { // side: metres to your right where she stands at first; left out: right in front of you
  const pace = makePace(), you = { x: 0, z: 0, h: Math.PI }, rows = [], dt = 1 / 30; let her = side === null ? { x: 0, z: -2.1, h: 0 } : { x: side, z: 0, h: -Math.PI / 2 }, trip = null, tt = 0, was = {}, slide = 0, last = null, jerk = 0;
  for (let i = 1; i < seconds / dt; i++) {
    const t = i * dt, v = speed(t); you.h += turn(t) * dt; you.x += Math.sin(you.h) * v * dt; you.z += Math.cos(you.h) * v * dt; act?.(t, pace, you, her);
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

const right = Math.PI / 2;
// how Shin does it: the phone on her all the time, walking past sideways
const a = go({ speed: walk, look: () => right, side: 2.1, seconds: 22 }), wait = a.from(0, 4), side = a.from(8, 16), end = a.from(17.5, 22);
ok('she stays where you put her until you walk', most(wait, 'ahead') < 0.01 && Math.abs(least(wait, 'right') - 2.1) < 0.02 && !wait.some((r) => r.on), `${most(wait, 'ahead').toFixed(2)} m`);
ok('then she walks beside you, as far off as she was', most(side, 'ahead') < 0.5 && least(side, 'right') > 1.8 && most(side, 'right') < 2.4, `${most(side, 'ahead').toFixed(2)} m ahead or behind, ${least(side, 'right').toFixed(2)} to ${most(side, 'right').toFixed(2)} m to the side`);
const off = a.from(4, 8); ok('setting off, she falls behind by a step or two at most', most(off, 'ahead') < 1.15, most(off, 'ahead').toFixed(2) + ' m');
ok('and faces the way you go', most(side, 'turned') < 12, most(side, 'turned').toFixed(0) + ' deg'); ok('her feet hold still on the floor', a.slide < 0.004, (a.slide * 1000).toFixed(1) + ' mm in a frame');
ok('no jumps in her speed', a.jerk < 0.25, a.jerk.toFixed(2) + ' m/s in a frame'); ok('stops soon after you do, and stays there', most(end, 'ahead') < 1.2 && !end.at(-1).on, `${most(end, 'ahead').toFixed(2)} m past you`);
const b = go({ speed: (t) => walk(t) * (1 + 0.55 * up(t, 9, 11)), look: () => right, side: 2.1, seconds: 16 }), fast = b.from(12, 16); ok('walks faster when you do, and never jogs', !b.rows.some((r) => r.jog) && most(fast, 'ahead') < 1.1, `${most(fast, 'ahead').toFixed(2)} m ahead or behind at ${(1.2 * 1.55).toFixed(2)} m/s`);
const w = go({ speed: (t) => 0.6 * up(t, 4, 4.7), look: () => right, side: 2.1, seconds: 14 }), stroll = w.from(8, 14); ok('and strolls when you stroll', most(stroll, 'ahead') < 0.5 && w.slide < 0.004, most(stroll, 'ahead').toFixed(2) + ' m at 0.6 m/s');
let back = false; const k = go({ speed: (t) => walk(t) + 1.2 * up(t, 19, 19.7), look: (t) => (t < 18 ? right : -right), side: 2.1, seconds: 28, act: (t, p, you) => { if (t > 18 && !back) { back = true; you.h += Math.PI; } } }), home = k.from(24, 28); ok('walk back the other way and she comes along on the same spot', most(home, 'ahead') < 1.1 && home.every((r) => r.right < -1.4), `${home.at(-1).ahead.toFixed(2)} m ahead, ${home.at(-1).right.toFixed(2)} m to the side`);
const f = go({ speed: walk, seconds: 16 }), front = f.from(11, 16); ok('walk straight at her and she comes round to your side, never through you', least(f.rows, 'away') > 0.4 && least(front, 'right') > 1, `${least(f.rows, 'away').toFixed(2)} m at the nearest, then ${least(front, 'right').toFixed(2)} m to the side`);
const c = go({ speed: walk, look: (t) => 1.4 * up(t, 10, 10.4) * (1 - up(t, 13, 13.4)), side: 2, seconds: 16 }), seen = c.from(10, 16); ok('turning the phone to her doesn’t send her off', most(seen, 'ahead') < 0.6 && least(seen, 'right') > 1.4, `${most(seen, 'ahead').toFixed(2)} m ahead or behind, ${least(seen, 'right').toFixed(2)} m to the side`);
// the lake video: the camera on her, out to the lake on the other side, to the road ahead, and back to her, again and again
const turns = [[0, right], [9, -right], [13, 0], [17, right], [21, -right * 1.2], [25, 0], [28, right]], cam = (t) => { let l = turns[0][1]; for (let i = 1; i < turns.length; i++) l += (turns[i][1] - turns[i - 1][1]) * up(t, turns[i][0], turns[i][0] + 0.6); return l; };
const lake = go({ speed: (t) => 1.25 * up(t, 4, 4.7), look: cam, side: 2.1, seconds: 32 }), again = [...lake.from(17.6, 21), ...lake.from(28.6, 32)]; ok('camera to the lake, to the road and back to her: she’s still right there', lake.from(9, 32).every((r) => Math.abs(r.ahead) < 0.45 && r.right > 1.8 && r.right < 2.4) && !lake.rows.some((r) => r.jog), `${most(again, 'ahead').toFixed(2)} m ahead or behind, ${least(again, 'right').toFixed(2)} m to the side`);
const d = go({ speed: () => 0, look: (t) => Math.sin(t), side: 2, seconds: 12 }); ok('you stand still and look around: she stays put', !d.rows.some((r) => r.on), 'not a step');
let told = false; const e = go({ speed: walk, side: 2, seconds: 15.9, act: (t, p, you, her) => { if (t > 9 && !told) { told = true; p.over({ x: you.x + Math.cos(you.h), z: you.z - Math.sin(you.h) }, her); } } }), left = e.from(14.9, 15.9);
ok('tap your other side and she changes over, round the front', most(left, 'right') > 1 && left.every((r) => r.right < 0) && least(e.rows, 'away') > 0.6, `${left.at(-1).right.toFixed(2)} m, ${least(e.rows, 'away').toFixed(2)} m at the nearest`);
// the tracking takes a second of sliding by for a turn of 40 degrees, then finds itself again; the gyroscope says you never turned
const B = makeBearing(); let worst = 0, far = 0; for (let i = 0; i < 180; i++) { const t = i / 30, lie = -0.7 * up(t, 1, 3) * (t < 4 ? 1 : 0); B.feel(t - 0.03, 2); B.feel(t, 2); const b = B.step(t, { x: t < 4 ? 0 : 1.5, z: -t }, lie, true); worst = Math.max(worst, Math.abs(wrap(lie + b.off))); far = b; }
ok('a false turn of the tracking is taken out', worst < 0.2 && Math.abs(far.x) < 1.6 && far.z < -4, `${(worst * 57.3).toFixed(0)} deg off at most`);
// looking sideways, the tracking sees only a third of your walk; your steps still shake the phone until you stop at 7 s
const S = makeBearing(); let gone = 0, stop = 0; for (let i = 0, z = 0; i < 270; i++) { const t = i / 30, v = t < 7 ? 1.2 : 0, aside = t > 3; z -= v * (aside ? 0.33 : 1) / 30; const a = v ? 3 * Math.sin(t * 11) : 0.05; for (let k = 0; k < 2; k++) S.shook(t + k / 60, [0, a, 0]); const yaw = aside ? Math.PI - 1.4 : Math.PI; S.feel(t, yaw); const b = S.step(t, { x: 0, z }, yaw, true, Math.PI, 1.2); if (t < 7) gone = b.z; stop = b.z; }
ok('your steps keep her at your speed while you look at her', Math.abs(gone + 8.4) < 0.5 && Math.abs(stop - gone) < 0.7, `${-gone.toFixed(2)} m of 8.4, then ${(gone - stop).toFixed(2)} m more after you stop`);
console.log(bad ? 'FAIL' : 'PASS', n - bad, 'of', n); process.exit(bad ? 1 : 0);
