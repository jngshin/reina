// Reina in your real room, life-size (?space=1). This file finds out where the camera is and what it sees; avatar.js draws
// her there and walks her around, hud.js puts the two together and records them.
//
// Three ways of knowing where the camera is, best one first:
//   headset  WebXR: a Quest (and whatever comes after it that runs the same browser). The room is seen directly.
//   phone    8th Wall's room tracking, since iPhone browsers have no WebXR. You can walk around her.
//   turning  only the phone's own motion sensor, if that tracking can't load: look around from one spot.
//
// 8th Wall's engine is Niantic Spatial's, free to use under their licence but not open source, and not for a product people
// pay for whose value comes mostly from it: https://github.com/8thwall/engine/blob/main/LICENSE
import { makeWalk } from './walk.js?v=20270101060758';
import { makePace, makeBearing, makeStroll, makeSteps, AHEAD, PLACE } from './beside.js?v=20270101060758';
import { makeHold } from './hold.js?v=20270101060758';
import { findSeat, slide } from './seat.js?v=20270101060758';
import { bestShot, SHOTS, APART } from './tour.js?v=20270101060758';
import { makeSense, lightOn } from './sense.js?v=20270101060758';
import { makeDusk } from './feel.js?v=20270101060758';
import { makeHide } from './hide.js?v=20270101060758';
import { PLAIN_LIGHT } from './rooms.js?v=20270101060758';
import { makeSteady, makeRuler, makeGround, makeTrust, worktop, likely, makeEase, makeLevel, makeStandard, makePin, takeSize } from './steady.js?v=20270101060758';
const ENGINE = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js';
const NEAR = 0.05, FAR = 60, FIRST = 2.1, EYE = 1.5, REACH = 40; // metres: what the camera draws between, how far off she first stands, how high a phone is held

// the same light with a lamp gone: k of it is left
const dimLight = (l, k) => ({ ...l, key: [l.key[0], l.key[1] * k, l.key[2]], rim: [l.rim[0], l.rim[1] * k, l.rim[2]], fill: [l.fill[0], l.fill[1] * k, l.fill[2]], hemi: [l.hemi[0], l.hemi[1], l.hemi[2] * k], fall: { ...l.fall, edge: [l.fall.edge[0], l.fall.edge[1] * k], back: [l.fall.back[0], l.fall.back[1] * k], shine: l.fall.shine.map((x) => x * k) }, cast: { ...l.cast, dark: l.cast.dark * k } });

