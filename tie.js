// Reina's tie, moving a tiny bit. The knot stays put; the rest sways a few millimetres while she waits and swings gently
// when she turns, leans, gestures or gets spun. It works on any outfit whose model has a tie, and changes nothing in the file.
import * as THREE from 'three';

const NODES = 9;             // points down the tie that move on their own, knot to tip
const RATE = [11, 6.5];      // how quickly it answers, knot to tip (radians a second): the tip lags behind
const DAMP = 0.36;           // how soon it settles (1 = no overshoot)
const REACT = 0.13;          // how much of her own movement it feels
const HANG = 0.3;            // how much it hangs straight down when she leans
const SWAY = 0.0028;         // idle sway at the tip, metres to each side
const MOST = { x: 0.012, z: 0.01 }; // the furthest the tip can go: sideways, and away from her chest
const GAP = 0.0015;          // it never comes closer to the cloth than this

export function makeTie(vrm) {
  const cloth = []; let tie = null;
  const chest = vrm.humanoid.getRawBoneNode('upperChest') || vrm.humanoid.getRawBoneNode('chest');
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = [].concat(o.material)[0].name;
    if (/_Tie_/.test(name)) tie = o; else if (/Tops|Onepiece|Body_00_SKIN/.test(name)) cloth.push(o);
  });
  if (!tie || !chest) return null;
  const at = tie.geometry.attributes.position, rest = at.array.slice(), n = at.count;

  /* ---------- the shape of the tie ----------
     The knot ends where the tie is narrowest. k runs from 0 there to 1 at the tip. */
  let low = 9, high = -9; for (let i = 0; i < n; i++) { low = Math.min(low, rest[i * 3 + 1]); high = Math.max(high, rest[i * 3 + 1]); }
  let knot = high, slim = 9;
  for (let y = high - 0.03; y > low + (high - low) * 0.6; y -= 0.004) {
    let wide = 0; for (let i = 0; i < n; i++) if (Math.abs(rest[i * 3 + 1] - y) < 0.011) wide = Math.max(wide, Math.abs(rest[i * 3]));
    if (wide && wide < slim) { slim = wide; knot = y; }
  }
  const length = knot - low, moving = [];
  for (let i = 0; i < n; i++) { const k = (knot - rest[i * 3 + 1]) / length; if (k > 0) moving.push({ i: i * 3, f: Math.min(NODES - 1.001, k * (NODES - 1)) }); }

  /* ---------- keeping it out of her clothes ----------
     Worked out once: for each point down the tie and each amount of sideways swing, how far it has to come forward so it
     still lies on whatever is under it there (shirt, or the edge of the jacket). Cloth that lies over the tie stays over it. */
  const STEPS = 13, lifts = Array.from({ length: NODES }, () => new Float32Array(STEPS));
  {
    const tris = [];
    for (const o of cloth) {
      const P = o.geometry.attributes.position, I = o.geometry.index, end = o.geometry.groups[0]?.count ?? I.count;
      for (let i = 0; i < end; i += 3) {
        const t = [0, 1, 2].map((c) => { const q = I.getX(i + c); return [P.getX(q), P.getY(q), P.getZ(q)]; });
        if (t.some((p) => p[2] > 0 && Math.abs(p[0]) < 0.08 && p[1] > low - 0.03 && p[1] < knot + 0.03)) tris.push(t);
      }
    }
    const under = (x, y, z) => { // the front-most cloth at this spot that isn't lying over the tie
      let m = -9;
      for (const [a, b, c] of tris) {
        const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-10) continue;
        const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const s = u * a[2] + v * b[2] + (1 - u - v) * c[2]; if (s < z + 0.002) m = Math.max(m, s);
      }
      return m;
    };
    const need = (p, dx) => Math.max(0, under(rest[p.i] + dx, rest[p.i + 1], rest[p.i + 2]) + GAP - rest[p.i + 2]);
    for (const p of moving) {
      const j = Math.floor(p.f), still = need(p, 0);
      for (let s = 0; s < STEPS; s++) {
        const l = Math.max(0, need(p, (s / (STEPS - 1) * 2 - 1) * MOST.x) - still);
        lifts[j][s] = Math.max(lifts[j][s], l); lifts[j + 1][s] = Math.max(lifts[j + 1][s], l);
      }
    }
  }
  const lift = (j, x) => { const s = Math.max(0, Math.min(STEPS - 1.001, (x / MOST.x + 1) / 2 * (STEPS - 1))), a = Math.floor(s); return lifts[j][a] + (lifts[j][a + 1] - lifts[j][a]) * (s - a); };

  /* ---------- the swing ---------- */
  const nodes = Array.from({ length: NODES }, (_, j) => { const k = j / (NODES - 1); return { j, k, rate: RATE[0] + (RATE[1] - RATE[0]) * k, x: 0, z: 0, vx: 0, vz: 0, outX: 0, outZ: 0 }; });
  vrm.scene.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), q0 = chest.getWorldQuaternion(new THREE.Quaternion()).invert();
  const spot = chest.worldToLocal(new THREE.Vector3(0, knot - length * 0.6, 0.12)); // a point in the middle of the tie
  const here = new THREE.Vector3(), last = new THREE.Vector3(), speed = new THREE.Vector3(), was = new THREE.Vector3(), push = new THREE.Vector3(), down = new THREE.Vector3();
  let t = Math.random() * 100, started = false, held = 0;

  // hold: 0 to 1, how firmly her hand has it while she straightens it
  function update(dt, hold = 0) {
    if (dt <= 0) return;
    t += dt; held += (hold - held) * (1 - Math.exp(-dt / 0.12));
    chest.getWorldQuaternion(q).multiply(q0).invert(); // from the world into the way her chest faces
    here.copy(spot).applyMatrix4(chest.matrixWorld);
    if (!started) { last.copy(here); started = true; }
    push.subVectors(here, last).divideScalar(dt).clampLength(0, 2.5); last.copy(here);
    was.copy(speed); speed.lerp(push, 1 - Math.exp(-dt / 0.05)); // a finger drags in little jumps, so smooth them out
    push.subVectors(was, speed).applyQuaternion(q).multiplyScalar(REACT);
    down.set(0, -1, 0).applyQuaternion(q);
    const free = 1 - 0.85 * held, steps = Math.max(1, Math.ceil(dt * 90)), h = dt / steps;
    for (const p of nodes) {
      const lag = p.k * 1.1, pull = p.rate * p.rate, drag = Math.exp(-2 * DAMP * p.rate * h);
      const goalX = down.x * length * HANG + SWAY * (Math.sin(t * 1.25 - lag) + 0.6 * Math.sin(t * 2.03 - lag * 1.4 + 2)) / 1.3;
      const goalZ = Math.max(0, down.z) * length * HANG + 0.0008 * (1 + Math.sin(t * 0.9 - lag));
      p.vx += push.x; p.vz += push.z;
      for (let s = 0; s < steps; s++) {
        p.vx = (p.vx + (goalX - p.x) * pull * h) * drag; p.vz = (p.vz + (goalZ - p.z) * pull * h) * drag;
        p.x += p.vx * h; p.z += p.vz * h;
        if (p.z < 0) { p.z = 0; p.vz = Math.max(0, p.vz); } // it lands on her shirt and stays there
      }
      const bend = p.k * p.k * free; // nothing at the knot, growing toward the tip
      p.outX = bend * MOST.x * Math.tanh(p.x / MOST.x);
      p.outZ = bend * MOST.z * Math.tanh(p.z / MOST.z) + lift(p.j, p.outX);
    }
    const a = at.array;
    for (const { i, f } of moving) {
      const j = Math.floor(f), m = f - j, A = nodes[j], B = nodes[j + 1];
      a[i] = rest[i] + A.outX + (B.outX - A.outX) * m; a[i + 2] = rest[i + 2] + A.outZ + (B.outZ - A.outZ) * m;
    }
    at.needsUpdate = true;
  }
  return { update, tip: () => nodes[NODES - 1], rest: () => { at.array.set(rest); at.needsUpdate = true; } };
}
