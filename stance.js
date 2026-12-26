// How Reina stands: her weight on one leg, the way people really wait, instead of square on both.
// She changes legs slowly and rarely. In between nothing sways, so the pose reads well even in a very small picture.

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }; // soft start and stop
const DEG = Math.PI / 180;
// degrees and metres at full weight on one leg
// face: how far her whole body, feet included, is turned; her head stays toward you. nod: how far her head is lifted.
// close: how near her feet are, against straight under the hips. arms: where her hands rest (RESTS in hands.js)
export const STAND = { out: 0.018, hip: 4.5, turn: 8, spine: -4, chest: -4.6, twist: 3, tilt: 4, toes: 4, close: 0.52, soft: 0.004, every: [45, 90], takes: 2.6, face: 10, nod: 2, arms: { left: 'behind', right: 'behind' } };

export function makeStance(THREE, bone, rnd = Math.random, start = 0) { // start: which leg she begins on, as k below; 0 = either
  const R = (a, b) => a + rnd() * (b - a), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const hips = bone('hips'), legs = [];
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

  // k: where her weight is, from -1 (her right leg) to 1 (her left leg)
  function place(turned) {
    if (legs.length < 2) return;
    const qh = Q().setFromEuler(new THREE.Euler(0, (k * STAND.turn + turned + STAND.face) * DEG, k * STAND.hip * DEG)), at = home.clone(); at.x += k * STAND.out * Math.cos(STAND.face * DEG); at.z -= k * STAND.out * Math.sin(STAND.face * DEG);
    // she sinks until the leg she stands on is just straight; the other knee then bends by itself
    let y = Infinity;
    for (const l of legs) {
      const j = l.up.position.clone().applyQuaternion(qh).add(at), d = l.floor, reach = l.a + l.b - STAND.soft;
      y = Math.min(y, d.y + Math.sqrt(reach * reach - (j.x - d.x) ** 2 - (j.z - d.z) ** 2) - j.y);
    }
    at.y += Math.min(0, y); hips.position.copy(at); hips.quaternion.copy(qh);
    const back = qh.clone().invert();
    for (const l of legs) {
      const d = l.floor.clone().sub(at).applyQuaternion(back).sub(l.up.position), len = Math.min(d.length(), l.a + l.b - 1e-4); d.normalize();
      const along = (l.a * l.a - l.b * l.b + len * len) / (2 * len), off = Math.sqrt(Math.max(0, l.a * l.a - along * along));
      const pole = V().set(l.s * 0.04, 0, 1); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const knee = d.clone().multiplyScalar(along).addScaledVector(pole, off), shin = d.clone().multiplyScalar(len).sub(knee).normalize();
      l.up.quaternion.setFromUnitVectors(l.knee.clone().normalize(), knee.clone().normalize());
      l.lo.quaternion.setFromUnitVectors(l.shin.clone().normalize(), shin.applyQuaternion(l.up.quaternion.clone().invert()));
      l.ft.quaternion.copy(qh).multiply(l.up.quaternion).multiply(l.lo.quaternion).invert().multiply(l.aim);
    }
  }

  // turned: degrees her hips are turned away on top of that.
  // free: she is only waiting. A change of legs never starts while she talks, listens or has a hand up.
  function update(dt, free, turned = 0) {
    if (x < 1) x = Math.min(1, x + dt / STAND.takes);
    else if ((next -= dt) <= 0 && free) { from = to; to = -to; x = 0; next = R(...STAND.every); }
    k = from + (to - from) * smooth(x);
    place(turned);
    return k;
  }
  return { update, get k() { return k; }, change() { next = 0; } };
}
