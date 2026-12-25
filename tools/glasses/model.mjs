// Makes the small Reina that the glasses draw live: lens/reina.bin, one encrypted file of about 100 KB instead of the 18 MB model.
//
//   MODEL_KEY=<file with the model key> NP=<node_modules with three, @pixiv/three-vrm and meshoptimizer> node tools/glasses/model.mjs [out file]
//
// Run it again whenever her look changes. What it does:
//   1. acts her out (idle, moods, mouths, gestures, reactions) and keeps only the triangles that are ever seen from the lens
//   2. thins out the parts that have far more triangles than that size can show (her hands, earrings and face)
//   3. paints what each spot of her looks like in the real app's light into one picture, so the glasses need only a simple shader
//   4. packs it: whole numbers, each stored as the difference from a guess that lens/model.js makes too
// It also needs the `xz` and `python3` (with Pillow and AVIF) commands.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { webcrypto } from 'node:crypto'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { onStage, root, NP } from './stage.mjs';
const out = path.resolve(process.argv[2] || path.join(root, 'lens/reina.bin')), T = await import(pathToFileURL(path.join(NP, 'three/build/three.core.js'))), { MeshoptSimplifier: Simple, MeshoptEncoder: Order } = await import(pathToFileURL(path.join(NP, 'meshoptimizer/index.js')));
await Simple.ready; await Order.ready;
const PAINT = 2048, ATLAS = +(process.env.ATLAS || 1536), QUALITY = +(process.env.QUALITY || 55), work = isMainThread && fs.mkdtempSync(path.join(os.tmpdir(), 'reina-'));

// How each material is treated. tris: how many triangles to aim for (none = keep all that are seen). at: where its picture goes
// in the atlas, in 1024ths: x, y, width, height. blend: see-through, drawn last, in this order. line: width of its outline in metres.
const PARTS = [
  ['FaceMouth', { at: [896, 512, 128, 128], tris: 420 }],
  ['EyeWhite', { at: [768, 512, 128, 64], tris: 200 }],
  ['Face_00_SKIN', { at: [0, 0, 512, 512], tris: 2300, line: 0.0006 }],
  ['Body_00_SKIN', { at: [512, 640, 128, 128], line: 0.0008 }],
  ['HairBack', { at: [640, 640, 128, 128], tris: 60 }],
  ['Hair_00_HAIR', { at: [512, 512, 128, 128], line: 0.0008 }],
  ['Tops_01_CLOTH_01', { at: [0, 512, 512, 512], line: 0.0008 }],
  ['N00_007_02_Tops', { at: [512, 768, 256, 256], line: 0.0008 }],
  ['Tops_01_CLOTH_02', { at: [768, 320, 192, 192], line: 0.0008 }],
  ['Tie', { at: [768, 640, 256, 384], line: 0.0008 }],
  ['Reina_Silver', { at: [640, 512, 64, 64], tris: 320, line: 0.0003 }],
  ['Reina_Hands', { at: [512, 256, 256, 256], tris: 2600, line: 0.0008 }],
  ['EyeIris', { at: [512, 0, 256, 128], tris: 40, blend: 1 }],
  ['FaceEyeline', { at: [512, 128, 384, 128], blend: 2 }],
  ['FaceBrow', { at: [768, 256, 256, 64], blend: 3 }],
  ['EyeHighlight', { at: [768, 0, 256, 128], tris: 60, blend: 4 }],
];
const partOf = (name) => { let k = -1; PARTS.forEach(([n], i) => { if (name.includes(n) && (k < 0 || n.length > PARTS[k][0].length)) k = i; }); return k; };
// the face shapes she uses, and the expressions made of them (avatar.js sets those by name). In VRoid's models an "ALL" shape is the sum of its brows, eyes and mouth.
const SHAPES = ['BRW_Angry', 'EYE_Angry', 'MTH_Angry', 'BRW_Fun', 'EYE_Fun', 'MTH_Fun', 'BRW_Joy', 'EYE_Joy', 'MTH_Joy', 'BRW_Surprised', 'EYE_Surprised', 'MTH_Surprised', 'EYE_Close', 'EYE_Spread', 'MTH_Small', 'MTH_A', 'MTH_I', 'MTH_U', 'MTH_E', 'MTH_O', 'Rx_Round', 'Rx_Jaw', 'Rx_Tongue'];
const FULL = { ALL_Angry: 'Angry', ALL_Fun: 'Fun', ALL_Joy: 'Joy', ALL_Surprised: 'Surprised' };

