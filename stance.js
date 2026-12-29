// How Reina stands: her weight on one leg, the way people really wait, instead of square on both.
// She changes legs slowly and rarely. In between nothing sways, so the pose reads well even in a very small picture.

import { makeGait } from './gait.js?v=20261229084926';
import { SEAT } from './sit.js?v=20261229084926';
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }; // soft start and stop
const DEG = Math.PI / 180;
// degrees and metres at full weight on one leg
// face: how far her whole body, feet included, is turned; her head stays toward you. nod: how far her head is lifted.
// close: how near her feet are, against straight under the hips. arms: where her hands rest (RESTS in hands.js)
export const STAND = { out: 0.018, hip: 4.5, turn: 8, spine: -4, chest: -4.6, twist: 3, tilt: 4, toes: 4, close: 0.52, soft: 0.004, every: [45, 90], takes: 2.6, face: 10, nod: 2, arms: { left: 'behind', right: 'behind' } };

export function makeStance(THREE, bone, rnd = Math.random, start = 0) { // start: which leg she begins on, as k below; 0 = either
  const R = (a, b) => a + rnd() * (b - a), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const hips = bone('hips'), legs = [], joint = makeGait(THREE);
  const home = hips?.position.clone();
  for (const side of ['left', 'right']) {
    const up = bone(side + 'UpperLeg'), lo = bone(side + 'LowerLeg'), ft = bone(side + 'Foot');
    if (!hips || !up || !lo || !ft) continue;
    const s = side === 'left' ? 1 : -1;
    // the ankle's place on the floor never moves, so her shoes stay planted while her weight changes
    legs.push({ s, up, lo, ft, a: lo.position.length(), b: ft.position.length(), knee: lo.position.clone(), shin: ft.position.clone(),
      floor: home.clone().add(up.position.clone().multiply(new THREE.Vector3(STAND.close, 1, 1))).add(lo.position).add(ft.position), aim: Q().setFromEuler(new THREE.Euler(0, (s * STAND.toes + STAND.face) * DEG, 0)) });
    legs[legs.length - 1].floor.sub(home).applyAxisAngle(new THREE.Vector3(0, 1, 0), STAND.face * DEG).add(home);
  }
  let from = start || (rnd() < 0.5 ? -1 : 1), to = from, x = 1, next = R(...STAND.every), k = from;

  // How far she sinks: until the leg she stands on is just straight. The other knee then bends by itself.
  function drop(at, qh, feet, ease = 0, soft = STAND.soft) { // ease: metres over which a leg that nearly runs out of length already pulls her down, so that it never snaps straight
    let y = Infinity;
    legs.forEach((l, i) => {
      const j = l.up.position.clone().applyQuaternion(qh).add(at), d = feet[i], reach = l.a + l.b - soft;
      y = Math.min(y, d.y + Math.sqrt(Math.max(0.2, reach * reach - (j.x - d.x) ** 2 - (j.z - d.z) ** 2)) - j.y);
    });
    return ease > 1e-4 ? -ease * Math.log(1 + Math.exp(-y / ease)) : Math.min(0, y);
  }
  // k: where her weight is, from -1 (her right leg) to 1 (her left leg). stride: how she is walking (walk.js), if she is
  const onFloor = (l, f) => V().set(f.x, l.floor.y + f.y, f.z), footOf = (l, w) => (l.s > 0 ? w.left : w.right), toes = [bone('leftToes'), bone('rightToes')];
  const locked = (at) => { const p = at - Math.floor(at); return smooth(Math.min(1, Math.max(0, (p - 0.2) / 0.24))) * (1 - smooth(Math.min(1, Math.max(0, (p - 0.47) / 0.17)))); }; // the back leg locks straight as it pushes her on
  function place(turned, stride, sit) {
    if (legs.length < 2) return; // sit: how far she has sat down, if she is
    const qh = Q().setFromEuler(new THREE.Euler(0, (k * STAND.turn + turned + STAND.face) * DEG, k * STAND.hip * DEG)), at = home.clone(); at.x += k * STAND.out * Math.cos(STAND.face * DEG); at.z -= k * STAND.out * Math.sin(STAND.face * DEG);
    const now = stride?.at(0), feet = legs.map((l) => (now ? onFloor(l, footOf(l, now)) : l.floor));
    if (now) { // her hips move as a real walker's do (gait.js)
      const g = now.big, standing = home.y - legs[0].floor.y; at.lerp(V().set(home.x + now.hips.x, legs[0].floor.y + standing + (now.hips.y - standing) * g ** 1.5, home.z + now.hips.z), now.go);
      qh.slerp(joint(now.gait, 'hips', now.cycle, Q(), false, g), now.go);
    }
    if (sit) { // onto a seat behind her: her feet stay where they are (sit.js)
      const low = legs[0].floor.y - 0.089, on = smooth(sit.low); at.set(at.x + (home.x - at.x) * on, at.y + (low + sit.height + SEAT.over + (sit.bump || 0) - at.y) * sit.low, at.z - SEAT.back * sit.back);
      qh.slerp(Q(), on * 0.7).premultiply(Q().setFromAxisAngle(V().set(1, 0, 0), sit.hips * DEG));
    }
    const y = drop(at, qh, feet, now ? now.go * (0.0025 * now.big + ((0.012 * Math.min(1, now.big * 3)) - 0.0025 * now.big) * (now.gait.run || 0)) : 0, now ? STAND.soft - 0.003 * now.go * now.big : STAND.soft); // walking, a leg may straighten a little more
    at.y += y; hips.position.copy(at); hips.quaternion.copy(qh);
    const back = qh.clone().invert();
    for (const [i, l] of legs.entries()) {
      const f = now && footOf(l, now), aim = f ? Q().setFromEuler(new THREE.Euler(f.pitch, f.yaw, 0, 'YXZ')) : l.aim; if (toes[l.s > 0 ? 0 : 1]) toes[l.s > 0 ? 0 : 1].rotation.x = f ? f.toe : 0;
      const d = feet[i].clone().sub(at).applyQuaternion(back).sub(l.up.position), len = Math.min(d.length(), l.a + l.b - 1e-4); d.normalize();
      const along = (l.a * l.a - l.b * l.b + len * len) / (2 * len), off = Math.sqrt(Math.max(0, l.a * l.a - along * along)) - (now?.gait.push ? now.gait.push * DEG * now.big * locked(now.cycle + (l.s > 0 ? 0 : 0.5)) * l.a * l.b / (l.a + l.b) : 0);
      const pole = V().set(l.s * (0.04 - (sit ? 0.16 * smooth(sit.low) : 0)), 0, 1); // knees together on a seat
      pole.addScaledVector(d, -pole.dot(d)).normalize();
      const knee = d.clone().multiplyScalar(along).addScaledVector(pole, off), shin = d.clone().multiplyScalar(len).sub(knee).normalize();
      l.up.quaternion.setFromUnitVectors(l.knee.clone().normalize(), knee.clone().normalize());
      l.lo.quaternion.setFromUnitVectors(l.shin.clone().normalize(), shin.applyQuaternion(l.up.quaternion.clone().invert()));
      l.ft.quaternion.copy(qh).multiply(l.up.quaternion).multiply(l.lo.quaternion).invert().multiply(aim);
    }
  }

  // turned: degrees her hips are turned away on top of that.
  // free: she is only waiting. A change of legs never starts while she talks, listens or has a hand up.
  function update(dt, free, turned = 0, stride = null, sit = null) {
    if (x < 1) x = Math.min(1, x + dt / STAND.takes);
    else if ((next -= dt) <= 0 && free) { from = to; to = -to; x = 0; next = R(...STAND.every); }
    k = from + (to - from) * smooth(x);
    place(turned, stride, sit);
    return k;
  }
  // where her feet rest, for planning a walk
  const rest = () => Object.fromEntries(legs.map((l) => [l.s > 0 ? 'left' : 'right', { x: l.floor.x, z: l.floor.z, yaw: (l.s * STAND.toes + STAND.face) * DEG }]));
  return { update, rest, get k() { return k; }, change() { next = 0; } };
}
