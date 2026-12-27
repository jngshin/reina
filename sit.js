// How she sits down on something real and gets up again. The timing is a real person's, from motion capture (113_15, see
// gait.js for the source): she tips forward as her hips go down and back, lands, and only then straightens up.
//
// 25 moments each: low = how far down her hips are, back = how far back (1/1000 of the whole way), hips and chest = how far
// they lean forward on top of the pose she's leaving or arriving at (1/10 degree).
const DOWN = {time:2.17,low:[0,0,0,1,8,48,125,218,312,403,497,606,718,813,879,906,916,931,948,965,977,981,983,992,1000],back:[0,20,80,148,210,271,342,415,483,550,617,689,758,812,857,893,917,933,947,962,976,985,989,994,1000],hips:[0,40,84,132,183,231,281,317,334,341,337,323,304,286,266,246,226,201,171,135,104,82,57,24,0],chest:[0,56,128,207,284,358,419,461,482,489,487,473,443,397,349,305,261,218,186,160,132,100,64,28,0]};
const UP = {time:1.8,low:[1000,997,990,979,965,948,928,907,888,865,827,773,709,640,563,478,381,274,177,101,46,14,4,1,0],back:[1000,1001,997,983,957,923,886,853,823,794,761,722,674,618,562,508,453,395,337,278,216,151,91,37,0],hips:[0,21,45,75,111,151,195,237,267,284,286,279,272,266,252,239,228,212,188,155,117,84,54,25,0],chest:[0,17,37,60,88,122,161,206,253,303,353,393,416,420,406,378,345,309,270,224,169,112,61,22,0]};
export const SEAT = { over: 0.115, back: 0.42, hips: -5, chest: 1, tip: 0.75, up: 1.5 }; // her hip bones above the seat, how far they are behind her ankles, and how she holds herself on it (degrees); up: how much faster than the real person she gets up
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const read = (a, k) => { const f = Math.max(0, Math.min(1, k)) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)), u = f - i, g = (n) => a[Math.max(0, Math.min(a.length - 1, n))], p = g(i - 1), q = a[i], r = a[i + 1], s = g(i + 2);
  return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))); };

// height: of the seat, in metres
export function makeSit(height, hands = 1) { // hands: how far behind her back they still are
  let t = 0, way = DOWN, up = false;
  const now = { height, low: 0, back: 0, hips: 0, chest: 0, behind: hands, lap: 0 };
  function step(dt) {
    t += up ? dt * SEAT.up : dt; const k = Math.min(1, t / way.time), on = up ? 1 - smooth(k) : smooth(k);
    now.low = read(way.low, k) / 1000; now.back = read(way.back, k) / 1000;
    now.hips = read(way.hips, k) / 10 * SEAT.tip + SEAT.hips * on; now.chest = read(way.chest, k) / 10 * SEAT.tip + SEAT.chest * on;
    // her hands leave her back before she goes down, and settle in her lap as she straightens
    now.behind = up ? smooth((t - way.time + 0.35) / 0.9) : hands * (1 - smooth(t / 0.7)); now.lap = up ? 1 - smooth(t / 1) : smooth((t - way.time * 0.55) / 1.1);
    return now;
  }
  return { step, now, stand() { if (!up) { up = true; way = UP; t = 0; } }, get down() { return !up && t >= way.time + 0.6; }, get over() { return up && t >= way.time + 0.55; }, get leaving() { return up; } };
}

// A half-squat to look at something small on the floor in front of her: knees together, back straight, hands on her knees,
// her head tipped to one side and then the other. She holds it until stand() is called. Same numbers as above.
export const SQUAT = { height: 0.38, back: 0.56, hips: 16, chest: 36, look: 0.62, down: 1.65, up: 1.5 }; // height of an unseen seat; back: part of the way a seat is behind her; hips, chest: how far she leans (degrees); look: how far ahead the thing is (metres)
export function makeSquat(hands = 1) {
  let t = 0, held = 0, up = false, from = 1;
  const now = { height: SQUAT.height, low: 0, back: 0, hips: 0, chest: 0, behind: hands, lap: 0, calm: 0, look: 0, tilt: 0, squat: true };
  const soft = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
  function step(dt) {
    t += dt; held += dt; const T = up ? SQUAT.up : SQUAT.down, on = (late, long = 1) => { const k = soft((t / T - late) / long); return up ? from * (1 - k) : k; };
    const low = on(up ? 0.04 : 0.08, 0.92), lean = on(up ? 0.12 : 0, 0.88);
    now.low = low; now.back = low * SQUAT.back; now.calm = low; now.hips = SQUAT.hips * lean; now.chest = (SQUAT.chest + Math.sin(held * 0.9) * 1.2) * lean;
    now.behind = up ? soft((t - T + 0.3) / 0.9) : hands * (1 - soft(t / 0.75)); now.lap = up ? 1 - soft(t / (T * 0.8)) : t < 0.7 && hands > 0.01 ? 0 : soft((t - 0.7 * hands) / 1); // her hands come to her knees as they come up to meet them
    now.look = up ? 1 - soft((t - 0.15) / 0.9) : soft(t / 0.8);
    now.tilt = now.look * (12 * Math.sin(Math.max(0, held - 0.9) * 1.15) * soft((held - 0.9) / 0.8));
    return now;
  }
  return { step, now, stand() { if (!up) { up = true; from = soft((t / SQUAT.down - 0.08) / 0.92) || 0; t = 0; } }, get down() { return !up && t >= SQUAT.down; }, get over() { return up && t >= SQUAT.up + 0.65; }, get leaving() { return up; } };
}

