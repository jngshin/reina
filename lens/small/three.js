// The few parts of three.js that Reina's movement needs, in 1/40 of its size. avatar.js, hands.js, hair.js, tie.js and
// stance.js import 'three'; when they are packed for the glasses (tools/glasses/build.mjs) they get this file instead, so the
// phone and the glasses run the same movement. Nothing here handles scale: her bones have none.
const lerp = (a, b, k) => a + (b - a) * k;
export const MathUtils = { degToRad: (d) => d * Math.PI / 180, clamp: (x, a, b) => Math.max(a, Math.min(b, x)), lerp };

export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  clone() { return new Vector3(this.x, this.y, this.z); }
  getComponent(i) { return i ? i > 1 ? this.z : this.y : this.x; }
  setComponent(i, v) { this['xyz'[i]] = v; return this; }
  add(v) { return this.addScaledVector(v, 1); }
  sub(v) { return this.addScaledVector(v, -1); }
  addScaledVector(v, k) { return this.set(this.x + v.x * k, this.y + v.y * k, this.z + v.z * k); }
  subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
  multiply(v) { return this.set(this.x * v.x, this.y * v.y, this.z * v.z); }
  multiplyScalar(k) { return this.set(this.x * k, this.y * k, this.z * k); }
  divideScalar(k) { return this.multiplyScalar(1 / k); }
  negate() { return this.multiplyScalar(-1); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  length() { return Math.sqrt(this.dot(this)); }
  normalize() { return this.divideScalar(this.length() || 1); }
  clampLength(a, b) { const l = this.length(); return this.multiplyScalar(MathUtils.clamp(l, a, b) / (l || 1)); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  angleTo(v) { return Math.acos(MathUtils.clamp(this.dot(v) / (this.length() * v.length() || 1), -1, 1)); }
  lerp(v, k) { return this.set(lerp(this.x, v.x, k), lerp(this.y, v.y, k), lerp(this.z, v.z, k)); }
  crossVectors(a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  applyQuaternion(q) {
    const { x, y, z } = this, tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x);
    return this.set(x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx);
  }
  applyAxisAngle(axis, a) { return this.applyQuaternion(new Quaternion().setFromAxisAngle(axis, a)); }
  applyMatrix4({ elements: e }) { const { x, y, z } = this; return this.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
}

export class Euler { constructor(x = 0, y = 0, z = 0, order = 'XYZ') { this.set(x, y, z, order); } set(x, y, z, order = 'XYZ') { Object.assign(this, { x, y, z, order }); return this; } }

export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.set(x, y, z, w); }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  copy(q) { return this.set(q.x, q.y, q.z, q.w); }
  clone() { return new Quaternion().copy(this); }
  invert() { return this.set(-this.x, -this.y, -this.z, this.w); }
  normalize() { const l = Math.hypot(this.x, this.y, this.z, this.w) || 1; return this.set(this.x / l, this.y / l, this.z / l, this.w / l); }
  mix(a, b) { return this.set(a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z); }
  multiply(q) { return this.mix(this, q); }
  premultiply(q) { return this.mix(q, this); }
  setFromAxisAngle(v, a) { const s = Math.sin(a / 2); return this.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }
  setFromEuler(e) { this.set(0, 0, 0, 1); const p = new Quaternion(); for (const k of e.order) { p.set(0, 0, 0, Math.cos(e[k.toLowerCase()] / 2)); p[k.toLowerCase()] = Math.sin(e[k.toLowerCase()] / 2); this.multiply(p); } return this; }
  setFromUnitVectors(a, b) {
    const r = a.dot(b) + 1; if (r < 1e-8) return (Math.abs(a.x) > Math.abs(a.z) ? this.set(-a.y, a.x, 0, 0) : this.set(0, -a.z, a.y, 0)).normalize();
    return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x, r).normalize();
  }
  setFromRotationMatrix({ elements: e }) {
    const a = e[0], b = e[4], c = e[8], d = e[1], f = e[5], g = e[9], h = e[2], i = e[6], j = e[10];
    if (a + f + j > 0) { const s = 0.5 / Math.sqrt(a + f + j + 1); return this.set((i - g) * s, (c - h) * s, (d - b) * s, 0.25 / s); }
    if (a > f && a > j) { const s = 2 * Math.sqrt(1 + a - f - j); return this.set(s / 4, (b + d) / s, (c + h) / s, (i - g) / s); }
    if (f > j) { const s = 2 * Math.sqrt(1 + f - a - j); return this.set((b + d) / s, s / 4, (g + i) / s, (c - h) / s); }
    const s = 2 * Math.sqrt(1 + j - a - f); return this.set((c + h) / s, (g + i) / s, s / 4, (d - b) / s);
  }
  slerp(q, t) {
    let c = this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w, s = 1; if (c < 0) { c = -c; s = -1; }
    let a = 1 - t, b = t; if (c < 0.9995) { const o = Math.acos(c), n = Math.sin(o); a = Math.sin(a * o) / n; b = Math.sin(b * o) / n; } b *= s;
    return this.set(this.x * a + q.x * b, this.y * a + q.y * b, this.z * a + q.z * b, this.w * a + q.w * b).normalize();
  }
}