/* ---------- runs in the page ---------- */
async function measure() {
  const F = R.film, { vrm, THREE: T } = F, b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  vrm.scene.rotation.y = 0; vrm.scene.updateMatrixWorld(true);
  const matOf = (o) => [].concat(o.material)[0], wanted = [], order = [], at = new Map();
  const swings = new Set([...vrm.springBoneManager.joints].map((j) => j.bone)); // her earrings are meshes that swing by themselves
  vrm.scene.traverse((o) => { if (!o.isMesh || swings.has(o)) { at.set(o, order.length); order.push(o); } if (!o.isMesh) return; if (/^(N00|Reina_(Silver|Hands))/.test(matOf(o).name)) wanted.push(o); });
  // as she was modelled: arms out, every bone where its skin was bound. The raw pose of a loaded model can differ, so it is taken from the skins themselves.
  const bind = order.map((o) => o.matrixWorld.clone()); for (const o of wanted) if (o.isSkinnedMesh) o.skeleton.bones.forEach((b, i) => bind[at.get(b)].copy(o.skeleton.boneInverses[i]).invert());
  const flat = (a) => { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k); return f; };
  for (const o of wanted) if (/Hair_00/.test(matOf(o).name)) { // some locks use her hair picture one width to the right, where it repeats: move those back
    const u = o.geometry.attributes.uv, I = o.geometry.index.array, up = Array.from({ length: u.count }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, low = [];
    for (let i = 0; i < I.length; i += 3) { up[top(I[i])] = top(I[i + 1]); up[top(I[i + 1])] = top(I[i + 2]); } for (let i = 0; i < u.count; i++) low[top(i)] = Math.min(low[top(i)] ?? 9, u.getX(i)); for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) - Math.floor(low[top(i)] + 0.01)); u.needsUpdate = true;
  }
  const meshes = wanted.map((o) => {
    const g = o.geometry.attributes, n = g.position.count, grp = o.geometry.groups[0], idx = o.geometry.index.array, P = flat(g.position), N = flat(g.normal), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = new T.Vector3();
    const own = at.get(o) ?? at.get(o.parent), m = o.isSkinnedMesh ? o.bindMatrix : at.has(o) ? bind[own] : new T.Matrix4().multiplyMatrices(bind[own], (o.updateMatrix(), o.matrix));
    for (let i = 0; i < n; i++) {
      v.fromArray(P, i * 3).applyMatrix4(m).toArray(P, i * 3); v.fromArray(N, i * 3).transformDirection(m).toArray(N, i * 3);
      if (o.isSkinnedMesh) for (let k = 0; k < 4; k++) { si[i * 4 + k] = at.get(o.skeleton.bones[g.skinIndex.getComponent(i, k)]) ?? 0; sw[i * 4 + k] = g.skinWeight.getComponent(i, k); } else { si[i * 4] = own; sw[i * 4] = 1; }
    }
    const names = o.morphTargetInfluences ? o.geometry.userData?.targetNames || Object.keys(o.morphTargetDictionary) : [];
    return { mat: matOf(o).name, n, P: b64(P), N: b64(N), U: b64(flat(g.uv)), I: b64(Uint32Array.from(grp ? idx.slice(grp.start, grp.start + grp.count) : idx)), si: b64(si), sw: b64(sw), names, morphs: (o.geometry.morphAttributes.position || []).map((a) => b64(flat(a))) };
  });
  const nodes = order.map((o, i) => ({ name: o.name, parent: at.get(o.parent) ?? -1, bind: bind[i].toArray() }));
  const human = {}; for (const n of Object.keys(vrm.humanoid.humanBones)) { const b = vrm.humanoid.getRawBoneNode(n); if (b) human[n] = at.get(b); }
  const expressions = {}; for (const e of vrm.expressionManager.expressions) { const s = {}; for (const b of e.binds) s[b.index] = b.weight; expressions[e.expressionName] = s; }
  const mgr = vrm.springBoneManager, groups = []; for (const j of mgr.joints) for (const g of j.colliderGroups) if (!groups.includes(g) && g.name !== 'blazer') groups.push(g); // avatar.js puts the blazer's shape on by itself
  const colliders = groups.map((g) => g.colliders.map((c) => ({ node: at.get(c.parent), a: c.shape.offset.toArray(), b: c.shape.tail?.toArray() || null, r: c.shape.radius })));
  const joints = [...mgr.joints].map((j) => ({ bone: at.get(j.bone), child: at.get(j.child) ?? -1, r: j.settings.hitRadius, s: [j.settings.stiffness, j.settings.dragForce, j.settings.gravityPower], groups: j.colliderGroups.map((g) => groups.indexOf(g)).filter((g) => g >= 0) }));

  // how far forward her shirt and blazer are behind the tie: most of that is never seen, so its triangles are gone, but the tie rests on it
  const sheet = { x: -0.084, y: F.tie.low - 0.06, step: 0.008, nx: 22, ny: Math.ceil((F.tie.knot - F.tie.low + 0.08) / 0.008) + 1, z: [] }; for (let j = 0; j < sheet.ny; j++) for (let i = 0; i < sheet.nx; i++) sheet.z.push(F.tie.under(sheet.x + i * sheet.step, sheet.y + j * sheet.step));

  // act her out
  const face = wanted.find((o) => /Face_00_SKIN/.test(matOf(o).name)), tie = wanted.find((o) => /_Tie_/.test(matOf(o).name)), frames = [], run = (s) => { for (let i = Math.round(s * 48); i > 0; i--) F.step(1 / 48); };
  const snap = () => { F.camera.updateMatrixWorld(); vrm.scene.updateMatrixWorld(true); const w = new Float32Array(order.length * 16); order.forEach((o, i) => o.matrixWorld.toArray(w, i * 16)); frames.push({ w: b64(w), face: Array.from(face.morphTargetInfluences), tie: b64(new Float32Array(tie.geometry.attributes.position.array)), vp: new T.Matrix4().multiplyMatrices(F.camera.projectionMatrix, F.camera.matrixWorldInverse).toArray() });
    if (frames.length % 4 === 1) for (const turn of [-0.24, 0.24]) frames.push({ ...frames.at(-1), vp: new T.Matrix4().fromArray(frames.at(-1).vp).multiply(new T.Matrix4().makeRotationY(turn)).toArray() }); }; // she turns to you when you talk, and away when she's annoyed
  const watch = (s) => { for (let i = Math.round(s / 0.1); i > 0; i--) { run(0.1); snap(); } };
  R.eye = null; if (R.quick) { run(0.5); snap(); R.wanted = wanted; return { nodes, meshes, human, expressions, colliders, joints, sheet, frames }; } // while working on this file: QUICK=1
  R.av.setMood('neutral'); run(3); for (let i = 0; i < 16; i++) { run(0.7); snap(); }
  const say = (m) => { R.voice = { level: 0.2, mouth: { shut: false, ...m }, speech: null, next: null, left: null }; };
  for (const mood of ['neutral', 'smug', 'annoyed', 'flustered', 'happy', 'thinking']) { R.av.setMood(mood); for (const m of [{ aa: 0.95, jaw: 0.95 }, { ih: 0.95, ee: 0.2, jaw: 0.1 }, { ou: 1, jaw: 0.1 }, { ro: 0.72, aa: 0.2, jaw: 0.75 }, { ih: 0.2, aa: 0.24, tg: 1, jaw: 0.2 }, { aa: 0.62, ee: 0.45, jaw: 0.75 }]) { say(m); run(0.35); snap(); } }
  R.av.setMood('happy'); say({ aa: 0.5 });
  for (const g of ['offer', 'beat', 'one', 'two', 'three', 'self', 'you', 'small', 'wave', 'brush', 'shrug', 'wide']) for (const side of [1, -1]) { F.talk.play(g, { side, len: 1.4, both: /shrug|wide/.test(g) }); watch(2.4); run(0.3); }
  R.voice = null; R.av.setMood('neutral'); run(2);
  for (const n of ['surprised', 'ponder', 'aha', 'hmph']) for (let k = 0; k < 3; k++) for (const half of [0.2, 0.8]) { R.luck = half; R.av.perform(n, k); R.luck = null; watch(3); run(0.8); }
  for (const e of [[-9, 0], [9, 0], [5, 9], [-2, -9]]) { R.eye = e; for (const s of [0, 0.5, 1]) { R.shut = s; run(0.1); snap(); } } R.shut = 0; R.eye = [0, 0]; run(3);
  R.wanted = wanted;
  return { nodes, meshes, human, expressions, colliders, joints, sheet, frames };
}

