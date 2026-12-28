// What gives way to what when an arm comes up in front of her. Neither her hair nor her cuffs know where her hands are, so:
//  - front hair that a raised forearm passes is pressed back behind the sleeve, instead of coming out through it
//  - a cuff is pushed out by the hand inside it, instead of the hand cutting through it when the wrist bends
// Both move points of the mesh as it is drawn; the bones and the hair's own motion are untouched.
const SLICES = 7, STEP = 0.012, FIRST = -0.012; // metres along the hand, from just inside the wrist

export function makeLayers(THREE, vrm) {
  const V = () => new THREE.Vector3(), raw = (n) => vrm.humanoid.getRawBoneNode(n), cloth = [], hair = [], skin = [], sides = [];
  vrm.scene.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const names = [].concat(m.material).map((x) => x.name).join();
    if (/HAIR/.test(names)) hair.push(m); else if (/Reina_Hands/.test(names)) skin.push(m); else if (/CLOTH/.test(names)) cloth.push(m);
  });
  const eachOn = (list, bones, least, use) => { for (const m of list) {
    const ids = bones.map((b) => m.skeleton.bones.indexOf(b)), g = m.geometry.attributes;
    for (let v = 0; v < g.position.count; v++) { let w = 0; for (let k = 0; k < 4; k++) if (ids.includes(g.skinIndex.getComponent(v, k))) w += g.skinWeight.getComponent(v, k); if (w > least) use(m, v, ids); }
  } };
  const inBone = (m, v, id) => V().fromBufferAttribute(m.geometry.attributes.position, v).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[id]);
  const H = { lyA: { value: [] }, lyB: { value: [] }, lyOut: { value: [V(), V()] }, lyFar: { value: [0.08, 0.08] } }, C = { lyHand: { value: [] }, lyBack: { value: [] }, lyMid: { value: [] }, lyHalf: { value: [] } };
  const flag = new Map(cloth.map((m) => [m, new Float32Array(m.geometry.attributes.position.count)]));

  for (const [n, side] of ['left', 'right'].entries()) {
    const lo = raw(side + 'LowerArm'), hd = raw(side + 'Hand'), knuckle = raw(side + 'MiddleProximal'), first = raw(side + 'IndexProximal'), last = raw(side + 'LittleProximal');
    if (!lo || !hd || !knuckle || !first || !last) return null;
    // the sleeve: how thick it is around the forearm
    const dir = hd.position.clone().normalize(), sleeve = [];
    eachOn(cloth, [lo, hd], 0.6, (m, v, ids) => { const q = inBone(m, v, ids[0]), u = q.dot(dir); sleeve.push({ u, r: q.addScaledVector(dir, -u).length() }); });
    if (sleeve.length < 40) return null;
    eachOn(cloth, [lo, hd], 0.5, (m, v) => { flag.get(m)[v] = n + 1; });
    const top = Math.max(...sleeve.map((q) => q.u)), wide = (l) => { l.sort((a, b) => a.r - b.r); return l.length ? l[Math.floor(l.length * 0.8)].r : 0.045; };
    sides.push({ lo, hd, a: V(), b: dir.clone().multiplyScalar(top), ra: wide(sleeve.filter((q) => q.u > 0 && q.u < top * 0.4)), rb: wide(sleeve.filter((q) => q.u > top - 0.04)) });
    // the hand in slices: the middle and half the size of each, across the palm and through it
    const along = knuckle.position.clone().normalize(), across = last.position.clone().sub(first.position); across.addScaledVector(along, -across.dot(along)).normalize();
    const frame = new THREE.Matrix4().makeBasis(along, across, V().crossVectors(along, across)).invert(), pts = [];
    eachOn(skin, [hd, lo], 0.7, (m, v, ids) => pts.push(inBone(m, v, ids[0]).applyMatrix4(frame)));
    for (let i = 0; i < SLICES; i++) {
      const u = FIRST + i * STEP, b = new THREE.Box2().setFromPoints(pts.filter((q) => Math.abs(q.x - u) < STEP * 0.8).map((q) => new THREE.Vector2(q.y, q.z)));
      if (b.isEmpty()) return null;
      C.lyMid.value.push(b.getCenter(new THREE.Vector2())); C.lyHalf.value.push(b.getSize(new THREE.Vector2()).multiplyScalar(0.5));
    }
    sides[n].frame = frame;
    H.lyA.value.push(new THREE.Vector4()); H.lyB.value.push(new THREE.Vector4()); C.lyHand.value.push(new THREE.Matrix4()); C.lyBack.value.push(new THREE.Matrix4());
  }
  for (const [m, a] of flag) if (a.some(Boolean)) m.geometry.setAttribute('lyArm', new THREE.BufferAttribute(a, 1)); else flag.delete(m);

  const e = V(), q = V(), Q = new THREE.Quaternion(); let stamp = -1;
  function track(renderer) {
    const f = renderer.info.render.frame; if (f === stamp) return; stamp = f;
    vrm.scene.getWorldQuaternion(Q); const loose = vrm.scene.userData.hairLoose || 0; // from hair.js
    sides.forEach((s, i) => {
      e.copy(s.a).applyMatrix4(s.lo.matrixWorld); q.copy(s.b).applyMatrix4(s.lo.matrixWorld);
      const up = Math.max(0, Math.min(1, (q.y - e.y + 0.14 - 0.08 * loose) / (0.12 - 0.06 * loose))); // nothing happens while the arm hangs down. Hair that hangs beside a turned head also passes an arm resting in her lap, which would fold it at the elbow
      H.lyA.value[i].set(e.x, e.y, e.z, s.ra * up); H.lyB.value[i].set(q.x, q.y, q.z, s.rb * up);
      // which way hair gives way: level, and square to the forearm. Straight back for an arm across her, inward for one that points at you
      const out = H.lyOut.value[i], x = q.x - e.x, z = q.z - e.z, l = Math.hypot(x, z);
      e.set(0, 0, 1).applyQuaternion(Q); q.set(i ? -0.8 : 0.8, 0, 1).applyQuaternion(Q); out.set(z, 0, -x); if (out.dot(q) < 0) out.negate();
      out.addScaledVector(e, Math.max(0, 0.1 - l) * 3).normalize();
      // how far in front of the arm hair may be and still give way to it. Beside an arm that points forward that is less, or a lock hanging outside it would be pulled through
      H.lyFar.value[i] = 0.015 + 0.065 * Math.max(0, Math.min(1, (out.dot(e.set(0, 0, 1).applyQuaternion(Q)) - 0.3) / 0.4));
      C.lyBack.value[i].copy(C.lyHand.value[i].copy(s.hd.matrixWorld).invert().premultiply(s.frame)).invert();
    });
  }
  function patch(mesh, uniforms, head, body) {
    const was = mesh.onBeforeRender, mats = [].concat(mesh.material);
    for (const m of mats) {
      if (!m.vertexShader?.includes('#include <project_vertex>') || m.vertexShader.includes(head)) continue; // meshes can share a material
      Object.assign(m.uniforms, uniforms);
      m.vertexShader = m.vertexShader.replace('void main() {', head + '\nvoid main() {').replace('#include <project_vertex>', body + '\n  #include <project_vertex>'); m.needsUpdate = true;
    }
    mesh.onBeforeRender = function (...a) { track(a[0]); for (const m of mats) m.uniformsNeedUpdate = true; was?.apply(this, a); };
  }
  for (const m of hair) patch(m, H, 'uniform vec4 lyA[ 2 ]; uniform vec4 lyB[ 2 ]; uniform vec3 lyOut[ 2 ]; uniform float lyFar[ 2 ];', `
  {
    vec3 at = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz, by = vec3( 0.0 );
    for ( int i = 0; i < 2; i ++ ) {
      if ( lyB[ i ].w < 0.002 ) continue;
      vec3 ax = lyB[ i ].xyz - lyA[ i ].xyz, to = at + by - lyA[ i ].xyz, out_ = lyOut[ i ];
      vec3 fa = ax - out_ * dot( ax, out_ ), ft = to - out_ * dot( to, out_ );
      float raw = dot( ft, fa ) / max( dot( fa, fa ), 1e-6 ), h = clamp( raw, 0.0, 1.0 ), r = mix( lyA[ i ].w, lyB[ i ].w, h ), d = length( ft - fa * h );
      float low = 1.0 - smoothstep( -0.03, 0.01, ( to - ax * h ).y ); // the ends below the arm stay pressed back, rather than curling round it
      float depth = dot( to - ax * h, out_ ), room = d < r ? - sqrt( r * r - d * d ) : ( d - r ) * mix( 0.8, 0.2, low ); // behind the sleeve, and easing back out above and below it
      float near = ( 1.0 - smoothstep( r + 0.015, r + mix( 0.06, 0.16, low ), d ) ) * ( 1.0 - smoothstep( 0.0, 0.03, abs( raw - h ) * length( fa ) ) );
      if ( depth > room ) by -= out_ * ( depth - room ) * 0.88 * near * ( 1.0 - smoothstep( lyFar[ i ], lyFar[ i ] + 0.04, depth ) ); // a lock keeps a little of its thickness, so its layers stay in order. Hair further off is left alone, or it's drawn right across her neck
    }
    transformed += ( vec4( by, 0.0 ) * modelMatrix ).xyz;
  }`);
  for (const m of flag.keys()) patch(m, C, `attribute float lyArm; uniform mat4 lyHand[ 2 ]; uniform mat4 lyBack[ 2 ]; uniform vec2 lyMid[ ${SLICES * 2} ]; uniform vec2 lyHalf[ ${SLICES * 2} ];`, `
  if ( lyArm > 0.5 ) {
    int i = int( lyArm - 0.5 ); vec3 p = ( lyHand[ i ] * modelMatrix * vec4( transformed, 1.0 ) ).xyz;
    float s = ( p.x - ${FIRST.toFixed(4)} ) / ${STEP.toFixed(4)};
    if ( s > 0.0 && s < ${(SLICES - 1).toFixed(1)} ) {
      int k = i * ${SLICES} + int( s ); vec2 mid = mix( lyMid[ k ], lyMid[ k + 1 ], fract( s ) ), half_ = mix( lyHalf[ k ], lyHalf[ k + 1 ], fract( s ) ) + 0.0015, o = ( p.yz - mid ) / half_;
      float e = length( o ), to = 1.0 + e * 0.23077; // up to 1.3 times the hand's own outline is squeezed into the space around it, so the layers of cloth stay in order
      if ( e < 1.3 && e > 0.02 ) { p.yz = mix( p.yz, mid + o / e * to * half_, min( 1.0, s ) ); transformed = ( vec4( ( lyBack[ i ] * vec4( p, 1.0 ) ).xyz - modelMatrix[ 3 ].xyz, 0.0 ) * modelMatrix ).xyz; }
    }
  }`);
  return { sides, half: C.lyHalf.value };
}
