// What Reina does while she waits: rare, random habits, a slow build-up of boredom, and small reactions.
// makeHabits() decides what happens when (no 3D in it). makeArms() moves her arms for the gestures that need a hand.

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }; // soft start and stop
// up over `a` seconds, stays, and down over the last `b` seconds of `len`
const hold = (t, len, a, b) => Math.min(smooth(t / a), smooth((len - t) / b));
export const DOWN = 0.8; // seconds for her arm to come down when she's interrupted; faster looks like a snap

const REST = { gaze: null, turn: 0, pitch: 0, tilt: 0, lean: 0, lift: 0, lid: 0, shut: 0, brow: 0, yawn: 0, sigh: 0, arm: null };

export function makeHabits(rnd = Math.random) {
  const R = (a, b) => a + rnd() * (b - a), side = () => (rnd() < 0.5 ? -1 : 1);
  const log = []; // what happened and when, for tests
  let clock = 0, quiet = 0, still = 0;   // seconds waiting in all / since you were last here / since anyone spoke
  let act = null, drop = null, last = '', lastSmall = '';
  let nextSmall = R(15, 40), nextBig = R(120, 300), nextYawn = R(240, 700), lastRoll = -1e9;
  let sighAt = R(120, 180), wellAt = R(280, 330);
  let watch = 0, bored = 0, spot = null, perk = 0;

  function start(name, len, extra) { act = { name, t: 0, len, s: side(), k: R(0.85, 1.15), ...extra }; log.push([clock, name, len]); }
  // you did something: whatever she was waiting out is over
  function here() { quiet = 0; sighAt = R(120, 180); wellAt = R(280, 330); }
  function back() { here(); perk = 1.8; if (act && !act.arm) act = null; }
  // x, y: where your mouse or finger is, in degrees from straight ahead
  function point(x, y, touching) {
    if (touching) { spot = [x, y]; watch = Math.max(watch, 0.6); return; }
    if (watch > 0) spot = [x, y];
    else if (bored <= 0) { spot = [x, y]; watch = R(1, 2.2); bored = watch + R(8, 25); }
  }

  // c: {free: nobody is talking or thinking, night, mood: tired | irritated | flat | upbeat | ''}
  function update(dt, c) {
    const out = { ...REST };
    const sleepy = c.night ? 1 : c.mood === 'tired' ? 0.8 : 0;
    out.lid = sleepy * 0.14;
    out.slow = 1 + sleepy * 0.35; out.size = c.mood === 'flat' ? 0.6 : 1;
    watch -= dt; bored -= dt; perk -= dt;

    if (!c.free) {
      still = 0; here(); // a new silence starts the build-up over
     
      if (act) { if (act.arm) drop = { arm: act.arm, s: act.s, from: act.w || 0, t: 0, wig: act.wig || 0 }; act = null; }
    } else { clock += dt; still += dt; quiet += dt; }
    if (drop) { drop.t += dt; const w = drop.from * (1 - smooth(drop.t / DOWN)); if (w <= 0.001) drop = null; else out.arm = { name: drop.arm, side: drop.s, w, wig: drop.wig }; }
    if (!c.free) return out;

    if (perk > 0) { out.gaze = [0, 0]; out.brow = 0.5 * hold(1.8 - perk, 1.8, 0.3, 0.7); return out; }

    if (!act && still > 10 && !drop) {
      const away = quiet > 60 ? 0.6 : 1, moodGap = c.mood === 'flat' ? 1.6 : 1;
      nextSmall -= dt; nextBig -= dt; if (c.night) nextYawn -= dt;
      if (quiet > wellAt) { wellAt = Infinity; start('well', R(2.6, 3.6)); }
      else if (quiet > sighAt) {
        sighAt = c.mood === 'irritated' ? quiet + R(240, 420) : Infinity;
        if (!(c.mood === 'upbeat' && rnd() < 0.7)) start('sigh', R(3, 3.8));
      } else if (c.night && nextYawn <= 0) { nextYawn = R(660, 1300); start('yawn', R(3.2, 3.9), { arm: 'yawn' }); }
      else if (nextBig <= 0) {
        // only two of these, so they stay well apart and take turns; after ten quiet minutes, half as often
        nextBig = R(240, 480) * (quiet > 600 ? 2 : 1);
        const pick = last === 'tie' ? 'roll' : last === 'roll' ? 'tie' : rnd() < 0.5 ? 'tie' : 'roll';
        if (rnd() < 0.2) log.push([clock, 'skip', 0]);
        else if (pick === 'roll' && clock - lastRoll < 600) nextBig = Math.max(60, 600 - (clock - lastRoll) + R(0, 90));
        else { last = pick; if (pick === 'tie') start('tie', R(2.7, 3.3), { arm: 'tie' }); else { lastRoll = clock; start('roll', R(3.8, 4.8)); } }
      } else if (nextSmall <= 0) {
        nextSmall = R(15, 40) * away * moodGap;
        const looks = quiet > 60 ? 0.7 : 0.45;
        let n = rnd() < looks ? 'look' : rnd() < 0.6 ? 'tilt' : 'shift';
        if (n === lastSmall) n = n === 'look' ? (rnd() < 0.5 ? 'tilt' : 'shift') : 'look';
        lastSmall = n;
        const long = (quiet > 60 ? 1.3 : 1) * (c.mood === 'irritated' ? 1.5 : 1);
        start(n, n === 'look' ? R(2, 5) * long : R(2.4, 5), { y: R(-3, 5) });
      }
    }

    if (act) {
      const a = act; a.t += dt / out.slow;
      const t = a.t, L = a.len, s = a.s, k = a.k;
      if (t >= L) act = null;
      else if (a.name === 'look') { const w = hold(t - 0.12, L - 0.12, 0.6, 0.7); if (t < L - 0.55) out.gaze = [s * 8 * k, a.y]; out.turn = s * 8 * k * w; out.pitch = -a.y * 0.4 * w; }
      else if (a.name === 'tilt') { const w = hold(t, L, 0.8, 0.9); out.tilt = s * 6.5 * k * w; out.turn = -s * 1.5 * w; }
      else if (a.name === 'shift') { const w = hold(t, L, 1.1, 1.2); out.lean = s * 2.4 * k * w; out.lift = 1.2 * w; out.tilt = -s * 1.5 * w; }
      else if (a.name === 'sigh') {
        const inn = hold(t, 1.5, 0.9, 0.6), sag = hold(t - 1.1, L - 1.1, 0.7, 1);
        out.sigh = inn * 1.7 - sag * 0.7; out.lift = inn * 3 - sag * 2.2; out.pitch = -inn * 2 + sag * 4.5; out.turn = s * 5 * sag; out.lid = Math.max(out.lid, sag * 0.22);
        if (t > 1 && t < L - 0.6) out.gaze = [s * 7, -3];
      } else if (a.name === 'well') { const w = hold(t, L, 0.45, 0.7); out.gaze = [0, 0]; out.brow = 0.75 * w; out.tilt = s * 6 * k * w; out.pitch = 2.5 * w; }
      else if (a.name === 'roll') { // over to one side, down through the front, up the other side
        const x = t / L, on = hold(t, L, 0.7, 0.8), sweep = Math.cos(smooth((x - 0.22) / 0.5) * Math.PI);
        out.tilt = s * sweep * 13 * k * on; out.pitch = (1 - sweep * sweep) * 9 * on + 2 * on; out.lean = -s * sweep * 1.5 * on;
        out.lift = 5 * Math.sin(Math.min(1, x / 0.8) * Math.PI) ** 2; out.shut = 0.85 * hold(t - 0.2, L - 0.5, 0.4, 0.4);
      } else if (a.name === 'tie') { // eyes, then head, then hand
        const head = hold(t - 0.12, L - 0.3, 0.5, 0.6); a.w = hold(t - 0.25, L - 0.25, 0.85, 0.95);
        if (t < L - 0.8) out.gaze = [-s * 1, -9]; out.pitch = 8.5 * head; out.tilt = -s * 2 * head;
        const m = (t - 1.1) / (L - 2.1); a.wig = m > 0 && m < 1 ? Math.sin(m * Math.PI * 3) * Math.sin(m * Math.PI) : 0;
      } else if (a.name === 'yawn') {
        a.w = hold(t - 0.1, L - 0.1, 0.8, 0.9); const y = hold(t - 0.55, L - 1.2, 0.7, 0.6);
        out.yawn = y; out.shut = 0.9 * hold(t - 0.6, L - 1, 0.5, 0.5); out.pitch = -3 * y + 2 * a.w; out.tilt = s * 3 * y; out.sigh = y; out.lift = 2.5 * y;
      }
      if (act && a.arm) out.arm = { name: a.arm, side: s, w: a.w, wig: a.wig || 0 };
    }
    // your mouse or finger catches her eye for a moment, unless she's busy
    if (watch > 0 && spot && !(act && act.arm) && !(act && act.name === 'roll')) { out.gaze = spot; out.turn += spot[0] * 0.3; out.pitch -= spot[1] * 0.2; }
    return out;
  }
  return { update, here, back, point, log, start, get quiet() { return quiet; }, get act() { return act; } };
}

