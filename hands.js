// Reina's hands: how the fingers rest, the shapes they make, and which gesture goes with what she is saying.
// makeHands() moves the bones. makeTalk() decides what to do while she speaks (no 3D in it).

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

/* ---------- shapes ----------
   A gesture is a place for the wrist (metres from a bone), which way the elbow, fingers and palm point, and a hand shape.
   Written for her right hand; the left one is a mirror image. x: toward her left, y: up, z: toward you.
   shape: how far index, middle, ring and little finger curl (0 straight, 1 fist), how far they fan out, and the thumb
   (out in front of the palm, across it, bent). Where that is too rough, exact angles in radians can be given instead: index
   [knuckle, middle joint, end joint], apart [index, middle, ring, little sideways], thumbAt [base x, y, z, middle, end],
   bend [[knuckle, middle joint, end joint] or null for each finger], lean [each finger rolled toward its neighbours]. */
// Light hands: the index leads, the middle and ring finger sink a little, the little finger floats, and they stay close together.
const LOOSE = { curl: [0.15, 0.25, 0.32, 0.29], fan: 0.15, thumb: [0.2, 0.25, 0.2] };
const OUT = [0.16, 0.14, 0.21, 0.07, 0.16]; // an open thumb, measured from a real spread hand: 40 degrees from the index finger, nearly straight
const OPEN = { curl: [0.06, 0.16, 0.22, 0.13], fan: 0.3, thumb: [0, 0, 0], thumbAt: OUT };
const FIST = [1.35, 1.1, 0.55];
// One finger up, matched to photos of real pointing hands: the other three closed into the palm, leaning in so that they lie
// against each other, and the thumb across them.
const POINT = { curl: [0.03, 1, 1, 1], bend: [null, [1.4, 2.05, 1], [1.5, 2.1, 1], [1.6, 2.1, 1]], lean: [0, 0.15, 0.03, -0.12], fan: 0, thumb: FIST, thumbAt: [0.85, -0.6, 0.7, -0.9, -0.7] };
export const POSES = {
  // while she waits (habits.js times these)
  tie: { from: 'upperChest', swing: 0.12, at: [-0.052, 0.058, 0.158], elbow: [-0.75, -1, 1.2], fingers: [0.75, 0.62, -0.62], palm: [0.25, 0, -1], shape: { curl: [0.36, 0.5, 0.56, 0.6], fan: 0, thumb: [0.4, 0.4, 0.25] } },
  stretch: { free: true, shape: { curl: [0.04, 0.07, 0.1, 0.12], fan: 0.8, thumb: [0, 0, 0], thumbAt: OUT } }, // the arms are moved in avatar.js
  yawn: { from: 'head', swing: 0.09, at: [-0.056, -0.043, 0.235], elbow: [-0.7, -1, 0.3], fingers: [0.9, 0.42, -0.65], palm: [0, 0.05, -1], shape: { curl: [0.06, 0.08, 0.1, 0.14], fan: 0.1, thumb: [0.2, 0.2, 0.1] } },
  // reactions (reactions.js)
  chin: { from: 'head', swing: 0.14, at: [-0.042, -0.089, 0.109], elbow: [-0.9, -1, 0.6], fingers: [0.532, 0.548, -0.145], palm: [0.901, 0.697, -0.735], shape: { curl: [0.6, 0.67, 0.78, 0.82], index: [1.116, 0.932, 0.728], fan: 0, thumb: [0, 0, 0], thumbAt: [-0.155, -0.346, 0.061, -0.045, -0.326] } }, // the curled index under her chin, the thumb on the front of it
  lips: { from: 'head', swing: 0.09, at: [-0.055, -0.092, 0.165], elbow: [-0.65, -1, 0.8], fingers: [0.5, 0.85, -0.2], palm: [0.1, 0, -1], shape: { curl: [0.09, 0.17, 0.25, 0.22], fan: 0.1, thumb: [0.2, 0.25, 0.2] } },
  idea: { at: [-0.170, 0.065, 0.120], elbow: [-0.35, -1, -0.15], fingers: [0.02, 1, 0.18], palm: [0.6, 0, 0.75], shape: POINT },
  // riding along in a car (makeRide in sit.js)
  rest: { from: 'head', face: true, lap: true, swing: 0.1, at: [-0.05, -0.085, 0.09], elbow: [-0.55, -0.9, 0.6], fingers: [0.62, 0.5, 0.1], palm: [0.55, 0.75, -0.5], shape: { curl: [0.72, 0.8, 0.88, 0.92], fan: 0, thumb: [0.3, 0.3, 0.3] } }, // her chin on her loose fist
  knob: { lap: true, swing: 0.04, at: [-0.24, 0.06, 0.5], elbow: [-0.7, -1, -0.3], fingers: [0.1, -0.08, 1], palm: [0.55, -0.8, 0], shape: { curl: [0.42, 0.46, 0.6, 0.66], fan: 0, thumb: [0, 0, 0], thumbAt: [0.6, -0.1, 0.25, -0.2, -0.3] } },
  // while she talks
  offer: { at: [-0.170, -0.030, 0.150], elbow: [-0.45, -1, -0.3], fingers: [-0.3, 0.6, 0.65], palm: [0.3, 0.6, 0.45], shape: OPEN },
  beat: { at: [-0.125, -0.015, 0.190], elbow: [-0.7, -1, 0], fingers: [0.3, 0.8, 0.45], palm: [0.85, -0.25, 0.2], shape: { curl: [0.1, 0.24, 0.33, 0.26], fan: 0.15, thumb: [0.25, 0.2, 0.2] } },
  one: { at: [-0.172, 0.030, 0.125], elbow: [-0.35, -1, -0.15], fingers: [0.06, 1, 0.2], palm: [0.55, 0, 0.8], shape: POINT },
  two: { at: [-0.172, 0.030, 0.125], elbow: [-0.35, -1, -0.15], fingers: [0.02, 1, 0.18], palm: [0.2, 0, 1], shape: { curl: [0.02, 0.04, 1, 1], bend: [null, null, [1.5, 2.1, 1], [1.48, 2.1, 1]], lean: [0, 0, 0.05, -0.1], apart: [0.2, -0.16, 0, 0], thumb: FIST, thumbAt: [0.8, -0.42, 0.62, -0.85, -0.85] } },
  three: { at: [-0.172, 0.030, 0.125], elbow: [-0.35, -1, -0.15], fingers: [0.04, 1, 0.18], palm: [0.3, 0, 0.95], shape: { curl: [0.03, 0.05, 0.1, 1], bend: [null, null, null, [1.5, 2, 1]], lean: [0, 0, 0, -0.1], fan: 0.5, thumb: FIST, thumbAt: [0.85, -0.6, 0.75, -0.95, -0.55] } },
  self: { at: [-0.062, 0.000, 0.150], elbow: [-0.8, -1, 0.35], fingers: [0.88, 0.42, -0.12], palm: [0.05, 0, -1], shape: { curl: [0.06, 0.14, 0.2, 0.13], fan: 0.2, thumb: [0.1, 0.15, 0.15] } },
  you: { at: [-0.140, -0.025, 0.190], elbow: [-0.5, -1, -0.2], fingers: [0.05, 0.55, 0.8], palm: [0.55, 0.6, -0.1], shape: OPEN },
  small: { at: [-0.150, 0.025, 0.170], elbow: [-0.7, -1, 0], fingers: [0.15, 1, 0.15], palm: [0.8, 0, 0.6], shape: { curl: [0.4, 0.24, 0.2, 0.1], index: [0.77, 0.52, 0.14], apart: [-0.05, 0, -0.1, -0.24], thumb: [0, 0, 0], thumbAt: [0.77, -0.07, 0.28, -0.14, -0.26] } },
  wave: { at: [-0.178, 0.045, 0.115], elbow: [-0.35, -1, -0.15], fingers: [-0.08, 1, 0.18], palm: [0.15, 0, 1], shape: { curl: [0.07, 0.1, 0.15, 0.17], apart: [0.13, 0.02, -0.06, -0.2], thumb: [0, 0, 0], thumbAt: OUT } },
  brush: { at: [-0.172, 0.005, 0.145], elbow: [-0.6, -1, -0.2], fingers: [-0.1, 0.9, 0.35], palm: [0.45, -0.1, 0.8], shape: { curl: [0.08, 0.18, 0.26, 0.2], fan: 0.2, thumb: [0.2, 0.2, 0.2] } },
  shrug: { at: [-0.150, -0.045, 0.115], elbow: [-0.4, -1, -0.4], fingers: [-0.5, 0.5, 0.55], palm: [0.3, 0.75, 0.3], shape: OPEN },
  wide: { at: [-0.150, -0.005, 0.135], elbow: [-0.55, -1, -0.2], fingers: [-0.05, 0.85, 0.4], palm: [0.95, 0.1, 0.3], shape: { curl: [0.06, 0.15, 0.21, 0.12], fan: 0.35, thumb: [0, 0, 0], thumbAt: OUT } },
};