// Which texels of a material can be see-through, so that what lies behind them counts as seen.
async function alphas() {
  const out = {}; for (const o of R.wanted) { const m = [].concat(o.material)[0], i = m.map?.image; if (!i || !(m.alphaTest > 0)) continue; const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height / 16); let any = false;
    for (let y = 0, k = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4, k++) { a[k] = d[(y * c.width + x) * 4 + 3]; if (a[k] < 128) any = true; } if (any) { let s = ''; for (const x of a) s += String.fromCharCode(x); out[m.name] = [c.width / 4, c.height / 4, btoa(s)]; } } return out;
}

// Draws every part flat, laid out as in the atlas, with the real shader and lights: colour as it looks now, divided by the share of
// her main light that lens/model.js works out live for the same spot. Overlapping pieces (her locks of hair) are averaged.
async function paint({ parts, S, tris, boxes, light }) {
  const F = R.film, { vrm, THREE: T } = F, renderer = F.renderer, SRC = T.ShaderChunk, sheet = document.createElement('canvas'); sheet.width = sheet.height = S; const sum = new Float32Array(S * S * 4), out = new Uint8ClampedArray(S * S * 4), shine = new Uint8ClampedArray(64 * 256);
  R.av.setMood('neutral'); vrm.scene.rotation.y = 0; for (let i = 0; i < 200; i++) F.step(1 / 48); vrm.scene.updateMatrixWorld(true); F.camera.updateMatrixWorld(); // facing forward: turned as in the lens, the light would come from another side
  const rt = new T.WebGLRenderTarget(S, S, { type: T.FloatType, colorSpace: T.LinearSRGBColorSpace }), hidden = []; vrm.scene.traverse((o) => { if (o.isMesh) hidden.push([o, o.visible]); });
  const shade = [], ink = [];
  for (const [i, o] of R.wanted.entries()) {
    if (!tris[i].length) continue; const part = parts[o.userData.part = tris[i].part], m = [].concat(o.material)[0], [ax, ay, aw, ah] = part.at.map((x) => x * S / 1024), [u0, v0, u1, v1] = boxes[tris[i].part], pad = 3;
    for (const [h] of hidden) h.visible = h === o;
    const mat = m.clone(); mat.name = m.name; mat.uniforms = { ...m.uniforms }; if (/Hair/.test(m.name)) mat.uniforms.parametricRimColorFactor = { value: new T.Color(0, 0, 0) }; Object.assign(mat, { side: T.DoubleSide, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, alphaTest: 0 });
    const lit = m.color, dark = m.shadeColorFactor, tone = [dark.r / Math.max(lit.r, 0.01), dark.g / Math.max(lit.g, 0.01), dark.b / Math.max(lit.b, 0.01)].map((x) => Math.min(1, x)); shade[tris[i].part] = [...tone, m.shadingToonyFactor, m.shadingShiftFactor];
    const edge = [].concat(o.material).find((x) => x.isOutline); if (edge) ink[tris[i].part] = edge.outlineColorFactor.getHex();; // the colour of its outline
    const compile = m.onBeforeCompile; mat.customProgramCacheKey = () => 'paint' + i;
    mat.onBeforeCompile = (sh, r) => {
      const hair = /Hair/.test(m.name); // many locks share one piece of her picture, so theirs is painted as if they all faced the light; model.js shades them
      if (hair) sh.fragmentShader = sh.fragmentShader.replace('totalEmissiveRadiance *= texture2D( emissiveMap, emissiveMapUv ).rgb;', 'totalEmissiveRadiance *= 0.0;'); // her hair's shine moves, so model.js draws it
      compile?.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform vec4 pBox; uniform vec4 pAt; varying vec3 pN;\nvoid main() {').replace(/}\s*$/, 'pN = transformedNormal; gl_Position = vec4( ( pAt.xy + ( uv - pBox.xy ) / ( pBox.zw - pBox.xy ) * pAt.zw ) * 2.0 - 1.0, 0.0, 1.0 );\n}');
      sh.uniforms.pBox = { value: new T.Vector4(u0, v0, u1, v1) }; sh.uniforms.pAt = { value: new T.Vector4((ax + pad) / S, (ay + pad) / S, (aw - 2 * pad) / S, (ah - 2 * pad) / S) };
      sh.uniforms.pTone = { value: new T.Vector3(...tone) }; sh.uniforms.pEdge = { value: new T.Vector2(m.shadingToonyFactor, m.shadingShiftFactor) }; sh.uniforms.pSun = { value: new T.Vector3(...light.dir) }; sh.uniforms.pKey = { value: light.key };
      // drawn flat, every triangle faces us, and mirrored pieces would turn their bumps inside out
      sh.fragmentShader = sh.fragmentShader.replace(/^[ \t]*#include <(normal_fragment_begin|normalmap_pars_fragment)>/gm, (_, n) => SRC[n]).replace(/[ \t]*\/\/ #include <emissivemap_fragment>/, (x) => (hair ? 'normal = nonPerturbedNormal = normalize( pSun );\n' : '') + x).replace(/gl_FrontFacing/g, 'true')
        .replace(/float scale =(?=[^;]*inversesqrt)/, 'float turned = sign( dot( cross( q0, q1 ), surf_norm ) ); T *= turned; B *= turned;\n float scale =')
        .replace('void main() {', 'uniform vec3 pTone; uniform vec2 pEdge; uniform vec3 pSun; uniform float pKey; varying vec3 pN;\nvoid main() {')
        .replace(/gl_FragColor = vec4\( col, diffuseColor\.a \);\s*postCorrection\(\);\s*}\s*$/, `float pS = clamp( ( ${hair ? '1.0' : 'dot( normalize( pN ), pSun )'} + pEdge.y + 1.0 - pEdge.x ) / ( 2.0 * ( 1.0 - pEdge.x ) ), 0.0, 1.0 );
          vec3 pL = 1.0 - pKey + pKey * mix( pTone, vec3( 1.0 ), pS ); gl_FragColor = vec4( pow( max( col, 0.0 ) / pL, vec3( 1.0 / 2.2 ) ) * diffuseColor.a, diffuseColor.a );\n}`);
      if (!sh.fragmentShader.includes('pow( max( col')) throw new Error('the shader changed, update model.mjs');
    };
    const wasM = o.material, wasI = o.geometry.index, wasG = o.geometry.groups; o.material = mat; o.geometry.setIndex(new T.BufferAttribute(new Uint32Array(tris[i].list), 1)); o.geometry.groups = []; o.renderOrder = 0;
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(F.scene, F.camera); const px = new Float32Array(S * S * 4); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); renderer.setRenderTarget(null);
    // how often each spot was painted, whatever its transparency
    const count = new T.ShaderMaterial({ side: T.DoubleSide, depthTest: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, uniforms: { pBox: { value: new T.Vector4(u0, v0, u1, v1) }, pAt: { value: new T.Vector4((ax + pad) / S, (ay + pad) / S, (aw - 2 * pad) / S, (ah - 2 * pad) / S) } }, vertexShader: 'uniform vec4 pBox, pAt; void main(){ gl_Position = vec4( ( pAt.xy + ( uv - pBox.xy ) / ( pBox.zw - pBox.xy ) * pAt.zw ) * 2.0 - 1.0, 0.0, 1.0 ); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });
    o.material = count; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(F.scene, F.camera); const n = new Float32Array(S * S * 4); renderer.readRenderTargetPixels(rt, 0, 0, S, S, n); renderer.setRenderTarget(null);
    for (let k = 0; k < S * S; k++) { const c = n[k * 4 + 3]; if (!c) continue; for (let j = 0; j < 4; j++) sum[k * 4 + j] += px[k * 4 + j]; n[k * 4] = c; sum.n = sum.n || new Float32Array(S * S); sum.n[k] += c; }
    o.material = wasM; o.geometry.setIndex(wasI); o.geometry.groups = wasG; mat.dispose(); count.dispose();
  }
  for (const [h, v] of hidden) h.visible = v;
  const filled = new Uint8Array(S * S);
  for (let k = 0; k < S * S; k++) if (sum.n[k]) { const a = sum[k * 4 + 3], y = k; for (let j = 0; j < 3; j++) out[y * 4 + j] = a > 0.004 ? sum[k * 4 + j] / a * 255 : 0; out[y * 4 + 3] = a / sum.n[k] * 255; filled[k] = a > 0.004 ? 2 : 1; }
  // colours spread a little over their edges (and under what is see-through), so that no seam shows
  let grow = []; for (let round = 0; round < 60; round++) { grow = []; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x; if (filled[k] === 2) continue; let r = 0, g = 0, b = 0, a = 0, c = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, q = Y * S + X; if (X < 0 || Y < 0 || X >= S || Y >= S || filled[q] !== 2) continue; r += out[q * 4]; g += out[q * 4 + 1]; b += out[q * 4 + 2]; a += out[q * 4 + 3]; c++; } if (c) grow.push([k, r / c, g / c, b / c, a / c]); }
    if (!grow.length) break; for (const [k, r, g, b, a] of grow) { out[k * 4] = r; out[k * 4 + 1] = g; out[k * 4 + 2] = b; if (!filled[k]) out[k * 4 + 3] = a; filled[k] = 2; } }
  const hair = R.wanted.find((o) => /Hair_00/.test([].concat(o.material)[0].name)), hm = [].concat(hair.material)[0], band = document.createElement('canvas'); band.width = 64; band.height = 128; band.getContext('2d').drawImage(hm.emissiveMap.image, 0, 0, 64, 128);
  let s = ''; for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768));
  return { atlas: btoa(s), band: band.toDataURL('image/png').split(',')[1], glow: hm.emissive.toArray().map((x) => x * hm.emissiveIntensity), shade, ink };
}

