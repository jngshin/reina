// Lines and soft shadow where her fingers meet, the way a drawn hand has them, so that a closed hand doesn't read as one lump.
// Nothing is painted on the skin. Each finger, the thumb and the palm is stood in for by a few round bars that follow the bones,
// and every point of the skin asks how close it is to a bar of another finger. How close it already is on a flat open hand is
// taken off, so an open hand stays clean.

const FINGERS = ['Index', 'Middle', 'Ring', 'Little'], N = 19; // per hand: 3 bars for each finger, 3 for the thumb, 4 for the palm
const chainOf = (i) => (i < 12 ? (i / 3) | 0 : i < 15 ? 4 : 5);
const NEAR = 0.006, LINE = 0.0009; // metres: how far the shadow reaches, and half the width of a line
const skips = (own, root, i) => chainOf(i) === own || (own === 5 && (i < 13 && i % 3 === 0)) || (root && i >= 15); // a finger always touches the palm at its own root

const DIST = `
  uniform vec4 crA[ ${N * 2} ]; uniform vec4 crB[ ${N * 2} ];
  float crBar( vec3 p, vec4 a, vec4 b ) { vec3 d = b.xyz - a.xyz; float h = clamp( dot( p - a.xyz, d ) / dot( d, d ), 0.0, 1.0 ); return distance( p, a.xyz + d * h ) - mix( a.w, b.w, h ); }
`;

