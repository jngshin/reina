// Reina's hair in motion. It works on whatever model is loaded, so every outfit gets it: nothing here is stored in the
// model file. Four parts: layered springs, a breeze, two loose wisps by her face, and a shine that slides as she moves.
import * as THREE from 'three';
import { VRMSpringBoneJoint, VRMSpringBoneLimitCone } from '@pixiv/three-vrm';

/* How each layer swings. rate = how quickly it answers her head (radians a second), root to tip: lower lags further behind.
   damp = how soon it settles (1 = no overshoot). fall = how much it hangs straight down rather than turning with her head
   (m/s2). wind = degrees each joint bends in the breeze; it adds up along a lock.
   bend = the most one joint may bend, so a hard turn makes a wave and never a hook. */
const LAYERS = {
  fringe: { rate: [20, 13], damp: 0.5, fall: 0.1, wind: 0.8, bend: 35 },
  side:   { rate: [15, 8.5], damp: 0.55, fall: 0.8, wind: 0.55, bend: 32 },
  back:   { rate: [12.5, 7], damp: 0.6, fall: 1, wind: 0.5, bend: 32 },
  wisp:   { rate: [24, 14], damp: 0.4, fall: 0.2, wind: 1.2, bend: 9 },
};
const TRAIL = 0.5; // how much of a drag-to-spin her hair is left behind by: 0 = it turns stiffly with her, 1 = it stays where it was
// calm: in a real room she walks and turns on her own feet, and hair that is thrown about there looks wrong beside real things.
// It answers faster, settles without overshooting, bends less and is hardly left behind by a turn.
const CALM = { rate: 3.2, damp: 1, wind: 0.6, bend: 0.25, trail: 0 };
// Her long hair is shaped to lie around her chest while she faces ahead. Carried along with a turned or tilted head, that shape
// sticks out into the air beside her, so between these two angles (degrees) each lock swings down as a whole until it hangs straight below its root.
// keep = how much of its own curve stays; bend = the most a joint may bend by then, as a share of the layer's own limit.
// tie = how far out her tie and shirt front hold a lock that falls across them, metres
const HANG = { from: 12, to: 34, keep: 0.7, bend: 1, tie: 0.094 };
const DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);