/* ---------- here ---------- */
const buf = (s) => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, f32 = (s) => new Float32Array(buf(s));
const KEY_SHARE = 0.8, SUN = new T.Vector3(1.5, 1.3, 1).normalize().toArray(); // the main light in rooms.js (PLAIN_LIGHT) and how much of her brightness it brings

// 1. What is ever seen: every frame is drawn into a small depth picture here, on the CPU.
function look(D, holes) {
  const S = 700, zb = new Float32Array(S * S), id = new Int32Array(S * S), inv = D.nodes.map((n) => new T.Matrix4().fromArray(n.bind).invert()), sk = new Float64Array(D.nodes.length * 12), tmp = new T.Matrix4();
  for (const m of D.meshes) m.seen = new Uint32Array(m.I.length / 3);
  for (const F of D.frames) {
    const W = f32(F.w), tie = f32(F.tie); for (let i = 0; i < inv.length; i++) { const e = tmp.fromArray(W, i * 16).multiply(inv[i]).elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) sk[i * 12 + r * 4 + c] = e[c * 4 + r]; }
    zb.fill(1e9); id.fill(-1); const vp = F.vp, on = F.face.map((w, i) => [i, w]).filter(([, w]) => Math.abs(w) > 1e-3);
    D.meshes.forEach((m, mi) => {
      let P = /_Tie_/.test(m.mat) ? tie : m.P; if (m.morphs.length && on.length) { P = m.P.slice(); for (const [i, w] of on) { const d = m.morphs[i]; if (d) for (let k = 0; k < P.length; k++) P[k] += d[k] * w; } }
      const X = m.X ||= new Float32Array(m.n * 3), hole = holes[m.mat];
      for (let v = 0; v < m.n; v++) { let x = 0, y = 0, z = 0; const a = P[v * 3], b = P[v * 3 + 1], c = P[v * 3 + 2]; for (let k = 0; k < 4; k++) { const w = m.sw[v * 4 + k]; if (!w) continue; const o = m.si[v * 4 + k] * 12; x += w * (sk[o] * a + sk[o + 1] * b + sk[o + 2] * c + sk[o + 3]); y += w * (sk[o + 4] * a + sk[o + 5] * b + sk[o + 6] * c + sk[o + 7]); z += w * (sk[o + 8] * a + sk[o + 9] * b + sk[o + 10] * c + sk[o + 11]); }
        const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; X[v * 3] = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.42 + 0.56) * S; /* her canvas is wider on the left, for her hand: LEAD in lens/model.js */ X[v * 3 + 1] = (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.47) * S; X[v * 3 + 2] = w; }
      for (let t = 0; t < m.I.length / 3; t++) {
        const a = m.I[t * 3] * 3, b = m.I[t * 3 + 1] * 3, c = m.I[t * 3 + 2] * 3, ax = X[a], ay = X[a + 1], bx = X[b], by = X[b + 1], cx = X[c], cy = X[c + 1], d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-9) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(S - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(S - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
        if (PARTS[m.part][1].blend) { if (x1 >= x0 && y1 >= y0) m.seen[t]++; continue; }
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5, v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / d, w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / d; if (v < 0 || w < 0 || v + w > 1) continue; const u = 1 - v - w, z = X[a + 2] * u + X[b + 2] * v + X[c + 2] * w, o = y * S + x; if (z >= zb[o]) continue;
          if (hole) { const U = m.U, q = (k) => { let r = U[a / 3 * 2 + k] * u + U[b / 3 * 2 + k] * v + U[c / 3 * 2 + k] * w; return r - Math.floor(r); }; if (hole.d[Math.min(hole.h - 1, q(1) * hole.h | 0) * hole.w + Math.min(hole.w - 1, q(0) * hole.w | 0)] < 128) continue; }
          zb[o] = z; id[o] = mi * 1e5 + t;
        }
      }
    });
    for (const k of id) if (k >= 0) D.meshes[k / 1e5 | 0].seen[k % 1e5]++;
  }
}

