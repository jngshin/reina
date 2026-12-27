// From one tap to a seat (seat.js), in a pretend room of loose points. Run: node tests/seat.mjs
import { findSeat, slide, USUAL, DEEP } from '../seat.js';
let bad = 0, n = 0; const ok = (c, t, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t, x); }, deg = (a) => a * 180 / Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let z = 7; const R = () => (z = z * 16807 % 2147483647) / 2147483647, noisy = (x) => x + (R() - 0.5) * 0.03;
// a couch at (0, -2.5) facing h, seat this high, with so many points on its seat and its back; plus some on the floor and a wall
function room(h, height, seat, back) {
  const pts = [], add = (a, f, y) => pts.push({ x: noisy(a * Math.cos(h) + f * Math.sin(h)), y: noisy(y), z: noisy(-2.5 - a * Math.sin(h) + f * Math.cos(h)), w: 0.3 + R() * 0.7 });
  for (let i = 0; i < seat; i++) add((R() - 0.5) * 1.6, (R() - 0.5) * 0.5, height); for (let i = 0; i < back; i++) add((R() - 0.5) * 1.6, -0.33, height + R() * 0.4);
  for (let i = 0; i < 60; i++) pts.push({ x: (R() - 0.5) * 5, y: noisy(0), z: -1.9 + R() * 1.5, w: 0.6 }); return pts;
}
const eye = { x: 0.3, y: 1.45, z: 0 }, to = (x, y, zz) => { const d = { x: x - eye.x, y: y - eye.y, z: zz - eye.z }, l = Math.hypot(d.x, d.y, d.z); return { x: d.x / l, y: d.y / l, z: d.z / l }; };
for (const [h, height] of [[0, 0.42], [0.6, 0.5], [-0.8, 0.38], [0.2, 0.62]]) {
  const s = findSeat(eye, to(0, height, -2.5), room(h, height, 60, 50)); ok(s.sure && Math.abs(s.height - height) < 0.035 && Math.hypot(s.x + Math.sin(s.h) * DEEP, s.z + 2.5 + Math.cos(s.h) * DEEP) < 0.1, `a seat ${height} m high`, s.height.toFixed(2)); ok(Math.abs(deg(wrap(s.h - h))) < 22, `turned ${deg(h).toFixed(0)} degrees`, deg(s.h).toFixed(0));
}
{ const s = findSeat(eye, to(0, USUAL, -2.5), []); ok(!s.sure && s.height === USUAL && Math.hypot(s.x + Math.sin(s.h) * DEEP, s.z + 2.5 + Math.cos(s.h) * DEEP) < 0.01 && Math.abs(wrap(s.h - Math.atan2(0.3, 2.5))) < 0.01, 'nothing known: an ordinary seat, facing you'); }
{ const s = findSeat(eye, to(0, 0.45, -2.5), room(0, 0.45, 0, 0)); ok(!s.sure, 'an empty floor is no seat'); }
{ const s = findSeat(eye, to(0, 0.8, -2.83), room(0, 0.45, 60, 90)); ok(s.sure && Math.abs(s.z + 2.5) < 0.15, 'a tap on its back: she sits in front of that', s.z.toFixed(2)); }
ok(findSeat(eye, to(0, 0.33, -2.5), [], 0.33).height === 0.33, 'a height you set by hand is the next guess');
ok(findSeat(eye, { x: 0, y: 0.1, z: -1 }, []) === null, 'a tap on the wall is no seat'); ok(findSeat(eye, to(0, 0.45, -12), []) === null, 'nor is one across the street');
{ const m = slide(eye, to(0, 0.45, -2.5), to(0.2, 0.45, -2.4), 0.45); ok(Math.abs(m.x - 0.2) < 1e-6 && Math.abs(m.z - 0.1) < 1e-6, 'a finger moves her as far as it goes'); }
console.log(bad ? `${bad} FAILED` : `PASS ${n}`); process.exit(bad ? 1 : 0);