// How her arms rest while she stands, under everything above. Places are from her hips and turn with her.
const SOFT = { curl: [0.14, 0.2, 0.26, 0.28], fan: 0.05, thumb: [0.45, 0.35, 0.3] };
export const RESTS = {
  behind: { from: 'hips', back: true, at: [-0.075, 0.02, -0.16], elbow: [-1, 0, -0.4], fingers: [0.8, -0.55, -0.1], palm: [0, 0.1, -1], shape: SOFT },
  lap: { from: 'hips', at: [-0.045, 0.09, 0.165], elbow: [-0.8, -0.4, -0.6], fingers: [0.72, -0.12, 0.6], palm: [0, -1, 0.1], shape: SOFT }, // one hand over the other
  knee: { from: 'UpperLeg', at: [-0.008, -0.285, 0.1], elbow: [-0.6, -0.25, -0.6], fingers: [0.2, -0.3, 0.92], palm: [0, -0.96, -0.28], shape: SOFT }, // on her own knee
  under: { from: 'hips', at: [-0.045, 0.066, 0.18], elbow: [-0.8, -0.4, -0.6], fingers: [0.78, -0.1, 0.5], palm: [0, -1, 0.1], shape: SOFT },
};

/* ---------- bones ---------- */
const BEND = 0.75;
const FINGERS = ['Index', 'Middle', 'Ring', 'Little'], FAN = [0.16, 0.03, -0.1, -0.24];
const CLOSE = [-0.02, 0, 0.115, 0.215]; // her slim fingers start far apart, so without a spread they turn in a little and nearly touch, as real ones do
export function makeHands(THREE, bone) {
  const V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), M = new THREE.Matrix4();
  const basis = (x, y) => { const X = x.clone().normalize(), Y = y.clone().addScaledVector(X, -y.dot(X)).normalize(); return Q().setFromRotationMatrix(M.makeBasis(X, Y, V().crossVectors(X, Y))); };
  // turn a joint to a direction in space, then mix that with the pose it already had
  function turn(node, q, w) { const p = Q(); node.parent.getWorldQuaternion(p); node.quaternion.slerp(p.invert().multiply(q), w); }

  // a shape as one flat list of angles, so shapes can be mixed: 3 bends and 1 sideways for each finger, then 5 for the thumb
  const flat = (h) => {
    const [front, over, bend] = h.thumb, out = [];
    h.curl.forEach((c, i) => out.push(...(h.bend?.[i] || i === 0 && h.index || bends(c)), h.apart ? h.apart[i] : (FAN[i] * h.fan + CLOSE[i] * (1 - h.fan)) * (1 - Math.min(1, c * 1.2))));
    return [...out, ...(h.thumbAt || [front * 0.5, -over * 0.5, front * 0.5, -(over * 0.45 + bend * 0.5), -bend * 1.1]), ...(h.lean || [0, 0, 0, 0])];
  };
  const bends = (c) => [c * 1.35, c * 1.75, c * Math.min(1.05, 0.45 + c)]; // the ends stay long until the finger really curls
  const closed = flat({ curl: [0.8, 0.86, 0.9, 0.9], fan: 0, thumb: [0.5, 0.45, 0.4], thumbAt: [0.4, -0.35, 0.3, -0.4, -0.35] });
  const loose = flat(LOOSE), carried = flat({ ...SOFT, curl: [0.2, 0.31, 0.38, 0.42], thumbAt: [0.3, -0.35, 0.15, -0.25, -0.25] }); // carried: while she walks, the thumb along her hand
  const phase = Array.from({ length: 16 }, () => Math.random() * 6.283);
  const now = { left: loose.slice(), right: loose.slice() }, vel = { left: loose.map(() => 0), right: loose.map(() => 0) };
  let t = 0;
  const stir = { left: { at: 2, f: 0, x: 9, size: 0 }, right: { at: 5, f: 0, x: 9, size: 0 } };

  // Fingers: each eases toward the shape on its own, the index first and the little finger last, and they trail a little
  // behind the hand as it moves (drag), so a gesture runs out through the fingertips. When nothing is asked of them they hang loose, drift a little, and now and then one of them moves.
  function fingers(side, loose, shape, w, dt, drag = 0) {
    const s = side === 'right' ? -1 : 1, i0 = side === 'right' ? 8 : 0, a = now[side], v = vel[side], g = shape ? flat(shape) : loose, st = stir[side];
    st.at -= dt; st.x += dt;
    if (st.at <= 0) { st.at = 4 + Math.random() * 9; st.x = 0; st.f = Math.floor(Math.random() * 4); st.size = 0.07 + Math.random() * 0.1; }
    const steps = Math.max(1, Math.ceil(dt * 60)), h = dt / steps;
    for (let i = 0; i < a.length; i++) {
      const to = loose[i] + (g[i] - loose[i]) * w, r = i < 16 ? 17 - (i >> 2) * 2.6 : 13; // critically damped: no wobble, soft start
      for (let n = 0; n < steps; n++) { v[i] += (r * r * (to - a[i]) - 2 * r * v[i]) * h; a[i] += v[i] * h; }
    }
    const life = 1 - 0.65 * w, wave = t * 0.47 + phase[i0 + 5];
    for (let i = 0; i < 4; i++) {
      const own = (Math.sin(t * 0.55 + phase[i0 + i]) + 0.6 * Math.sin(t * 0.93 + phase[i0 + i] * 2)) * 0.02 * life;
      const d = Math.abs(i - st.f), flick = st.x < 1.1 ? Math.sin(st.x / 1.1 * Math.PI) ** 2 * st.size * [1, 0.45, 0.12, 0][d] * life : 0; // neighbours follow a little
      const [k, m, e, out] = a.slice(i * 4), more = own + flick + drag * (0.5 + i * 0.25) * (1 - Math.min(1, m / 1.75)), f = side + FINGERS[i];
      bone(f + 'Proximal')?.rotation.set(a[21 + i], -s * out, -s * Math.max(0, k + more * 1.35));
      bone(f + 'Intermediate')?.rotation.set(0, 0, -s * Math.max(0, m + more * 1.75));
      bone(f + 'Distal')?.rotation.set(0, 0, -s * Math.max(0, e + more * 0.6));
    }
    const [x, y, z, mid, end] = a.slice(16, 21);
    bone(side + 'ThumbMetacarpal')?.rotation.set(x, -s * (y + Math.sin(wave) * 0.02 * life), -s * z);
    bone(side + 'ThumbProximal')?.rotation.set(0, -s * mid, 0);
    bone(side + 'ThumbDistal')?.rotation.set(0, -s * end, 0);
  }
  // hanging by her side: forearm turned slightly in, wrist soft
  function rest(side, w = 1) {
    const s = side === 'right' ? -1 : 1, lo = bone(side + 'LowerArm'), hd = bone(side + 'Hand'), k = side === 'right' ? 0 : 3;
    if (lo) { lo.rotation.x += 0.22 * w; lo.rotation.y -= s * 0.2 * w; }
    if (hd) hd.rotation.set(0.05 + Math.sin(t * 0.31 + phase[k]) * 0.03, s * 0.04, -s * (0.1 * w - 0.35 * (1 - w) + Math.sin(t * 0.43 + phase[k + 1]) * 0.03));
  }

  // a sleeve turns about its arm at an easy pace, whatever pose comes next. The hand stays as it is
  const rolled = { left: null, right: null };
  function roll(side, dt) {
    const lo = bone(side + 'LowerArm'), hd = bone(side + 'Hand'); if (!lo || !hd) return; lo.updateWorldMatrix(true, true);
    const is = lo.getWorldQuaternion(Q()), hand = hd.getWorldQuaternion(Q()), was = rolled[side];
    if (was) { const x = V(1, 0, 0); was.premultiply(Q().setFromUnitVectors(x.clone().applyQuaternion(was), x.applyQuaternion(is))).slerp(is, 1 - Math.exp(-dt / 0.14)); turn(lo, was, 1); lo.updateMatrixWorld(true); turn(hd, hand, 1); }
    rolled[side] = was || is;
  }
  // half of a twist; a twist past a quarter turn counts for less and less, so that it never flips over to the other way round
  function half(q) { const a = 2 * Math.atan2(q.x, q.w), phi = Math.atan2(Math.sin(a), Math.cos(a)); return q.setFromAxisAngle(V(1, 0, 0), phi / 2 * smooth((Math.PI - Math.abs(phi)) / 1.6)); }
  // call with the body facing forward (no spin) and its pose for this frame already set
  // p: {at, elbow, fingers, palm} as vectors in space, w: how far into the gesture
  function reach(root, side, p, w, free, swing = 0.05, back = false, round = 0) { // back: the shoulder goes back instead of forward. round: coming from behind her, how far out it passes her side
    const right = side === 'right', s = right ? -1 : 1, up = bone(side + 'UpperArm'), lo = bone(side + 'LowerArm'), hd = bone(side + 'Hand');
    if (!up || !lo || !hd) return;
    const sh = bone(side + 'Shoulder'); if (sh) sh.rotation.y = back ? s * 0.25 * w : sh.rotation.y * (1 - w) - s * 0.3 * w; // the shoulder comes forward too, or the sleeve pinches at the armpit
    root.updateMatrixWorld(true);
    const A = up.getWorldPosition(V()), a = lo.position.length(), b = hd.position.length();
    // The hand travels from her side in a shallow arc in front of her; mixing the joints' angles instead would swing the arm out sideways.
    const elbow = lo.getWorldPosition(V()).sub(A), from = hd.getWorldPosition(V()), was = hd.getWorldQuaternion(Q());
    const past = round && V(A.x + s * round, (from.y + p.at.y) / 2, A.z + 0.06); // beside her, so the hand goes around her and not through her jacket
    const way = from.lerp(p.at, w); if (past) way.addScaledVector(past.sub(hd.getWorldPosition(V()).lerp(p.at, 0.5)), 2 * w * (1 - w)); way.z += Math.sin(Math.min(1, w) * Math.PI) * swing; // further out for hands that end up close to her, so that the arm clears her jacket on the way
    way.x += s * Math.sin(Math.min(1, w * 2.2) * Math.PI) * 0.025; // and a little out to the side as it passes her hip
    const d = way.sub(A), len = Math.min(d.length(), (a + b) * 0.995); d.normalize();
    const x = (a * a - b * b + len * len) / (2 * len), y = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = (round ? elbow.normalize() : V(-0.25 * -s, -0.2, -1)).lerp(p.elbow, w); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const E = A.clone().addScaledVector(d, x).addScaledVector(pole, y), H = A.clone().addScaledVector(d, len);
    const upX = E.clone().sub(A).multiplyScalar(s), loX = H.clone().sub(E).multiplyScalar(s), fwd = V(0, 0, 1);
    // a wrist only bends so far, and past that you could see up her sleeve
    const f = p.fingers.clone().normalize(), along = loX.clone().multiplyScalar(s).normalize(), off = f.angleTo(along);
    if (!free && off > BEND) f.lerp(along, 1 - Math.sin(BEND) / Math.max(Math.sin(off), 0.2) * 0.9).normalize();
    const qh = basis(f.multiplyScalar(s), p.palm.clone().negate()), mid = was.clone().slerp(qh, w ** 1.5);
    const bring = (node, x) => { const is = node.getWorldQuaternion(Q()); return Q().setFromUnitVectors(V(1, 0, 0).applyQuaternion(is), x.clone().normalize()).multiply(is); }; // from her lap an arm points ahead, where a sleeve worked out from "ahead" would flip over: it keeps the turn it had
    const qu = p.lap ? bring(up, upX) : basis(upX, V().crossVectors(fwd, upX)).multiply(Q().setFromAxisAngle(V(1, 0, 0), s * 0.3));
    // the forearm takes half of the wrist's twist, as a real one does
    const plain = p.lap ? bring(lo, loX) : basis(loX, V().crossVectors(fwd, loX)), twisted = basis(loX, V(0, 1, 0).applyQuaternion(mid));
    const ql = p.lap ? plain.multiply(half(plain.clone().invert().multiply(twisted))) : plain.slerp(twisted, 0.5);
    // the wrist turns a little after the arm has set off
    const ease = smooth(w / (p.lap ? 0.5 : 0.22)), twist = smooth(w / 0.5);
    if (round) { // coming from behind her the hand keeps exactly to its way, and only the sleeves turn in later
      for (const [node, x, q] of [[up, upX, qu], [lo, loX, ql]]) {
        const is = node.getWorldQuaternion(Q()), dir = V(1, 0, 0).applyQuaternion(is);
        turn(node, Q().setFromUnitVectors(dir, x.clone().normalize()).multiply(is).slerp(q, twist), 1); node.updateMatrixWorld(true);
      }
      return turn(hd, mid, 1);
    }
    turn(up, qu, ease); up.updateMatrixWorld(true); turn(lo, ql, ease); lo.updateMatrixWorld(true); turn(hd, mid, ease);
  }

  // How the wrist has just been moving, a moment late. The hand hangs back behind it and then settles.
  const flow = { left: { p: null, v: V(), a: V() }, right: { p: null, v: V(), a: V() } };
  function follow(side, dt) {
    const f = flow[side], p = bone(side + 'Hand').getWorldPosition(V());
    const to = f.p && dt > 0 ? p.clone().sub(f.p).divideScalar(dt).clampLength(0, 0.9) : V(); f.p = p;
    const r = 13, n = Math.max(1, Math.ceil(dt * 60)), h = dt / n;
    for (let i = 0; i < n; i++) { f.a.addScaledVector(to.clone().sub(f.v), r * r * h).addScaledVector(f.a, -2 * r * h); f.v.addScaledVector(f.a, h); }
  }

  // Where a gesture's wrist goes, in space. Going from one gesture straight to the next slides between them.
  const KEYS = ['at', 'elbow', 'fingers', 'palm'], held = { left: null, right: null };
  function placed(side, pose) {
    const s = side === 'right' ? -1 : 1, from = bone(pose.from || 'upperChest') || bone(side + pose.from) || bone('chest'), mir = (a) => V(a[0] * -s, a[1], a[2]);
    const face = pose.face ? new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(...['x', 'z'].map((k) => V(0, 0, 1).transformDirection(from.matrixWorld)[k]))) : null, mir2 = (a) => (face ? mir(a).applyQuaternion(face) : mir(a)); // face: the hand turns with her face
    return { at: from.localToWorld(mir(pose.at)), elbow: mir(pose.elbow).normalize(), fingers: mir2(pose.fingers).normalize(), palm: mir2(pose.palm).normalize(), lap: pose.lap };
  }
  function aim(side, pose, dt, slide) {
    const goal = placed(side, pose);
    const h = held[side];
    if (!h || !slide) { held[side] = { ...goal, v: { at: V(), elbow: V(), fingers: V(), palm: V() } }; return held[side]; }
    const r = 10, steps = Math.max(1, Math.ceil(dt * 60)), k = dt / steps;
    for (const n of KEYS) for (let i = 0; i < steps; i++) { h.v[n].addScaledVector(goal[n].clone().sub(h[n]), r * r * k).addScaledVector(h.v[n], -2 * r * k); h[n].addScaledVector(h.v[n], k); }
    return h;
  }

  /* arms: {left|right: {name, w, dx, dy, bend, twist}}. dx, dy move the wrist (metres), bend tips the hand forward and
     twist swings it sideways (radians); those carry the small beats on her words. */
  // base: where her arms rest; how much of that (0 while they swing as she walks)
  function update(root, dt, arms, base, much = 1, run = false) { // run: she jogs, hands half closed
    t += dt;
    let ready = false;
    for (const side of ['left', 'right']) {
      const a = arms[side], pose = a && POSES[a.name];
      rest(side, pose?.free ? 1 - a.w : 1);
      const under = base && RESTS[base[side]];
      const keep = (pose?.free ? 1 - a.w : 1) * much; // where this arm rests; a gesture sets off from there
      if (under?.at && keep > 0.001) {
        const p = placed(side, under), hips = (bone(under.from) || bone('hips')).getWorldQuaternion(Q()); hips.normalize();
        for (const n of ['elbow', 'fingers', 'palm']) p[n].applyQuaternion(hips); p.lap = base.soft;
        reach(root, side, p, much < 1 && under.back ? keep * keep * (3 - 2 * keep) : keep, true, 0, under.back, under.back && much < 1 ? 0.16 : 0); ready = false;
      }
      if (pose && !pose.free && a.w > 0.001) {
        if (!ready) { root.updateMatrixWorld(true); ready = true; }
        const s = side === 'right' ? -1 : 1, p = aim(side, pose, dt, a.w > 0.05), q = {};
        for (const n of KEYS) q[n] = p[n].clone(); q.lap = pose.lap;
        q.at.x += -s * (a.dx || 0); q.at.y += a.dy || 0;
        const over = V().crossVectors(q.fingers, q.palm).normalize();
        if (a.bend) { q.fingers.applyAxisAngle(over, a.bend); q.palm.applyAxisAngle(over, a.bend); }
        if (a.roll) q.palm.applyAxisAngle(q.fingers.clone().normalize(), a.roll); // turning a knob
        if (a.twist) q.fingers.applyAxisAngle(q.palm.clone().normalize(), a.twist * s);
        q.fingers.addScaledVector(flow[side].v, -0.6).normalize();
        const w = Math.min(1, a.w), far = under?.back; // from behind her back the way is longer, so the hand sets off more gently
        reach(root, side, q, far ? w * w * (3 - 2 * w) : w, !!pose.from, pose.swing, false, far ? 0.16 : 0);
        bone(side + 'Hand')?.updateMatrixWorld(true); if (dt) follow(side, dt);
      } else { held[side] = null; flow[side].p = null; flow[side].v.set(0, 0, 0); flow[side].a.set(0, 0, 0); }
      if (base?.soft) roll(side, dt); else rolled[side] = null;
      fingers(side, under?.shape && much > 0.5 ? flat(under.shape) : much < 1 ? (run ? closed : carried) : loose, pose?.shape, pose ? smooth(a.w * 1.15 - 0.15) : 0, dt, Math.min(0.22, flow[side].v.length() * 0.3));
    }
  }
  return { update };
}