// 2. One list of points and triangles for every part, thinned out where asked.
function thin(D) {
  const parts = PARTS.map(() => ({ P: [], U: [], J: [], W: [], M: SHAPES.map(() => []), I: [] }));
  for (const m of D.meshes) {
    const own = parts[m.part], shape = SHAPES.map((s) => m.names.findIndex((n) => n === s || n === 'Fcl_' + s)), base = own.P.length / 3, map = new Map(), hair = /HAIR/.test(m.mat), touched = new Set(), spot = []; { const same = new Map(); for (let v = 0; v < m.n; v++) { const k = [0, 1, 2].map((i) => Math.round(m.P[v * 3 + i] * 2e4)).join(); if (!same.has(k)) same.set(k, v); spot[v] = same.get(k); } }
    m.keep = []; for (let t = 0; t < m.seen.length; t++) if (m.seen[t]) for (let k = 0; k < 3; k++) touched.add(spot[m.I[t * 3 + k]]);
    for (let t = 0; t < m.seen.length; t++) { const tri = [0, 1, 2].map((k) => m.I[t * 3 + k]); if (!(hair && process.env.HAIRALL) && !m.seen[t] && tri.filter((v) => touched.has(spot[v])).length < (hair ? 2 : 3)) continue; m.keep.push(...tri); // slivers along an edge may have been too thin to be seen, and a lock may swing a little further than it did in the act
      for (const v of tri) { if (!map.has(v)) { map.set(v, base + map.size); for (let k = 0; k < 3; k++) own.P.push(m.P[v * 3 + k]); own.U.push(m.U[v * 2], m.U[v * 2 + 1]); own.J.push(...m.si.subarray(v * 4, v * 4 + 4)); own.W.push(...m.sw.subarray(v * 4, v * 4 + 4)); shape.forEach((s, i) => { for (let k = 0; k < 3; k++) own.M[i].push(s < 0 ? 0 : m.morphs[s][v * 3 + k]); }); } own.I.push(map.get(v)); } }
  }
  parts.forEach((p, i) => {
    const goal = PARTS[i][1].tris, n = p.P.length / 3, before = p.I.length / 3; if (goal && before > goal) {
      const watch = PARTS[i][0].match(/Face|Eye/) ? ['EYE_Close', 'MTH_A', 'MTH_O', 'MTH_I', 'EYE_Joy'].map((s) => SHAPES.indexOf(s)) : [], per = 2 + watch.length * 3 + 4, extra = new Float32Array(n * per), bones = [...new Set(p.J)];
      for (let v = 0; v < n; v++) { extra[v * per] = p.U[v * 2]; extra[v * per + 1] = p.U[v * 2 + 1]; watch.forEach((s, j) => { for (let k = 0; k < 3; k++) extra[v * per + 2 + j * 3 + k] = p.M[s][v * 3 + k]; }); for (let k = 0; k < 4; k++) extra[v * per + per - 4 + (bones.indexOf(p.J[v * 4 + k]) % 4)] += p.W[v * 4 + k]; }
      const weight = [0.3, 0.3, ...watch.flatMap(() => [18, 18, 18]), 0.15, 0.15, 0.15, 0.15];
      const [I] = Simple.simplifyWithAttributes(new Uint32Array(p.I), new Float32Array(p.P), 3, extra, per, weight, null, goal * 3, 1, []); p.I = [...I];
    }
    if (p.I.length) console.log(PARTS[i][0].padEnd(20), String(before).padStart(6), 'triangles seen,', p.I.length / 3, 'kept');
  });
  return parts;
}

