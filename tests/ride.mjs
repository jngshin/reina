// How she behaves in the car (makeRide in sit.js): never staring, looks at you when you two talk but not always, moves that end. node tests/ride.mjs
import { makeRide } from '../sit.js';
let bad = 0; const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, x); };
const rng = (a) => () => ((a = (a * 16807) % 2147483647) / 2147483647), dt = 1 / 60;
function run(side, seed, secs, say) { const r = makeRide({ side }, rng(seed)), T = {}; let same = 0, long = 0, was = '', jump = 0, py = null, still = 0, most = 0, arms = 0, prev = {};
  for (let t = 0; t < secs; t += dt) { const n = r.step(dt, say?.(t) || {}); T[r.at] = (T[r.at] || 0) + dt; if (r.at === was) same += dt; else { same = 0; was = r.at; } if (r.at === 'you') long = Math.max(long, same);
    if (n.yaw === py) still += dt; else still = 0; py = n.yaw; if (r.at !== 'you') most = Math.max(most, still);
    for (const s of ['left', 'right']) { const w = n.arms[s]?.w || 0; jump = Math.max(jump, Math.abs(w - (prev[s] || 0)) / dt); prev[s] = w; arms = Math.max(arms, w); } }
  for (const k in T) T[k] = +(T[k] / secs).toFixed(2); return { r, T, long, most, jump, arms }; }
for (const side of ['right', 'left']) {
  const q = run(side, 5, 1800); ok(q.long < 3 && q.T.you < 0.12, side + ': quiet, she only glances at you', JSON.stringify(q.T) + ' longest ' + q.long.toFixed(1));
  ok(q.T.window + q.T.dream > 0.4 && q.T.dream > 0.1 && q.T.knob > 0.01, side + ': mostly the window, with her chin on her hand and the knobs in between'); ok(q.most < 5, side + ': her eyes keep moving', q.most.toFixed(1)); ok(q.jump < 3.5 && q.arms <= 1, side + ': her arms move softly', q.jump.toFixed(2));
  const o = q.r.out; ok(o === (side === 'left' ? 1 : -1), side + ': her window');
}
const talk = (t) => { const x = t % 14; return x < 3 ? { hears: true } : x < 4 ? { thinks: true } : x < 10 ? { talks: true } : {}; };
let you = 0, all = 0, away = 0, lines = 0, first = 0, r = makeRide({ side: 'right' }, rng(9)), cur = 0, hear = 0, hearAll = 0;
for (let t = 0; t < 2800; t += dt) { const c = talk(t); r.step(dt, c); if (c.talks) { all += dt; if (r.at === 'you') { you += dt; cur += dt; } } else { if (cur !== null && all && !c.talks && lastTalk) { lines++; if (cur === 0) away++; } cur = 0; } if (c.hears && t % 14 > 1) { hearAll += dt; if (r.at === 'you') hear += dt; } var lastTalk = c.talks; }
ok(you / all > 0.4 && you / all < 0.75, 'talking, she looks at you most of the time but not always', (you / all).toFixed(2)); ok(away / lines > 0.12 && away / lines < 0.4, 'some lines go to the window', away + ' of ' + lines); ok(hear / hearAll > 0.5, 'when you talk she looks at you', (hear / hearAll).toFixed(2));
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exit(bad ? 1 : 0);