// Riding in a car: she sits back in the seat, legs a little ahead, and the car moves her. She looks at the road, out of her
// window and over at you. pull() gives how hard the car pushes her, in m/s²: side (toward her left) and ahead.
export const RIDE = { height: 0.3, back: 1.2, hips: -17, chest: -15, lean: 1.7, nod: 1.1, most: 9 }; // back: part of SEAT.back that her hips are behind her ankles; hips, chest: how far she leans back (degrees); lean, nod: degrees she gives for each m/s²; most: degrees at most
export function makeRide({ height = RIDE.height, side = 'right', pull = null } = {}, rnd = Math.random) {
  const out = side === 'left' ? 1 : -1, R = (a, b) => a + rnd() * (b - a), clamp = (x, m) => Math.max(-m, Math.min(m, x)); // out: which way her window is, + is her left
  let t = 0, at = 'road', left = 2.5, before = 'window';
  const roll = { x: 0, v: 0 }, tip = { x: 0, v: 0 };
  const spring = (s, to, dt) => { for (let n = Math.ceil(dt / 0.01), h = dt / n; n > 0; n--) { s.v += ((to - s.x) * 22 - s.v * 6.5) * h; s.x += s.v * h; } return s.x; }; // she gives way, then settles
  const now = { height, low: 1, back: RIDE.back, hips: RIDE.hips, chest: RIDE.chest, behind: 0, lap: 1, ride: true, roll: 0, tip: 0, you: 0, yaw: 0, pitch: 0, bump: 0 };
  function step(dt, chat = false) { // chat: you two are talking
    t += dt; let p = null; try { p = pull?.(); } catch (_) { p = null; }
    const road = Math.sin(t * 0.53) * 0.5 + Math.sin(t * 0.91 + 1) * 0.35 + Math.sin(t * 2.3 + 2) * 0.12, s = Number.isFinite(p?.side) ? p.side : 0, f = Number.isFinite(p?.ahead) ? p.ahead : 0;
    now.roll = spring(roll, clamp(s * RIDE.lean + road, RIDE.most), dt); now.tip = spring(tip, clamp(-f * RIDE.nod + Math.sin(t * 0.71) * 0.3, RIDE.most * 0.8), dt);
    now.bump = (Math.sin(t * 9.1) * Math.sin(t * 1.3) + Math.sin(t * 13.7) * Math.sin(t * 0.77 + 1)) * 0.0011;
    if ((left -= dt) <= 0 || chat && at === 'window') {
      const was = at; at = chat ? (was === 'you' ? 'road' : 'you') : was !== 'road' && rnd() < 0.6 ? 'road' : before === 'you' ? 'window' : rnd() < 0.75 ? 'you' : 'window';
      if (at !== 'road') before = at;
      left = at === 'you' ? (chat ? R(3, 6) : R(1.6, 3)) : at === 'window' ? R(3, 6.5) : chat ? R(0.8, 1.8) : R(1.5, 4);
    }
    // outside, her eyes follow something going by, then jump to the next thing
    const by = (t * 0.8) % 1; now.you = at === 'you' ? 1 : 0; now.yaw = at === 'window' ? out * (58 + 9 * by) : out * Math.sin(t * 0.4) * 3; now.pitch = at === 'window' ? -4 : -3;
    return now;
  }
  return { step, now, out, get at() { return at; }, stand() {}, down: true, over: false, leaving: false };
}

