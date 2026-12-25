// Reina's tie. It hangs from the knot like cloth: it rests on her chest, falls free below it with a little air behind it,
// lags when she turns, comes away when she leans forward, and the bend runs down its length. A soft shadow follows it on
// her shirt. It works on any outfit whose model has a tie, and changes nothing in the model file.
import * as THREE from 'three';

/* react = how much of her own movement it feels (1 = like the real thing). wind = the idle air, m/s2. damp = how fast it
   settles (per second). gap = extra air behind the tip, metres. twist = how far the tip may turn on its own axis, radians.
   side, out = the furthest the tip can swing sideways and away from her, metres. */
export const TIE = {
  medium: { react: 0.75, wind: 0.13, damp: 4.2, gap: 0.004, twist: 0.22, side: 0.032, out: 0.04 },
  strong: { react: 1.25, wind: 0.24, damp: 3.4, gap: 0.007, twist: 0.36, side: 0.05, out: 0.06 },
};
const N = 10;                    // pieces of cloth between knot and tip
const REST_ON = 0.0022;          // it never comes closer to the cloth than this
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export function makeTie(vrm, { power = 'medium', light = null } = {}) {
  const P = TIE[power], cloth = []; let tie = null;
  const chest = vrm.humanoid.getRawBoneNode('upperChest') || vrm.humanoid.getRawBoneNode('chest');
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const name = [].concat(o.material)[0].name;
    if (/_Tie_/.test(name)) tie = o; else if (/Tops|Onepiece|Body_00_SKIN/.test(name)) cloth.push(o);
  });
  if (!tie || !chest) return null;
  const at = tie.geometry.attributes.position, nor = tie.geometry.attributes.normal, rest = at.array.slice(), restN = nor.array.slice(), n = at.count;

  /* ---------- the shape of the tie ----------
     The knot ends where the tie is narrowest. k runs from 0 there to 1 at the tip. */
  let low = 9, high = -9; for (let i = 0; i < n; i++) { low = Math.min(low, rest[i * 3 + 1]); high = Math.max(high, rest[i * 3 + 1]); }
  let knot = high, slim = 9;
  for (let y = high - 0.03; y > low + (high - low) * 0.6; y -= 0.004) {
    let wide = 0; for (let i = 0; i < n; i++) if (Math.abs(rest[i * 3 + 1] - y) < 0.011) wide = Math.max(wide, Math.abs(rest[i * 3]));
    if (wide && wide < slim) { slim = wide; knot = y; }
  }
  const long = knot - low, spine = [], rim = [];
  for (let i = 0; i < n; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2]; if (y > knot + 0.03) continue; if (Math.abs(x) < 0.003) spine.push([y, z]); rim.push([y, Math.abs(x), z]); }
  spine.sort((a, b) => b[0] - a[0]);
  const midZ = (y) => { let i = 1; while (i < spine.length - 1 && spine[i][0] > y) i++; const [a, b] = [spine[i - 1], spine[i]], m = a[0] === b[0] ? 0 : clamp((a[0] - y) / (a[0] - b[0]), 0, 1); return a[1] + (b[1] - a[1]) * m; };
  const halfWide = (y) => { let w = 0; for (const [ry, x] of rim) if (Math.abs(ry - y) < 0.013) w = Math.max(w, x); return w; };

  /* ---------- her clothes under it ----------
     A map of how far forward the cloth is at each spot, made once. Cloth that lies over the tie, like the lapels, is left out. */
  const X0 = -0.084, Y0 = low - 0.06, CELL = 0.004, NX = 43, NY = Math.ceil((knot + 0.02 - Y0) / CELL) + 1, field = new Float32Array(NX * NY).fill(-1);
  for (const o of cloth) {
    const G = o.geometry, V = G.attributes.position, I = G.index, end = G.groups[0]?.count ?? I.count;
    for (let i = 0; i < end; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const v = I.getX(i + k); return [V.getX(v), V.getY(v), V.getZ(v)]; });
      if (Math.max(a[2], b[2], c[2]) < 0) continue;
      const x1 = Math.max(0, Math.ceil((Math.min(a[0], b[0], c[0]) - X0) / CELL)), x2 = Math.min(NX - 1, Math.floor((Math.max(a[0], b[0], c[0]) - X0) / CELL));
      const y1 = Math.max(0, Math.ceil((Math.min(a[1], b[1], c[1]) - Y0) / CELL)), y2 = Math.min(NY - 1, Math.floor((Math.max(a[1], b[1], c[1]) - Y0) / CELL));
      const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-10) continue;
      for (let yi = y1; yi <= y2; yi++) for (let xi = x1; xi <= x2; xi++) {
        const x = X0 + xi * CELL, y = Y0 + yi * CELL, u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
        if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
        const z = u * a[2] + v * b[2] + (1 - u - v) * c[2]; if (y > low && Math.abs(x) < 0.05 && z > midZ(y) + 0.0002 && z < midZ(y) + 0.02) continue;
        if (z > field[yi * NX + xi]) field[yi * NX + xi] = z;
      }
    }
  }
  const under = (x, y) => {
    const fx = clamp((x - X0) / CELL, 0, NX - 1.001), fy = clamp((y - Y0) / CELL, 0, NY - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, F = (a, b) => field[b * NX + a];
    const s = [F(i, j), F(i + 1, j), F(i, j + 1), F(i + 1, j + 1)]; if (Math.min(...s) < 0) return Math.max(...s);
    return (s[0] * (1 - u) + s[1] * u) * (1 - v) + (s[2] * (1 - u) + s[3] * u) * v;
  };

  /* ---------- the cloth ----------
     A chain of points hanging from the knot, worked out in the way her chest faces. */
  const seg = long / N, x = new Float32Array(3 * (N + 1)), old = new Float32Array(3 * (N + 1)), home = [];
  for (let j = 0; j <= N; j++) {
    const y = knot - j * seg, hw = halfWide(y); let sag = 0; // how far its edges already sit behind its middle
    for (const [ry, ax, z] of rim) if (Math.abs(ry - y) < 0.013 && ax > hw * 0.8) sag = Math.max(sag, midZ(ry) - z);
    home.push({ y, z: midZ(y), hw, sag }); x.set([0, y, midZ(y)], j * 3);
  }
  old.set(x);
  const links = []; for (let j = 0; j < N; j++) links.push(Math.hypot(seg, home[j + 1].z - home[j].z));
  const floor = (j) => { const h = home[j], X = x[j * 3], Y = x[j * 3 + 1], k = j / N; return Math.max(under(X, Y), under(X - h.hw * 0.9, Y) + h.sag, under(X + h.hw * 0.9, Y) + h.sag) + REST_ON + P.gap * k * k; };

  vrm.scene.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), q0 = chest.getWorldQuaternion(new THREE.Quaternion()).invert();
  const spot = chest.worldToLocal(new THREE.Vector3(0, knot - long * 0.5, 0.12));
  const here = new THREE.Vector3(), last = new THREE.Vector3(), speed = new THREE.Vector3(), was = new THREE.Vector3(), pull = new THREE.Vector3(), down = new THREE.Vector3(), sun = new THREE.Vector3();
  let t = Math.random() * 100, started = false, held = 0, turn = 0, turnV = 0;

  function sim(h) {
    const keep = Math.exp(-(P.damp + 9 * held) * h);
    for (let j = 1; j <= N; j++) {
      const k = j / N, lag = k * 1.6, i = j * 3, free = 1 - 0.7 * held;
      const air = P.wind * free * (Math.sin(t * 2.1 - lag) + 0.7 * Math.sin(t * 3.37 - lag * 1.3 + 2) + 0.5 * Math.sin(t * 0.83)), lift = P.wind * free * 1.1 * Math.max(0, Math.sin(t * 1.27 - lag) + 0.5 * Math.sin(t * 2.9 - lag));
      const f = [down.x * 9.8 + pull.x * free + air, down.y * 9.8 + pull.y * free * 0.5, down.z * 9.8 + pull.z * free + lift];
      for (let c = 0; c < 3; c++) { const v = (x[i + c] - old[i + c]) * keep; old[i + c] = x[i + c]; x[i + c] += v + f[c] * h * h; }
    }
    for (let it = 0; it < 6; it++) {
      for (let j = 0; j < N; j++) { // it doesn't stretch
        const a = j * 3, b = a + 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.hypot(dx, dy, dz) || 1, e = (d - links[j]) / d, wa = j ? 0.5 : 0, wb = 1 - wa;
        x[a] += dx * e * wa; x[a + 1] += dy * e * wa; x[a + 2] += dz * e * wa; x[b] -= dx * e * wb; x[b + 1] -= dy * e * wb; x[b + 2] -= dz * e * wb;
      }
      for (let j = 1; j < N; j++) { // and a lined tie doesn't fold: each point leans toward the line between its neighbours
        const i = j * 3; for (const c of [0, 2]) { const m = (x[i - 3 + c] + x[i + 3 + c]) / 2 - x[i + c], r = c ? (home[j - 1].z + home[j + 1].z) / 2 - home[j].z : 0; x[i + c] += (m - r * (1 - j / N)) * 0.1; }
      }
      for (let j = 1; j <= N; j++) { // it lies on her clothes, never in them
        const i = j * 3, lim = P.side * (j / N) ** 1.4; if (Math.abs(x[i]) > lim) x[i] += (Math.sign(x[i]) * lim - x[i]) * 0.35;
        const z = floor(j); const far = z + P.out * (j / N) ** 1.4; if (x[i + 2] > far) x[i + 2] += (far - x[i + 2]) * 0.35;
        if (x[i + 2] < z) { x[i + 2] = z; if (old[i + 2] > z) old[i + 2] = z; }
      }
    }
  }

  /* ---------- putting it on the model ---------- */
  const moving = [];
  for (let i = 0; i < n; i++) {
    const X = rest[i * 3], Y = rest[i * 3 + 1], k = (knot - Y) / long; if (k <= 0) continue;
    const dz = (midZ(Y - 0.004) - midZ(Y + 0.004)) / 0.008, l = Math.hypot(1, dz), oz = rest[i * 3 + 2] - midZ(Y); // t0 = (0,-1,dz)/l, n0 = (0,dz,1)/l
    const N3 = [restN[i * 3], restN[i * 3 + 1], restN[i * 3 + 2]];
    moving.push({ i: i * 3, k, f: Math.min(N - 1e-3, k * N), on: smooth(k / 0.14), X, a: oz / l, b: oz * dz / l, nx: N3[0], na: (N3[1] * dz + N3[2]) / l, nb: (-N3[1] + N3[2] * dz) / l,
      deep: Math.max(0, under(X, Y) + REST_ON - rest[i * 3 + 2]) }); // tucked in a little already, as modelled
  }
  const pt = new THREE.Vector3(), T = new THREE.Vector3(), F = new THREE.Vector3(), S = new THREE.Vector3(), s2 = new THREE.Vector3(), f2 = new THREE.Vector3();
  const get = (j, c) => (j < 0 ? 2 * x[c] - x[3 + c] : j > N ? 2 * x[N * 3 + c] - x[N * 3 - 3 + c] : x[j * 3 + c]);
  function along(f) { // a smooth line through the points: where it is, which way it runs, which way it faces
    const j = Math.floor(f), m = f - j;
    for (let c = 0; c < 3; c++) {
      const a = get(j - 1, c), b = get(j, c), d = get(j + 1, c), e = get(j + 2, c), A = -a + 3 * b - 3 * d + e, B = 2 * a - 5 * b + 4 * d - e, C = d - a;
      pt.setComponent(c, 0.5 * (((A * m + B) * m + C) * m + 2 * b)); T.setComponent(c, 0.5 * ((3 * A * m + 2 * B) * m + C));
    }
    T.normalize(); F.set(0, 0, 1).addScaledVector(T, -T.z).normalize(); S.crossVectors(F, T);
    const w = turn * (f / N) ** 1.5, cs = Math.cos(w), sn = Math.sin(w);
    s2.copy(S).multiplyScalar(cs).addScaledVector(F, sn); f2.copy(F).multiplyScalar(cs).addScaledVector(S, -sn);
  }
  function draw() {
    const a = at.array, b = nor.array;
    for (const m of moving) {
      along(m.f);
      const X = pt.x + s2.x * m.X + f2.x * m.a + T.x * m.b, Y = pt.y + s2.y * m.X + f2.y * m.a + T.y * m.b; let Z = pt.z + s2.z * m.X + f2.z * m.a + T.z * m.b;
      Z = Math.max(Z, under(X, Y) + REST_ON - m.deep);
      const i = m.i, o = m.on;
      a[i] = rest[i] + (X - rest[i]) * o; a[i + 1] = rest[i + 1] + (Y - rest[i + 1]) * o; a[i + 2] = rest[i + 2] + (Z - rest[i + 2]) * o;
      for (let c = 0; c < 3; c++) { const v = s2.getComponent(c) * m.nx + f2.getComponent(c) * m.na + T.getComponent(c) * m.nb; b[i + c] = restN[i + c] + (v - restN[i + c]) * o; }
    }
    at.needsUpdate = nor.needsUpdate = true;
    shade();
  }

  /* ---------- its shadow ----------
     A soft dark strip lying on the cloth. It slides away from the light and blurs as the tie lifts. */
  const ROWS = 26, ACROSS = [-1, -0.8, -0.55, -0.25, 0, 0.25, 0.55, 0.8, 1], C = ACROSS.length, sg = new THREE.BufferGeometry();
  const sp = new THREE.Float32BufferAttribute(new Float32Array(ROWS * C * 3), 3), sc = new THREE.Float32BufferAttribute(new Float32Array(ROWS * C * 4), 4);
  {
    const si = [], sw = [], idx = [], J = tie.geometry.attributes.skinIndex, W = tie.geometry.attributes.skinWeight;
    for (let r = 0; r < ROWS; r++) {
      const y = knot - (r / (ROWS - 1)) * long; let best = moving[0].i / 3, d = 9; for (const m of moving) { const e = Math.abs(rest[m.i + 1] - y) + Math.abs(m.X); if (e < d) { d = e; best = m.i / 3; } }
      for (let c = 0; c < C; c++) { for (let e = 0; e < 4; e++) { si.push(J.getComponent(best, e)); sw.push(W.getComponent(best, e)); }
        if (r && c) { const v = r * C + c; idx.push(v - C - 1, v - 1, v - C, v - C, v - 1, v); } }
    }
    sg.setAttribute('position', sp); sg.setAttribute('color', sc); sg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); sg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); sg.setIndex(idx);
  }
  const shadow = new THREE.SkinnedMesh(sg, new THREE.MeshBasicMaterial({ name: 'Reina_TieShadow', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  shadow.name = 'Reina_TieShadow'; shadow.frustumCulled = false; shadow.renderOrder = -1;
  tie.parent.add(shadow); shadow.position.copy(tie.position); shadow.quaternion.copy(tie.quaternion); shadow.scale.copy(tie.scale); shadow.updateMatrixWorld(true);
  shadow.bind(tie.skeleton, tie.bindMatrix);
  function shade() {
    if (light) sun.copy(light.position).normalize().applyQuaternion(q); else sun.set(0.6, 0.55, 0.55);
    const day = smooth((sun.z - 0.05) / 0.4), slant = 1 / Math.max(0.45, sun.z);
    for (let r = 0; r < ROWS; r++) {
      const k = r / (ROWS - 1); along(Math.min(N - 1e-3, k * N));
      const air = Math.max(0, pt.z - under(pt.x, pt.y)), hw = Math.max(0.002, halfAt(k)), soft = 0.0045 + air * 0.55;
      const cx = pt.x - sun.x * slant * air * 0.8 * day, cy = pt.y - Math.max(0, sun.y) * slant * air * 0.6 * day, dark = 0.6 * smooth(k / 0.1) / (1 + air * 22);
      for (let c = 0; c < C; c++) {
        const e = ACROSS[c], i = r * C + c, X = cx + e * (hw + soft), Y = cy + (k > 0.97 ? -soft * 0.5 : 0), edge = (Math.abs(e) * (hw + soft) - (hw - soft)) / (2 * soft);
        sp.setXYZ(i, X, Y, Math.min(under(X, Y) + 0.0012, pt.z)); const d = dark * (1 - smooth(edge)) * (r === ROWS - 1 ? 0 : 1); sc.setXYZW(i, (1 - d * 0.88) ** 2.2, (1 - d * 0.95) ** 2.2, (1 - d * 0.8) ** 2.2, 1); // it darkens what's there
      }
    }
    sp.needsUpdate = sc.needsUpdate = true;
  }
  function halfAt(k) { const f = k * N, j = Math.min(N - 1, Math.floor(f)); return k > 0.9 ? home[9].hw * (1 - k) * 10 : home[j].hw + (home[j + 1].hw - home[j].hw) * (f - j); }

  // hold: 0 to 1, how firmly her hand has it while she straightens it
  function update(dt, hold = 0) {
    if (dt <= 0) return;
    held += (hold - held) * (1 - Math.exp(-dt / 0.12));
    chest.getWorldQuaternion(q).multiply(q0).invert(); // from the world into the way her chest faces
    here.copy(spot).applyMatrix4(chest.matrixWorld);
    if (!started) last.copy(here);
    pull.subVectors(here, last).divideScalar(dt).clampLength(0, 2); last.copy(here);
    was.copy(speed); speed.lerp(pull, 1 - Math.exp(-dt / 0.05)); // a finger drags in little jumps, so smooth them out
    pull.subVectors(was, speed).divideScalar(dt).clampLength(0, 9).applyQuaternion(q).multiplyScalar(P.react);
    down.set(0, -1, 0).applyQuaternion(q);
    const steps = started ? clamp(Math.ceil(dt * 110), 1, 11) : 330, h = started ? dt / steps : 1 / 110; started = true;
    for (let s = 0; s < steps; s++) {
      t += h; sim(h);
      const goal = clamp((x[N * 3] - old[N * 3]) / h * -0.9, -P.twist, P.twist); turnV += ((goal - turn) * 90 - turnV * 7) * h; turn += turnV * h;
    }
    draw();
  }
  const tip = () => ({ outX: x[N * 3], outZ: x[N * 3 + 2] - under(x[N * 3], x[N * 3 + 1]) });
  return { update, tip, under, low, knot, rest: () => { at.array.set(rest); nor.array.set(restN); at.needsUpdate = nor.needsUpdate = true; shadow.visible = false; } };
}
