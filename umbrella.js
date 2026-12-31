// Reina's umbrella: clear vinyl, so that her face and hair still show from above and she stays lit. It hangs on the bone of her
// right hand, which avatar.js holds still in the GRIP pose, and unfolds by itself once the hand is up.
import { POSES } from './hands.js?v=20261230233801';

const RIBS = 8, STEPS = 9, PART = 4; // points along a rib, and between two ribs
const BEND = 1.12; // how far a rib turns from the middle to its tip, in radians
const R = 0.5, DROP = 0.2, LONG = 0.76, SHORT = 0.25, HANDLE = 0.05; // metres: half its width, how deep it is, the pole above her hand, drawn out and pushed together, and what is below it
const GRIP = { in: 0.02, out: -0.01 }, THICK = 0.0098; // where the handle runs in her closed hand, from the knuckles, and how thick it is
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Her hand around the handle, in the three places it goes to (see POSES in hands.js): READY, folded in front of her; UP, pushed up
// as it springs open; and where she holds it, low at her side, the pole leaning back past her shoulder.
const HOLD = { curl: [1, 1, 1, 1], bend: [[1.15, 1.5, 0.75], [1.2, 1.6, 0.8], [1.25, 1.65, 0.85], [1.3, 1.65, 0.85]], lean: [0, 0.06, 0, -0.06], fan: 0, thumb: [1, 1, 0.5], thumbAt: [0.8, -0.5, 0.6, -0.75, -0.5] };
Object.assign(POSES, {
  umbrellaReady: { from: 'upperChest', swing: 0.1, at: [-0.15, -0.12, 0.215], elbow: [-0.6, -1, -0.2], fingers: [0.45, -0.45, 0.9], palm: [0.945, -0.135, -0.54], shape: HOLD },
  umbrellaUp: { from: 'upperChest', swing: 0.1, at: [-0.235, -0.01, 0.185], elbow: [-0.45, -1, -0.1], fingers: [0.4, 0.02, 0.9], palm: [0.9, 0.045, -0.401], shape: HOLD },
  umbrella: { from: 'upperChest', swing: 0.1, at: [-0.235, -0.14, 0.15], elbow: [-0.35, -1, -0.35], fingers: [0.45, 0.216, 0.9], palm: [0.952, -0.108, -0.45], shape: HOLD },
});

