// Reina's evening glasses. One roll a day decides whether she wears them, and only between 8 and 11 PM on this device's
// clock. They hang on her head bone, so they work with any outfit and any model with the same face.
const FROM = 20, TO = 23, CHANCE = 0.3;

// The roll comes from the date itself, so reopening the app, or opening it on another device, never changes the answer.
export function glassesDay(d) {
  let h = 2166136261;
  for (const c of 'reina-glasses ' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296 < CHANCE;
}
export function glassesOn(d = new Date()) { const h = d.getHours(); return h >= FROM && h < TO && glassesDay(d); }

// Big round gold wire frames, the user's pick. All sizes in metres: lens half width and half height, distance of each
// lens from the middle, and the thickness of the rim, bridge and arms.
const S = { hw: 0.0268, hh: 0.0248, cx: 0.0360, rim: 0.0006, bridge: 0.0007, arm: 0.0008, color: 0xe2b566, line: 0x5a3a1c };

export function makeGlasses(THREE, vrm) {
  const head = vrm.humanoid.getRawBoneNode('head'), eye = vrm.humanoid.getRawBoneNode('leftEye');
  const group = new THREE.Group(); group.visible = false; group.name = 'glasses';
  if (!head || !eye) return { show() {}, get on() { return false; } };
  vrm.scene.updateMatrixWorld(true);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), e = eye.getWorldPosition(V());
  const CY = e.y - 0.0120, Z = e.z + 0.0785;
  const depth = (x) => Z - 0.3 * Math.max(0, Math.abs(x) - 0.008); // the frame curves back around her face

  // two-step anime shading, plus a thin dark outline like the rest of her
  const ramp = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat); ramp.needsUpdate = true;
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const gold = new THREE.MeshToonMaterial({ color: S.color, gradientMap: ramp });
  const ink = new THREE.MeshBasicMaterial({ color: S.line, side: THREE.BackSide });

  // sweeps a round wire of radius r along a path
  function bar(path, radius, closed) {
    const n = path.length, M = 12;
    const make = (grow) => {
      const pos = [], idx = [];
      for (let i = 0; i < n + (closed ? 1 : 0); i++) {
        const p = path[i % n], a = closed ? path[(i - 1 + n) % n] : path[Math.max(0, i - 1)], b = closed ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)];
        const t = b.clone().sub(a).normalize(), front = Math.abs(t.z) > 0.7 ? V(Math.sign(p.x), 0, 0) : V(0, 0, 1), side = t.clone().cross(front).normalize(), out = side.clone().cross(t).normalize(), w = radius + grow;
        for (let k = 0; k <= M; k++) {
          const q = k / M * Math.PI * 2;
          const o = p.clone().addScaledVector(side, Math.cos(q) * w).addScaledVector(out, Math.sin(q) * w); pos.push(o.x, o.y, o.z);
          if (k < M && i < n - (closed ? 0 : 1)) { const c0 = i * (M + 1) + k, c1 = c0 + M + 1; idx.push(c0, c1, c0 + 1, c1, c1 + 1, c0 + 1); }
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const solid = make(0); // make sure the outside faces out
    const P = solid.attributes.position, N = solid.attributes.normal, mid = path[0], v0 = V(P.getX(1), P.getY(1), P.getZ(1)).sub(mid);
    const flip = v0.dot(V(N.getX(1), N.getY(1), N.getZ(1))) < 0, hull = make(0.00032);
    for (const g of [solid, hull]) if (flip) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; g.computeVertexNormals(); }
    group.add(new THREE.Mesh(solid, gold), new THREE.Mesh(hull, ink));
  }
  const curve = (pts, n) => new THREE.CatmullRomCurve3(pts).getPoints(n);

  // lens glint: soft slanted streaks on almost clear glass
  const glint = canvas(128, 128, (g) => { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, 128, 128); for (const [x, w, a] of [[34, 15, 0.24], [56, 5, 0.18]]) { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x + 18, 8); g.lineTo(x + 18 + w, 8); g.lineTo(x - 8 + w, 58); g.lineTo(x - 8, 58); g.fill(); } });
  const glass = new THREE.MeshBasicMaterial({ map: glint, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

  for (const s of [-1, 1]) {
    const N = 96, rim = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, x = s * (S.cx + Math.cos(a) * S.hw); return V(x, CY + Math.sin(a) * S.hh, depth(x)); });
    bar(rim, S.rim, true);
    const pos = [s * S.cx, CY, depth(S.cx)], uv = [0.5, 0.5], idx = [];
    rim.forEach((p, i) => { pos.push(p.x, p.y, p.z); uv.push(0.5 + (p.x - s * S.cx) / S.hw / 2, 0.5 + (p.y - CY) / S.hh / 2); idx.push(0, i + 1, (i + 1) % N + 1); });
    const lens = new THREE.BufferGeometry(); lens.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lens.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lens.setIndex(idx);
    const m = new THREE.Mesh(lens, glass); m.renderOrder = 20; group.add(m);
    // arms, tucked under her hair to the ear
    const h = rim[6];
    bar(curve([V(h.x, h.y, h.z), V(h.x + s * 0.001, h.y + 0.0005, h.z - 0.008), V(s * 0.0765, h.y + 0.0005, e.z - 0.01), V(s * 0.0785, h.y, e.z - 0.045), V(s * 0.0785, h.y - 0.012, e.z - 0.06)], 24), S.arm, false);
  }
  const b = (S.cx - S.hw) * 1.04, by = CY + S.hh * 0.30;
  bar(curve([V(-b, by, depth(b)), V(-b * 0.45, by + 0.0028, Z + 0.001), V(b * 0.45, by + 0.0028, Z + 0.001), V(b, by, depth(b))], 16), S.bridge, false);

  group.traverse((o) => { o.frustumCulled = false; });
  vrm.scene.add(group); head.attach(group);
  return { show(on) { group.visible = !!on; }, get on() { return group.visible; } };
}