// 3 and 4 below: pack() turns it all into streams of small numbers. lens/model.js reads them back in the same order.
class Bytes { constructor() { this.b = []; } u8(x) { this.b.push(x & 255); } s16(lo, hi, x) { x = x << 1 ^ x >> 31; lo.u8(x); hi.u8(x >> 8); } }
const GRID = 1 / 4096; // points lie on a grid of a quarter of a millimetre
function pack(parts, D, nodeOf) {
  const S = Object.fromEntries(['tri', 'far', 'pLo', 'pHi', 'uLo', 'uHi', 'joint', 'weight', 'mask', 'mLo', 'mHi', 'cloth'].map((k) => [k, new Bytes()])), info = []; let total = 0;
  const all = { P: [], U: [], I: [], part: [] }, shapes = SHAPES.map(() => []);
  parts.forEach((p, pi) => {
    if (!p.I.length) { info.push([0, 0]); return; }
    const I = new Uint32Array(p.I), [renamed] = Order.reorderMesh(I, true, true), named = []; renamed.forEach((to, from) => { named[to] = from; }); I.forEach((v, i) => { I[i] = named[v]; }); // order for closeness first, then number points as they are met
    const seen = new Map(), box = p.box, q = (v) => [0, 1, 2].map((k) => Math.round(p.P[v * 3 + k] / GRID)), uv = (v) => [Math.round((p.U[v * 2] - box[0]) / (box[2] - box[0]) * 1023), Math.round((p.U[v * 2 + 1] - box[1]) / (box[3] - box[1]) * 1023)];
    const list = []; { // walk from triangle to neighbour, so that most share an edge with one just written
      const edges = new Map(), tn = I.length / 3, done = new Uint8Array(tn); for (let t = 0; t < tn; t++) for (let k = 0; k < 3; k++) { const e = I[t * 3 + k] + ',' + I[t * 3 + (k + 1) % 3]; if (!edges.has(e)) edges.set(e, []); edges.get(e).push(t); }
      const stack = []; for (let s = 0; s < tn; s++) { if (done[s]) continue; stack.push([s, 0]); while (stack.length) { const [t, r] = stack.pop(); if (done[t]) continue; done[t] = 1; const tri = [0, 1, 2].map((k) => I[t * 3 + (k + r) % 3]); list.push(tri);
        for (const [a, b] of [[2, 0], [1, 2]]) for (const n of edges.get(tri[b] + ',' + tri[a]) || []) if (!done[n]) { const o = [0, 1, 2].find((k) => I[n * 3 + k] === tri[b]); stack.push([n, o]); } } }
    }
    const ring = [], first = total, P = [], U = [], rows = []; let last = null;
    const point = (v, guess, near) => { // a point met for the first time
      seen.set(v, seen.size); const a = q(v), b = uv(v); for (let k = 0; k < 3; k++) S.pLo.s16(S.pLo, S.pHi, a[k] - guess[0][k]); for (let k = 0; k < 2; k++) S.uLo.s16(S.uLo, S.uHi, b[k] - Math.max(0, Math.min(1023, guess[1][k]))); P.push(a); U.push(b);
      const mix = {}; for (let k = 0; k < 4; k++) { const j = nodeOf(p.J[v * 4 + k]); mix[j] = (mix[j] || 0) + p.W[v * 4 + k]; } const top = Object.entries(mix).sort((x, y) => y[1] - x[1]).slice(0, 3).filter((x) => x[1] > 0.03).map(([j, w]) => [+j, w]), s = top.reduce((x, y) => x + y[1], 0); while (top.length < 3) top.push([top[0][0], 0]);
      const w = top.map((x) => Math.round(x[1] / s * 32)); w[0] = 32 - w[1] - w[2]; for (let k = 0; k < 3; k++) if (!w[k]) top[k][0] = top[0][0]; const row = [...top.map((x) => x[0]), w[1], w[2]], ref = near < 0 ? [0, 0, 0, 0, 0] : rows[near]; rows.push(row);
      for (let k = 0; k < 3; k++) S.joint.u8(row[k] - ref[k]); for (let k = 3; k < 5; k++) S.weight.u8(row[k] - ref[k]);
      const d = p.M.map((m) => [0, 1, 2].map((k) => Math.round(m[v * 3 + k] / GRID))); shapes.forEach((s, i) => s.push([total + seen.size - 1, d[i], near < 0 ? -1 : first + near]));
    };
    for (const tri of list) {
      let e = -1; for (let k = 0; k < ring.length; k++) if (ring[k][0] === tri[0] && ring[k][1] === tri[1]) { e = k; break; }
      const id = (v) => seen.get(v), at = (v) => [P[id(v)], U[id(v)]];
      if (e >= 0) { const c = tri[2], old = seen.has(c); S.tri.u8(old ? 128 + e : e); if (old) { const f = seen.size - 1 - id(c); S.far.u8(f); S.far.u8(f >> 8); } else { const [a, b, o] = [at(tri[0]), at(tri[1]), at(ring[e][2])]; point(c, [a[0].map((x, k) => x + b[0][k] - o[0][k]), a[1].map((x, k) => x + b[1][k] - o[1][k])], id(tri[1])); } }
      else { let bits = 0; tri.forEach((v, k) => { if (seen.has(v) || tri.indexOf(v) < k) bits |= 1 << k; }); S.tri.u8(248 + bits); for (const v of tri) { if (seen.has(v)) { const f = seen.size - 1 - id(v); S.far.u8(f); S.far.u8(f >> 8); } else { const n = seen.size - 1; point(v, n < 0 ? [[0, 0, 0], [0, 0]] : [P[n], U[n]], n); } } }
      ring.unshift([tri[2], tri[1], tri[0]], [tri[0], tri[2], tri[1]]); if (ring.length > 60) ring.length = 60; // the two edges others may continue from
      all.I.push(...tri.map((v) => first + id(v)));
    }
    total += seen.size; info.push([seen.size, list.length]);
  });
  // her face shapes: which points move, and how much more than their neighbour
  const faceN = shapes[0].length; for (const s of shapes) { const by = new Map(s.map(([v, d]) => [v, d])); let run = 0; const flags = []; for (const [v, d, near] of s) { const on = d.some(Boolean); flags.push(on ? 1 : 0); if (!on) continue; const g = near >= 0 ? by.get(near) : [0, 0, 0]; for (let k = 0; k < 3; k++) S.mLo.s16(S.mLo, S.mHi, d[k] - g[k]); } for (let i = 0; i < flags.length; i += 8) S.mask.u8(flags.slice(i, i + 8).reduce((x, b, k) => x | b << k, 0)); }
  let was = 0; for (const z of D.sheet.z) { const q = z < 0 ? 0 : Math.round(z * 1000); S.cloth.u8(q - was); was = q; }
  return { info, streams: Object.values(S).map((s) => Uint8Array.from(s.b)), names: Object.keys(S), total };
}