export function makeHair(vrm, calm = false) {
  const C = calm ? CALM : { rate: 1, damp: 0, wind: 1, bend: 1, trail: TRAIL };
  const mgr = vrm.springBoneManager, head = vrm.humanoid.getRawBoneNode('head');
  if (!mgr || !head) return { update: (dt) => mgr?.update(dt) };
  vrm.scene.updateMatrixWorld(true);
  const skull = head.getWorldPosition(new THREE.Vector3()), level = new THREE.Quaternion(), ahead = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3();
  vrm.scene.getWorldQuaternion(level).invert(); head.getWorldQuaternion(ahead).premultiply(level).invert(); // her head as it is when she faces ahead

  /* ---------- the locks ---------- */
  const at = new Map([...mgr.joints].filter((j) => /hair/i.test(j.bone.name) && j.child).map((j) => [j.bone, j]));
  const locks = [], ride = [...at.values()][0]?.center || vrm.scene;
  for (const j of at.values()) if (!j.center) { j.center = ride; j.setInitState(); }
  for (const [bone, first] of at) {
    if (at.has(bone.parent)) continue;
    const joints = [];
    for (let j = first; j; j = at.get(j.child)) joints.push(j);
    const root = bone.getWorldPosition(new THREE.Vector3()).sub(skull);
    const long = joints.reduce((s, j) => s + size(j), 0);
    locks.push(tune(joints, /wisp/i.test(bone.name) ? 'wisp' : long < 0.22 ? 'fringe' : root.z > 0.01 ? 'side' : 'back', root, locks.length));
  }
  function between(a, b) { return b.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(w)).normalize().applyQuaternion(level); } // a direction as seen from her body
  function size(j) { return j.bone.getWorldPosition(v).distanceTo(j.child.getWorldPosition(w)); }
  function tune(joints, layer, root, n) {
    const L = LAYERS[layer], own = 1 + 0.13 * Math.sin(n * 2.4 + 1); // no two locks keep quite the same time
    // the whole lock from root to tip, and how to turn that to point straight down
    const plumb = new THREE.Quaternion().setFromUnitVectors(between(joints[0].bone, joints[joints.length - 1].child), new THREE.Vector3(0, -1, 0));
    return joints.map((joint, i) => {
      const k = joints.length > 1 ? i / (joints.length - 1) : 1, rate = (L.rate[0] + (L.rate[1] - L.rate[0]) * k) * own * C.rate;
      joint.limit = new VRMSpringBoneLimitCone({ angle: L.bend * C.bend * DEG * (i ? 1 : 1.8) });
      joint.settings.gravityDir = new THREE.Vector3(0, -1, 0);
      return { joint, rate, limit: L.bend * DEG * (i ? 1 : 1.8), hang: layer === 'side' || layer === 'back' ? between(joint.bone, joint.child).applyQuaternion(plumb) : null, calm: layer === 'fringe' || layer === 'wisp' ? 0.4 : 1, // these stay off her eyes
         damp: Math.max(C.damp, L.damp), fall: L.fall, wind: L.wind * C.wind * DEG * (0.5 + 0.5 * k), len: size(joint), lag: i * 0.55 + n * 1.7 - root.x * 9 };
    });
  }

  addWisps();

  /* ---------- the breeze ----------
     Always a little air moving, with a longer breath of it every so often that crosses from one side to the other. */
  let t = Math.random() * 100, gust = 0, gustT = 9, gustLen = 1, gustSide = 1, nextGust = 4, before = 0, yaw = vrm.scene.rotation.y;
  function breeze(dt) {
    t += dt; gustT += dt; nextGust -= dt;
    if (nextGust <= 0) { gustT = 0; gustLen = 2.6 + Math.random() * 1.8; gustSide = Math.random() < 0.5 ? -1 : 1; nextGust = gustLen + 6 + Math.random() * 9; }
    const x = gustT / gustLen; gust = x < 1 ? Math.sin(x * Math.PI) ** 2 : 0;
  }

  /* ---------- hanging ---------- */
  const body = new THREE.Quaternion(), turn = new THREE.Quaternion(), unturn = new THREE.Quaternion(), want = new THREE.Vector3(), rest = new THREE.Vector3();
  const tieFront = vrm.scene.getObjectByName('Reina_TieFront'); let loose = 0;
  function readHead() {
    vrm.scene.getWorldQuaternion(body); head.getWorldQuaternion(turn).premultiply(unturn.copy(body).invert()).multiply(ahead);
    const k = Math.min(1, Math.max(0, (2 * Math.acos(Math.min(1, Math.abs(turn.w))) / DEG - HANG.from) / (HANG.to - HANG.from))); loose = vrm.scene.userData.hairLoose = k * k * (3 - 2 * k); if (tieFront) tieFront.shape.radius = 0.001 + HANG.tie * loose;
    v.set(0, 0, 1).applyQuaternion(turn); turn.setFromAxisAngle(UP, Math.atan2(v.x, v.z)); // only the way she faces counts from here: a tilted head doesn't tilt hanging hair
  }
  // what has to be added to a piece's own direction to make it hang
  function hanging(b) {
    const j = b.joint; want.set(b.hang.x * HANG.keep, b.hang.y, b.hang.z * HANG.keep).normalize().applyQuaternion(turn).applyQuaternion(body);
    rest.copy(j._boneAxis).applyQuaternion(j._initialLocalRotation).transformDirection(j.bone.parent.matrixWorld);
    return want.sub(rest).multiplyScalar(loose);
  }

  function step(dt) {
    breeze(dt); readHead();
    // three-vrm's springs behave differently at 30 and 60 pictures a second. Working the settings out from dt keeps her
    // hair the same on every phone, and through a dropped frame.
    const carry = before ? Math.min(2, dt / before) : 1; before = dt;
    for (const lock of locks) for (const b of lock) {
      const s = b.joint.settings, pull = b.rate * b.rate;
      s.stiffness = pull * b.len * dt;
      s.dragForce = 1 - Math.exp(-2 * b.damp * b.rate * dt) * carry;
      const sway = Math.sin(t * 1.15 - b.lag) + 0.6 * Math.sin(t * 1.87 - b.lag * 1.3 + 2), push = pull * b.len * b.wind;
      const air = push * (sway * (0.7 + gust * 0.5) + gust * gustSide * 2.6);
      const deep = push * 0.5 * Math.sin(t * 0.93 - b.lag * 0.8 + 4) * (1 + gust);
      s.gravityDir.set(air, -b.fall, deep);
      if (b.hang) { b.joint.limit.angle = b.limit * (C.bend + (HANG.bend - C.bend) * loose); if (loose) s.gravityDir.addScaledVector(hanging(b), pull * b.len); }
      s.gravityPower = dt; // a force, so not a unit direction
    }
    mgr.update(dt);
  }
  function update(dt) {
    // her springs are worked out relative to her whole body, so on their own they'd spin with her; this leaves the ends behind
    const turned = vrm.scene.rotation.y - yaw; yaw += turned;
    if (turned) for (const lock of locks) for (const { joint, calm } of lock) { joint._currentTail?.applyAxisAngle(UP, -turned * C.trail * calm); joint._prevTail?.applyAxisAngle(UP, -turned * C.trail * calm); }
    const n = Math.max(1, Math.ceil(dt / 0.04));
    for (let i = 0; i < n; i++) step(dt / n);
    moveShine();
  }

  /* ---------- wisps ----------
     One thin strand on each side, starting under the fringe where it can't be seen. Same material as the rest of her hair. */
  function addWisps() {
    const hair = findHair(); if (!hair) return;
    for (const W of WISPS) {
      const path = new THREE.CatmullRomCurve3(W.map((p) => new THREE.Vector3(...p).add(skull)));
      const N = 5, R = 20, bones = [];
      for (let i = 0; i <= N; i++) {
        const b = new THREE.Bone(); b.name = 'Reina_Wisp' + (W[0][0] < 0 ? 'R' : 'L') + i;
        const parent = bones[i - 1] || head; parent.add(b);
        b.position.copy(parent.worldToLocal(path.getPointAt(i / N))); b.updateWorldMatrix(false, false); bones.push(b);
      }
      const pos = [], nor = [], uv = [], si = [], sw = [], idx = [], p = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3();
      for (let r = 0; r <= R; r++) {
        const k = r / R; path.getPointAt(k, p); path.getTangentAt(k, d);
        out.set(p.x - skull.x, 0, p.z - skull.z + 0.02).normalize(); side.crossVectors(d, out).normalize(); out.crossVectors(side, d).normalize();
        const half = 0.0019 * Math.min(1, 0.35 + k * 3) * (1 - k) ** 0.6 + 0.00012;
        const f = Math.min(N - 0.001, k * N), a = Math.floor(f), mix = f - a;
        // three points across, the middle one raised, so it catches light like the other locks
        for (const c of [-1, 0, 1]) {
          v.copy(p).addScaledVector(side, c * half).addScaledVector(out, c ? 0 : half * 0.7); pos.push(v.x, v.y, v.z);
          v.copy(out).addScaledVector(side, c * 0.7).normalize(); nor.push(v.x, v.y, v.z);
          uv.push(0.9 + c * 0.01, 0.42 + k * 0.56);
          si.push(Math.max(0, a - 1), a, 0, 0); sw.push(0.5 * (1 - mix), 0.5 + 0.5 * mix, 0, 0);
        }
        if (r) for (const c of [0, 1]) { const q = r * 3 + c, o = q - 3; idx.push(o, o + 1, q, q, o + 1, q + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx);
      if (hair.vertexColors) g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(pos.length).fill(1), 3));
      const mesh = new THREE.SkinnedMesh(g, hair); mesh.name = 'Reina_Wisp'; mesh.frustumCulled = false;
      vrm.scene.add(mesh); mesh.updateWorldMatrix(true, false);
      // the points above are where they sit in the world now, so the skin is bound with no offset of its own
      mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
      const joints = [];
      for (let i = 0; i < N; i++) { bones[i].updateMatrix(); const j = new VRMSpringBoneJoint(bones[i], bones[i + 1]); j.center = ride; j.setInitState(); mgr.addJoint(j); joints.push(j); }
      locks.push(tune(joints, 'wisp', new THREE.Vector3(...W[0]), locks.length));
    }
  }

  /* ---------- the shine ----------
     Her hair already has a painted band of light. It used to be fixed like paint; now it slides along the strands when she
     nods, leans when she tilts, and is brightest on whichever locks face the light. */
  function hairMaterials() {
    const found = new Set();
    vrm.scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if (/hair/i.test(m.name) && m.emissiveMap && !m.isOutline && !/HairBack/.test(m.name)) found.add(m); });
    return [...found];
  }
  function findHair() { return hairMaterials()[0]; }
  const uShine = { value: new THREE.Vector3() };
  for (const m of hairMaterials()) {
    const compile = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.customProgramCacheKey = () => key.call(m) + ',shine';
    m.onBeforeCompile = (sh, r) => {
      const line = 'totalEmissiveRadiance *= texture2D( emissiveMap, emissiveMapUv ).rgb;';
      if (sh.fragmentShader.includes(line)) {
        sh.uniforms.uShine = uShine;
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uShine;\nvoid main() {').replace(line,
          `emissiveMapUv.y += uShine.x + uShine.y * nonPerturbedNormal.x;
          totalEmissiveRadiance *= texture2D( emissiveMap, emissiveMapUv ).rgb * mix( 0.45, 1.3, smoothstep( 0.35, 0.98, dot( nonPerturbedNormal, normalize( vec3( 0.3, 0.25, 0.9 ) ) ) ) );`);
      }
      compile.call(m, sh, r);
    };
    m.needsUpdate = true;
  }
  const q = new THREE.Quaternion(), q0 = head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const clamp = (x, m) => Math.max(-m, Math.min(m, x));
  function moveShine() {
    head.getWorldQuaternion(q).multiply(q0); // how far her head has turned from where it started
    v.set(0, 0, 1).applyQuaternion(q); w.set(1, 0, 0).applyQuaternion(q);
    uShine.value.set(clamp(-v.y * 0.42, 0.13), clamp(-w.y * 0.35, 0.1), 0);
  }

  return { update };
}

// Where each wisp runs, in metres from her head bone: x toward her left, y up, z forward.
const WISPS = [
  [[-0.06, 0.105, 0.0645], [-0.0605, 0.06, 0.067], [-0.0565, 0.02, 0.0715], [-0.054, -0.01, 0.0715], [-0.0575, -0.04, 0.073]],
  [[0.061, 0.105, 0.063], [0.0635, 0.06, 0.0655], [0.0605, 0.03, 0.0705], [0.058, 0.004, 0.071], [0.061, -0.022, 0.072]], // a touch shorter, so they never mirror
];
