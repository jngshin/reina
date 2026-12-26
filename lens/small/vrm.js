// The parts of three-vrm that Reina's movement needs: springs for her hair and earrings, her face shapes and her eyes.
import { Vector3, Quaternion, Matrix4, Object3D, Euler, MathUtils } from 'three';

export class VRMExpression extends Object3D { constructor(name) { super(name); this.expressionName = name; this.binds = []; this.weight = 0; } addBind(b) { this.binds.push(b); } }
export class VRMExpressionMorphTargetBind { constructor({ primitives, index, weight }) { this.to = primitives[0].morphTargetInfluences; this.index = index; this.weight = weight; } }
export class Expressions {
  constructor(face) { this.all = {}; this.face = face; }
  registerExpression(e) { this.all[e.expressionName] = e; }
  getExpression(n) { return this.all[n] || null; }
  setValue(n, v) { this.all[n].weight = MathUtils.clamp(v, 0, 1); }
  update() { this.face.fill(0); for (const n in this.all) { const e = this.all[n]; if (e.weight) for (const b of e.binds) b.to[b.index] += e.weight * b.weight; } }
}

export class VRMSpringBoneLimitCone { constructor({ angle }) { this.angle = angle; } }
export class VRMSpringBoneColliderShapeCapsule { constructor(o) { Object.assign(this, o); } }
export class VRMSpringBoneCollider extends Object3D { constructor(shape) { super(); this.shape = shape; } }
const a = new Vector3(), b = new Vector3(), next = new Vector3(), here = new Vector3(), axis = new Vector3(), Y = new Vector3(0, 1, 0), start = new Matrix4(), back = new Matrix4(), turned = new Quaternion(), one = new Matrix4();
export class VRMSpringBoneJoint {
  constructor(bone, child, settings = {}) { this.bone = bone; this.child = child; this.settings = { hitRadius: 0, stiffness: 1, gravityPower: 0, gravityDir: new Vector3(0, -1, 0), dragForce: 0.4, ...settings }; this.colliderGroups = []; this.center = null; this._currentTail = new Vector3(); this._prevTail = new Vector3(); }
  setInitState() {
    this.bone.updateMatrix(); this.rest = new Matrix4().copy(this.bone.matrix); this.restTurn = this.bone.quaternion.clone(); this.tip = this.child ? this.child.position.clone() : this.bone.position.clone().normalize().multiplyScalar(0.07);
    this.long = this.tip.length(); this.way = this.tip.clone().normalize(); this.up = new Quaternion().setFromUnitVectors(Y, this.way);
    this.bone.localToWorld(this._currentTail.copy(this.tip)); if (this.center) this.center.worldToLocal(this._currentTail); this._prevTail.copy(this._currentTail);
  }
  update(dt, inverse) {
    const { bone, settings: s, limit } = this, parent = bone.parent.matrixWorld, home = this.center?.matrixWorld || one;
    start.multiplyMatrices(parent, this.rest); start.compose(here.set(start.elements[12], start.elements[13], start.elements[14]), turned.setFromRotationMatrix(start)); back.copy(start).invert();
    axis.copy(this.way).applyQuaternion(turned);
    next.copy(this._currentTail).addScaledVector(a.subVectors(this._currentTail, this._prevTail), 1 - s.dragForce).applyMatrix4(home).addScaledVector(axis, s.stiffness * dt).addScaledVector(s.gravityDir, s.gravityPower * dt).sub(here).normalize();
    if (limit) turned.multiply(this.up); // from straight up to the way this joint points at rest
    const settle = () => { if (limit) hold(next, limit.angle); next.multiplyScalar(this.long).add(here); };
    settle();
    for (const g of this.colliderGroups) for (const c of g.colliders) { const d = hit(c, next, s.hitRadius); if (d < 0) { next.addScaledVector(a, -d).sub(here).normalize(); settle(); } }
    this._prevTail.copy(this._currentTail); this._currentTail.copy(next); if (this.center) this._currentTail.applyMatrix4(inverse);
    bone.quaternion.setFromUnitVectors(this.way, a.copy(next).applyMatrix4(back).normalize()).premultiply(this.restTurn); bone.updateMatrix(); bone.matrixWorld.multiplyMatrices(parent, bone.matrix);
  }
}
function hold(v, angle) { // no further than `angle` from the joint's own direction
  const q = turned; v.applyQuaternion(q.invert()); const c = Math.cos(angle);
  if (v.y < c) { const flat = 1 - v.y * v.y, k = Math.sqrt((1 - c * c) / Math.max(flat, 1e-12)); v.set(v.x * k, c, v.z * k); }
  v.applyQuaternion(q.invert());
}
function hit({ shape: s, parent }, p, r) { // how deep p is inside a ball or a capsule (below zero: inside), and the way out in `a`
  a.copy(s.offset).applyMatrix4(parent.matrixWorld); b.copy(s.tail || s.offset).applyMatrix4(parent.matrixWorld).sub(a); a.subVectors(p, a);
  const l = b.dot(b), d = b.dot(a); if (l && d > 0) a.addScaledVector(b, -Math.min(1, d / l));
  const long = a.length(); if (long) a.divideScalar(long); return long - r - s.radius;
}
export class Springs {
  constructor() { this.joints = new Set(); }
  addJoint(j) { this.joints.add(j); }
  update(dt) {
    if (dt <= 0) return; let last = null, inverse = null;
    for (const j of this.joints) { if (j.center && j.center !== last) inverse = new Matrix4().copy((last = j.center).matrixWorld).invert(); j.update(dt, inverse); }
  }
}

// Her eyes: as in the model's own settings, 90 degrees asked for turns an eye 8 degrees inward, 12 outward, 10 up or down.
export class LookAt {
  constructor(human) { this.human = human; this.yaw = this.pitch = 0; this.target = null; }
  lookAt(p) { const head = this.human.head, q = head.getWorldQuaternion(turned).invert(); a.set(0, 0.06, 0).applyMatrix4(head.matrixWorld); b.copy(p).sub(a).applyQuaternion(q); this.yaw = Math.atan2(b.x, b.z) * 57.29578; this.pitch = -Math.atan2(b.y, Math.hypot(b.x, b.z)) * 57.29578; }
  update() { const r = (v, k) => Math.sign(v) * Math.min(90, Math.abs(v)) / 90 * k / 57.29578, x = r(this.pitch, 10); for (const [n, k] of [['leftEye', this.yaw > 0 ? 12 : 8], ['rightEye', this.yaw > 0 ? 8 : 12]]) this.human[n]?.quaternion.setFromEuler(new Euler(x, r(this.yaw, k), 0, 'YXZ')); }
}
export class VRMLoaderPlugin {} // body.js does the loading
export const VRMUtils = { removeUnnecessaryVertices() {} };