/* ---------- gestures while she talks ----------
   She doesn't talk with her hands all the time: about one gesture a sentence at most, often none, and never the same one
   twice running. Some words call for a certain gesture; otherwise a stressed word may get a plain one. Each starts about
   half a second early, so that the hand arrives on the word. */
const CUES = [ // [what she is about to say, gesture, how often, only at the start of a clause]
  [/^(first|firstly|first of all|number one|one thing|one reason|rule one)\b/, 'one', 0.9, true],
  [/^(second|secondly|number two)\b/, 'two', 0.9, true], [/^two (things|reasons|options|ways|kinds|words|choices|problems)\b/, 'two', 0.9],
  [/^(third|thirdly|number three)\b/, 'three', 0.9, true], [/^three (things|reasons|options|ways|kinds|words|choices|problems)\b/, 'three', 0.9],
  [/^(i don't know|i have no idea|no idea|who knows|whatever|not sure|i guess|why not|either way|don't ask me|your call)\b/, 'shrug', 0.75],
  [/^(bye|goodbye|good night|goodnight|see you|good morning|welcome back)\b/, 'wave', 0.8, true],
  [/^(no|nope|nah|never mind|forget it|absolutely not|not happening|don't bother|please)\b/, 'brush', 0.55, true],
  [/^(actually|technically|listen|look|remember|wait|correction|for the record)\b/, 'one', 0.5, true],
  [/^(a little|a bit|a tiny|slightly|barely|just a|almost)\b/, 'small', 0.6],
  [/^(everything|everyone|huge|enormous|massive|the whole|the entire|so much|so many|all of)\b/, 'wide', 0.5],
  [/^(i|i'm|i've|i'd|i'll) (love|like|think|prefer|want|feel|mean|was|promise|happen|missed|would)\b|^(my favorite|honestly|personally)\b/, 'self', 0.35],
  [/^(you|you're|you've|you'll|your)\b/, 'you', 0.2],
];
const HELLO = /^(hi|hey|hello)\b/;
const PLAIN = { // for each mood, what a stressed word may get
  neutral: { beat: 3, offer: 2, one: 0.5 }, smug: { offer: 3, beat: 1, one: 1 }, annoyed: { beat: 3, brush: 1.5, offer: 0.6 },
  flustered: { self: 2, beat: 2 }, happy: { offer: 3, beat: 2, wide: 1 },
};
const BOTH = { shrug: 1, wide: 1 };
const BODY = { shrug: { lift: 4.5, tilt: 5, brow: 0.35 }, wave: { tilt: 3 }, small: { tilt: 3 }, self: { pitch: 1.5 } }; // what the rest of her does with it
const STILL = { arms: {}, lift: 0, tilt: 0, pitch: 0, brow: 0 };

export function makeTalk(rnd = Math.random) {
  const R = (a, b) => a + rnd() * (b - a), log = [];
  const arm = { left: { name: '', w: 0, v: 0 }, right: { name: '', w: 0, v: 0 } };
  let act = null, last = '', cool = 0.6, seen = -1, clock = 0, since = 99, pulse = 9, power = 1, main = 'right';

  function start(name, why) {
    if (rnd() < 0.2) main = main === 'right' ? 'left' : 'right';
    act = { name, t: 0, len: name === 'wave' ? R(1.5, 1.9) : R(1.5, 2.7), sides: BOTH[name] ? ['left', 'right'] : [main], k: R(0.85, 1.15), s: main === 'right' ? 1 : -1 };
    last = name; log.push([clock, name, why || 'stress', main]);
    for (const q of act.sides) arm[q].name = name;
  }
  // a reaction asks for a hand, or for the one it has to stay up a little longer (more, in seconds)
  function play(name, o) {
    if (!name) { if (act?.kept) act.len = Math.max(act.len, act.t + o.more); return; }
    main = o.side > 0 ? 'right' : 'left';
    act = { name, t: 0, len: o.len, sides: o.both ? ['left', 'right'] : [main], kept: true };
    last = name; for (const q of act.sides) arm[q].name = name;
  }
  function plain(mood) {
    const set = Object.entries(PLAIN[mood] || PLAIN.neutral).filter(([n]) => n !== last);
    let x = rnd() * set.reduce((s, [, w]) => s + w, 0);
    for (const [n, w] of set) if ((x -= w) <= 0) return n;
    return set[0][0];
  }

  /* c: {on: she is talking, words: [{id, text, head, strong}] about to be said (null when there are no timings), strike: a
     stressed word right now, ended: a sentence just finished, mood, size: how lively she is, about 0.6 to 1.25,
     busy: a reaction is playing, stop: you are talking} */
  function update(dt, c) {
    clock += dt; pulse += dt;
    if (c.on) {
      const fresh = since > 1.5; since = 0; cool -= dt;
      if (fresh) { cool = R(0.2, 1.8); seen = -1; if (!act?.kept) act = null; }
      if (c.busy) cool = Math.max(cool, 0.8);
      for (const w of c.words || []) {
        if (w.id <= seen) continue;
        seen = w.id;
        if (c.busy || (act && act.t < 0.9)) continue; // let the last one land first
        let want = w.first && HELLO.test(w.text) ? 'wave' : '';
        if (!want) for (const [re, name, odds, start] of CUES) if ((!start || w.head) && re.test(w.text)) { if (rnd() < odds * Math.min(1.15, c.size || 1) && name !== last) want = name; break; }
        if (want && (cool < 1.5 || /one|two|three|wave/.test(want))) start(want, w.text.split(' ').slice(0, 3).join(' '));
        else if (!act && cool <= 0 && w.strong) { if (rnd() < 0.6) start(plain(c.mood)); else cool = R(0.8, 2); }
      }
      if (!c.words && !c.busy && !act && cool <= 0 && c.strike) start(plain(c.mood));
      if (c.strike) { pulse = 0; power = R(0.6, 1.2); }
    } else since += dt;
    if (act) {
      act.t += dt;
      if ((act.kept ? c.stop : !c.on || (c.ended && act.t > 1)) || act.t > act.len) { act = null; cool = R(2.2, 5.5) / (c.size || 1); }
    }
    const out = { ...STILL, arms: {} };
    for (const side of ['left', 'right']) {
      const a = arm[side], on = !!act && act.sides.includes(side), r = on ? 6.6 : c.on ? 5.2 : 5.5; // calm on the way down, a little quicker when you cut in
      const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n;
      for (let i = 0; i < n; i++) { a.v += (r * r * ((on ? 1 : 0) - a.w) - 2 * r * a.v) * h; a.w += a.v * h; }
      if (!on && a.w < 0.002) { a.w = a.v = 0; continue; }
      const hit = pulse < 0.55 ? Math.sin(pulse / 0.55 * Math.PI) ** 2 * power * (c.size || 1) : 0;
      const g = { name: a.name, w: Math.min(1, a.w), dy: -0.016 * hit + Math.sin(clock * 1.3) * 0.003, dx: Math.sin(clock * 0.9 + 1) * 0.004, bend: 0.11 * hit + Math.sin(clock * 1.1 + 2) * 0.03, twist: 0 };
      const t = act && on ? act.t : 9;
      if (a.name === 'wave') { g.twist = Math.sin(t * 10) * 0.24 * smooth((t - 0.25) / 0.2) * smooth((1.5 - t) / 0.35); g.bend = 0; g.dy *= 0.3; }
      else if (a.name === 'brush') { const x = smooth((t - 0.35) / 0.35); g.twist = 0.35 - 0.75 * x; g.dx += 0.03 * x; g.bend = 0.3 * (1 - x); }
      else if (a.name === 'shrug') { g.bend = 0; g.dy += 0.012; }
      else if (a.name === 'wide') g.dx += 0.03 * smooth((t - 0.3) / 0.6);
      else if (a.name === 'self' || a.name === 'small') { g.bend *= 0.4; g.dy *= 0.5; }
      out.arms[side] = g;
      const b = BODY[a.name];
      if (b && (side === 'right' || !BOTH[a.name])) { const k = a.w; out.lift = (b.lift || 0) * k; out.tilt = (b.tilt || 0) * k * (side === 'right' ? 1 : -1); out.pitch = (b.pitch || 0) * k; out.brow = (b.brow || 0) * k; }
    }
    return out;
  }
  return { update, log, start, play };
}