async function lookAll(D, holes) { // shared out over the processor's cores
  const n = Math.max(1, Math.min(8, os.availableParallelism())), all = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { D: { nodes: D.nodes, meshes: D.meshes, frames: D.frames.filter((_, k) => k % n === i) }, holes } }).once('message', done).once('error', fail))));
  D.meshes.forEach((m, i) => { m.seen = all[0][i].map((_, t) => all.reduce((s, a) => s + a[i][t], 0)); });
}
if (!isMainThread) { look(workerData.D, workerData.holes); parentPort.postMessage(workerData.D.meshes.map((m) => m.seen)); }
else await onStage({ size: 100 }, async (page) => {
  const acted = process.env.ACTED, known = acted && fs.existsSync(acted); // ACTED=file: remembers which triangles were seen, so that the next run needn't act it all out again
  if (process.env.QUICK || known) await page.evaluate(() => { R.quick = true; });
  const D = await page.evaluate(measure), holes = await page.evaluate(alphas); for (const k in holes) holes[k] = { w: holes[k][0], h: holes[k][1], d: new Uint8Array(buf(holes[k][2])) };
  for (const m of D.meshes) { m.part = partOf(m.mat); for (const k of ['P', 'N', 'U', 'sw']) m[k] = f32(m[k]); m.I = new Uint32Array(buf(m.I)); m.si = new Uint16Array(buf(m.si)); m.morphs = m.morphs.map(f32); }
  D.meshes.forEach((m, i) => { m.at = i; }); D.meshes = D.meshes.filter((m) => m.part >= 0);
  if (known) JSON.parse(fs.readFileSync(acted)).forEach((x, i) => { D.meshes[i].seen = x; }); else await lookAll(D, holes); if (acted && !known) fs.writeFileSync(acted, JSON.stringify(D.meshes.map((m) => [...m.seen]))); const parts = thin(D);
  parts.forEach((p) => { let b = [9, 9, -9, -9]; for (const v of p.I) { const u = p.U[v * 2], w = p.U[v * 2 + 1]; b = [Math.min(b[0], u), Math.min(b[1], w), Math.max(b[2], u), Math.max(b[3], w)]; } p.box = b; });
  // the bones that still carry something, their ancestors, and those her movement needs
  const need = new Set([0, ...Object.values(D.human)]), kept = new Set(); parts.forEach((p) => { for (const v of p.I) for (let k = 0; k < 4; k++) if (p.W[v * 4 + k] > 0.03) kept.add(p.J[v * 4 + k]); });
  const skip = /Bust|Skirt|Toe/, joints = D.joints.filter((j) => !skip.test(D.nodes[j.bone].name)); const used = new Set(); for (const j of joints) { let on = kept.has(j.bone), c = j; while (!on && (c = joints.find((x) => x.bone === c.child))) on = kept.has(c.bone); if (on) used.add(j); }
  for (const j of used) { need.add(j.bone); if (j.child >= 0) need.add(j.child); } for (const n of kept) if (!skip.test(D.nodes[n].name)) need.add(n); for (const [k, n] of Object.entries(D.human)) if (skip.test(D.nodes[n].name)) { need.delete(n); delete D.human[k]; }
  const groups = [...new Set([...used].flatMap((j) => j.groups))]; for (const g of groups) for (const c of D.colliders[g]) need.add(c.node); for (const n of [...need]) for (let p = D.nodes[n].parent; p >= 0; p = D.nodes[p].parent) need.add(p);
  const list = [...need].sort((a, b) => a - b), nodeOf = (n) => { while (!need.has(n)) n = D.nodes[n].parent; return list.indexOf(n); }, at = (n) => new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(D.nodes[n].bind)), mm = (v) => (v.toArray ? v.toArray() : v).map((x) => Math.round(x * 1e4)), turn = (n, v) => new T.Vector3(...v).applyMatrix4(new T.Matrix4().extractRotation(new T.Matrix4().fromArray(D.nodes[n].bind)));
  const packed = pack(parts, D, nodeOf), pic = await page.evaluate(paint, { parts: PARTS.map((p) => p[1]), S: PAINT, tris: Array.from({ length: 200 }, (_, i) => { const m = D.meshes.find((x) => x.at === i); return m ? { length: m.keep.length, list: m.keep, part: m.part } : { length: 0 }; }).slice(0, D.meshes.at(-1).at + 1), boxes: parts.map((p) => p.box), light: { dir: SUN, key: KEY_SHARE } });
  // every expression as amounts of the shapes that were kept
  const targets = D.meshes.find((m) => /Face_00_SKIN/.test(m.mat)).names, expr = {}; for (const [name, binds] of Object.entries(D.expressions)) { const o = {}; for (const [i, w] of Object.entries(binds)) { const n = targets[i].replace('Fcl_', ''); for (const s of FULL[n] ? ['BRW_', 'EYE_', 'MTH_'].map((x) => x + FULL[n]) : [n]) if (SHAPES.includes(s)) o[SHAPES.indexOf(s)] = w; } if (Object.keys(o).length) expr[name] = o; }
  const head = {
    bones: list.map((n) => [D.nodes[n].name.replace(/^J_Bip_|^J_Sec_/, '').replace('_Wisp', '_HairWisp'), D.nodes[n].parent < 0 ? -1 : list.indexOf(D.nodes[n].parent), ...mm(at(n))]), human: Object.fromEntries(Object.entries(D.human).map(([k, n]) => [k, list.indexOf(n)])),
    springs: [...used].map((j) => [list.indexOf(j.bone), j.child < 0 ? -1 : list.indexOf(j.child), Math.round(j.r * 1e5), j.groups.map((g) => groups.indexOf(g)), ...(/hair|Wisp/i.test(D.nodes[j.bone].name) ? [] : [j.s])]),
    colliders: groups.map((g) => D.colliders[g].map((c) => [list.indexOf(c.node), Math.round(c.r * 1e4), ...mm(turn(c.node, c.a)), ...(c.b ? mm(turn(c.node, c.b)) : [])])),
    parts: PARTS.map(([name, o], i) => ({ name, n: packed.info[i], at: o.at, ...(name === 'Hair_00_HAIR' && { box: parts[i].box.map((x) => +x.toFixed(4)) }), line: o.line || 0, blend: o.blend || 0, ink: pic.ink[i] || 0, shade: (pic.shade[i] || [1, 1, 1, 0, 0]).map((x) => +x.toFixed(3)) })), shapes: SHAPES, expr, sheet: [D.sheet.x, +D.sheet.y.toFixed(4), D.sheet.step, D.sheet.nx, D.sheet.ny], glow: pic.glow.map((x) => +x.toFixed(2)), sizes: packed.streams.map((s) => s.length),
  };
  fs.writeFileSync(path.join(work, 'atlas.raw'), Buffer.from(pic.atlas, 'base64')); fs.writeFileSync(path.join(work, 'band.png'), Buffer.from(pic.band, 'base64'));
  // the painted band of light in her hair goes into a free corner of the same picture
  execFileSync('python3', ['-c', `
from PIL import Image
import sys
d=sys.argv[1];n=int(sys.argv[2]);n=int(sys.argv[2]);a=Image.frombytes('RGBA',(2048,2048),open(d+'/atlas.raw','rb').read())
b=Image.open(d+'/band.png').convert('RGB');a.paste(b.resize((128,256),Image.LANCZOS),(1920,640))
a.save(d+'/atlas.png')
if n!=2048: a=a.resize((n,n),Image.LANCZOS)
a.save(d+'/atlas.avif',quality=int(sys.argv[3]),speed=0,subsampling='4:2:0')
`, work, String(ATLAS), String(QUALITY)]);
  const json = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(json.length); const raw = Buffer.concat([len, json, ...packed.streams]); fs.writeFileSync(path.join(work, 'raw'), raw);
  const tight = execFileSync('xz', ['--format=lzma', '--lzma1=preset=9e,lc=0,lp=0,pb=0,dict=1MiB', '-c', path.join(work, 'raw')], { maxBuffer: 1e8 }), picture = fs.readFileSync(path.join(work, 'atlas.avif')), size = Buffer.alloc(4); size.writeUInt32LE(tight.length);
  const kb = (n) => (n / 1024).toFixed(1); packed.names.forEach((n, i) => { fs.writeFileSync(path.join(work, 's'), packed.streams[i]); console.log(' ', n.padEnd(8), packed.streams[i].length, '->', execFileSync('xz', ['--format=lzma', '--lzma1=preset=9e,lc=0,pb=0', '-c', path.join(work, 's')]).length); });
  console.log(`${list.length} bones, ${used.size} springs, ${packed.total} points; list ${json.length} bytes; shape ${kb(tight.length)} KB, picture ${kb(picture.length)} KB`);
  const key = await webcrypto.subtle.importKey('raw', Buffer.from(fs.readFileSync(process.env.MODEL_KEY, 'utf8').trim(), 'base64url'), 'AES-GCM', false, ['encrypt']), iv = webcrypto.getRandomValues(new Uint8Array(12));
  fs.writeFileSync(out, Buffer.concat([iv, Buffer.from(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, Buffer.concat([size, tight, picture])))])); console.log(out, kb(fs.statSync(out).size) + ' KB'); if (process.env.KEEP) { fs.cpSync(work, process.env.KEEP, { recursive: true }); fs.writeFileSync(path.join(process.env.KEEP, 'parts.json'), JSON.stringify(parts)); fs.writeFileSync(path.join(process.env.KEEP, 'frames.json'), JSON.stringify({ frames: D.frames, nodes: D.nodes, list })); }
  fs.rmSync(work, { recursive: true });
});