export function makeSpace({ width, height, note }) {
  let her = null, kind = '', placed = false, size = 1, posture = 'stand', tracking = '', started = 0, onFrame = () => {}, onState = () => {}, feed = null, last = 0, session = null;
  const BRISK = 'reina.space.walk'; let brisk = 1; try { const k = +localStorage[BRISK]; if (k >= 0.5 && k <= 1.3) brisk = k; } catch (_) {}
  const eye = { x: 0, y: EYE, z: 0, q: null }, vec = {}; // the camera, in the room's metres
  const now = () => performance.now();

  /* ---------- her side ---------- */
  const view = { space: { makeWalk, makeStroll, driver: () => selfie, eyes() { const T = vec.T; if (session) T.copy(vec.H).add(her.rig.position); else her.camera.getWorldPosition(T); return T; } } };
  function wear(avatar) { // her model is in
    her = avatar; her.brisk = brisk; hide.wear(her); vec.T = her.camera.position.clone(); vec.D = her.camera.position.clone(); vec.O = her.camera.position.clone(); vec.H = her.camera.position.clone(); vec.V = her.camera.position.clone(); vec.Q = her.camera.quaternion.clone(); vec.M = her.camera.matrixWorld.clone(); // H: where a headset is, in the room's metres
    if (kind !== 'headset') { her.renderer.setPixelRatio(1); her.renderer.setSize(width * easy.fine, height * easy.fine, false); }
  }
  // A camera alone can't tell a small room from a big one. What sets the size is how high above the floor the phone was when it
  // started: the tracking takes that as EYE, and this turns it into the real height, so she comes out at her own. Kept for next time.
  // The first guess is standing or sitting. As soon as the phone has moved a bit, the ruler knows, and corrects it (measured()).
  const HOLD = 'reina.space.hold', held = { stand: 1.45, sit: 1.08, head: 1.64 }, set = {}; try { const was = JSON.parse(localStorage[HOLD] || '{}'); for (const k in held) if (was[k] > 0.5 && was[k] < 2.6 && (was.set?.[k] || was.v === 2) && likely(k, was[k])) { held[k] = was[k]; if (was.set?.[k]) set[k] = 1; } } catch (_) {} // set: by hand, with the slider or two fingers. That counts for the visit, but one no phone is really held at isn't kept: 1.23 for someone standing made her almost seven feet tall. v: before 2 the ruler believed too much, so what it left behind is dropped
  function hold(how) { posture = how in held ? how : 'stand'; size = EYE / held[posture]; }
  let steady = makeSteady(width, height), head = false; // head: the phone is strapped to your head
  const ruler = makeRuler(), ground = makeGround(), trust = makeTrust(); let floor = 0, toFloor = 0, base = 0, map = null, calm = null, byHand = false, sized = 0, toSize = 0, log = null, jogs = false, pace = null;
  let locked = false, level = null, standard = null, sane = []; // locked: her size is settled, and only you change it. level: the floor from then on. sane: where you were, over the last moment
  const feel = (e) => { const a = e.acceleration; if (seat) { if (seat.q && Number.isFinite(a?.x)) thrown(a, 1 / 60); return; } if (selfie) return; if (pace && Number.isFinite(a?.x)) { bearing.shook(now() / 1000, [a.x, a.y, a.z]); const g = e.accelerationIncludingGravity, d = g && [g.x - a.x, g.y - a.y, g.z - a.z], l = d && Math.hypot(...d); if (l > 5) legs.shook(now() / 1000, (a.x * d[0] + a.y * d[1] + a.z * d[2]) / l); } if (pin && Number.isFinite(a?.x)) pin.shook(now() / 1000, [a.x, a.y, a.z]); if (a && a.x !== null && raw.q && tracking === 'NORMAL') ruler.feel((Math.abs(e.timeStamp - now()) < 1000 ? e.timeStamp : now()) / 1000, [a.x, a.y, a.z], raw.q); };
  function measured(dt) {
    const t = now() / 1000; let y = ground.read(t, map, [raw.x, raw.y, raw.z], size);
    if (level) { settled(t, dt, y); return; } if (head) return;
    const most = Math.max(2.05, held[posture] + 0.5) * size; if (y !== null && raw.y - y > most) y = null; // nobody holds a phone that high: that's not the floor
    if (y !== null && worktop((raw.y - y) / size, high / size, held[posture], !!base)) y = null;
    if (y !== null && Math.abs(y - toFloor) > 0.03 * size) toFloor = y; if (raw.y - toFloor > most) { floor = toFloor = raw.y - held[posture] * size; ground.reset(); }
    if (y !== null && !base) { base = EYE - y; if (!byHand && !sized) toSize = base / held[posture]; } // how high it really started
    floor += (toFloor - floor) * (placed ? 1 - Math.exp(-dt / 0.35) : 1);
    ruler.see(t, [raw.x, raw.y, raw.z]); const m = ruler.read(t);
    if (ruler.last && ruler.last !== log?.m) { const r = ruler.last; log = { m: r, real: +((base || EYE) * r.scale).toFixed(2), match: +r.match.toFixed(2), force: +r.force.toFixed(2), best: Math.max(log?.best || 0, +r.match.toFixed(2)), sure: log?.sure || 0 }; if (m) log.sure++; }
    if (m) { const h = (base || EYE) * m.scale; if (!byHand && likely(posture, h)) { sized = 1 / m.scale; if (Math.abs(sized / size - 1) > 0.05) toSize = sized; } }
    if (byHand) toSize = 0; if (!toSize || placed && (her.walking && !her.strolling || her.squatting)) return;
    const k = placed ? 1 - Math.exp(-dt / 0.5) : 1; resize(size * (toSize / size) ** k); if (Math.abs(toSize / size - 1) < 0.004) { toSize = 0; keep(); }
  }
  function settled(t, dt, y) { // her size is locked: nothing measured touches it any more, and the floor stays where it is
    const there = (f) => (map || []).filter(({ position: p }) => Math.abs(p.y - f) < 0.06 * size && Math.hypot(p.x - raw.x, p.z - raw.z) < 4 * size).length >= 8;
    // Walking along with you, the ground goes up and down, and the tracking's own floor stays behind: what you walk on is as far below the phone as it always was.
    if (pace && (head || t - floorAtT > 1.5 && legs.speed(t))) { const usual = heldAt || level.usual; if (y !== null && !head && Math.abs(raw.y - y - usual) < 0.12 * size) floorAtT = t; const to = raw.y - usual; floor += (to - floor) * (Math.abs(to - floor) > 0.4 * size ? 1 : 1 - Math.exp(-dt / 0.8)); if (head) floor = Math.max(to - 0.05 * size, Math.min(to + 0.05 * size, floor)); /* a step lifts your head by less than that */ toFloor = floor; level = makeLevel(floor, level.usual, size); high = level.usual; return; }
    if (level.step(t, raw.y, y, there, pace ? legs.speed(t) > 0 : standard.walking)) { standard.reset(); hide.forget(); // the tracking ran off, sideways too: you're taken to be where you were
      floor = toFloor = level.floor; high = level.usual; ground.reset(); steady.reset(); if (!slid) { slid = sane[0] || { x: eye.x, z: eye.z }; slips++; } if (!pace) { bearing.adopt(t, raw, heading(raw.q), { x: slid.x, z: slid.z, yaw: heading(eye.q) }); eye.x = slid.x; eye.z = slid.z; } return;
    }
    toFloor = level.floor; if (pace && legs.speed(t)) { const to = raw.y - (heldAt || level.usual), k = 0.1 * size, f = Math.max(to - k, Math.min(to + k, toFloor)); if (f !== toFloor) { toFloor = f; level = makeLevel(f, level.usual, size); } } // on the move the floor it sees creeps up or down, and she'd float; your hand stays about where it was
    floor += (toFloor - floor) * (1 - Math.exp(-dt / 0.35)); slid = null; if (Math.abs(raw.y - floor - level.usual) < 0.2 * size) { sane.push({ t, x: eye.x, z: eye.z }); while (sane[0].t < t - 0.7) sane.shift(); } // it may slide slowly at first, and that shows in the height
    if (y !== null && Math.abs(y - level.floor) < 0.12 * size) floorAtT = t; const q = raw.q, ahead = Math.abs(2 * (q.y * q.z - q.w * q.x)) < 0.5 && !document.querySelector('dialog[open]'), // within 30 degrees of level, and no finished take to look at
      k = pace || toSize ? 0 : standard.step(t, eye.x / size, eye.z / size, (raw.y - toFloor) / size, t - floorAtT < 0.8, held.stand, ahead);
    if (k) { toSize = size * k; fixes++; } if (!toSize) return; resize(size * (toSize / size) ** (1 - Math.exp(-dt / 0.4))); if (Math.abs(toSize / size - 1) < 0.004) { toSize = 0; level = makeLevel(toFloor, raw.y - toFloor, size); standard.reset(); }
  }
  let heldAt = 0, floorAtT = -1e9, fixes = 0, slips = 0, slid = null; // slid: where you were just before it ran off
  function lock(on, first) { // on: this is her size from now on. first: it wasn't locked yet, so until you touch it the page may still work it out
    if (!on) { locked = false; if (!first) byHand = true; return; } if (!placed || seat || kind === 'headset') return; locked = byHand = true; toSize = 0; keep(); level = kind === 'phone' ? makeLevel(toFloor, level ? level.usual : raw.y - toFloor, size) : null; const up = (raw.y - toFloor) / size; standard = makeStandard(likely('stand', up) ? up : null); // locked standing up: that's how high you hold it
  }
  function resize(s) { const was = size; size = Math.min(2.8, Math.max(0.35, s)); if (placed && size !== was) { her.rescale(was / size); pace?.scale(was / size); } }
  function keep() { held[posture] = (base || EYE) / size; if (byHand) set[posture] = 1; else delete set[posture]; try { localStorage[HOLD] = JSON.stringify({ ...held, set, v: 2 }); } catch (_) {} }
  // the tremble of the hand, taken out of the room and her together; what holds still is whatever is as far off as she is
  function hush(dt) {
    const m = her.camera.projectionMatrix.elements, s = her.spot, c = her.camera.position, far = placed ? Math.max(0.8, Math.min(6, Math.hypot(s.x - c.x, s.z - c.z))) * size : FIRST;
    calm = eye.q ? steady.step(dt, [eye.x, eye.y, eye.z], eye.q, m[0] * width / 2, m[5] * height / 2, far) : null;
  }
  // going along with you: she keeps to one side of you, at your speed, whichever way the phone looks
  function along() { // when the tracking has lost its way too: blind() goes on with your steps
    if (!pace || !placed || session) return; const c = her.camera.position, [x, z] = forward(), s = her.spot, dx = s.x - c.x, dz = s.z - c.z;
    her.stroll(pace.step(now() / 1000, { x: c.x, z: c.z }, { x, z }, s), { watched: (dx * x + dz * z) / (Math.hypot(dx, dz) || 1) > 0.8 });
  }
  /* ---------- riding along in a car ----------
     A phone's sensors feel the car, while the inside of it stands still in the picture, so room tracking loses its way in there.
     So she's fixed to the picture instead: the phone sits in a mount, and where she is in its picture is set once, while parked.
     u, v: where in the picture her chest is (0 to 1). d: metres from the phone. turn: degrees the phone is round toward her left from straight ahead of her. */
  const CHEST = 0.78; let seat = null, push = null, selfie = false; const SEATED = () => 'reina.space.seat' + (selfie ? '.selfie' : ''); // selfie: the front camera, for a mount on the dash. It has a place for her of its own
  const firstSeat = (side) => (selfie ? { side, u: side === 'left' ? 0.7 : 0.3, v: 0.62, d: 1.1, turn: side === 'left' ? 12 : -12 } : { side, u: 0.5, v: 0.5, d: 1.05, turn: side === 'left' ? -40 : 40 }); // the front camera looks back at her, so she's nearly face on
  function ride(side = '') { if (her) her.fixed = false; // side: which side of the car she sits on; left out: as it was last time. restart() ends it
    beside(false); hide.shut(); hide.forget(); let old = null; try { old = JSON.parse(localStorage[SEATED()] || 'null'); } catch (_) {}
    seat = side ? { ...firstSeat(side), ...(seat && !selfie && { d: seat.d, u: seat.u, v: seat.v }) } : old && ['u', 'v', 'd', 'turn'].every((k) => Number.isFinite(old[k])) ? old : firstSeat('right'); push = { side: 0, ahead: 0 }; seat.on = false; sense.reset(); seatAt({});
  }
  // Locked in (hold.js): she stays on the real seat when the phone moves, not on the same spot of the screen, and nothing on the screen moves her
  let small = null, odd = 0;
  function buckle(on) {
    if (!seat?.q || !!seat.hold === !!on) return !!seat?.hold; const c = her.camera;
    if (!on) { // she can be moved again, from where she's in the picture now
      const q = seat.look || seat.q; vec.D.set(0, 0, -1).applyQuaternion(q); const way = Math.atan2(-vec.D.x, -vec.D.z);
      const p = vec.V.set(seat.u * 2 - 1, 1 - seat.v * 2, 0.5).applyMatrix4(c.projectionMatrixInverse).applyQuaternion(seat.q).applyQuaternion(vec.Q.copy(q).invert()), front = p.z < 0; p.applyMatrix4(c.projectionMatrix); // the same spot, as the phone sees it now
      let turn = (seat.round + way) * 180 / Math.PI; turn -= 360 * Math.round(turn / 360); const d = seat.d / seat.hold.big; seat.hold = seat.look = null; seat.q = q.clone(); seatAt(front ? { u: (p.x + 1) / 2, v: (1 - p.y) / 2, turn, d } : { turn, d }); return false;
    }
    if (!felt) return false; const P = c.projectionMatrix.elements, w = width > height ? 64 : 36, h = width > height ? 36 : 64; small ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true }); small.canvas.width = w; small.canvas.height = h;
    seat.look = seat.q.clone(); return seat.hold = makeHold(w, h, P[0] * w / 2, P[5] * h / 2, [seat.u * w, seat.v * h]), true;
  }
  function held1() { // which way the camera looks inside the car just now
    const { width: w, height: h } = small.canvas; let grey = null, fw = feed && (feed.videoWidth || feed.width), fh = feed && (feed.videoHeight || feed.height);
    if (fw && odd++ % 2) { const k = Math.max(width / fw, height / fh); small.drawImage(feed, (fw - width / k) / 2, (fh - height / k) / 2, width / k, height / k, 0, 0, w, h); const px = small.getImageData(0, 0, w, h).data; grey = new Float32Array(w * h); for (let i = 0; i < grey.length; i++) grey[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.6 + px[i * 4 + 2] * 0.1; }
    seat.look.set(...seat.hold.step(now() / 1000, [felt.x, felt.y, felt.z, felt.w], grey, seat.q.toArray()));
  }
  function seatAt(p) { if (!seat || seat.hold) return; const in01 = (x) => Math.max(0.05, Math.min(0.95, x)); Object.assign(seat, p); seat.u = in01(seat.u); seat.v = in01(seat.v); seat.d = Math.max(0.45, Math.min(4, seat.d)); try { localStorage[SEATED()] = JSON.stringify({ side: seat.side, u: seat.u, v: seat.v, d: seat.d, turn: seat.turn }); } catch (_) {} }
  function seated() { // the camera around her, instead of her in the room
    const c = her.camera; if (!seat.q) { if (!eye.q || tracking !== 'NORMAL' && now() - started < 4000 || now() - started < 1200) return false; seat.q = eye.q.clone(); }
    if (!seat.on) { if (!her.ride?.({ x: 0, z: 0, h: 0, side: seat.side, pull: () => push })) return false; seat.on = true; if (!placed) { placed = true; onState(); } }
    vec.D.set(0, 0, -1).applyQuaternion(seat.q); const way = Math.atan2(-vec.D.x, -vec.D.z); seat.round = seat.turn * Math.PI / 180 - way; // how the car's own directions lie to the phone's
    c.quaternion.copy(seat.q).premultiply(vec.Q.setFromAxisAngle(vec.O.set(0, 1, 0), seat.round));
    vec.D.set(seat.u * 2 - 1, 1 - seat.v * 2, 0.5).applyMatrix4(c.projectionMatrixInverse).applyQuaternion(c.quaternion).normalize(); if (seat.hold) held1(); c.position.set(0, CHEST, 0).addScaledVector(vec.D, -seat.d / (seat.hold?.big || 1)); if (seat.hold) { c.quaternion.copy(seat.look).premultiply(vec.Q); } c.updateMatrixWorld(true); return true;
  }
  // how the car throws her about: against its own pull, which the phone feels with it (an iPhone gives that the other way round already)
  function thrown(a, dt) {
    const v = vec.V.set(a.x, a.y, a.z).applyQuaternion(seat.look || seat.q).applyAxisAngle(vec.O.set(0, 1, 0), seat.round || 0), k = 1 - Math.exp(-dt / 0.4), calmly = (x) => Math.sign(x) * Math.max(0, Math.min(5, Math.abs(x)) - 0.15);
    push.side += (calmly(v.x) - push.side) * k; push.ahead += (calmly(v.z) - push.ahead) * k;
  }
  function beside(on) { if (!!on === !!pace || on && seat) return; pace = on ? makePace(head ? AHEAD : undefined) : null; bearing.arm = head ? AHEAD.arm : PLACE.arm; legs.reset(); heldAt = on && level ? level.usual : 0; if (on) her?.standUp(); if (!on) her?.stroll(null); }
  function aim(dt = 0) { if (trust.calm(now() / 1000)) high += (eye.y - floor - high) * (dt && placed ? 1 - Math.exp(-dt / 1.2) : 1); const c = her.camera; c.position.set(eye.x / size, (eye.y - floor) / size, eye.z / size); if (eye.q) c.quaternion.copy(eye.q); c.updateMatrixWorld(true); }
  function forward() { vec.D.set(0, 0, -1).applyQuaternion(her.camera.quaternion); const l = Math.hypot(vec.D.x, vec.D.z) || 1; return [vec.D.x / l, vec.D.z / l]; }
  // where she is, or a place on the floor, from the phone: metres to its right and ahead of it; null while she isn't there
  function where(s = seat ? { x: 0, z: 0 } : her?.spot) { if (!her || !placed || session) return null; const [x, z] = forward(), c = her.camera.position, dx = s.x - c.x, dz = s.z - c.z; return { right: dz * x - dx * z, ahead: dx * x + dz * z }; }
  // for the jump to another device: where her feet and the top of her head are in the picture
  function body() { const s = her.spot, at = (y) => vec.V.set(s.x, y, s.z).applyMatrix4(vec.M.copy(her.camera.matrixWorld).invert()).applyMatrix4(her.camera.projectionMatrix), a = at(0), x = (a.x + 1) / 2 * width, y = (1 - a.y) / 2 * height, ok = a.z < 1, b = at(her.headAt() + 0.12); return ok && b.z < 1 ? { x, y, top: (1 - b.y) / 2 * height } : { x: width / 2, y: height * 0.9, top: height * 0.35 }; }
  function front() { if (!placed || seat || session) return; const w = where(), b = body(); if (w && w.ahead > 0.8 && w.ahead < 4 && b.x > width * 0.15 && b.x < width * 0.85) return; put(); } // she lands in view: where she stood, or else straight ahead
  function steps() { const w = placed && !seat && !session && her.landings?.(); return w ? { ...w, list: w.all.map((p) => ({ key: p, t: p.t, m: p.m, run: p.run ?? w.run, ...where(p) })) } : null; }
  function put(d = FIRST) { // straight ahead of you, facing you
    const [x, z] = forward(), c = her.camera.position; her.putAt(c.x + x * d, c.z + z * d, Math.atan2(-x, -z)); placed = true; onState();
  }
  // where a line from the camera meets the floor. Toward the horizon it's as far as she goes: REACH
  function floorAt(o, d) { if (d.y > 0.02) return null; const l = Math.hypot(d.x, d.z) || 1e-6, far = d.y < 0 ? Math.min(REACH, o.y * l / -d.y) : REACH; return { x: o.x + d.x / l * far, z: o.z + d.z / l * far, far }; }
  // A tap on a wall across the room also meets the floor, far behind that wall. What the tracking has seen that way tells the two apart
  function walled(o, d, far) {
    let before = 0, beyond = 0; const l = Math.hypot(d.x, d.z) || 1e-6;
    for (const p of spots()) { const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, k = x * d.x + y * d.y + z * d.z; if (k < 0.5 || Math.hypot(x, y, z) ** 2 - k * k > (k * 0.12) ** 2) continue; if (p.y > 0.35 && k * l < far * 0.6) before++; else beyond++; }
    return before > 3 && before > beyond * 3;
  }
  // a touch at (u, v), each 0 to 1 across and down the picture: {on: 'her'} , {on: 'floor', x, z} or null
  function touch(u, v) {
    if (!placed) return null; if (seat) return { on: 'her' }; const o = vec.O.copy(her.camera.position); return hit(o, ray(u, v));
  }
  function ray(u, v, d = vec.D) { // the line from the camera through a place in the picture
    if (calm) { const x = (u - 0.5) * width / calm.zoom, y = (v - 0.5) * height / calm.zoom, s = Math.sin(calm.roll), k = Math.cos(calm.roll); u = 0.5 + ((x - calm.x) * k + (y - calm.y) * s) / width; v = 0.5 + ((y - calm.y) * k - (x - calm.x) * s) / height; }
    const c = her.camera; return d.set(u * 2 - 1, 1 - v * 2, 0.5).applyMatrix4(c.projectionMatrixInverse).applyQuaternion(c.quaternion).normalize();
  }
  /* ---------- sitting down on something of yours ---------- */
  let usual; try { const h = +localStorage['reina.space.chair']; if (h > 0.2 && h < 0.8) usual = h; } catch (_) {} // how high your seats are, once you've said so
  const spots = () => (map || []).map(({ position: p, confidence }) => ({ x: p.x / size, y: (p.y - floor) / size, z: p.z / size, w: 0.3 + (confidence || 0) }));
  function sitAt(u, v) { // on the seat at (u, v) in the picture. 'going', or null
    if (!placed || seat || session) return null; const s = findSeat(vec.O.copy(her.camera.position), ray(u, v), spots(), usual); if (!s) return null;
    beside(false); return her.sitOn(s.x, s.z, s.h, s.height, jogs) ? 'going' : null;
  }
  function sitDown(where = '') { // asked by voice. 'there': whatever the phone points at. 'on': the one she had, or else that. '': the one she had, or she asks which
    if (!placed || seat || session) return ''; if (her.sitting) return 'there'; if (her.seating) return 'going';
    const c = her.chair; if (where === 'there' || where && !c) return sitAt(0.5, 0.5) || 'which'; if (!c) return 'which'; beside(false); her.sitOn(c.x, c.z, c.h, c.height, jogs); return 'going';
  }
  function nudge(p) { // turn, height: as they are to be. from, to: a finger's way over the picture
    if (!her?.sitting) return; if (p.height) { usual = p.height; try { localStorage['reina.space.chair'] = usual.toFixed(3); } catch (_) {} } const c = her.chair, s = { ...c, ...(p.h !== undefined && { h: p.h }), ...(p.height && { height: p.height }) };
    if (p.from) { const m = slide(vec.O.copy(her.camera.position), ray(...p.from, vec.V), ray(...p.to), c.height); if (m) { s.x += m.x; s.z += m.z; } } her.settle(s);
  }
  function hit(o, d) {
    if (her.sitting) { const s = her.chair, l = d.x * d.x + d.z * d.z, k = l ? ((s.x - o.x) * d.x + (s.z - o.z) * d.z) / l : 0, y = o.y + d.y * k; if (k > 0 && Math.hypot(o.x + d.x * k - s.x, o.z + d.z * k - s.z) < 0.27 && y > s.height - 0.1 && y < s.height + 0.95) return { on: 'her' }; }
    const s = her.spot, l = d.x * d.x + d.z * d.z, k = l ? ((s.x - o.x) * d.x + (s.z - o.z) * d.z) / l : 0; // how near the line passes her
    if (k > 0 && Math.hypot(o.x + d.x * k - s.x, o.z + d.z * k - s.z) < 0.27) { const y = o.y + d.y * k; if (y > 0.12 && y < her.headAt() + 0.3) return { on: 'her' }; }
    const f = floorAt(o, d); if (!f) return null; return f.far > 9 && !session && walled(o, d, f.far) ? { on: 'wall' } : { on: 'floor', x: f.x, z: f.z };
  }
  function go(x, z) { // never right on top of you
    if (seat) return false;
    if (pace) { pace.over({ x, z }, her.spot); return true; } // going along with you, it only picks the side
    const c = session ? vec.H : her.camera.position, dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz); if (l < 0.75) { const k = 0.75 / (l || 1); x = c.x + (l ? dx : 0) * k; z = c.z + (l ? dz : 0.75) * k; }
    return her.walkTo(x, z, jogs);
  }
  // "come here", "back up": to that many metres from you, on the side of you she's already on
  function near(d) {
    if (seat) return false; if (head && pace) { const s = her.spot, c = her.camera.position; if (Math.hypot(s.x - c.x, s.z - c.z) > 4) { her.stroll(null); put(); return true; } return false; } beside(false);
    const e = view.space.eyes(), l = Math.hypot(e.x, e.z) || 1; if (Math.abs(l - d) < 0.2) return false; // eyes() is measured from where she stands
    return her.walkTo(her.spot.x + e.x / l * (l - d), her.spot.z + e.z / l * (l - d), jogs);
  }

  /* ---------- the light of the room (sense.js) ----------
     Read off a tiny copy of the camera's picture, a little more than once a second. Gives her light when it changed, else null. */
  let TW = 18, TH = 32; const tiny = document.createElement('canvas'); tiny.width = TW; tiny.height = TH; const tg = tiny.getContext('2d', { willReadFrequently: true }), sense = makeSense(), dusk = makeDusk(); let lightAt = 0, was = null, plain = null, dimmed = 1; // plain: her light before a lamp went out
  const SHOWS = 1; // how strongly the room's light shows on her (sense.js)
  function light() {
    const t = now(); if (t - lightAt < (dusk.unsure ? 280 : 700) || !feed || !her || !eye.q) return null; lightAt = t; const w = feed.videoWidth || feed.width, h = feed.videoHeight || feed.height, k = Math.max(width / w, height / h); if (!w) return null;
    tg.drawImage(feed, (w - width / k) / 2, (h - height / k) / 2, width / k, height / k, 0, 0, TW, TH);
    const px = tg.getImageData(0, 0, TW, TH).data; if (placed && !seat && !session) dusk.see(t / 1000, px, felt || eye.q, eye); // looked at first: in the dark the tracking often loses its way
    const faint = () => { const k = dusk.dim, l = plain; if (!l || Math.abs(k - dimmed) < 0.03) return null; dimmed = k; return dimLight(l, k); };
    if (dusk.unsure || !session && kind === 'phone' && (tracking !== 'NORMAL' || trust.lost)) return faint();
    const c = her.camera, e = c.matrixWorld.elements, p = c.projectionMatrix.elements, way = (u, v) => { const x = (u * 2 - 1 + p[8]) / p[0], y = (1 - v * 2 + p[9]) / p[5], l = Math.hypot(x, y, 1); return [0, 1, 2].map((i) => (e[i] * x + e[4 + i] * y - e[8 + i]) / l); };
    const s = her.spot, eyes = vec.O.copy(c.position), spot = placed && !seat ? vec.V.set(s.x, 0, s.z).applyMatrix4(vec.M.copy(c.matrixWorld).setPosition(eyes).invert()).applyMatrix4(c.projectionMatrix) : null; // where her feet are in the picture
    sense.see(t / 1000, px, TW, TH, way, { x: c.position.x, y: c.position.y, z: c.position.z }, spot && spot.z < 1 && Math.abs(spot.x) < 1 && Math.abs(spot.y) < 1 ? [(spot.x + 1) / 2, (1 - spot.y) / 2] : null);
    const to = seat || !placed ? [e[8], e[9], e[10]] : [c.position.x - s.x, c.position.y - 1.2, c.position.z - s.z], l = Math.hypot(...to) || 1, seen = sense.read(to.map((x) => x / l), Date.now(), placed && !seat ? { x: s.x, z: s.z } : null); if (!seen) return faint();
    const next = lightOn(seen, PLAIN_LIGHT, to.map((x) => x / l), [e[0], e[1], e[2]], SHOWS), here = [next.key[1] / 2, ...next.key[2].map((x) => x / 3), ...next.fall.far, ...next.cast.from, next.cast.dark, next.fall.edge[1] / 3]; seenNow = { side: seen.side, sun: seen.sun, from: seen.from, sure: seen.sunSure };
    if (dusk.dark) return faint(); // the lamp is out: the light she had, only fainter, until it's back
    if (was && dimmed === 1 && here.every((x, i) => Math.abs(x - was[i]) < 0.02)) return null; was = here; dimmed = 1; return plain = next;
  }
  let seenNow = null;
  // what she feels of it (feel.js): the sun in her eyes, 0 to 1, for a face turned to h, and how often the lights went out and came on
  view.space.feels = (h) => { const s = seenNow, l = s && Math.hypot(s.from[0], s.from[2]); return { sun: s && !dusk.dark ? s.sun * Math.min(1, Math.max(0, 0.35 + 0.9 * (l > 0.2 ? (s.from[0] * Math.sin(h) + s.from[2] * Math.cos(h)) / l : 0.3))) : 0, outs: dusk.outs, ons: dusk.ons }; };
  // The compass, for where the sun is. Only while the phone is held as when filming: pointed at the sky, its needle turns round.
  function needle(e) { if (Number.isFinite(e.webkitCompassHeading) && e.webkitCompassAccuracy > 0 && e.webkitCompassAccuracy < 30 && e.beta > 20 && e.beta < 88 && eye.q && tracking === 'NORMAL' && !seat) sense.compass(heading(eye.q), e.webkitCompassHeading); }
  // The place, only if you've already let the page know where you are: it never asks for the sake of the light.
  function whereabouts() { navigator.permissions?.query?.({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') navigator.geolocation.getCurrentPosition((g) => sense.here(g.coords.latitude, g.coords.longitude), () => {}, { maximumAge: 36e5, timeout: 20000 }); }).catch(() => {}); }

  /* ---------- real things hide her (hide.js) ---------- */
  const hide = makeHide(note); let shown = -1e9; // shown: when a take was last being read or shown; the model lets go of its memory then
  function points() { // what the tracking has found in the room, as spots of the picture and how far ahead they are
    if (kind !== 'phone' || !map || !raw.q) return []; const p = her.camera.projectionMatrix.elements, back = vec.Q.copy(raw.q).invert(), out = [];
    for (const { position: a } of map) { const v = vec.O.set(a.x - raw.x, a.y - raw.y, a.z - raw.z).applyQuaternion(back), z = -v.z; if (z > 0) out.push([((p[0] * v.x - p[8] * z) / z + 1) / 2, (1 - (p[5] * v.y - p[9] * z) / z) / 2, z / size]); if (out.length > 299) break; }
    return out;
  }
  function cover(dt) {
    const t = now(); if (document.querySelector('.filmDone')) shown = t; const free = t - shown > 3000 && !resting; if (!free) hide.shut();
    hide.step(dt, free && placed && !seat && !session && tracking === 'NORMAL' && !trust.lost, { feed, size, points, dark: dusk.dark || dusk.unsure });
  }

  /* ---------- phone: 8th Wall ---------- */
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = true; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('the room tracking didn’t download')); document.head.append(s); });
  let engine = null;
  function load() { // starts downloading early, so that the first tap finds it ready
    engine ||= (async () => { if (!window.XR8) { const ready = new Promise((ok) => window.addEventListener('xrloaded', ok, { once: true })); await script(ENGINE); if (!window.XR8) await ready; } await window.XR8.loadChunk('slam'); return window.XR8; })();
    engine.catch(() => { engine = null; }); return engine;
  }
  const late = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(why)), ms))]);
  async function phone() {
    const XR8 = await late(load(), 40000, 'the room tracking took too long to download');
    const box = document.createElement('canvas'); box.id = 'roomFeed'; box.width = width; box.height = height; document.body.append(box); feed = box;
    let seen = null, fail = null, ready = null; const begun = new Promise((ok, no) => { ready = ok; fail = no; });
    XR8.XrController.configure({ scale: 'responsive', disableWorldTracking: false, enableWorldPoints: true, enableLighting: false });
    const start = () => XR8.XrController.updateCameraProjectionMatrix({ cam: { pixelRectWidth: width, pixelRectHeight: height, nearClipPlane: NEAR, farClipPlane: FAR }, origin: { x: 0, y: EYE, z: 0 }, facing: { w: 1, x: 0, y: 0, z: 0 } });
    XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.XrController.pipelineModule(), {
      name: 'reina',
      onStart: start,
      onCameraStatusChange: ({ status, reason }) => { if (status === 'hasVideo') ready(); if (status === 'failed') fail(Object.assign(new Error(reason || 'camera'), { name: /DENY/.test(reason || '') ? 'NotAllowedError' : 'Error' })); },
      onUpdate: ({ processCpuResult }) => { seen = processCpuResult?.reality || null; },
      onRender: () => { // the picture just drawn belongs to the place just worked out, so she is drawn in the same breath
        if (seen) { map = seen.worldPoints; const { rotation: r, position: p, intrinsics, trackingStatus } = seen; tracking = trackingStatus || ''; pose(p.x, p.y, p.z, r); if (her && intrinsics) lens(intrinsics); }
        picture();
      },
      onException: (e) => { note('room', e); fail(e); },
    }]);
    XR8.run({ canvas: box, allowedDevices: XR8.XrConfig.device()[view.any ? 'ANY' : 'MOBILE'], cameraConfig: { direction: XR8.XrConfig.camera().BACK } });
    const away = () => { if (document.hidden || resting) XR8.pause(); else XR8.resume(); ruler.reset(); steady.reset(); }; nap = away; window.addEventListener('devicemotion', feel); window.addEventListener('deviceorientation', turned); document.addEventListener('visibilitychange', away);
    again = () => { XR8.XrController.recenter(); };
    stop = () => { document.removeEventListener('visibilitychange', away); window.removeEventListener('devicemotion', feel); window.removeEventListener('deviceorientation', turned); try { XR8.stop(); XR8.clearCameraPipelineModules(); } catch (_) {} box.remove(); feed = null; };
    await late(begun, 60000, 'the camera didn’t start');
  }
  let again = () => {}, stop = () => {}, nap = () => {}, resting = false;
  const legs = makeSteps(), bearing = makeBearing(legs), raw = { x: 0, y: EYE, z: 0, q: null }, heading = (r) => Math.atan2(-2 * (r.x * r.z + r.w * r.y), 2 * (r.x * r.x + r.y * r.y) - 1); // raw: what the tracking itself says
  let felt = null, high = EYE, lostFor = 0, lostAt = -1e9; // felt: the phone's angles by its gyroscope. high: how far above the floor it was. lostFor: seconds without tracking, the last time
  const turned = (e) => { needle(e); const p = angles(e); if (!p) return; if (felt) { const d = Math.abs(felt.x * p.x + felt.y * p.y + felt.z * p.z + felt.w * p.w); turning0 += (2 * Math.acos(Math.min(1, d)) * 57.3 * 60 - turning0) * 0.05; } felt = p; const t = now() / 1000, y = heading(p); bearing.feel(t, y); trust.feel(t, y); };
  const spun = (q, by) => (by ? q.premultiply(vec.Q.setFromAxisAngle(vec.O.set(0, 1, 0), by)) : q);
  // While the tracking is lost the gyroscope still knows which way you look, so she stays where she is as you turn. You're taken
  // to stand still, or, with her at your side, to walk on as your steps say. Once it's back, she's where she was to you, unless it agrees well enough with that to be right by itself.
  let turning0 = 99; // degrees a second, lately
  let leanAt = 0, blindAt = 0, wentBlind = 0, headAt = 0; // wentBlind: seconds on your steps alone, for the log
  function blind(t, state, r) {
    if (state === 'lost') { if (t - trust.since > 0.8) { lostFor = t - trust.since; lostAt = t; } spun(eye.q.set(felt.x, felt.y, felt.z, felt.w), trust.yaw + bearing.off - heading(felt)); eye.y = floor + high; const dt = Math.min(0.1, Math.max(0, t - blindAt)); blindAt = t; if (pace) { const yaw = heading(eye.q); if (head) bearing.lean(yaw, dt); const b = bearing.blind(t, dt, { x: eye.x, z: eye.z, yaw }, pace.way, size); eye.x = b.x; eye.z = b.z; if (dt > 0) wentBlind += dt; } steady.reset(); ruler.reset(); return; }
    hide.forget(); const yaw = heading(r), here = heading(eye.q), c = Math.cos(bearing.off), s = Math.sin(bearing.off), was = bearing.last, x = was ? eye.x + (raw.x - was.x) * c + (raw.z - was.z) * s : raw.x, z = was ? eye.z + (raw.z - was.z) * c - (raw.x - was.x) * s : raw.z;
    const near = !pace && Math.abs(Math.atan2(Math.sin(yaw + bearing.off - here), Math.cos(yaw + bearing.off - here))) < 0.35 && Math.hypot(x - eye.x, z - eye.z) < 1.5 * size;
    bearing.adopt(t, raw, yaw, near ? { x, z, yaw: yaw + bearing.off } : { x: eye.x, z: eye.z, yaw: here }); if (Math.abs(raw.y - floor - high) > 0.25 * size) { floor = toFloor = raw.y - high; ground.reset(); if (level) level = makeLevel(floor, high, size); } steady.reset();
  }
  // While she sits she's locked to her seat (makePin in steady.js): no size, no floor and no place that's measured moves her any more
  let pin = null, pinned = null; // pinned: where you are instead of where the tracking says, if that's so right now
  function seatLock(t, state) {
    if (!pin) { pin = makePin(); toFloor = floor; }
    const good = state === 'good' && tracking === 'NORMAL', b = good && bearing.step(t, raw, heading(raw.q), false), c = her.chair;
    const p = pin.step(t, b && { x: b.x, z: b.z, yaw: heading(raw.q) + b.off, high: raw.y - floor }, heading(felt), { x: c.x * size, z: c.z * size }, size);
    if (!!p !== !!pinned) steady.reset(); pinned = p;
    if (!p) { if (!good) return false; eye.x = b.x; eye.z = b.z; spun(eye.q.copy(raw.q), b.off); return true; }
    const q = good ? raw.q : felt; spun(eye.q.set(q.x, q.y, q.z, q.w), p.yaw - heading(q)); eye.x = p.x; eye.z = p.z; if (p.keep) seatKeep(t); eye.y = floor + p.high; return true;
  }
  function seatKeep(t) { hide.forget(); bearing.adopt(t, raw, heading(raw.q), pinned); floor = toFloor = raw.y - pinned.high; ground.reset(); pinned = null; } // the tracking's place means this one from now on
  function seatFree(t) { if (pinned) seatKeep(t); pin = null; if (level) { level = makeLevel(toFloor, raw.y - toFloor, size); standard.reset(); sane = []; } ruler.reset(); ground.reset(); steady.reset(); }
  function pose(x, y, z, r) {
    if (seat?.q) return; raw.x = x; raw.y = eye.y = y; raw.z = z; if (!her) { eye.x = x; eye.z = z; return; }
    raw.q ||= her.camera.quaternion.clone(); eye.q ||= her.camera.quaternion.clone(); raw.q.set(r.x, r.y, r.z, r.w);
    if (kind === 'phone' && placed && felt) { const t = now() / 1000, state = trust.step(t, tracking === 'NORMAL', heading(r)); if (her.sitting) { if (seatLock(t, state)) return; } else if (pin) seatFree(t); if (state !== 'good') blind(t, state, r); if (state === 'lost') return; }
    const b = kind === 'phone' && tracking === 'NORMAL' ? bearing.step(now() / 1000, raw, heading(r), !!pace, pace?.way, pace?.speed, size) : null;
    if (!b) { eye.x = x; eye.z = z; eye.q.copy(raw.q); return; } eye.x = b.x; eye.z = b.z; eye.q.copy(raw.q); if (b.off) eye.q.premultiply(vec.Q.setFromAxisAngle(vec.O.set(0, 1, 0), b.off));
    if (pace && head) { const t = now() / 1000; bearing.lean(heading(eye.q), Math.min(0.1, Math.max(0, t - leanAt)) * 0.2, false); leanAt = t; }
  }
  function lens(m) { const c = her.camera; c.projectionMatrix.fromArray(m); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  function picture() {
    // Once for every picture of the camera, never by the clock: the clock dropped every third one whenever the two were a hair out
    // of step, and that was much of her shaking. The same place to the last digit means the same picture as before.
    const t = now(), dt = (t - last) / 1000, here = [eye.x, eye.y, eye.z, eye.q?.x, eye.q?.y].join(); if (dt < 0.012 || dt < (seat ? 0.028 : 0.1) && here === drawn) return; last = t; drawn = here; frames++; if (dt > 0.045) behind++;
    if (her && seat) { calm = null; ease(dt); if (seated()) her.frame(Math.min(dt, 0.1)); } else if (her) { if (kind === 'phone' && tracking === 'NORMAL' && trust.calm(t / 1000) && !pin) measured(Math.min(dt, 0.1)); aim(dt); along(); hush(Math.min(dt, 0.1)); ease(dt); if (!placed && (tracking === 'NORMAL' && t - started > 1500 || t - started > 12000)) put(); headed(); if (height > width) cover(Math.min(dt, 0.1)); if (placed) her.frame(Math.min(dt, 0.1)); }
    if (wanted && t >= wanted.next) { const w = wanted; w.next = t + APART; w.best.add(feed, feed.videoWidth || feed.width, feed.videoHeight || feed.height); if (!--w.left) { wanted = null; w.ok(w.best.get()); } }
    onFrame(); spent += ((now() - t) / 1000 - spent) * 0.02; const from = document.timeline?.currentTime; if (from) whole += (Math.min(500, performance.now() - from) / 1000 - whole) * 0.02;
  }
  let wanted = null, drawn = '', frames = 0, behind = 0;
  const easy = makeEase(); let spent = 0, took = 0, whole = 0; // spent: seconds of our own work for each picture. whole: the tracking's work too. took: seconds from one picture to the next. Both lately, for the log
  function ease(dt) { if (dt < 0.25) took += (dt - took) * 0.02; if (placed && easy.step(dt)) her.renderer.setSize(width * easy.fine, height * easy.fine, false); }

  /* ---------- turning only: the camera's picture and the motion sensor ---------- */
  const half = Math.PI / 360;
  function angles(e) { // the phone's angles, as a rotation of a camera that looks out of its back
    if (e.beta === null) return null; const [a, b, g, o] = [e.alpha * half, e.beta * half, -e.gamma * half, -(window.orientation ?? screen.orientation?.angle ?? 0) * half], [cx, cy, cz, sx, sy, sz] = [Math.cos(b), Math.cos(a), Math.cos(g), Math.sin(b), Math.sin(a), Math.sin(g)];
    const m = (p, r) => ({ x: p.w * r.x + p.x * r.w + p.y * r.z - p.z * r.y, y: p.w * r.y - p.x * r.z + p.y * r.w + p.z * r.x, z: p.w * r.z + p.x * r.y - p.y * r.x + p.z * r.w, w: p.w * r.w - p.x * r.x - p.y * r.y - p.z * r.z });
    const e1 = { x: sx * cy * cz + cx * sy * sz, y: cx * sy * cz - sx * cy * sz, z: cx * cy * sz - sx * sy * cz, w: cx * cy * cz + sx * sy * sz };
    return m(m(e1, { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }), { x: 0, y: 0, z: Math.sin(o), w: Math.cos(o) });
  }
  // The other camera, while she's in the passenger seat. Room tracking only works on the back one, and in a car it isn't needed
  let flipping = null;
  function flip(front = !selfie) {
    if (flipping || session || !kind || front === selfie) return flipping || Promise.resolve(selfie);
    const swap = async (to) => { stop(); selfie = to; eye.q = raw.q = null; tracking = ''; drawn = ''; if (to) { kind = 'turning'; await turning(true); } else { kind = 'phone'; await phone(); } };
    return flipping = (async () => { try { await swap(front); } catch (e) { note('room', e); await swap(!front); } started = now(); if (seat) ride(); return selfie; })().finally(() => { flipping = null; });
  }
  async function turning(front = false) {
    const v = document.createElement('video'), stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: front ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    v.playsInline = v.muted = true; v.srcObject = stream; await v.play(); feed = v;
    nap = again = () => {}; let q = { x: 0, y: 0, z: 0, w: 1 }, zero = null;
    const turned = (e) => { if (!front) needle(e); const p = angles(e); if (p) { q = felt = front ? { x: -p.z, y: p.w, z: p.x, w: -p.y } : p; zero = true; } }; // the front camera looks the other way: half a turn around the picture's upright
    const back = () => { if (!document.hidden) v.play().catch(() => {}); }; document.addEventListener('visibilitychange', back);
    window.addEventListener('deviceorientation', turned); window.addEventListener('devicemotion', feel);
    let on = true; const f = 1 / Math.tan((width > height ? 21 : front ? 34 : 31) * Math.PI / 180), a = width / height; // most phones' main camera, cut to this shape: about 62 degrees along its long side, and the front one a little more
    const m = [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, 2 * FAR * NEAR / (NEAR - FAR), 0];
    const loop = () => { if (!on) return; requestAnimationFrame(loop); if (document.hidden) return; tracking = zero ? 'NORMAL' : ''; pose(0, EYE, 0, q); if (her) lens(m); picture(); }; loop();
    stop = () => { on = false; document.removeEventListener('visibilitychange', back); window.removeEventListener('deviceorientation', turned); window.removeEventListener('devicemotion', feel); stream.getTracks().forEach((t) => t.stop()); feed = null; };
  }

  /* ---------- headset: WebXR ---------- */
  async function headset() {
    if (!her) throw new Error('She is still loading');
    const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }), r = her.renderer, xr = r.xr;
    xr.enabled = true; xr.setReferenceSpaceType('local-floor'); her.camera.near = NEAR; her.camera.far = FAR; await xr.setSession(s); session = s; kind = 'headset'; placed = false; started = now();
    // pointing at the floor and pinching (or the trigger) sends her there; at her, it starts or stops talking
    const hands = [0, 1].map((i) => { const c = xr.getController(i); her.rig.add(c); const f = () => { if (!placed) return; c.updateWorldMatrix(true, false); const o = vec.O.setFromMatrixPosition(c.matrixWorld), d = vec.D.set(0, 0, -1).transformDirection(c.matrixWorld); o.x += her.spot.x; o.z += her.spot.z; tap(hit(o, d)); }; c.addEventListener('selectstart', f); return [c, f]; });
    let then = now(), here = 0;
    r.setAnimationLoop((t, frame) => {
      const dt = Math.min((now() - then) / 1000, 0.1); then = now();
      const p = frame?.getViewerPose(xr.getReferenceSpace())?.transform; if (p) vec.H.copy(p.position);
      if (!placed && ++here > 20) { if (p) { her.camera.position.copy(p.position); her.camera.quaternion.copy(p.orientation); put(1.7); } } // a moment for the headset to find its place
      if (placed) her.frame(dt); else r.clear();
    });
    s.addEventListener('end', () => { r.setAnimationLoop(null); xr.enabled = false; for (const [c, f] of hands) { c.removeEventListener('selectstart', f); her.rig.remove(c); } session = null; kind = ''; placed = false; r.setPixelRatio(1); r.setSize(width, height, false); onState(); });
    onState();
  }
  let tap = () => {};

  // call this straight from a tap: phones only give the motion sensor and headsets only open the room then
  async function begin(how) {
    if (kind) return kind; started = now(); hold(how);
    if (headsetHere) { await headset(); return kind; }
    const ask = [window.DeviceMotionEvent, window.DeviceOrientationEvent].filter((e) => e?.requestPermission).map((e) => e.requestPermission());
    if ((await Promise.all(ask)).some((a) => a !== 'granted')) throw Object.assign(new Error('motion'), { name: 'MotionDenied' });
    try { kind = 'phone'; await phone(); } catch (e) {
      stop(); kind = ''; if (e.name === 'NotAllowedError') throw e; note('room', e); kind = 'turning'; placed = false;
      try { await turning(); } catch (x) { kind = ''; throw x; }
    }
    started = now(); whereabouts(); onState(); return kind;
  }
  let headsetHere = false; // known before the tap, because a phone's permission question has to come straight from it
  const hasHeadset = navigator.xr?.isSessionSupported ? navigator.xr.isSessionSupported('immersive-ar').catch(() => false) : Promise.resolve(false); hasHeadset.then((y) => { headsetHere = y; });

  // Upright or sideways, before the camera is on
  function shape(w, h) { if (kind || w === width) return; width = w; height = h; steady = makeSteady(w, h); [TW, TH] = w > h ? [32, 18] : [18, 32]; tiny.width = TW; tiny.height = TH; if (her) her.renderer.setSize(w * easy.fine, h * easy.fine, false); }
  // The phone is on your head and you look ahead: from here on that's where you are, and she comes to walk a step ahead of you. eyes: metres from the ground to the phone
  function strapped(eyes) { if (eyes) held.head = eyes; restart('head'); byHand = true; }
  function headed() { if (!head || !placed || level) return; lock(true); level = makeLevel(floor = toFloor = raw.y - held.head * size, held.head * size, size); high = held.head * size; beside(true); }
  function holding() { // how the phone is held just now, for knowing when it sits on your head: degrees up or down, degrees tilted to a side, and how fast it turns
    if (!felt) return null; const q = felt, up = Math.asin(Math.max(-1, Math.min(1, -2 * (q.y * q.z - q.w * q.x)))) * 57.3, tilt = Math.atan2(2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z)) * 57.3; return { up, tilt, turning: turning0 };
  }
  function restart(how) { if (her) her.fixed = false; hide.forget(); head = how === 'head'; wentBlind = 0; if (seat) { seat = null; her?.ride?.(null); } beside(false); byHand = locked = false; level = standard = slid = null; sane = []; toSize = 0; ruler.reset(); steady.reset(); ground.reset(); bearing.reset(); trust.reset(); sense.reset(); dusk.reset(); was = plain = seenNow = null; dimmed = 1; lostAt = -1e9; pin = pinned = null; floor = toFloor = base = sized = 0; map = null; hold(how); placed = false; tracking = ''; started = now(); again(); if (selfie && how !== 'ride') flip(false); }

  return {
    body, front, squatNow(on) { if (on) beside(false); her?.squat?.(on); }, aloft(on) { if (her) her.aloft = on; }, view, wear, begin, load, touch, go, near, light, where, steps, hasHeadset,
    get jogs() { return jogs; }, set jogs(on) { jogs = !!on; }, // while it's on she jogs wherever she's sent
    get brisk() { return brisk; }, set brisk(k) { brisk = k; if (her) her.brisk = k; try { localStorage[BRISK] = k; } catch (_) {} }, // how fast she walks where she's sent: 1 is her usual walk
    get beside() { return !!pace; }, set beside(on) { beside(on); }, 
    get fixed() { return !!her?.fixed; }, set fixed(on) { if (her && (!on || placed && !seat)) her.fixed = on; }, turn(a) { her?.turn(a); }, // she keeps facing one way, to be filmed from behind
    sitAt, sitDown, nudge, get chair() { return her?.chair || null; }, get sitting() { return !!her?.sitting; }, get seating() { return !!her?.seating; }, getUp() { her?.standUp(); },
    ride, seatAt, buckle, flip, get selfie() { return selfie; }, get seat() { return seat; }, get canRide() { return !!her?.ride; },
    get canSquat() { return !!her?.squat; }, get squatting() { return !!her?.squatting; }, squat(on) { if (on) beside(false); return !!her?.squat?.(on); }, // half down, to look closely at the floor in front of her
    faster() { easy.again(); }, hide, taken() { shown = now() + 5000; hide.shut(); }, // taken: a take has just ended, and reading it needs the memory
    get feed() { return feed; }, get kind() { return kind; }, get placed() { return placed; }, get steady() { return tracking === 'NORMAL'; }, get size() { return size; },
    lock, get locked() { return locked; }, get byHand() { return byHand; },
    fit(s) { // her size in the picture; her feet stay where they are
      if (locked) return; byHand = true; resize(s); keep(); // from here on it's your word against the ruler's, and yours counts
    },
    takeSize, get frames() { return frames; }, rest(on) { if (kind !== 'phone' || resting === on) return; resting = on; nap(); }, // on: the camera and the tracking stop, as if you had switched apps
    grow(k) { if (!placed || seat || kind === 'headset') return false; const was = locked; locked = false; byHand = true; resize(size * k); keep(); if (was) lock(true); return true; }, // told to be bigger or smaller: a step, and it stays locked if it was
    get lost() { return trust.lost && !(pin && !pin.up) && now() / 1000 - trust.since > 1.2; }, get wasLost() { return now() / 1000 - lostAt < 60 ? Math.round(lostFor) : 0; }, // lost: right now. wasLost: for how many seconds, within the last minute
    get calm() { return kind === 'headset' ? null : calm; }, get log() { return kind && { ...log, m: undefined, posture, locked, slips, fixes, ref: standard?.ref && +standard.ref.toFixed(2), now: +((base || EYE) / size).toFixed(2), floor: +(floor / size).toFixed(2), high: +((eye.y - floor) / size).toFixed(2), points: map?.length || 0, seat: seat && { side: seat.side, u: +seat.u.toFixed(2), v: +seat.v.toFixed(2), d: +seat.d.toFixed(2), turn: Math.round(seat.turn), locked: seat.hold?.log || null, selfie }, beside: !!pace, head, steps: legs.log, blind: Math.round(wentBlind), feel: her?.felt, light: seenNow && { ...sense.log, outs: dusk.outs, ons: dusk.ons, side: +seenNow.side.toFixed(2), sun: +seenNow.sun.toFixed(2), sure: seenNow.sure, from: seenNow.from.map((x) => +x.toFixed(2)) }, lost: { now: trust.lost, last: +lostFor.toFixed(1) }, chair: her?.chair && { height: +her.chair.height.toFixed(2), on: her.sitting, held: pin?.times, up: pin?.up }, brisk: her?.brisk, hide: hide.log, frames, behind, byHand, fine: easy.fine, all: Math.round(whole * 1000), fps: took ? Math.round(1 / took) : 0, ms: Math.round(spent * 1000) }; },
    restart, shape, strapped, holding, get wide() { return width > height; }, get head() { return head; }, side(s) { if (!pace) return false; pace.side(s, her.spot); return true; }, // s: 1 your right, -1 your left, 0 the other one
    on(o) { if (o.frame) onFrame = o.frame; if (o.state) onState = o.state; if (o.tap) tap = o.tap; },
    // what the camera sees without her, for when they ask her to look at something
    photo: () => (!feed || session ? Promise.resolve(null) : new Promise((ok) => { const w = wanted = { ok, best: bestShot(), left: SHOTS, next: 0 }; setTimeout(() => { if (wanted === w) wanted = null; if (w.left) ok(w.best.get()); }, 1500); })),
  };
}