/* ---------- arms ----------
   Each gesture is a place for the wrist (measured from a bone, in metres), which way the fingers and palm face, and how
   far the fingers curl. Written for her right hand; the left one is a mirror image. */
export const POSES = {
  tie: { from: 'upperChest', at: [-0.052, 0.058, 0.158], elbow: [-0.75, -1, 1.2], fingers: [0.75, 0.62, -0.62], palm: [0.25, 0, -1], curl: [0.45, 0.75], thumb: 0.5 },
  yawn: { from: 'head', at: [-0.056, -0.043, 0.235], elbow: [-0.7, -1, 0.3], fingers: [0.9, 0.42, -0.65], palm: [0, 0.05, -1], curl: [0.1, 0.12], thumb: 0.6 },
};
export function makeArms(THREE, bone) {
  const V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), M = new THREE.Matrix4();
  const basis = (x, y) => { const X = x.clone().normalize(), Y = y.clone().addScaledVector(X, -y.dot(X)).normalize(); return Q().setFromRotationMatrix(M.makeBasis(X, Y, V().crossVectors(X, Y))); };
  // turn a joint to a direction in space, then mix that with the pose it already had
  function turn(node, q, w) { const p = Q(); node.parent.getWorldQuaternion(p); node.quaternion.slerp(p.invert().multiply(q), w); }
  // call with the body facing forward (no spin) and its pose for this frame already set
  return function reach(root, name, right, w, wig) {
    const P = POSES[name], s = right ? -1 : 1, S = right ? 'right' : 'left', mir = (a) => V(a[0] * -s, a[1], a[2]);
    const up = bone(S + 'UpperArm'), lo = bone(S + 'LowerArm'), hd = bone(S + 'Hand'), from = bone(P.from) || bone('chest');
    if (!up || !lo || !hd || !from) return;
    const sh = bone(S + 'Shoulder'); if (sh) sh.rotation.y = -s * 0.3 * w; // the shoulder comes forward too, or the sleeve pinches at the armpit
    root.updateMatrixWorld(true);
    const A = up.getWorldPosition(V()), a = lo.position.length(), b = hd.position.length();
    const at = mir(P.at); at.x += wig * 0.008; at.y += Math.abs(wig) * 0.006;
    const d = from.localToWorld(at).sub(A), len = Math.min(d.length(), (a + b) * 0.995); d.normalize();
    const x = (a * a - b * b + len * len) / (2 * len), y = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = mir(P.elbow); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const E = A.clone().addScaledVector(d, x).addScaledVector(pole, y), H = A.clone().addScaledVector(d, len);
    const upX = E.clone().sub(A).multiplyScalar(s), loX = H.clone().sub(E).multiplyScalar(s), fwd = V(0, 0, 1);
    const qh = basis(mir(P.fingers).multiplyScalar(s), mir(P.palm).negate());
    const qu = basis(upX, V().crossVectors(fwd, upX)).multiply(Q().setFromAxisAngle(V(1, 0, 0), s * 0.3));
    // the forearm takes half of the wrist's twist, as a real one does
    const flat = basis(loX, V().crossVectors(fwd, loX)), twisted = basis(loX, V(0, 1, 0).applyQuaternion(qh));
    const ql = flat.slerp(twisted, 0.5);
    // the elbow leads and the wrist follows
    turn(up, qu, w); up.updateMatrixWorld(true); turn(lo, ql, w); lo.updateMatrixWorld(true); turn(hd, qh, w * w);
    for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const j of ['Proximal', 'Intermediate', 'Distal']) { const n = bone(S + f + j); if (n) n.rotation.z = -s * P.curl[f === 'Index' ? 0 : 1] * w; }
    const th = bone(S + 'ThumbProximal'); if (th) th.rotation.y = s * P.thumb * w;
  };
}
