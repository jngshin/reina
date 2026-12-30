// Reina's New Year's hat: a paper cone with the year on it and gold tinsel. It hangs on her head bone, like her glasses, tipped to
// her left, away from the umbrella, and is only made the first time she needs it.
const R = 0.06, H = 0.165, AT = [0.022, 0.186, 0.012], TIP = { side: -0.17, ahead: 0.08 }; // metres from her head bone, on the top of her hair, and how far it is tipped, in radians

// The year it wishes for: in December that's the next one
export const hatYear = (d = new Date()) => d.getFullYear() + (d.getMonth() > 5 ? 1 : 0);

// call while she still stands as the model was made, facing ahead
export function makeHat(THREE, vrm) {
  const head = vrm.humanoid.getRawBoneNode('head'), all = new THREE.Group(); all.name = 'Reina_Hat'; all.visible = false;
  { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(TIP.ahead, 0, TIP.side)), p = head.getWorldPosition(new THREE.Vector3()); p.x += AT[0]; p.y += AT[1]; p.z += AT[2]; m.setPosition(p);
    new THREE.Matrix4().copy(head.matrixWorld).invert().multiply(m).decompose(all.position, all.quaternion, all.scale); head.add(all); }
  const full = all.scale.clone(); let made = false, on = false, k = 0;
  function build() {
    made = true; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    // the paper, unrolled: once around her head across, up to the point upward. The middle is the front
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 448; g.fillStyle = '#1b2350'; g.fillRect(0, 0, 1024, 448);
    const gold = g.createLinearGradient(0, 150, 0, 400); gold.addColorStop(0, '#fff3c0'); gold.addColorStop(0.5, '#ffd25e'); gold.addColorStop(1, '#f0a92e');
    const star = (x, y, r, wide) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * d * wide, y + Math.sin(a) * d); } g.fill(); };
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,${200 + rnd() * 50 | 0},${120 + rnd() * 110 | 0},${0.35 + rnd() * 0.6})`; g.fillRect(rnd() * 1024, rnd() * 448, 3, 3); }
    g.fillStyle = gold; for (const [x, y, r] of [[60, 330, 34], [190, 235, 26], [215, 375, 20], [810, 375, 20], [835, 235, 26], [965, 330, 34], [512, 130, 26], [330, 130, 18], [700, 130, 18], [60, 140, 22], [940, 130, 20]]) star(x, y, r, 0.93 * 448 / Math.max(112, y)); // the cone narrows upward, so what is higher is drawn wider
    g.font = '900 175px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#0d1230'; const year = String(hatYear());
    g.save(); g.translate(512, 302); g.scale(385 / g.measureText(year).width, 1); g.strokeText(year, 0, 0); g.fillText(year, 0, 0); g.restore();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.wrapS = THREE.RepeatWrapping; map.offset.x = 0.5;
    const paper = new THREE.Mesh(new THREE.ConeGeometry(R, H, 40, 1, true), new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3, side: THREE.DoubleSide })); paper.position.y = H / 2; all.add(paper);
    // tinsel: thin strips of foil, around the edge and in a tuft on the point
    const pos = [], col = [], V = (...a) => new THREE.Vector3(...a), shades = ['#fff0b0', '#ffd769', '#f2b43c', '#d9932a'].map((x) => new THREE.Color(x));
    const strip = (from, way, long, w) => { const side = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(way).normalize().multiplyScalar(w), end = from.clone().addScaledVector(way, long), shade = shades[rnd() * 4 | 0]; for (const p of [from.clone().add(side), from.clone().sub(side), end]) { pos.push(p.x, p.y, p.z); col.push(shade.r, shade.g, shade.b); } };
    for (let i = 0; i < 420; i++) { const a = rnd() * Math.PI * 2, q = rnd() * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); strip(V(x * R, 0.004, z * R), V(x * Math.cos(q), Math.sin(q), z * Math.cos(q)).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)).normalize(), 0.011 + rnd() * 0.008, 0.0013); }
    for (let i = 0; i < 260; i++) strip(V(0, H - 0.004, 0), V(rnd() - 0.5, rnd() - 0.42, rnd() - 0.5).normalize(), 0.02 + rnd() * 0.012, 0.0013);
    const foil = new THREE.BufferGeometry(); foil.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); foil.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); foil.computeVertexNormals();
    all.add(new THREE.Mesh(foil, new THREE.MeshPhongMaterial({ vertexColors: true, emissive: '#c98a20', emissiveIntensity: 0.35, specular: '#fff2c4', shininess: 40, side: THREE.DoubleSide })));
    all.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; });
  }
  return {
    set(v) { on = !!v; if (on && !made) build(); }, get on() { return on; },
    update(dt) { // it pops on, a touch too big at first, and shrinks away
      if (k === +on) return; k = on ? Math.min(1, k + dt / 0.35) : Math.max(0, k - dt / 0.2); const x = k - 1; all.visible = k > 0.02; all.scale.copy(full).multiplyScalar(on ? 1 + 2.7 * x ** 3 + 1.7 * x * x : k);
    },
  };
}
