// Reina's New Year's hat: a glittery top hat with the year on it and a gold band. It goes down around her head, over her hair, and
// hangs on her head bone, like her glasses. Only made the first time she needs it.
const RX = 0.104, RZ = 0.119, H = 0.145, BRIM = 0.036, AT = [0, 0.111, -0.007], TIP = { side: -0.05, back: -0.13 }; // metres: the opening, sideways and front to back (her hair there is 0.097 by 0.112), how tall and how wide the brim, where the opening is from her head bone; and how far it's tipped, in radians
const wide = (y) => 0.965 + 0.09 * (y - 0.35) ** 2 * 2.4; // the sides, from the opening (0) to the top (1): a little narrower in the middle

// The year it wishes for: in December that's the next one
export const hatYear = (d = new Date()) => d.getFullYear() + (d.getMonth() > 5 ? 1 : 0);

// call while she still stands as the model was made, facing ahead
export function makeHat(THREE, vrm) {
  const head = vrm.humanoid.getRawBoneNode('head'), all = new THREE.Group(), hat = new THREE.Group(); all.name = 'Reina_Hat'; all.visible = false; all.add(hat);
  { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(TIP.back, 0, TIP.side)), p = head.getWorldPosition(new THREE.Vector3()); p.x += AT[0]; p.y += AT[1]; p.z += AT[2]; m.setPosition(p);
    new THREE.Matrix4().copy(head.matrixWorld).invert().multiply(m).decompose(all.position, all.quaternion, all.scale); head.add(all); }
  let made = false, on = false, k = 0;
  function build() {
    made = true; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    // the sides, unrolled: once around her head across, the top upward. The middle is the front
    const W = 2048, T = 448, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = T;
    const cloth = g.createLinearGradient(0, 0, 0, T); cloth.addColorStop(0, '#25306a'); cloth.addColorStop(0.6, '#1b2350'); cloth.addColorStop(1, '#10163a'); g.fillStyle = cloth; g.fillRect(0, 0, W, T);
    for (let i = 0; i < 2600; i++) { const b = rnd(); g.fillStyle = b < 0.6 ? `rgba(120,140,230,${rnd() * 0.5})` : `rgba(255,${205 + rnd() * 45 | 0},${130 + rnd() * 100 | 0},${0.3 + rnd() * 0.6})`; const d = 1.5 + rnd() * 2; g.fillRect(rnd() * W, rnd() * T, d, d); }
    const gold = g.createLinearGradient(0, 40, 0, 320); gold.addColorStop(0, '#fff3c0'); gold.addColorStop(0.5, '#ffd25e'); gold.addColorStop(1, '#f0a92e'); g.fillStyle = gold;
    const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); };
    for (const [x, y, r] of [[90, 190, 46], [230, 90, 26], [270, 250, 34], [430, 140, 40], [560, 260, 24], [610, 80, 28], [1440, 80, 28], [1490, 260, 24], [1620, 140, 40], [1780, 250, 34], [1820, 90, 26], [1960, 190, 46]]) star(x, y, r);
    g.font = '900 250px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#0a0e28'; const year = String(hatYear());
    g.save(); g.translate(W / 2, 180); g.scale(580 / g.measureText(year).width, 1); g.strokeText(year, 0, 0); g.fillText(year, 0, 0); g.restore();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const both = THREE.DoubleSide, navy = new THREE.MeshLambertMaterial({ color: '#1f285a', emissive: '#1f285a', emissiveIntensity: 0.3, side: both }), foil = new THREE.MeshPhongMaterial({ color: '#f3bd4a', emissive: '#c98a20', emissiveIntensity: 0.35, specular: '#fff2c4', shininess: 40, side: both });
    // rings from [how wide, how high] points: a width of 1 is the opening
    const turn = (points, mat, shape) => { const G = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x * RX, y)), 64, Math.PI), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z * RZ / RX); shape?.(p, i, x, z); } G.computeVertexNormals(); const N = G.attributes.normal, n = points.length; for (let i = 0; i < n; i++) { const j = 64 * n + i, v = new THREE.Vector3().fromBufferAttribute(N, i).add(new THREE.Vector3().fromBufferAttribute(N, j)).normalize(); for (const q of [i, j]) N.setXYZ(q, v.x, v.y, v.z); } /* no line where it closes, at the back */ const m = new THREE.Mesh(G, mat); hat.add(m); return m; };
    turn(Array.from({ length: 13 }, (_, i) => [wide(i / 12), i / 12 * H]), new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3, side: both }));
    const top = wide(1); turn([[top, H], [top * 0.985, H + 0.003], [top * 0.9, H + 0.004], [0, H + 0.004]], navy);
    // the brim: rolled up at the sides, a touch down in front and at the back
    const roll = (p, i, x, z) => { const r = Math.hypot(x, z), out = Math.max(0, (r - RX) / BRIM), side = (x / r) ** 2; p.setY(i, p.getY(i) + out ** 1.6 * (0.02 * side - 0.006 * (1 - side))); }, edge = 1 + BRIM / RX;
    turn([[wide(0), 0], [1.1, -0.0005], [1.2, 0], [1.3, 0], [edge, 0]], navy, roll);
    turn([[edge - 0.012, 0.0022], [edge + 0.012, 0.0024], [edge + 0.022, 0], [edge + 0.012, -0.0024], [edge - 0.012, -0.0022]], foil, roll);
    turn([0, 0.03, 0.06, 0.12, 0.18, 0.21, 0.23].map((y, i) => [wide(y) + (i && i < 6 ? 0.022 : 0.004), y * H + 0.001]), foil);
    // a burst of tinsel on the band, at her left
    const pos = [], V = (...a) => new THREE.Vector3(...a), a = 0.95, from = V(Math.sin(a) * RX * 0.99, 0.02, Math.cos(a) * RZ * 0.99), out = V(Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < 230; i++) { const way = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); if (way.dot(out) < 0) way.negate(); way.addScaledVector(out, 0.15); way.y = Math.abs(way.y); way.normalize(); const w = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(way).normalize().multiplyScalar(0.0014), end = from.clone().addScaledVector(way, 0.02 + rnd() * 0.013); for (const q of [from.clone().add(w), from.clone().sub(w), end]) pos.push(q.x, q.y, q.z); }
    const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tuft.computeVertexNormals(); hat.add(new THREE.Mesh(tuft, foil));
    all.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; });
  }
  return {
    set(v) { on = !!v; if (on && !made) build(); }, get on() { return on; },
    update(dt) { // it comes down onto her head, and lifts off again
      if (k === +on) return; k = on ? Math.min(1, k + dt / 0.4) : Math.max(0, k - dt / 0.25); const x = (1 - k) ** 2; all.visible = k > 0.02; hat.position.y = 0.16 * x; hat.scale.setScalar(1 - 0.75 * x * x);
    },
  };
}
