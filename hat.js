// Reina's New Year's hat: a pink party hat with the year on it. It goes down around her head, over her hair, and hangs on her head
// bone, like her glasses. Only made the first time she needs it.
const RX = 0.099, RZ = 0.112, H = 0.225, AT = [0, 0.137, -0.005], TIP = { side: -0.05, back: -0.07 }; // metres: the opening, sideways and front to back (her hair there is about 0.09 by 0.103), how tall, where the opening is from her head bone; and how far it's tipped, in radians
const wide = (h) => 1 - h + 0.13 * Math.sin(Math.PI * Math.min(1, h * 1.25)) * (1 - h); // from the edge (0) to the point (1): a cone, filled out a little lower down, where her head is
const dip = (x, z) => -0.02 * x * x / (x * x + z * z || 1); // the edge reaches lower at the sides, the way her head does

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
    // the paper, unrolled: once around her head across, up to the point upward. The middle is the front
    const W = 2048, T = 720, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = T;
    const paper = g.createLinearGradient(0, 0, 0, T); paper.addColorStop(0, '#ff9fd0'); paper.addColorStop(0.5, '#ff6cb5'); paper.addColorStop(1, '#f2479c'); g.fillStyle = paper; g.fillRect(0, 0, W, T);
    const thin = (y) => 1 / Math.max(0.12, wide(1 - y / T)); // the hat narrows upward, so what is higher is drawn wider
    for (let i = 0; i < 700; i++) { const y = rnd() * T, d = 2 + rnd() * 2.5; g.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`; g.fillRect(rnd() * W, y, d * thin(y), d); }
    const star = (x, y, r) => { const k = thin(y); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * d * k, y + Math.sin(a) * d); } g.fill(); };
    for (const [x, y, r, gold] of [[1024, 215, 34, 1], [820, 290, 20], [1228, 290, 20], [640, 180, 24], [1408, 180, 24], [520, 420, 36, 1], [1528, 420, 36, 1], [400, 590, 28], [1648, 590, 28], [300, 330, 26], [1748, 330, 26], [190, 500, 38, 1], [1858, 500, 38, 1], [0, 610, 26], [2048, 610, 26], [0, 300, 30, 1], [2048, 300, 30, 1]]) { g.fillStyle = gold ? '#ffe08a' : '#ffffff'; star(x, y, r); }
    g.font = '900 215px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#b81f6e'; g.fillStyle = '#ffffff'; const year = String(hatYear());
    g.save(); g.translate(W / 2, 480); g.scale(600 / g.measureText(year).width, 1); g.strokeText(year, 0, 0); g.fillText(year, 0, 0); g.restore();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const N = 20, G = new THREE.LatheGeometry(Array.from({ length: N + 1 }, (_, i) => new THREE.Vector2(Math.max(0.0004, wide(i / N) * RX), i / N * H)), 64, Math.PI), p = G.attributes.position, V = (...a) => new THREE.Vector3(...a);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z * RZ / RX); p.setY(i, p.getY(i) + dip(x, z) * (1 - p.getY(i) / H) ** 2); }
    G.computeVertexNormals(); const nn = G.attributes.normal; for (let i = 0; i <= N; i++) { const j = 64 * (N + 1) + i, v = V().fromBufferAttribute(nn, i).add(V().fromBufferAttribute(nn, j)).normalize(); for (const q of [i, j]) nn.setXYZ(q, v.x, v.y, v.z); } // no line where it closes, at the back
    hat.add(new THREE.Mesh(G, new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3, side: THREE.DoubleSide })));
    // tinsel: thin strips of foil, all along the edge and in a tuft on the point
    const pos = [], col = [], shades = ['#ffffff', '#ffd9ec', '#ffb3d8', '#ff8cc4'].map((x) => new THREE.Color(x));
    const strip = (from, way, long, w) => { const side = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(way).normalize().multiplyScalar(w), shade = shades[rnd() * 4 | 0]; for (const q of [from.clone().add(side), from.clone().sub(side), from.clone().addScaledVector(way, long)]) { pos.push(q.x, q.y, q.z); col.push(shade.r, shade.g, shade.b); } };
    for (let i = 0; i < 1100; i++) { const a = rnd() * Math.PI * 2, q = rnd() * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), out = 0.35 + 0.65 * Math.cos(q); strip(V(x * RX * 1.01, 0.003 + dip(x, z), z * RZ * 1.01), V(x * out, Math.sin(q), z * out).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.8)).normalize(), 0.012 + rnd() * 0.008, 0.0015); }
    for (let i = 0; i < 320; i++) strip(V(0, H - 0.004, 0), V(rnd() - 0.5, rnd() - 0.42, rnd() - 0.5).normalize(), 0.024 + rnd() * 0.014, 0.0015);
    const foil = new THREE.BufferGeometry(); foil.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); foil.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); foil.computeVertexNormals();
    hat.add(new THREE.Mesh(foil, new THREE.MeshPhongMaterial({ vertexColors: true, emissive: '#e0609f', emissiveIntensity: 0.3, specular: '#ffffff', shininess: 40, side: THREE.DoubleSide })));
    all.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; });
  }
  return {
    set(v) { on = !!v; if (on && !made) build(); }, get on() { return on; },
    update(dt) { // it comes down onto her head, and lifts off again
      if (k === +on) return; k = on ? Math.min(1, k + dt / 0.4) : Math.max(0, k - dt / 0.25); const x = (1 - k) ** 2; all.visible = k > 0.02; hat.position.y = 0.16 * x; hat.scale.setScalar(1 - 0.75 * x * x);
    },
  };
}
