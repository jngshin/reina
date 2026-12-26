// Reads the small model that tools/glasses/model.mjs packs (lens/reina.bin) and gives avatar.js what it expects from the phone's
// 18 MB one: bones, springs, face shapes, eyes and a tie. The numbers were stored as differences from guesses; the same guesses are made here.
import { Object3D, Vector3, Quaternion, BufferAttribute } from 'three';
import { VRMExpression, VRMSpringBoneJoint, Springs, Expressions, LookAt } from '@pixiv/three-vrm';
import { unpack } from './unpack.js';
const GRID = 1 / 4096, CREASE = 0.5; // GRID as in model.mjs. CREASE: a strand of hair keeps its sharp edge where its two faces point further apart than this

export async function open(data, key) { // the file is locked with the same key as the phone's model
  const b = new Uint8Array(data), raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b.slice(12))), n = new DataView(d.buffer).getUint32(0, true);
  const list = unpack(d.slice(4, 4 + n)); return { list: await list, picture: await createImageBitmap(new Blob([d.subarray(4 + n)], { type: 'image/avif' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) };
}

export class GLTFLoader { register() {} parse(data, _, done, fail) { rest().then(() => build(data)).then((vrm) => done({ userData: { vrm }, scene: null })).catch(fail); } }
const rest = () => new Promise((r) => setTimeout(r)); // building her takes a while on the glasses: between the steps, the page can answer a pinch

async function build({ list: d, picture }) {
  let at = new DataView(d.buffer, d.byteOffset).getUint32(0, true) + 4; const H = JSON.parse(new TextDecoder().decode(d.subarray(4, at)));
  const [tri, far, pLo, pHi, uLo, uHi, joint, weight, mask, mLo, mHi, cloth] = H.sizes.map((n) => { let a = d.subarray(at, at += n), i = 0; return () => a[i++]; });
  const s16 = (lo, hi) => { const x = lo() | hi() << 8; return x >> 1 ^ -(x & 1); }, u16 = () => far() | far() << 8;

  /* ---------- points and triangles ---------- */
  const total = H.parts.reduce((s, p) => s + p.n[0], 0), Q = new Int32Array(total * 3), U = new Uint16Array(total * 2), J = new Uint8Array(total * 4), W = new Uint8Array(total * 4), near = new Int32Array(total), I = []; let first = 0;
  for (const p of H.parts) {
    await rest(); let n = 0; const ring = []; p.first = I.length; p.count = p.n[1] * 3; p.from = first; p.to = first + p.n[0];
    const point = (guess, uv, by) => {
      const v = first + n++; for (let k = 0; k < 3; k++) Q[v * 3 + k] = guess(k) + s16(pLo, pHi); for (let k = 0; k < 2; k++) U[v * 2 + k] = Math.max(0, Math.min(1023, uv(k))) + s16(uLo, uHi);
      for (let k = 0; k < 3; k++) J[v * 4 + k] = joint() + (by < 0 ? 0 : J[by * 4 + k]); for (let k = 1; k < 3; k++) W[v * 4 + k] = weight() + (by < 0 ? 0 : W[by * 4 + k]); W[v * 4] = 32 - W[v * 4 + 1] - W[v * 4 + 2]; near[v] = by; return v;
    };
    const old = () => first + n - 1 - u16();
    for (let t = 0; t < p.n[1]; t++) {
      const c = tri(); let T;
      if (c < 248) { const [a, b, o] = ring[c & 127], g = (A, w) => (k) => A[a * w + k] + A[b * w + k] - A[o * w + k]; T = [a, b, c > 127 ? old() : point(g(Q, 3), g(U, 2), b)]; }
      else T = [0, 1, 2].map((k) => { if (c >> k & 1) return old(); const v = first + n - 1; return n ? point((k) => Q[v * 3 + k], (k) => U[v * 2 + k], v) : point(() => 0, () => 0, -1); });
      ring.unshift([T[2], T[1], T[0]], [T[0], T[2], T[1]]); if (ring.length > 60) ring.length = 60; I.push(...T);
    }
    first += n;
  }
  const P0 = Float32Array.from(Q, (x) => x * GRID), P = P0.slice(), N = new Float32Array(total * 3); for (let i = 0; i < W.length; i++) W[i] = Math.min(255, W[i] * 8);
  for (const p of H.parts) { // which way each spot faces: the average of the triangles around it, also across a seam in her picture, but not from the other side of a cloth
    await rest(); const hair = /_HAIR$/.test(p.name), same = new Map(), own = [], where = (v) => Q[v * 3] + ',' + Q[v * 3 + 1] + ',' + Q[v * 3 + 2]; for (let v = p.from; v < p.to; v++) { const k = where(v); own[v] = [0, 0, 0]; if (!same.has(k)) same.set(k, []); same.get(k).push(own[v]); }
    const e = new Vector3(), f = new Vector3(), c = new Vector3(); for (let t = p.first; t < p.first + p.count; t += 3) { const [a, b, d] = [I[t], I[t + 1], I[t + 2]].map((v) => c.clone().set(P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2])); c.crossVectors(e.subVectors(b, a), f.subVectors(d, a)); for (let k = 0; k < 3; k++) { const s = own[I[t + k]]; s[0] += c.x; s[1] += c.y; s[2] += c.z; } }
    for (let v = p.from; v < p.to; v++) { const s = [0, 0, 0], o = own[v] || s; for (const x of same.get(where(v))) if (x[0] * o[0] + x[1] * o[1] + x[2] * o[2] >= (hair ? CREASE * Math.hypot(...x) * Math.hypot(...o) : 0)) for (let k = 0; k < 3; k++) s[k] += x[k]; const l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) N[v * 3 + k] = s[k] / l; }
  }

  /* ---------- her face shapes ---------- */
  await rest(); const shapes = H.shapes.map(() => { const V = [], D = [], full = new Int32Array(total * 3); let m = 0; for (let v = 0; v < total; v++) { if (!(v & 7)) m = mask(); if (!(m >> (v & 7) & 1)) continue; for (let k = 0; k < 3; k++) full[v * 3 + k] = s16(mLo, mHi) + (near[v] < 0 ? 0 : full[near[v] * 3 + k]); V.push(v * 3); D.push(full[v * 3] * GRID, full[v * 3 + 1] * GRID, full[v * 3 + 2] * GRID); } return [V, D]; });
  const face = new Float32Array(shapes.length), was = new Float32Array(shapes.length), touched = [...new Set(shapes.flatMap((s) => s[0]))];
  function shape() {
    if (face.every((x, i) => Math.abs(x - was[i]) < 1e-4)) return; was.set(face); for (const v of touched) { P[v] = P0[v]; P[v + 1] = P0[v + 1]; P[v + 2] = P0[v + 2]; }
    shapes.forEach(([V, D], i) => { const w = face[i]; if (w) for (let k = 0; k < V.length; k++) { const v = V[k]; P[v] += D[k * 3] * w; P[v + 1] += D[k * 3 + 1] * w; P[v + 2] += D[k * 3 + 2] * w; } });
  }

  /* ---------- bones and springs ---------- */
  await rest(); const bones = H.bones.map(([name, parent, x, y, z]) => { const b = new Object3D(name); b.rest = new Vector3(x, y, z).multiplyScalar(1e-4); b.up = parent; return b; }); // every bone starts unturned
  for (const b of bones) if (b.up >= 0) { bones[b.up].add(b); b.position.subVectors(b.rest, bones[b.up].rest); }
  const scene = bones[0], human = {}; for (const k in H.human) human[k] = bones[H.human[k]]; scene.updateMatrixWorld();
  const point = (x, y, z) => new Vector3(x, y, z).multiplyScalar(1e-4), groups = H.colliders.map((g) => ({ colliders: g.map(([b, r, ...o]) => ({ parent: bones[b], shape: { radius: r * 1e-4, offset: point(...o), tail: o.length > 3 ? point(...o.slice(3)) : null } })) }));
  const springs = new Springs(); for (const [b, c, r, g, s] of H.springs.sort((a, b) => a[0] - b[0])) { const j = new VRMSpringBoneJoint(bones[b], bones[c], { hitRadius: r * 1e-5, ...(s && { stiffness: s[0], dragForce: s[1], gravityPower: s[2] }) }); j.colliderGroups = g.map((i) => groups[i]); j.setInitState(); springs.addJoint(j); }

  /* ---------- what avatar.js looks for ---------- */
  const mesh = (name, o) => { const m = Object.assign(new Object3D(), { isMesh: true, material: { name }, geometry: { attributes: {}, groups: [], userData: {} } }, o); scene.add(m); return m; };
  const names = Object.fromEntries(H.shapes.map((n, i) => [n.startsWith('Rx') ? n : 'Fcl_' + n, i])), front = mesh('Face', { morphTargetInfluences: face, morphTargetDictionary: names }), expressions = new Expressions(face);
  for (const n in H.expr) { const e = new VRMExpression(n); for (const i in H.expr[n]) e.addBind({ to: face, index: +i, weight: H.expr[n][i] }); expressions.registerExpression(e); }
  await rest(); const T = H.parts.find((p) => p.name === 'Tie'), cut = (a, n) => new BufferAttribute(a.subarray(T.from * n, T.to * n), n), tie = mesh('_Tie_', { isSkinnedMesh: true, geometry: { attributes: { position: cut(P, 3), normal: cut(N, 3), skinIndex: cut(J, 4), skinWeight: new BufferAttribute(Float32Array.from(W.subarray(T.from * 4, T.to * 4), (x) => x / 255), 4) } } });
  const [x0, y0, step, nx, ny] = H.sheet, z = [], sheet = [], idx = []; for (let i = 0, a = 0; i < nx * ny; i++) { a = a + cloth() & 255; z.push(a); sheet.push(x0 + i % nx * step, y0 + Math.floor(i / nx) * step, a / 1000); if (i % nx && i >= nx) for (const t of [[i - nx - 1, i - nx, i], [i - nx - 1, i, i - 1]]) if (t.every((v) => z[v])) idx.push(...t); }
  mesh('Tops', { isSkinnedMesh: true, geometry: { attributes: { position: new BufferAttribute(sheet, 3) }, index: new BufferAttribute(idx, 1), groups: [] } });

  // the band of light in her hair slides as she moves her head (moveShine in hair.js)
  const q = new Quaternion(), v = new Vector3(), lim = (x, m) => Math.max(-m, Math.min(m, x));
  const shine = () => { human.head.getWorldQuaternion(q); const a = lim(-v.set(0, 0, 1).applyQuaternion(q).y * 0.42, 0.13); return [a, lim(-v.set(1, 0, 0).applyQuaternion(q).y * 0.35, 0.1)]; };
  scene.body = { P, N, U, J, W, I, parts: H.parts, bones, picture, glow: H.glow, shape, shine, get shadow() { return tie.parent.children.find((o) => o.name === 'Reina_TieShadow'); } };
  return { scene, materials: [tie.material], springBoneManager: springs, expressionManager: expressions, lookAt: new LookAt(human), humanoid: { getNormalizedBoneNode: (n) => human[n], getRawBoneNode: (n) => human[n], update() {} } };
}
