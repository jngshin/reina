// The lights going out, the sun, and a phone in her face (feel.js). Run: node tests/feel.mjs
import { makeDusk, makeFeel, NEAR } from '../feel.js';
let bad = 0, n = 0; const ok = (c, t, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t, x); };
const W = 18 * 32, facing = (deg) => ({ x: 0, y: Math.sin(deg * Math.PI / 360), z: 0, w: Math.cos(deg * Math.PI / 360) });
// a picture of a room: grey walls and a brighter tenth or so. light: how bright, camera already counted in
const pic = (light) => { const p = new Uint8ClampedArray(W * 4); for (let i = 0; i < W; i++) { const v = 255 * Math.min(1, (i % 7 ? 0.15 + (i % 5) * 0.04 : 0.6) * light) ** (1 / 2.2); p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v; } return p; };
// looks as often as space.js does, for the given seconds; f(t) = {light, turn, x}
const watch = (d, sec, f, from = 0) => { let t = from; while (t < from + sec) { const s = f(t - from); d.see(t, pic(s.light), facing(s.turn || 0), { x: s.x || 0, z: 0 }); t += d.unsure ? 0.28 : 0.7; } return t; };
const run = (sec, f) => { const d = makeDusk(); watch(d, sec, f); return d; };
{ const d = run(10, (t) => ({ light: t < 4 ? 1 : 0.02 })); ok(d.outs === 1 && d.dark && d.dim < 0.4, 'the lamp goes out: noticed once, and she gets darker', d.dim.toFixed(2)); }
{ const d = run(10, (t) => ({ light: t < 4 ? 1 : 0.15 + 0.25 * Math.min(1, (t - 4) / 1.5) })); ok(d.outs === 1 && d.ons === 0, 'also when the camera makes up for part of it'); }
{ const d = run(14, (t) => ({ light: t < 4 || t > 9 ? 1 : 0.05 })); ok(d.outs === 1 && d.ons === 1 && !d.dark && d.dim === 1, 'and on again'); }
{ const d = run(12, (t) => ({ light: t < 4 ? 1 : t < 7 ? 0.2 + 0.27 * (t - 4) : 1 })); ok(d.ons === 0 && !d.dark, 'the camera finding its way back is no lamp coming on'); }
{ const d = run(10, (t) => ({ light: t < 4 ? 1 : 0.1, turn: t < 4 ? 0 : 50 })); ok(d.outs === 0, 'turning to a dark corner is nothing'); }
{ const d = run(10, (t) => ({ light: t < 4 ? 1 : 0.1, x: t < 4 ? 0 : 1 })); ok(d.outs === 0, 'nor is walking into one'); }
{ let most = 0; for (let k = 0; k < 14; k++) { const d = run(8, (t) => ({ light: t > 4 + k * 0.05 && t < 4.25 + k * 0.05 ? 0.02 : 1 })); most = Math.max(most, d.outs); } ok(most === 0, 'nor a hand passing the lens'); }
{ const d = run(12, (t) => ({ light: 1 - 0.075 * t })); ok(d.outs === 0, 'nor a slow sunset'); }
{ const d = run(20, (t) => ({ light: 1 + 0.35 * Math.sin(t * 5) })); ok(d.outs === 0, 'nor a television flickering'); }

const go = (feel, sec, c, each = () => {}) => { let o; for (let i = 0; i < sec * 30; i++) { o = feel.update(1 / 30, { d: 2, sun: 0, outs: 0, ons: 0, ...(typeof c === 'function' ? c(i / 30) : c) }); each(o, i / 30); } return o; };
{ const f = makeFeel(), o = go(f, 3, {}); ok(Object.entries(o).every(([k, v]) => !v), 'nothing going on: she is exactly as she was'); }
{ const f = makeFeel(); let most = 0, back = 9; go(f, 4, (t) => ({ d: t < 1 ? 1 : 0.3 }), (o, t) => { most = Math.max(most, o.lean); if (o.lean > NEAR.lean * 0.6) back = Math.min(back, t - 1); }); ok(back < 0.45 && most < NEAR.lean * 1.15, 'a phone in her face: she is back within half a second', `${back.toFixed(2)} s, ${most.toFixed(1)} degrees`);
  const o = go(f, 1, { d: 0.3 }); ok(o.stern > 0.6 && o.shut > 0.25 && o.wide < 0.05, 'and gives you the look'); const e = go(f, 3, { d: 1 }); ok(e.lean < 0.2 && e.stern < 0.05, 'then comes forward again'); }
{ const o = go(makeFeel(), 3, { d: 0.62 }); ok(o.lean === 0, 'an ordinary close shot is fine with her'); }
{ let jump = 0, last = 0; go(makeFeel(), 12, (t) => ({ d: 0.4 + 0.16 * Math.sin(t * 2) + 0.01 * Math.sin(t * 40) }), (o) => { jump = Math.max(jump, Math.abs(o.lean - last)); last = o.lean; }); ok(jump < 2.2, 'no jerks when the phone wavers at the edge', jump.toFixed(2)); }
{ let said = 0, at = 0; const f = makeFeel(); go(f, 6, (t) => ({ outs: t > 1 ? 1 : 0, say: () => { said++; } }), (o, t) => { if (said && !at) at = t; }); ok(said === 1 && at > 2.2 && at < 2.9, 'lights out: a pause, then one word', at.toFixed(2)); const g = makeFeel(); said = 0; go(g, 6, (t) => ({ outs: t > 1 ? 1 : 0, calm: true, say: () => { said++; } })); ok(!said, 'not in a serious moment'); }
{ const f = makeFeel(), a = go(f, 0.8, { sun: 1 }).squint, b = go(f, 8, { sun: 1 }).squint, c = go(f, 4, {}).squint; ok(a > 0.9 && b > 0.6 && b < 0.85 && c < 0.02, 'sun in her eyes: tight, then used to it, then gone', [a, b, c].map((x) => x.toFixed(2)).join()); }
console.log(bad ? `${bad} FAILED` : `PASS ${n}`); process.exit(bad ? 1 : 0);