// call while she still stands with her arms out, palms down, as the model was made
export function makeUmbrella(THREE, vrm) {
  const V = (...a) => new THREE.Vector3(...a), hand = vrm.humanoid.getRawBoneNode('rightHand'), at = (n) => vrm.humanoid.getRawBoneNode('right' + n)?.getWorldPosition(V());
  const all = new THREE.Group(), pole = new THREE.Group(), top = new THREE.Group(); all.name = 'Reina_Umbrella'; all.visible = false;
  { // where the handle runs through her closed hand
    const p = hand.getWorldPosition(V()), mid = at('MiddleProximal').sub(p), x = mid.clone().normalize(), up = at('IndexProximal').sub(at('LittleProximal')); up.addScaledVector(x, -up.dot(x)).normalize();
    const palm = V().crossVectors(up, x); if (palm.y > 0) palm.negate();
    const m = new THREE.Matrix4().makeBasis(V().crossVectors(up, palm), up, palm).setPosition(p.add(mid).addScaledVector(palm, GRIP.in).addScaledVector(x, GRIP.out));
    new THREE.Matrix4().copy(hand.matrixWorld).invert().multiply(m).decompose(all.position, all.quaternion, all.scale); hand.add(all);
  }
  // the rest is only made the first time she needs it: the Camera page is short of memory (see README)
  let unfold = null, long, drops, rain, roll; const build = () => {
  const paint = (color, o = {}) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25, ...o });
  const steel = paint('#c9d2dc'), white = paint('#eef3f8'), navy = paint('#26324f');
  const rod = (r, h, y, mat, to) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat); m.position.y = y; to.add(m); return m; };
  long = rod(0.0048, 1, 0.5, steel, pole); // stretched to its length
  rod(THICK, 0.15, -0.012, navy, all);
  { const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, THICK, 10, 16, Math.PI), navy); hook.position.set(0.03, -0.085, 0); hook.rotation.z = Math.PI; all.add(hook); const end = new THREE.Mesh(new THREE.SphereGeometry(THICK, 10, 8), navy); end.position.set(0.06, -0.085, 0); all.add(end); }
  rod(0.0065, 0.045, 0.02, steel, top); all.add(pole, top);

  // folded, the vinyl is rolled up around the pole, many layers thick
  roll = new THREE.Mesh(new THREE.LatheGeometry([[0.007, 0], [0.013, -0.04], [0.0185, -0.35], [0.021, -0.8], [0.019, -0.97], [0.008, -1]].map(([x, y]) => new THREE.Vector2(x, y)), 14), paint('#dbe6f1', { transparent: true, side: THREE.DoubleSide })); top.add(roll);

  /* the cover: a grid that goes round (n) and out (i). Along a rib it bends like the ribs do, between two of them it is pulled in */
  const N = RIBS * PART, count = (N + 1) * (STEPS + 1), pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), index = [];
  for (let n = 0; n <= N; n++) for (let i = 0; i <= STEPS; i++) { const k = n * (STEPS + 1) + i, a = n / N * Math.PI * 2; uv[k * 2] = 0.5 + Math.cos(a) * i / STEPS / 2; uv[k * 2 + 1] = 0.5 + Math.sin(a) * i / STEPS / 2; if (n < N && i < STEPS) index.push(k, k + 1, k + STEPS + 1, k + 1, k + STEPS + 2, k + STEPS + 1); }
  const cover = new THREE.BufferGeometry(); cover.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cover.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); cover.setIndex(index);
  const picture = (draw) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  // vinyl: nearly nothing in the middle, milkier toward the edge, with a white hem
  const vinyl = new THREE.MeshLambertMaterial({ map: picture((g) => { const f = g.createRadialGradient(256, 256, 20, 256, 256, 256); f.addColorStop(0, 'rgba(226,238,250,.2)'); f.addColorStop(0.7, 'rgba(226,238,250,.15)'); f.addColorStop(0.95, 'rgba(232,242,252,.3)'); f.addColorStop(0.955, 'rgba(255,255,255,.85)'); f.addColorStop(1, 'rgba(255,255,255,.85)'); g.fillStyle = f; g.fillRect(0, 0, 512, 512); }), emissive: '#dfeaf5', emissiveIntensity: 0.18, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  // drops of rain on it, only seen when it rains
  drops = new THREE.MeshBasicMaterial({ map: picture((g) => { let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, d = 250 * Math.sqrt(rnd()), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, r = 0.9 + rnd() ** 4 * 3.6; g.fillStyle = 'rgba(60,78,104,.42)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.3, r * 0.55, 0, 7); g.fill(); } }), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const skin = new THREE.Mesh(cover, vinyl); rain = new THREE.Mesh(cover, drops); skin.renderOrder = 8; rain.renderOrder = 9; rain.visible = false; skin.userData.clear = rain.userData.clear = true; top.add(skin, rain); // clear: throws no shadow
  const ribs = Array.from({ length: RIBS }, () => { const g = new THREE.BufferGeometry(), p = new Float32Array((STEPS + 1) * 3 * 3), ix = []; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); for (let i = 0; i < STEPS; i++) for (let j = 0; j < 3; j++) { const a = i * 3 + j, b = i * 3 + (j + 1) % 3; ix.push(a, b, a + 3, b, b + 3, a + 3); } g.setIndex(ix); const m = new THREE.Mesh(g, white); top.add(m); return g; });
  // out: 0 folded to 1 open
  const ribLong = R * 1.12;
  function rib(i, out, L) { const u = i / STEPS, a = u * BEND, r = R * Math.sin(a) / Math.sin(BEND), y = -DROP * (1 - Math.cos(a)) / (1 - Math.cos(BEND)); return [0.006 + (r - 0.006) * out + 0.012 * u * (1 - out), y * out - u * L * (1 - out)]; }
  let shape = -1, size = 0;
  unfold = (out, len) => {
    const L = Math.min(ribLong, len - 0.05); roll.visible = out < 0.5; roll.scale.y = L; roll.material.opacity = 0.62 * (1 - smooth(0.02, 0.45, out));
    if (Math.abs(out - shape) < 0.002 && L === size) return; shape = out; size = L;
    for (let i = 0; i <= STEPS; i++) { const [r, y] = rib(i, out, L), u = i / STEPS;
      for (let n = 0; n <= N; n++) { const k = (n * (STEPS + 1) + i) * 3, a = n / N * Math.PI * 2, between = Math.sin((n % PART) / PART * Math.PI), pull = r * (1 - 0.075 * between * u); pos[k] = Math.cos(a) * pull; pos[k + 1] = y + 0.02 * between * u * u * out; pos[k + 2] = Math.sin(a) * pull; }
      ribs.forEach((g, n) => { const p = g.attributes.position.array, a = n / RIBS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = 0.0019; for (let j = 0; j < 3; j++) { const e = j / 3 * Math.PI * 2, side = Math.cos(e) * w, low = Math.sin(e) * w - 0.003, k = (i * 3 + j) * 3; p[k] = c * r - s * side; p[k + 1] = y + low; p[k + 2] = s * r + c * side; } }); }
    cover.attributes.position.needsUpdate = true; cover.computeVertexNormals(); for (const g of ribs) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
  };
  all.traverse((o) => { o.frustumCulled = false; if (o.isMesh && !o.userData.clear) o.castShadow = true; });
  };

  /* taking it out: her hand brings it from behind her back, folded short, to the front; a little dip; then the pole shoots out,
     the cover springs open a touch too far, and she lowers it to where she holds it. Putting it away is the same, calmer, backwards.
     Each runs to its end before the next one starts. */
  const OPEN = 2.7, SHUT = 2.3; let on = false, up = false, t = 9, wet = 0, rainy = false, spread = false, room = 0, more = 0; const now = { w: 0, name: 'umbrella', dy: 0, look: 0, high: 0 };
  return {
    set(v) { on = !!v; if (on && !unfold) build(); }, rain(v) { rainy = !!v; }, room(m) { room = m; }, // room: metres of extra pole, so that a hat fits under it
    get on() { return on; },
    // where it keeps the rain off, while it's open (shower.js)
    get cover() { if (!spread || !all.visible) return null; top.updateWorldMatrix(true, false); return { m: top.matrixWorld, r: R, top: (r) => -DROP * (1 - Math.cos(Math.asin(Math.min(1, r / R) * Math.sin(BEND)))) / (1 - Math.cos(BEND)) }; },
    // hide: no room for it right now (in the car). Gives what her arm does: how far up it is (w), its pose, a dip (dy), and how much
    // she looks at the umbrella (look), or up at it (high).
    update(dt, hide) {
      if (t >= (up ? OPEN : SHUT) && up !== (on && !hide)) { up = !up; t = 0; } t += dt; if (!up && t >= SHUT) { all.visible = false; now.w = now.look = 0; return now; }
      let len, out; more += (room - more) * (1 - Math.exp(-dt / 0.15)); const POLE = LONG + more;
      if (up) {
        const x = t - 1.52; now.w = smooth(0, 0.85, t); now.name = t < 1.05 ? 'umbrellaReady' : t < 1.95 ? 'umbrellaUp' : 'umbrella'; now.dy = -0.022 * Math.sin(Math.PI * smooth(0.75, 1.15, t));
        len = SHORT + (POLE - SHORT) * smooth(1.34, 1.56, t); out = x < 0 ? 0 : 1 - Math.exp(-9 * x) * Math.cos(11 * x);
        now.look = smooth(0.35, 0.7, t) * (1 - smooth(2.05, 2.55, t)); now.high = smooth(1.3, 1.6, t);
      } else {
        now.w = 1 - smooth(1.35, 2.2, t); now.name = t < 0.15 ? 'umbrella' : t < 0.98 ? 'umbrellaUp' : 'umbrellaReady'; now.dy = 0;
        out = 1 - smooth(0.2, 0.7, t); len = POLE - (POLE - SHORT) * smooth(0.7, 1.05, t); now.look = smooth(0.1, 0.4, t) * (1 - smooth(1.3, 1.7, t)); now.high = 1 - smooth(0.45, 0.8, t);
      }
      const there = up ? smooth(0.02, 0.2, t) : 1 - smooth(2.05, 2.25, t); all.visible = there > 0.02; if (!all.visible) return now; // it comes and goes behind her back
      pole.scale.setScalar(there); top.scale.setScalar(there); long.scale.y = len + HANDLE; long.position.y = (len - HANDLE) / 2; top.position.y = len * there; unfold(out, len); spread = out > 0.85;
      wet += ((rainy && out > 0.9 ? 1 : 0) - wet) * (1 - Math.exp(-dt / (out > 0.9 ? 2.5 : 0.15))); drops.opacity = wet; rain.visible = wet > 0.02;
      return now;
    },
  };
}
