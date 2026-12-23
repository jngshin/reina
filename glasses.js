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

export function makeGlasses(THREE, vrm) {
  const head = vrm.humanoid.getRawBoneNode('head'), eye = vrm.humanoid.getRawBoneNode('leftEye');
  const group = new THREE.Group(); group.visible = false; group.name = 'glasses';
  if (!head || !eye) return { show() {}, get on() { return false; } };
  vrm.scene.updateMatrixWorld(true);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), e = eye.getWorldPosition(V());
  const CX = 0.0375, HW = 0.0285, HH = 0.0205, CY = e.y - 0.0113, Z = e.z + 0.0771;
  const depth = (x) => Z - 0.3 * Math.max(0, Math.abs(x) - 0.008); // the frame curves back around her face
  const steps = [0.35, 0.75, 1].map((v) => Math.round(v * 255)), ramp = new THREE.DataTexture(new Uint8Array(steps), 3, 1, THREE.RedFormat); ramp.needsUpdate = true;
  const frame = new THREE.MeshToonMaterial({ color: 0x3a2a33, gradientMap: ramp });
  const add = (points, r, closed = false, n = 48) => group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), n, r, 8, closed), frame));

  // lens glint: two soft slanted streaks on almost clear glass
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, 128, 128);
  for (const [x, w, a] of [[30, 16, 0.30], [54, 6, 0.22]]) { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x + 22, 0); g.lineTo(x + 22 + w, 0); g.lineTo(x - 22 + w, 70); g.lineTo(x - 22, 70); g.fill(); }
  const glint = new THREE.CanvasTexture(c); glint.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.MeshBasicMaterial({ map: glint, transparent: true, depthWrite: false, toneMapped: false });

  for (const s of [-1, 1]) {
    // a softly rounded rectangle, a little wider at the top
    const rim = [], N = 40, pow = (v) => Math.sign(v) * Math.abs(v) ** 0.68;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, u = pow(Math.cos(a)), v = pow(Math.sin(a)), x = s * (CX + u * HW * (0.965 + 0.035 * v)); rim.push(V(x, CY + v * HH, depth(x))); }
    add(rim, 0.00095, true, 96);
    add(rim.slice(2, 19), 0.0015); // heavier along the brow
    const pos = [CX * s, CY, depth(CX)], uv = [0.5, 0.5], idx = [];
    rim.forEach((p, i) => { pos.push(p.x, p.y, p.z); uv.push(0.5 + (p.x - s * CX) / HW / 2, 0.5 + (p.y - CY) / HH / 2); const b = (i + 1) % N + 1; idx.push(0, ...(s > 0 ? [i + 1, b] : [b, i + 1])); });
    const lens = new THREE.BufferGeometry(); lens.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lens.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lens.setIndex(idx);
    const m = new THREE.Mesh(lens, glass); m.renderOrder = 20; group.add(m);
    const x0 = CX + HW, y0 = CY + HH * 0.45;
    add([V(s * (x0 - 0.0005), y0, depth(x0)), V(s * (x0 + 0.004), y0 + 0.001, depth(x0) - 0.006), V(s * 0.0755, y0 + 0.001, e.z - 0.02), V(s * 0.0785, y0, e.z - 0.045), V(s * 0.0785, y0 - 0.012, e.z - 0.06)], 0.0012);
  }
  const b = CX - HW;
  add([V(-b, CY + 0.007, depth(b)), V(-b * 0.4, CY + 0.0095, Z + 0.002), V(b * 0.4, CY + 0.0095, Z + 0.002), V(b, CY + 0.007, depth(b))], 0.0012, false, 12);

  group.traverse((o) => { o.frustumCulled = false; });
  vrm.scene.add(group); head.attach(group);
  return { show(on) { group.visible = !!on; }, get on() { return group.visible; } };
}