// The seat belt: over the shoulder at her window, across her chest to the hip nearer the driver, and over her lap. It's laid once
// on what she wears, pulled tight as a real belt is, and then goes with her body.
export function makeBelt(THREE, vrm, bone, out) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WIDE = 0.046, OFF = 0.007, at = (n, x = 0, y = 0, z = 0) => bone(n).getWorldPosition(V()).add(V(x, y, z).applyQuaternion(turn));
  const turn = vrm.scene.getWorldQuaternion(new THREE.Quaternion()), ahead = V(0, 0, 1).applyQuaternion(turn), spine = ['hips', 'spine', 'chest', 'upperChest'].filter((n) => bone(n));
  vrm.scene.updateMatrixWorld(true);
  const cloth = [], top = []; vrm.scene.traverse((o) => { // every point of her clothes, where it is right now
    if (!o.isSkinnedMesh || !/Tops|Bottoms/.test([o.material].flat()[0].name)) return;
    const { position, skinIndex, skinWeight } = o.geometry.attributes, arm = o.skeleton.bones.map((b) => /Arm|Hand|_Sec_/.test(b.name) && !/Skirt/.test(b.name));
    for (const i of new Set(o.geometry.index.array)) { let w = 0; for (let k = 0; k < 4; k++) if (arm[skinIndex.getComponent(i, k)]) w += skinWeight.getComponent(i, k); if (w < 0.3) (/Tops/.test([o.material].flat()[0].name) ? top : cloth).push(o.localToWorld(o.applyBoneTransform(i, V().fromBufferAttribute(position, i)))); }
  });
  const group = new THREE.Group(), skin = new THREE.MeshLambertMaterial({ color: '#5a5d64', side: THREE.DoubleSide }), bands = [];
  // one stretch of belt lies in a flat slice through her: from a to b, bulging along `front`
  function band(over, a, b, front, first = null) {
    const d = b.clone().sub(a), long = d.length(); d.normalize(); const f = front.clone().addScaledVector(d, -front.dot(d)).normalize(), n = V().crossVectors(d, f), pts = [[0, 0], [long, 0]], p = V();
    for (const c of over) { p.copy(c).sub(a); const x = p.dot(d), y = p.dot(f); if (Math.abs(p.dot(n)) < WIDE * 0.55 && x > 0 && x < long && y > 0 && y < 0.3) pts.push([x, y + OFF]); }
    pts.sort((q, r) => q[0] - r[0] || q[1] - r[1]); const hull = []; // the outside of the slice, as a tight string would lie on it
    for (const q of pts) { while (hull.length > 1) { const [o, m] = hull.slice(-2); if ((m[0] - o[0]) * (q[1] - o[1]) - (m[1] - o[1]) * (q[0] - o[0]) >= 0) hull.pop(); else break; } hull.push(q); }
    const line = new THREE.CatmullRomCurve3([...(first ? [first] : []), ...hull.map(([x, y]) => a.clone().addScaledVector(d, x).addScaledVector(f, y))], false, 'centripetal').getSpacedPoints(40);
    const geometry = new THREE.BufferGeometry(), index = []; for (let i = 0; i < line.length - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    geometry.setIndex(index); geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(line.length * 6), 3));
    const mesh = new THREE.Mesh(geometry, skin); mesh.frustumCulled = false; group.add(mesh);
    const heights = spine.map((s) => at(s).y);
    bands.push({ geometry, pins: line.flatMap((q) => [-1, 1].map((s) => { // each edge point goes with the two parts of her back it lies between
      const e = q.clone().addScaledVector(n, s * WIDE / 2); let i = 0; while (i < spine.length - 2 && q.y > heights[i + 1]) i++;
      return { i, k: Math.max(0, Math.min(1, (q.y - heights[i]) / (heights[i + 1] - heights[i]))), low: bone(spine[i]).worldToLocal(e.clone()), high: bone(spine[i + 1]).worldToLocal(e.clone()) }; })) });
  }
  const buckle = at('hips', -out * 0.17, -0.02, -0.03);
  band(top, at('upperChest', out * 0.095, 0.15, -0.05), buckle, ahead, at('upperChest', out * 0.23, 0.17, -0.25));
  band([...top, ...cloth], at('hips', out * 0.18, -0.03, -0.05), buckle, ahead.clone().add(V(0, 0.5, 0)));
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.075), new THREE.MeshLambertMaterial({ color: '#2b2c30' })), clipAt = bone('hips').worldToLocal(at('hips', -out * 0.165, -0.055, -0.035)); clip.quaternion.copy(turn); group.add(clip); // the buckle
  const p = V(), q = V();
  function update() { // in the belt's own space, which is that of the thing it hangs on
    vrm.scene.updateMatrixWorld(true); group.updateWorldMatrix(true, false); group.worldToLocal(bone('hips').localToWorld(clip.position.copy(clipAt)));
    for (const { geometry, pins } of bands) { const to = geometry.attributes.position; pins.forEach((c, i) => { bone(spine[c.i]).localToWorld(p.copy(c.low)).lerp(bone(spine[c.i + 1]).localToWorld(q.copy(c.high)), c.k); group.worldToLocal(p); to.setXYZ(i, p.x, p.y, p.z); }); to.needsUpdate = true; geometry.computeVertexNormals(); }
  }
  update();
  return { group, update, dispose() { group.removeFromParent(); skin.dispose(); clip.geometry.dispose(); clip.material.dispose(); for (const b of bands) b.geometry.dispose(); } };
}