export function makeCreases(THREE, vrm) {
  const V = () => new THREE.Vector3(), raw = (n) => vrm.humanoid.getRawBoneNode(n), done = [];
  vrm.scene.traverse((mesh) => {
    const mats = [].concat(mesh.material || []);
    if (!mesh.isSkinnedMesh || !mats.some((m) => m.name.startsWith('Reina_Hands'))) return;
    const bars = [], geo = mesh.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, bones = mesh.skeleton.bones;
    // which bone each point of the skin hangs on most
    const count = pos.count, main = new Int16Array(count), P = [];
    for (let v = 0; v < count; v++) {
      let best = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(v, k) > sw.getComponent(v, best)) best = k;
      main[v] = si.getComponent(v, best); P.push(V().fromBufferAttribute(pos, v).applyMatrix4(mesh.bindMatrix));
    }
    const idx = (n) => bones.indexOf(raw(n)), bindOf = (i) => mesh.skeleton.boneInverses[i].clone().invert(), at = (i) => V().setFromMatrixPosition(bindOf(i));
    const byBone = new Map(); main.forEach((b, v) => { if (!byBone.has(b)) byBone.set(b, []); byBone.get(b).push(v); });
    // a bar through the middle of the skin on one bone, from the points near each of its ends
    function bar(b, A, B, pts, thick) {
      const d = B.clone().sub(A), L = d.length(); d.divideScalar(L);
      const end = (lo, hi, base) => {
        const near = pts.filter((v) => { const u = P[v].clone().sub(A).dot(d) / L; return u >= lo && u <= hi; });
        if (near.length < 4) return [base.clone(), thick || 0.006];
        const off = near.map((v) => { const q = P[v].clone().sub(A); return q.addScaledVector(d, -q.dot(d)); }), box = new THREE.Box3().setFromPoints(off), c = box.getCenter(V());
        const r = off.map((o) => o.distanceTo(c)).sort((x, y) => x - y)[off.length >> 1];
        return [base.clone().add(c), thick ? Math.min(thick, r) : r];
      };
      const [a, ra] = end(0, 0.4, A), [e, rb] = end(0.6, 1, B), inv = mesh.skeleton.boneInverses[b];
      bars.push({ node: bones[b], a, b: e, ra, rb, la: a.clone().applyMatrix4(inv), lb: e.clone().applyMatrix4(inv) });
    }
    const chain = new Float32Array(count).fill(9), rootOf = new Float32Array(count), hand = new Float32Array(count);
    for (const [h, side] of ['left', 'right'].entries()) {
      const mark = (b, own, root) => (byBone.get(b) || []).forEach((v) => { chain[v] = own; rootOf[v] = root; hand[v] = h; });
      const lines = FINGERS.map((f) => ['Proximal', 'Intermediate', 'Distal'].map((j) => idx(side + f + j)));
      lines.push(['Metacarpal', 'Proximal', 'Distal'].map((j) => idx(side + 'Thumb' + j)));
      if (lines.flat().includes(-1)) return;
      lines.forEach((l, own) => l.forEach((b, j) => {
        const A = at(b), pts = byBone.get(b) || []; let B;
        if (j < 2) B = at(l[j + 1]);
        else { const d = A.clone().sub(at(l[1])).normalize(); let far = 0.012; pts.forEach((v) => { far = Math.max(far, P[v].clone().sub(A).dot(d)); }); B = A.clone().addScaledVector(d, far); }
        bar(b, A, B, pts); if (j === 2) { const o = bars[bars.length - 1], d = o.b.clone().sub(o.a).normalize(); o.b.addScaledVector(d, -o.rb); o.lb = o.b.clone().applyMatrix4(mesh.skeleton.boneInverses[b]); }
        mark(b, own, j === 0 ? 1 : 0);
      }));
      const palm = idx(side + 'Hand'), W = at(palm); mark(palm, 5, 0);
      for (let f = 0; f < 4; f++) {
        const A = W.clone().lerp(at(lines[f][0]), 0.3), B = at(lines[f][0]), d = B.clone().sub(A).normalize();
        bar(palm, A, B, (byBone.get(palm) || []).filter((v) => { const q = P[v].clone().sub(A); q.addScaledVector(d, -q.dot(d)); return q.length() < 0.012; }), 0.01);
      }
    }
    // how close everything already is on the open hand it was made with
    const near = new Float32Array(count), p = V(), d = V();
    const dist = (v, o) => { d.copy(o.b).sub(o.a); p.copy(P[v]).sub(o.a); const h = Math.max(0, Math.min(1, p.dot(d) / d.lengthSq())); return p.addScaledVector(d, -h).length() - (o.ra + (o.rb - o.ra) * h); };
    for (let v = 0; v < count; v++) {
      let m = 1; if (chain[v] < 6) for (let i = 0; i < N; i++) if (!skips(chain[v], rootOf[v], i)) m = Math.min(m, dist(v, bars[hand[v] * N + i]));
      near[v] = m;
    }
    const own = new Float32Array(count * 4); for (let v = 0; v < count; v++) own.set([chain[v], rootOf[v], hand[v], near[v]], v * 4);
    geo.setAttribute('crOwn', new THREE.BufferAttribute(own, 4));

    const A = bars.map(() => new THREE.Vector4()), B = bars.map(() => new THREE.Vector4());
    for (const m of mats) {
      if (m.isOutline || !m.fragmentShader?.includes('postCorrection()')) continue;
      m.uniforms.crA = { value: A }; m.uniforms.crB = { value: B };
      m.vertexShader = m.vertexShader.replace('void main() {', 'attribute vec4 crOwn; flat varying vec3 crWho; varying float crOpen; varying vec3 crAt;\nvoid main() {\n  crWho = crOwn.xyz; crOpen = crOwn.w;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  crAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      const last = m.fragmentShader.lastIndexOf('gl_FragColor = vec4( col, diffuseColor.a );');
      m.fragmentShader = (m.fragmentShader.slice(0, last) + `
  float crD = 1.0;
  if ( crWho.x < 6.0 ) {
    int crH = int( crWho.z + 0.5 ) * ${N}, crMe = int( crWho.x + 0.5 );
    for ( int i = 0; i < ${N}; i ++ ) {
      int c = i < 12 ? i / 3 : i < 15 ? 4 : 5;
      if ( c == crMe || ( crMe == 5 && i < 13 && i % 3 == 0 ) || ( crWho.y > 0.5 && i >= 15 ) ) continue;
      crD = min( crD, crBar( crAt, crA[ crH + i ], crB[ crH + i ] ) );
    }
  }
  {
    // the line follows where two fingers meet and keeps its width, also where they run almost side by side
    float crPx = length( fwidth( crAt ) ) * 0.7, crW = max( ${LINE}, crPx ), crOff = abs( crD ) / max( fwidth( crD ), crPx * 0.12 ) * crPx;
    float crShade = max( 0.0, ( 1.0 - smoothstep( 0.0, ${NEAR}, crD ) ) - ( 1.0 - smoothstep( 0.0, ${NEAR}, crOpen ) ) ) * smoothstep( 0.0005, 0.0035, crOpen );
    float crInk = ( 1.0 - smoothstep( crW * 0.4, crW * 1.3, crOff ) ) * smoothstep( 0.0015, 0.004, crOpen - crD ) * smoothstep( 0.001, 0.003, crOpen );
    float crOn = crWho.x == 4.0 ? 0.2 : 1.0; // the thumb lies on top, so the others take its shadow and it stays clear
    col = mix( col, col * vec3( 0.80, 0.60, 0.56 ), crShade * 0.65 * crOn );
    col = mix( col, vec3( 0.20, 0.055, 0.045 ), crInk * 0.75 * crOn );
  }
  ` + m.fragmentShader.slice(last)).replace('void main() {', `flat varying vec3 crWho; varying float crOpen; varying vec3 crAt;\n${DIST}\nvoid main() {`);
      m.needsUpdate = true;
    }
    const was = mesh.onBeforeRender, q = V();
    mesh.onBeforeRender = function (...args) {
      bars.forEach((o, i) => { q.copy(o.la).applyMatrix4(o.node.matrixWorld); A[i].set(q.x, q.y, q.z, o.ra); q.copy(o.lb).applyMatrix4(o.node.matrixWorld); B[i].set(q.x, q.y, q.z, o.rb); });
      for (const m of mats) m.uniformsNeedUpdate = true;
      was?.apply(this, args);
    };
    done.push({ mesh, bars });
  });
  return done;
}
