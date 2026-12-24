// Extra mouth shapes for talking, worked out from the ones the model already has: a round "oh" (the model's own is wide), a chin that
// drops as she opens, and a tongue that lifts for l and th. Her upper teeth come down a little so they show, and the inside gets
// darker toward the back. Nothing here changes her face while her mouth is closed.

export const EXTRA = { mouthRound: 'Rx_Round', mouthJaw: 'Rx_Jaw', mouthTongue: 'Rx_Tongue' }; // expression: shape
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export function makeMouth(THREE, vrm) {
  const faces = [], inside = [];
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.morphTargetInfluences) return;
    const names = o.geometry.userData?.targetNames || Object.keys(o.morphTargetDictionary || {}), a = names.indexOf('Fcl_MTH_A'), oh = names.indexOf('Fcl_MTH_O');
    if (a < 0 || oh < 0 || !o.geometry.morphTargetsRelative) return;
    const mat = [].concat(o.material).map((m) => m.name).join();
    if (/FaceMouth/.test(mat)) inside.push(o); else if (!/Face_00_SKIN/.test(mat)) return;
    faces.push({ o, names, a, oh });
  });
  if (!inside.length || faces.length < 2) return;

  // where her mouth is: the inner parts, at rest and in the wide "oh"
  const box = new THREE.Box3(), open = new THREE.Box3(), v = new THREE.Vector3(), d = new THREE.Vector3();
  for (const { o, oh } of faces) if (inside.includes(o)) {
    const P = o.geometry.attributes.position, D = o.geometry.morphAttributes.position[oh], uv = o.geometry.attributes.uv;
    for (const i of new Set(o.geometry.index.array)) if (uv.getY(i) > 0.5) { v.fromBufferAttribute(P, i); box.expandByPoint(v); open.expandByPoint(v.add(d.fromBufferAttribute(D, i))); }
  }
  const mid = open.getCenter(new THREE.Vector3()), lipY = box.min.y + (box.max.y - box.min.y) * 0.55, front = box.max.z, back = box.min.z;

  for (const { o, names, a, oh } of faces) {
    const g = o.geometry, P = g.attributes.position, uv = g.attributes.uv, M = g.morphAttributes.position, n = P.count, inner = inside.includes(o);
    const make = () => new THREE.BufferAttribute(new Float32Array(n * 3), 3), round = make(), jaw = make(), tongue = make();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      // the wide "oh", drawn in from the sides, a little taller, lips a little forward
      d.fromBufferAttribute(M[oh], i);
      const x = v.x + d.x, y = v.y + d.y, z = v.z + d.z, far = Math.hypot(x, (y - mid.y) * 1.2), k = inner ? 1 : (1 - smooth(0.018, 0.046, far)) * smooth(front - 0.05, front - 0.02, z);
      round.setXYZ(i, d.x - x * 0.4 * k, d.y + (y - mid.y) * 0.1 * k, d.z + (inner ? 0 : 0.0025 * k));
      // the chin swings down and slightly back; the lips are left to the vowel shapes
      if (!inner) { const w = smooth(lipY - 0.008, lipY - 0.026, v.y) * smooth(front - 0.1, front - 0.03, v.z); jaw.setXYZ(i, 0, -0.0055 * w, -0.0012 * w); }
      if (inner && uv.getX(i) > 0.505 && uv.getY(i) < 0.5) { const w = smooth(back + 0.004, front - 0.008, v.z); tongue.setXYZ(i, 0, 0.0095 * w, 0.003 * w); for (const m of [M[a], M[oh], round]) m.setY(i, m.getY(i) - 0.004); } // and it lies lower when she's wide open
      if (inner && uv.getX(i) < 0.4 && uv.getY(i) < 0.25) for (const m of [M[a], M[oh], round]) m.setY(i, m.getY(i) - 0.0033); // upper teeth
    }
    for (const [name, at] of [['Rx_Round', round], ['Rx_Jaw', jaw], ['Rx_Tongue', tongue]]) {
      M.push(at); g.morphAttributes.normal?.push(make());
      names.push(name); (o.morphTargetDictionary ||= {})[name] = M.length - 1; o.morphTargetInfluences.push(0);
    }
    (g.userData ||= {}).targetNames = names;
    M.forEach((at) => { at.needsUpdate = true; });
  }

  for (const o of inside) for (const m of [].concat(o.material)) {
    if (m.isOutline || !m.fragmentShader?.includes('gl_FragColor = vec4( col, diffuseColor.a );') || m.vertexShader.includes('mouthIn')) continue;
    m.vertexShader = m.vertexShader.replace('void main() {', `varying vec2 mouthIn;\nvoid main() {\n  mouthIn = vec2( smoothstep( ${(front - 0.002).toFixed(4)}, ${(back + 0.004).toFixed(4)}, position.z ), uv.y > 0.5 ? 1.0 : uv.x > 0.505 ? 0.7 : 0.0 );`.replace(/smoothstep\( (\S+), (\S+), position\.z \)/, '1.0 - smoothstep( $2, $1, position.z )'));
    const at = m.fragmentShader.lastIndexOf('gl_FragColor = vec4( col, diffuseColor.a );');
    m.fragmentShader = ('varying vec2 mouthIn;\n' + m.fragmentShader.slice(0, at) + '  col *= mix( vec3( 1.0 ), vec3( 0.3, 0.13, 0.15 ), mouthIn.x * mouthIn.y );\n  ' + m.fragmentShader.slice(at));
    m.needsUpdate = true;
  }
}