export class Matrix4 {
  constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  copy(m) { for (let i = 0; i < 16; i++) this.elements[i] = m.elements[i]; return this; }
  makeBasis(x, y, z) { this.elements = [x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1]; return this; }
  compose(p, { x, y, z, w }) {
    const e = this.elements; e[0] = 1 - 2 * (y * y + z * z); e[1] = 2 * (x * y + w * z); e[2] = 2 * (x * z - w * y); e[4] = 2 * (x * y - w * z); e[5] = 1 - 2 * (x * x + z * z); e[6] = 2 * (y * z + w * x);
    e[8] = 2 * (x * z + w * y); e[9] = 2 * (y * z - w * x); e[10] = 1 - 2 * (x * x + y * y); e[12] = p.x; e[13] = p.y; e[14] = p.z; return this;
  }
  multiplyMatrices({ elements: a }, { elements: b }) { const o = this.elements; for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[r + 4] * y + a[r + 8] * z + a[r + 12] * w; } return this; }
  invert() { // turned and moved, nothing else
    const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = this.elements; this.elements = [a, d, g, 0, b, e, h, 0, c, f, i, 0, -(a * x + b * y + c * z), -(d * x + e * y + f * z), -(g * x + h * y + i * z), 1]; return this;
  }
}

// A joint's rotation can be written as three angles or as a quaternion; the angles are worked out again whenever the quaternion was set directly.
class Turn {
  constructor(q) { this.q = q; this.e = [0, 0, 0]; this.seen = [0, 0, 0, 1]; }
  get() {
    const { q, seen: s } = this; if (q.x === s[0] && q.y === s[1] && q.z === s[2] && q.w === s[3]) return this.e;
    const m = box.compose(zero, q).elements, y = Math.asin(MathUtils.clamp(m[8], -1, 1)); this.e = Math.abs(m[8]) < 0.99999 ? [Math.atan2(-m[9], m[10]), y, Math.atan2(-m[4], m[0])] : [Math.atan2(m[6], m[5]), y, 0]; this.keep(); return this.e;
  }
  keep() { const { q } = this; this.seen = [q.x, q.y, q.z, q.w]; }
  set(x, y, z) { this.e = [x, y, z]; this.q.setFromEuler(new Euler(x, y, z)); this.keep(); return this; }
}
['x', 'y', 'z'].forEach((k, i) => Object.defineProperty(Turn.prototype, k, { get() { return this.get()[i]; }, set(v) { const e = this.get().slice(); e[i] = v; this.set(...e); } }));

export class Object3D {
  constructor(name = '') { this.name = name; this.position = new Vector3(); this.quaternion = new Quaternion(); this.rotation = new Turn(this.quaternion); this.scale = new Vector3(1, 1, 1); this.matrix = new Matrix4(); this.matrixWorld = new Matrix4(); this.children = []; this.parent = null; this.userData = {}; }
  add(...all) { for (const o of all) { o.parent = this; this.children.push(o); } return this; }
  traverse(f) { f(this); for (const c of this.children) c.traverse(f); }
  updateMatrix() { this.matrix.compose(this.position, this.quaternion); }
  updateMatrixWorld() { this.updateMatrix(); if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); for (const c of this.children) c.updateMatrixWorld(); }
  getWorldPosition(v) { const e = this.matrixWorld.elements; return v.set(e[12], e[13], e[14]); }
  getWorldQuaternion(q) { return q.setFromRotationMatrix(this.matrixWorld); }
  localToWorld(v) { return v.applyMatrix4(this.matrixWorld); }
  worldToLocal(v) { return v.applyMatrix4(box.copy(this.matrixWorld).invert()); }
  lookAt() {} // only the camera is ever asked, and draw.js aims it
}
const box = new Matrix4(), zero = new Vector3();
export class Scene extends Object3D {}
export class PerspectiveCamera extends Object3D { constructor(fov) { super(); this.fov = fov; } updateProjectionMatrix() {} }
export class Color { set() { return this; } lerp() { return this; } } // her light is painted into her picture (tools/glasses/model.mjs)
export class DirectionalLight extends Object3D { constructor() { super(); this.color = new Color(); this.intensity = 0; } }
export class HemisphereLight extends DirectionalLight { constructor() { super(); this.groundColor = new Color(); } }
export class Timer { getDelta() { return 0; } }

export class BufferAttribute {
  constructor(array, size) { this.array = array; this.itemSize = size; this.count = array.length / size; }
  getComponent(i, k) { return this.array[i * this.itemSize + k]; }
  getX(i) { return this.array[i * this.itemSize]; } getY(i) { return this.array[i * this.itemSize + 1]; } getZ(i) { return this.array[i * this.itemSize + 2]; }
  setXYZ(i, x, y, z) { const a = this.array, k = i * this.itemSize; a[k] = x; a[k + 1] = y; a[k + 2] = z; }
  setXYZW(i, x, y, z, w) { this.setXYZ(i, x, y, z); this.array[i * this.itemSize + 3] = w; }
}
export { BufferAttribute as Float32BufferAttribute, BufferAttribute as Uint16BufferAttribute };
export class BufferGeometry { constructor() { this.attributes = {}; this.index = null; this.groups = []; this.userData = {}; } setAttribute(n, a) { this.attributes[n] = a; } setIndex(i) { this.index = new BufferAttribute(i, 1); } }
export class SkinnedMesh extends Object3D { constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; this.isMesh = this.isSkinnedMesh = true; } bind() {} }
export class MeshBasicMaterial { constructor(o) { Object.assign(this, o); } }
export { WebGLRenderer } from './draw.js';
export const SRGBColorSpace = 0, CustomBlending = 0, ZeroFactor = 0, OneFactor = 0, SrcColorFactor = 0, DoubleSide = 0;
