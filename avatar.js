// Reina's 3D body: loads a VRM with three-vrm and drives idle motion, blinking,
// mood expressions and lip sync. The drawn SVG portrait stays as a fallback.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, VRMExpression, VRMExpressionMorphTargetBind, VRMSpringBoneCollider, VRMSpringBoneColliderShapeCapsule } from '@pixiv/three-vrm';
import { SHAPES } from './lipsync.js?v=20261231212717';
import { makeHabits } from './habits.js?v=20261231212717';
import { makeHands, makeTalk } from './hands.js?v=20261231212717';
import { makeCreases } from './creases.js?v=20261231212717';
import { makeMouth, EXTRA } from './mouth.js?v=20261231212717';
import { makeLayers } from './layers.js?v=20261231212717';
import { makeRoomLight } from './roomlight.js?v=20261231212717';
import { makeHair } from './hair.js?v=20261231212717';
import { makeTie } from './tie.js?v=20261231212717';
import { makeStance, STAND } from './stance.js?v=20261231212717';
import { makeSit, makeSquat, makeRide, makeBelt, SEAT, SQUAT, RIDE } from './sit.js?v=20261231212717';
import { makeGait, JOG } from './gait.js?v=20261231212717';
import { makeEyes } from './eyes.js?v=20261231212717';
import { makeReactions } from './reactions.js?v=20261231212717';
import { makeFeel } from './feel.js?v=20261231212717';
import { makeUmbrella } from './umbrella.js?v=20261231212717';
import { makeHat } from './hat.js?v=20261231212717';
import { makeShower } from './shower.js?v=20261231212717';
import { makeGlasses, glassesOn } from './glasses.js?v=20261231212717';
import { PLAIN_LIGHT } from './rooms.js?v=20261231212717';

// mood tag -> VRM expression weights (VRM 1.0 presets; custom ones used if the model has them)
const MOOD = {
  neutral:   { angry: 0.78, relaxed: 0.05 }, // her resting face (the user's pick): level half-lidded eyes, slightly stern, mouth closed
  smug:      { relaxed: 0.7, happy: 0.35, smug: 1 },
  annoyed:   { angry: 0.75, relaxed: 0.05 },
  flustered: { surprised: 0.55, happy: 0.45, blush: 1 },
  happy:     { happy: 1 },
  thinking:  { relaxed: 0.35, surprised: 0.1, gum: 1 },
};
// the face shape behind each mood, so its mouth part can step aside while she talks
const MOOD_FACE = { happy: 'Joy', angry: 'Angry', sad: 'Sorrow', relaxed: 'Fun', surprised: 'Surprised' };
// single face shapes the reactions use
const PARTS = { eyesWide: 'EYE_Spread', eyesShock: 'EYE_Surprised', eyesSharp: 'EYE_Angry', browStern: 'BRW_Angry', mouthSmile: 'MTH_Fun', mouthPout: 'MTH_Angry', mouthSmall: 'MTH_Small' };
const MOOD_KEYS = ['happy', 'angry', 'sad', 'relaxed', 'surprised', 'smug', 'blush', 'gum'];

export function startAvatar({ canvas, url, data, onProgress, onReady, onFail, onSpin, onFrame, view, manual }) { // view: how the glasses show her (hud.js). manual: whoever made her calls step() and draw() (lens/model.js)
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { onFail?.(e); return null; }
  const maxRatio = Math.min(window.devicePixelRatio || 1, 2);
  let ratio = maxRatio;
  renderer.setPixelRatio(ratio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const space = view?.space || null; // she stands in a real room (space.js), which says where the camera is and draws each picture
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  // warm key from the side, soft sky/ground fill, cool back rim (shading values live in the model file)
  // each background brings its own light (rooms.js); a change eases in over about half a second
  const lamps = { key: new THREE.DirectionalLight(), rim: new THREE.DirectionalLight(), fill: new THREE.DirectionalLight() }, sky = new THREE.HemisphereLight();
  scene.add(...Object.values(lamps), sky);
  let lit = PLAIN_LIGHT, litFor = 0;
  const hue = new THREE.Color(), spot = new THREE.Vector3();
  const roomLight = makeRoomLight(THREE);
  let sun = null; const cast = { from: new THREE.Vector3(0.05, 1, 0.07).normalize(), dark: 0.3, soft: 1 }; // her shadow in a real room: where its light comes from, how dark, how soft (sense.js)
  function shine(l, k) {
    roomLight.shine(l.fall, k);
    for (const n in lamps) { const [c, power, at] = l[n], o = lamps[n]; o.color.lerp(hue.set(c), k); o.intensity += (power - o.intensity) * k; o.position.lerp(spot.set(...at), k); }
    const [up, down, power] = l.hemi; sky.color.lerp(hue.set(up), k); sky.groundColor.lerp(hue.set(down), k); sky.intensity += (power - sky.intensity) * k;
    if (sun && l.cast) { const c = l.cast; cast.from.lerp(spot.set(...c.from), k).normalize(); cast.dark += (c.dark - cast.dark) * k; cast.soft += (c.soft - cast.soft) * k; }
  }
  shine(lit, 1);

  let umbrella = null, holds = 0, brolly = null, shower = null, pours = 0, hat = null; // her umbrella (umbrella.js), and how far that arm is up
  let intensity = 1, hasTie = false;
  let vrm = null, hair = null, tie = null, specs = null, specsT = 0, mood = 'neutral', head = null, frameY = 1.35;
  // spin her by dragging (finger or mouse); a tap still goes through as a tap
  // drag up or down to tilt the view about 15 degrees (see the top of her head, or under her chin); it springs back after you let go
  const TILT = THREE.MathUtils.degToRad(15);
  let camTilt = 0, tiltVel = 0, tiltHeld = 0, dragY = 0, tiltFrom = 0, tiltY = 0;
  let yaw = 0, yawVel = 0, dragging = false, dragX = 0, moved = 0, lastMove = 0, gestTurn = 0, spun = false, justDragged = false, lastT = 0;
  // two fingers pinch to zoom (about 20% in or out) and never spin her, until every finger is up
  const touches = new Map(); let pinch = false, pinchD = 0, pinchZ = 1, zoom = 1;
  const span = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const setZoom = (z) => { zoom = Math.max(0.8, Math.min(1.2, z)); place(); };
  canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size >= 2 && vrm) { pinch = true; dragging = false; yawVel = 0; gestTurn = 0; spun = true; moved = 99; pinchD = span(); pinchZ = zoom; justDragged = true; return; } }, true);
  canvas.addEventListener('pointermove', (e) => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { e.preventDefault(); e.stopImmediatePropagation(); if (touches.size >= 2) setZoom(pinchZ * pinchD / span()); } }, true);
  const lift = (e) => { touches.delete(e.pointerId);
    if (pinch) { e.stopImmediatePropagation(); if (touches.size >= 2) { pinchD = span(); pinchZ = zoom; } else if (!touches.size) { pinch = false; dragging = false; setTimeout(() => { justDragged = false; }, 400); } } };
  canvas.addEventListener('pointerup', lift, true); canvas.addEventListener('pointercancel', lift, true);
  // trackpad pinch on a computer arrives as ctrl + wheel
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey || !vrm) return; e.preventDefault(); setZoom(zoom * Math.exp(e.deltaY * 0.01)); }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => { if (!vrm || pinch) return; dragging = true; dragX = e.clientX; dragY = tiltY = e.clientY; tiltFrom = camTilt; tiltVel = 0; moved = 0; gestTurn = 0; spun = false; yawVel = 0; lastT = performance.now(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || pinch) return;
    const dx = e.clientX - dragX, dy = e.clientY - dragY; dragX = e.clientX; dragY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 8) return;
    e.preventDefault();
    // finger up = look down on her from above; past 15 degrees it resists instead of stopping dead
    const raw = tiltFrom + (e.clientY - tiltY) * -0.0035, lim = TILT;
    camTilt = Math.abs(raw) <= lim ? raw : Math.sign(raw) * (lim + (1 - Math.exp(-(Math.abs(raw) - lim) / lim)) * lim * 0.25);
    place();
    const d = dx * 0.012, now = performance.now();
    yaw += d; gestTurn += Math.abs(d); yawVel = d / Math.max(8, now - lastT) * 16; lastT = now; lastMove = now;
  });
  const endDrag = () => { if (!dragging) return; dragging = false; tiltHeld = 0; if (moved >= 8) { justDragged = true; setTimeout(() => { justDragged = false; }, 400); } };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('click', (e) => { if (justDragged) { e.stopImmediatePropagation(); e.preventDefault(); justDragged = false; } }, true);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const weights = {};
  const clock = new THREE.Timer ? new THREE.Timer() : new THREE.Clock();
  let t = 0;

  function fit() {
    if (space) return; // the room sets the size and the camera
    if (view) clipZ = view.zoom;
    const r = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // frame head and shoulders: about 0.62 m tall and 0.56 m wide, whichever needs more room
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const need = CLIP || view ? 0.65 * clipZ : Math.max(0.62, 0.56 / camera.aspect); // recording view: just above her head to the waist
    baseDist = need / (2 * half);
    camera.updateProjectionMatrix();
    place();
  }
  let baseDist = 1;
  let brisk = 1; const hurry = () => (trip.steer ? trip.rate || 1 : trip.now?.gait?.run ? 1 : brisk); // brisk: how fast she walks, times walk.js's own pace (1 m a second). A jog keeps its own, and beside you she keeps yours
  const STRIDE = ['spine', 'chest', 'upperChest', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm'], joint = makeGait(THREE), turned = new THREE.Quaternion(), carry = new THREE.Euler(), OUT = 0.27, BACK = 0.1, BY = { wide: 0.22, deep: 0.2 }, wrist = new THREE.Vector3();
  let walker = null, jogger = null, trip = null, after = null, sit = null, seat = null, hung = 1, tripT = 0, turnWait = 0, aimYaw = 0, aimPitch = 0, legsGo = 0, fixed = false; // fixed: she keeps facing the way she faces, whoever talks and wherever you go
  const CLIP = /[?&]clip=1\b/.test(location.search); let clipZ = view ? view.zoom : 1; // recording view zoom: 1 = head to the second blazer button; bigger shows more of her, the top stays just above her head
  function place() { if (space) return; const cy = CLIP || view ? frameY + 0.235 - 0.325 * clipZ : frameY - 0.06, d = baseDist * zoom; camera.position.set(0, cy + Math.sin(camTilt) * d, Math.cos(camTilt) * d); camera.lookAt(0, cy, 0); }
  const finish = view?.finish?.(THREE, renderer);
  if (view) view.refit = fit; // hud.js changed how much of her shows
  const ro = new ResizeObserver(fit);
  ro.observe(canvas.parentElement);

  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const onLoad = (gltf) => {
    vrm = gltf.userData.vrm;
    if (!vrm) { onFail?.(new Error('not a VRM file')); return; }
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene);
    if (vrm.meta?.metaVersion === '0') VRMUtils.rotateVRM0(vrm);
    vrm.scene.traverse((o) => { o.frustumCulled = false; });
    scene.add(vrm.scene);
    hasTie = (vrm.materials || []).some((m) => /_Tie_/.test(m.name));
    const hb = vrm.humanoid.getNormalizedBoneNode('head');
    vrm.scene.updateMatrixWorld(true);
    if (hb) { const p = new THREE.Vector3(); hb.getWorldPosition(p); frameY = p.y; head = hb; }
    try { makeMouth(THREE, vrm); } catch (_) {} // without it she talks with the model's own shapes
    addFaceParts();
    padChest();
    hair = makeHair(vrm, !!space); tie = makeTie(vrm, { light: lamps.key });
    specs = makeGlasses(THREE, vrm); specs.show(glassesOn());
    if (!manual) try { umbrella = makeUmbrella(THREE, vrm); } catch (e) { console.warn('umbrella', e); }
    if (space) try { hat = makeHat(THREE, vrm); } catch (e) { console.warn('hat', e); } // for New Year's Eve, on the Camera page only
    for (const make of [makeCreases, makeLayers]) try { make(THREE, vrm); } catch (_) {} // drawing touches only: she is fine without them
    try { roomLight.wear(vrm, frameY); } catch (_) {} // after the others, so it lights their work too
    restPose(); stance = makeStance(THREE, bone, Math.random, manual ? -1 : 1);
    if (vrm.lookAt) vrm.lookAt.target = null; // her eyes are steered in moveEyes()
    if (space) enterSpace();
    fit();
    onReady?.(vrm);
  };
  if (data) loader.parse(data, '', onLoad, (e) => onFail?.(e));
  else loader.load(url, onLoad, (e) => { if (e.total) onProgress?.(Math.round(e.loaded / e.total * 100)); }, (e) => onFail?.(e));

  function bone(n) { return vrm?.humanoid.getNormalizedBoneNode(n); }
  function restPose() {
    // arms down from the T-pose, slightly bent
    const lu = bone('leftUpperArm'), ru = bone('rightUpperArm'), ll = bone('leftLowerArm'), rl = bone('rightLowerArm');
    if (lu) lu.rotation.z = -1.22; if (ru) ru.rotation.z = 1.22;
    if (ll) ll.rotation.z = -0.15; if (rl) rl.rotation.z = 0.15;
  }
  function setExpr(name, v) {
    const em = vrm?.expressionManager;
    if (em && em.getExpression(name)) em.setValue(name, v);
  }

  // Two extra face controls made from shapes already in the model: a brow raise, and "take this mood's mouth away".
  function addFaceParts() {
    const em = vrm.expressionManager; if (!em) return;
    const parts = [];
    vrm.scene.traverse((o) => {
      if (!o.isMesh || !o.morphTargetInfluences) return;
      const names = o.geometry.userData?.targetNames || Object.keys(o.morphTargetDictionary || {});
      parts.push([o, (n) => o.morphTargetDictionary?.[n] ?? names.indexOf(n)]);
    });
    const make = (name, shape, weight) => {
      const e = new VRMExpression(name); let n = 0;
      for (const [mesh, find] of parts) { const index = find(shape); if (index >= 0) { e.addBind(new VRMExpressionMorphTargetBind({ primitives: [mesh], index, weight })); n++; } }
      if (n) { vrm.scene.add(e); em.registerExpression(e); }
    };
    make('browRaise', 'Fcl_BRW_Surprised', 1);
    for (const [k, f] of Object.entries(PARTS)) make(k, 'Fcl_' + f, 1);
    for (const [k, f] of Object.entries(EXTRA)) make(k, f, 1);
    for (const [k, f] of Object.entries(MOOD_FACE)) make(k + 'MouthOff', 'Fcl_MTH_' + f, -1);
    for (const k of ['happy', 'relaxed']) make(k + 'EyesOff', 'Fcl_EYE_' + MOOD_FACE[k], -1);
  }

  // The model's own hair physics knows only a narrow chest, so the two long front locks sank into her blazer whenever her
  // head moved. This gives those locks the real shape of the blazer to rest on.
  function padChest() {
    const mgr = vrm.springBoneManager, chest = vrm.humanoid.getRawBoneNode('upperChest'); if (!mgr || !chest) return;
    vrm.scene.updateMatrixWorld(true);
    // heights are measured from the chest bone, so a taller or shorter export still fits
    const base = chest.getWorldPosition(new THREE.Vector3()).y, at = (x, y, z) => chest.worldToLocal(new THREE.Vector3(x, base + y, z)), colliders = [];
    for (const s of [-1, 1]) for (const [a, b, radius] of [[[0.092, 0.008, 0.03], [0.092, -0.207, 0.03], 0.07], [[0.088, 0.013, 0.03], [0.088, 0.103, -0.035], 0.066], [[0.04, 0.008, 0.045], [0.04, -0.207, 0.045], 0.07], [[0.045, 0.013, 0.042], [0.045, 0.103, -0.02], 0.066]]) {
      const c = new VRMSpringBoneCollider(new VRMSpringBoneColliderShapeCapsule({ offset: at(s * a[0], a[1], a[2]), tail: at(s * b[0], b[1], b[2]), radius }));
      chest.add(c); colliders.push(c);
    }
    // and one for her tie and shirt front, which only fills out when a turned head lets a lock fall across them (hair.js)
    const tieC = new VRMSpringBoneCollider(new VRMSpringBoneColliderShapeCapsule({ offset: at(0, -0.02, 0.05), tail: at(0, -0.26, 0.05), radius: 0.001 })); tieC.name = 'Reina_TieFront'; chest.add(tieC); colliders.push(tieC);
    const v = new THREE.Vector3(), group = { colliders, name: 'blazer' }, front = new Set();
    for (const j of mgr.joints) if (/hair/i.test(j.bone.name) && j.bone.getWorldPosition(v).z > 0.02 && v.y < frameY - 0.02) front.add(j);
    // the joint above each of those carries the lock over her collarbone, which sinks into it when her head drops
    for (const j of mgr.joints) if ([...front].some((f) => f.bone === j.child)) front.add(j);
    // a raised forearm passes in front of them instead of pushing through
    const arm = (g) => g.colliders.some((c) => /LowerArm|Hand/.test(c.parent?.name || ''));
    for (const j of front) { j.colliderGroups = [...j.colliderGroups.filter((g) => !arm(g)), group]; j.settings.hitRadius = Math.max(j.settings.hitRadius, 0.012); }
  }

  /* ---------- movement ----------
     Everything below is small and layered, so it never visibly repeats and never looks nervous.
     Angles are in radians; +x on the head is down, +y is toward the right of the screen. */
  const DEG = Math.PI / 180, rand = (a, b) => a + Math.random() * (b - a);
  const ease = (from, to, tau, dt) => from + (to - from) * (1 - Math.exp(-dt / tau));
  // smooth wandering between about -1 and 1: three waves whose periods never line up
  const phase = Array.from({ length: 48 }, () => Math.random() * 6.283);
  const drift = (n, speed) => (Math.sin(t * speed + phase[n * 3]) + 0.7 * Math.sin(t * speed * 1.618 + phase[n * 3 + 1]) + 0.5 * Math.sin(t * speed * 2.414 + phase[n * 3 + 2])) / 2.2;
  const bump = (x) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI) ** 2);

  let scene_ = { phase: 'idle', live: false, you: false, youMs: 0, quietMs: 0 }, voice = null;
  let stance = null;
  let breath = 0, breathLen = 4.2, deep = 0, wasTalking = false;
  let lean = 0, leanGoal = 0, nextLean = 5, attend = 0;
  let pitch = 0, turn = 0, tilt = 0, asking = 0, brow = 0;
  let nodT = 9, nodSize = 0, lastNod = 9, nodded = false;
  let beatT = 9, beatSize = 0, beatTilt = 0, sinceBeat = 9, fast = 0, slow = 0, wasEnded = false;
  let eyeX = 0, eyeY = 0, eyeGoalX = 0, eyeGoalY = 0;
  let blinkT = -1, nextBlink = 2, sinceBlink = 9, again = false, lid = 0, closed = 0, moodSeen = 'neutral', joyEyes = 1, beam = 0, nextBeam = 2;

  // Which hand goes to her face (+1 right, -1 left). When she sits sideways and looks at you over her shoulder, the hand on that
  // side would have to fold up against its own shoulder, so the other one goes.
  function faceHand(side) {
    const chest = bone('upperChest') || bone('chest'), head = bone('head'); if (!chest || !head) return side;
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(head.getWorldQuaternion(new THREE.Quaternion())));
    const turned = Math.atan2(f.x, f.z) / DEG; // + is toward her left
    return Math.abs(turned) < 25 ? side : turned > 0 ? 1 : -1;
  }
  let yawnHand = 0;

  // idle habits: see habits.js. idle is what they ask of her this frame, always all zeros while she talks or listens.
  const eyes = makeEyes(), habits = makeHabits(), hands = makeHands(THREE, bone), talk = makeTalk(), reactions = makeReactions((name, o) => { if (!(scene_.bare && name === 'chin')) talk.play(name, name === 'chin' || name === 'lips' ? { ...o, side: faceHand(o.side) } : o); }) /* a bare elbow creases when bent that far, so in short sleeves she ponders with her eyes and head only */;
  let move = reactions.update(0, {}); // the reaction she is acting out, if any
  let idle = habits.update(0, { free: false }), said = talk.update(0, {}), gone = 0;
  const away = () => { gone = gone || Date.now(); };
  const back = () => { if (gone && Date.now() - gone > 60e3) habits.back(); gone = 0; };
  document.addEventListener('visibilitychange', () => (document.hidden ? away() : back()));
  window.addEventListener('blur', away); window.addEventListener('focus', back);
  document.addEventListener('keydown', () => habits.here(), { passive: true });
  function pointed(e) {
    if (e.type === 'pointerdown') habits.here();
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    const x = (e.clientX - r.left - r.width / 2) / r.height * 22, y = (r.top + r.height * 0.32 - e.clientY) / r.height * 18;
    habits.point(Math.max(-9, Math.min(9, x)), Math.max(-9, Math.min(8, y)), e.pointerType !== 'mouse');
  }
  if (!space) document.addEventListener('pointermove', pointed, { passive: true }); if (!space) document.addEventListener('pointerdown', pointed, { passive: true });
  const habitsFree = () => !trip && !sit && !voice && !scene_.you && scene_.phase !== 'thinking' && scene_.phase !== 'speaking';
  function moveIdle(dt) {
    const h = new Date().getHours();
    idle = habits.update(dt, { free: habitsFree(), night: h >= 23 || h < 5, mood: scene_.day || '', noTie: !hasTie, small: scene_.small || holds > 0 });
    move = reactions.update(dt, { on: talks, words: voice?.next || null, thinking: scene_.phase === 'thinking', stop: scene_.you, calm: scene_.calm });
    if (space) moveFeel(dt);
    if (umbrella) lookAtUmbrella();
    while (movesSeen < reactions.log.length) { const e = reactions.log[movesSeen++]; movesAt.push({ name: e[1], take: e[2], at: Date.now() }); if (movesAt.length > 8) movesAt.shift(); } // what she just did, so she can talk about it
  }
  // what the real room does to her: lamps going out, sun in her eyes, a phone in her face (feel.js). It comes on top of everything else
  let felt = null; const feel = space ? makeFeel() : null, faceAt = new THREE.Vector3(), camAt = new THREE.Vector3();
  function moveFeel(dt) {
    const b = vrm.humanoid.getRawBoneNode('head'); b.getWorldPosition(faceAt); const s = Math.sin(yaw), c = Math.cos(yaw), gone = 0.5 * Math.sin((felt?.lean || 0) * DEG); // gone: how far she has leaned away already, which isn't more room
    faceAt.x += s * (gone + 0.06); faceAt.z += c * (gone + 0.06); faceAt.y += 0.07; camAt.copy(space.eyes()).sub(faceAt); const d = camAt.length(), ahead = (camAt.x * s + camAt.z * c) / (d || 1);
    const ride = sit?.now.ride, w = space.feels?.(yaw + aimYaw) || { sun: 0, outs: 0, ons: 0 };
    felt = feel.update(dt, { ...w, sun: ride ? 0 : w.sun, d: ride || trip || ahead < 0.35 ? null : d, side: camAt.x * c - camAt.z * s > 0 ? -1 : 1, busy: move.on, calm: scene_.calm, sit: !!sit, say: () => window.reinaDark?.() });
    const m = move = { ...move }; for (const k of ['cover', 'wide', 'up', 'stern', 'shut', 'small']) m[k] = Math.max(m[k], felt[k]); for (const k of ['pitch', 'turn', 'tilt']) m[k] += felt[k]; m.gaze = felt.gaze || m.gaze; if (felt.gaze || felt.lean > 1) m.on = true;
  }
  let movesSeen = 0; const movesAt = [];

  function doBlink() { if (blinkT < 0 && sinceBlink > 0.5 && move.wide < 0.3 && beam <= 0) { blinkT = 0; sinceBlink = 0; } }

  // Moods are for talking. While she waits she wears her resting face, whatever the last reply's mood was.
  let shown = 'neutral', talks = false, moodAge = 99, hush = 99, sinceTalk = 99;
  function pickMood(dt) {
    moodAge += dt;
    hush = voice && voice.level > 0.006 ? 0 : hush + dt;
    talks = !!voice && hush < 2.5; // a voice that stalled isn't talking
    sinceTalk = talks ? 0 : sinceTalk + dt;
    if (talks) shown = mood === 'thinking' ? 'neutral' : mood;
    else if (mood === 'thinking') shown = scene_.phase === 'thinking' ? 'thinking' : 'neutral';
    else if (sinceTalk < 0.5) { /* the last word just ended: hold for a beat */ }
    else shown = moodAge < 2.5 && sinceTalk > moodAge ? mood : 'neutral'; // a reply that has only just arrived, or is text only
  }

  function moveBody(dt) {
    const talking = talks, thinking = shown === 'thinking', listening = scene_.you;
    // breathing: each breath a little different, and a deeper one as she starts to speak
    breath += dt / breathLen / (idle.slow || 1);
    if (breath >= 1) { breath -= 1; breathLen = rand(3.6, 5); }
    if (talking && !wasTalking) deep = 1;
    wasTalking = talking; deep = ease(deep, 0, 0.7, dt);
    const inhale = (0.5 - 0.5 * Math.cos(breath * 6.283)) + deep * 0.6 + idle.sigh;

    // shifting her weight now and then
    nextLean -= dt;
    if (nextLean <= 0) { nextLean = rand(8, 15); leanGoal = rand(-0.6, 0.6) * DEG; } // small: how she stands comes from stance.js
    lean = ease(lean, leanGoal + idle.lean * DEG, idle.lean ? 0.35 : 1.1, dt);
    attend = ease(attend, listening ? 1 : 0, 0.5, dt); // leaning in while you talk

    const k = stance.update(dt, habitsFree() && !idle.arm && !idle.body && !idle.up && !scene_.small, idle.body * 0.5, trip && { at: (ahead) => trip.at(tripT + ahead * hurry()) }, sit?.now), go = legsGo, still = 1 - Math.max(go, sit ? (sit.now.calm ?? sit.now.back) * 0.9 : 0), bodyTilt = still * k * (STAND.hip + STAND.spine + STAND.chest) * DEG, bodyTurn = still * (k * (STAND.turn + STAND.twist) + STAND.face) * DEG;
    const sp = bone('spine'), ch = bone('chest'), uc = bone('upperChest'), nk = bone('neck');
    if (sp) sp.rotation.set(attend * 1.6 * DEG + drift(0, 0.31) * 0.5 * DEG, drift(1, 0.23) * 0.9 * DEG + (still * k * STAND.twist + idle.body * 0.3) * DEG + aimYaw * 0.08, lean + still * k * STAND.spine * DEG);
    if (ch) ch.rotation.set((-inhale * 1.5 - move.back - idle.arch) * DEG, idle.body * 0.2 * DEG + aimYaw * 0.1, -lean * 0.45 + (move.lean + still * k * STAND.chest) * DEG);
    if (uc) uc.rotation.set(-inhale * 0.7 * DEG, 0, 0);
    // shoulders lift with the breath; arms are never quite still
    const ls = bone('leftShoulder'), rs = bone('rightShoulder'), up = (inhale * 1.9 + idle.shrug * 34 + idle.lift + said.lift + move.lift) * DEG;
    if (ls) ls.rotation.set(0, 0, up); if (rs) rs.rotation.set(0, 0, -up);
    const lu = bone('leftUpperArm'), ru = bone('rightUpperArm'), ll = bone('leftLowerArm'), rl = bone('rightLowerArm');
    // Arms hang straight down from a tilted chest. The one on her resting side bends more and lies further forward.
    const lf = 0.5 - 0.5 * k, rf = 0.5 + 0.5 * k; // 1 on the side her weight is off
    if (lu) lu.rotation.set(drift(3, 0.21) * 1.2 * DEG, (3 - lf * 5) * DEG, -1.22 - up * 0.6 - bodyTilt + drift(2, 0.29) * 0.9 * DEG);
    if (ru) ru.rotation.set(drift(5, 0.24) * 1.2 * DEG, -(3 - rf * 5) * DEG, 1.22 + up * 0.6 - bodyTilt + drift(4, 0.27) * 0.9 * DEG);
    if (ll) ll.rotation.set(0, -(4 + lf * 10) * DEG, -0.15 + drift(6, 0.19) * 1.5 * DEG); if (rl) rl.rotation.set(0, (4 + rf * 10) * DEG, 0.15 + drift(7, 0.22) * 1.5 * DEG);

    if (go) for (const n of STRIDE) { // her back, shoulders and arms go along with her steps, as a real walker's do (gait.js)
      const b = bone(n), w = trip?.now; if (!b || !w) continue;
      if (/Arm|Shoulder/.test(n)) b.quaternion.slerp(joint(w.gait, n, w.cycle, turned, false, w.big * (w.gait.swing || 1.4)), w.arms), /UpperArm/.test(n) && b.quaternion.premultiply(turned.setFromEuler(carry.set((1 - (w.gait.run || 0)) * BACK * w.arms, (n[0] === 'l' ? 1 : -1) * (w.gait.open || 0) * w.arms, (n[0] === 'l' ? 1 : -1) * (w.gait.out ?? OUT) * w.arms))); // carried a little out and back, or her cuffs brush through her jacket
      else b.quaternion.multiply(joint(w.gait, n, w.cycle, turned, true, w.big * go)), n === 'spine' && w.gait.lean && (b.rotation.x += w.gait.lean * DEG * w.big * go);
    }
    if (go && trip?.now.gait.loose) for (const n of ['left', 'right']) { // nothing held up: her shoulders sink, and her hands hang from the wrist and trail behind the swing
      const s = n === 'left' ? 1 : -1, g = trip.now.gait, w = trip.now.arms, d = g.loose * DEG * w, b = bone(n + 'Shoulder'), u = bone(n + 'UpperArm'), h = bone(n + 'Hand'); if (!b || !u || !h) continue;
      b.quaternion.multiply(turned.setFromEuler(carry.set(0, 0, -s * d))); u.quaternion.premultiply(turned.setFromEuler(carry.set(0, 0, s * d)));
      const lag = Math.sin((trip.now.cycle + (s > 0 ? 0 : 0.5) - 0.06) * Math.PI * 2); // how fast this arm swings forward
      if (g.trail) h.quaternion.multiply(turned.setFromEuler(carry.set(0, s * w * trip.now.big * g.trail * DEG * lag, -s * w * 6 * Math.min(1, g.trail / 11) * DEG)));
    }
    if (go && trip?.now.gait.run) for (const n of ['left', 'right']) { // a jog: elbows bent, thumbs up
      const s = n === 'left' ? 1 : -1, w = trip.now.arms * trip.now.gait.run, u = bone(n + 'UpperArm'), l = bone(n + 'LowerArm'), h = bone(n + 'Hand'), body = bone('upperChest') || bone('chest'); if (!u || !l || !h || !body) continue;
      l.quaternion.multiply(turned.setFromEuler(carry.set(-0.5 * w, 0, 0))); h.quaternion.multiply(turned.setFromEuler(carry.set(-0.7 * w, 0, 0)));
      // and each hand passes beside her jacket, not through it: the wall is an oval around her waist
      body.updateWorldMatrix(true, true); const at = body.worldToLocal(h.getWorldPosition(wrist)), z = at.z / BY.deep, wall = Math.abs(z) < 1 ? BY.wide * Math.sqrt(1 - z * z) : 0, short = 0.02 * Math.log(1 + Math.exp((wall - s * at.x) / 0.02));
      u.quaternion.premultiply(turned.setFromEuler(carry.set(0, 0, s * w * Math.min(0.6, short / Math.max(0.2, 0.1 - at.y)))));
    }
    if (felt?.lean) { const a = felt.lean * DEG; if (sp) sp.rotation.x -= a * 0.45; if (ch) ch.rotation.x -= a * 0.3; if (uc) uc.rotation.x -= a * 0.25; } // back, away from a phone in her face
    if (sit) { // her back carries on where her hips lean to, and her arms hang straight down until they reach her lap
      const s = sit.now, bend = (s.chest - s.hips) * DEG / 3; for (const b of [sp, ch, uc]) if (b) { b.rotation.x += bend + (s.tip || 0) * DEG / 3; b.rotation.z += (s.roll || 0) * DEG / 3; }
      for (const b of [lu, ru]) b?.quaternion.premultiply(turned.setFromEuler(carry.set(-s.chest * DEG * (1 - s.behind), 0, 0)));
    }
    if (idle.up || idle.fold || idle.swing) for (const [s, u, l] of [[1, lu, ll], [-1, ru, rl]]) { // both arms up in a stretch
      if (!u || !l) continue;
      u.rotation.z += s * idle.up * 1.8; u.rotation.x -= idle.up * 0.25 + idle.swing * DEG; u.rotation.y -= s * idle.fore * 0.55; l.rotation.z += s * (idle.fold * 1.35 + idle.up * 0.12);
    }

    // nods while listening: at your pauses, never more than one every couple of seconds
    lastNod += dt;
    if (!listening || scene_.quietMs < 60) nodded = false;
    if (listening && !nodded && scene_.quietMs >= 260 && scene_.youMs > 900 && lastNod > 2.2) {
      nodded = true; // one chance per pause
      if (Math.random() < 0.75) { nodT = 0; lastNod = 0; nodSize = rand(2.6, 4.4) * DEG; }
    }
    nodT += dt;
    let nod = bump(nodT / 0.55) * nodSize + (nodSize > 3.6 * DEG ? bump((nodT - 0.42) / 0.45) * nodSize * 0.45 : 0);

    // while she speaks: small beats on the stressed words, read from how loud she is and which word it is
    const sNow = voice?.speech, level = voice?.level || 0;
    fast = ease(fast, level, 0.05, dt); slow = ease(slow, level, 0.6, dt);
    sinceBeat += dt; beatT += dt; let strike = false;
    if (talking && sinceBeat > 0.55 && fast > 0.02 && fast > slow * 1.2 && (sNow ? sNow.strong : true)) {
      sinceBeat = rand(-0.5, 0.1); beatT = 0; strike = true;
      beatSize = rand(1.1, 2.6) * DEG; beatTilt = rand(-1.3, 1.3) * DEG;
    }
    const beat = bump(beatT / 0.42);
    nod += beat * beatSize;
    asking = ease(asking, sNow?.question ? 1 : 0, 0.22, dt);
    const ended = !!sNow?.ended;
    if (ended && !wasEnded) { // a full stop: blink and settle
      doBlink();
    }
    wasEnded = ended;
    brow = ease(brow, Math.min(0.75, beat * 0.32 + asking * 0.4 + (listening ? 0.08 : 0) + idle.brow + said.brow), 0.07, dt);
    setExpr('browRaise', Math.max(brow * (1 - move.stern), move.up));

    const calm = (talking ? 0.8 : listening ? 0.55 : 1) * (idle.size || 1);
    const own0 = 1 - move.cover; // a reaction turns her head by itself
    const wantPitch = drift(8, 0.41) * 1.5 * DEG * calm + (thinking ? -4.5 * DEG : 0) - attend * 0.8 * DEG + (idle.pitch + said.pitch) * DEG;
    const wantTurn = drift(9, 0.33) * 2.6 * DEG * calm + (thinking ? 3 * DEG : 0) + (idle.turn || eyeGoalX * 0.25 * own0) * DEG;
    const wantTilt = drift(10, 0.27) * 1.7 * DEG * calm + (shown === 'smug' ? 4 : shown === 'flustered' ? -3 : thinking ? 2.5 : 0) * DEG + attend * 1.2 * DEG + asking * 3 * DEG + (idle.tilt + said.tilt) * DEG;
    pitch = ease(pitch, wantPitch, 0.22, dt); turn = ease(turn, wantTurn, 0.22, dt); tilt = ease(tilt, wantTilt, 0.25, dt);
    const own = 1 - 0.6 * move.cover, x = pitch * own + nod + idle.nod * DEG + inhale * 0.5 * DEG - STAND.nod * DEG + move.pitch * DEG - Math.max(0, camTilt) * ABOVE.head, y = turn * own + move.turn * DEG, z = tilt * own + beat * beatTilt - lean * 0.5 + move.tilt * DEG + k * STAND.tilt * DEG * own;
    // her face stays toward you although her body is turned a little
    const toYou = aimYaw * 0.82;
    if (head) head.rotation.set(x * 0.65 - aimPitch * 0.6, y * 0.6 + toYou * 0.6 - bodyTurn * 0.5, z * 0.65 - bodyTilt * 0.5);
    if (nk) nk.rotation.set(x * 0.35 - aimPitch * 0.4, y * 0.4 + toYou * 0.4 - bodyTurn * 0.5, z * 0.35 - bodyTilt * 0.5);
    if (sit) for (const b of [head, nk]) if (b) { b.rotation.x -= sit.now.chest * DEG * (sit.now.squat ? 0.2 : 0.36); if (sit.now.squat) b.rotation.z += sit.now.tilt * DEG * 0.5; if (sit.now.ride) { b.rotation.x -= sit.now.tip * DEG * sit.now.up; b.rotation.z -= sit.now.roll * DEG * 0.3; } } // she keeps her eyes up, or on what she squats down to
    if (felt?.lean) { if (nk) nk.rotation.x += felt.lean * 0.3 * DEG; if (head) head.rotation.x += felt.lean * 0.55 * DEG; } // her face stays level, chin in
    if (go && trip) for (const [n, b] of [['head', head], ['neck', nk]]) b?.quaternion.multiply(joint(trip.now.gait, n, trip.now.cycle, turned, true, trip.now.big * go)); // and her head stays level

    // hands: hanging loose, or a waiting habit, or a gesture that goes with her words. She turns under your finger, so
    // where a hand goes is worked out facing forward.
    said = talk.update(dt, { on: talking, words: voice?.next || null, strike, ended, mood: shown, size: intensity, busy: move.on, stop: listening });
    const arms = { ...said.arms }, a = idle.arm;
    if (a?.name !== 'yawn') yawnHand = 0; else yawnHand ||= faceHand(a.side);
    if (a) { const side = (yawnHand || a.side) > 0 ? 'right' : 'left'; if (!arms[side]) arms[side] = { name: a.name, w: a.w, dx: a.wig * -0.008, dy: Math.abs(a.wig) * 0.006 }; }
    if (idle.up > 0.002) for (const side of ['left', 'right']) arms[side] ||= { name: 'stretch', w: Math.min(1, idle.up) };
    if (sit?.now.ride) for (const side in handFree) { const m = sit.now.arms[side], busy = m?.w > 0.02; handFree[side] = busy ? 0 : Math.min(1, handFree[side] + dt / 0.5); if (busy || m && !arms[side]) arms[side] = m; else if (arms[side] && handFree[side] < 1) arms[side] = { ...arms[side], w: arms[side].w * handFree[side] ** 2 }; } // riding along: her chin on her hand, a knob on the dash
    if (umbrella) carryUmbrella(dt, arms);
    hat?.update(dt);
    const spin = vrm.scene.rotation.y; vrm.scene.rotation.y = 0; hands.update(vrm.scene, dt, arms, sit && sit.now.lap > 0 ? (sit.now.squat ? { left: 'knee', right: 'knee' } : { left: 'under', right: 'lap', soft: sit.now.ride }) : STAND.arms, sit ? Math.max(sit.now.lap, sit.now.behind) : hung, trip?.now.gait.run > 0.5); vrm.scene.rotation.y = spin;
    if (idle.trail) for (const [s, side] of [[1, 'left'], [-1, 'right']]) { const h = bone(side + 'Hand'); if (h) h.rotation.z += s * idle.trail * 0.6; }
  }

  // Her right hand has the umbrella, so whatever she does with her hands goes to the left one. No big stretch with it either.
  function carryUmbrella(dt, arms) {
    const u = umbrella.update(dt, !!sit?.now.ride); holds = u.w; brolly = u; if (holds < 0.001) return;
    if (arms.right && arms.right.name !== 'stretch' && !(arms.left?.w > arms.right.w)) arms.left = arms.right;
    arms.right = { name: u.name, w: holds, dy: u.dy + Math.sin(t * 0.8) * 0.003, dx: Math.sin(t * 0.53 + 1) * 0.003, bend: Math.sin(t * 0.61) * 0.012 };
  }
  // while she takes it out she looks down at it, and up as it opens
  function lookAtUmbrella() { const k = brolly?.look || 0; if (k < 0.01 || move.on) return; const h = brolly.high, m = move = { ...move }; m.pitch += k * (8 - 15 * h); m.turn -= k * (9 - 5 * h); if (k > 0.5) m.gaze = h > 0.5 ? [-4, 4] : [-7, -7]; }

  // Eyes jump and then hold, the way real ones do. eyes.js decides where; the numbers are degrees away from you.
  // Seen from above, her upper lids cover her irises and only the whites show. So as the view tilts up she lifts her
  // head toward you, her lids open a little, and her eyes stop rolling up under them.
  const ABOVE = { head: 0.4, keep: 1, down: 30, lid: 0.75, wide: 0.12 }, above = () => Math.min(1.2, Math.max(0, camTilt / TILT));
  const look = new THREE.Vector3();
  function moveEyes(dt) {
    const e = eyes.update(dt, { talking: talks, listening: scene_.you, thinking: shown === 'thinking', mood: shown, ending: talks ? voice.left ?? null : null, aim: move.gaze || idle.gaze });
    eyeX = e.x; eyeY = e.y; eyeGoalX = e.goalX; eyeGoalY = e.goalY;
    if (e.blink) { doBlink(); nextBlink = Math.max(nextBlink, rand(1.4, 3.6)); }
    const la = vrm.lookAt; if (!la) return;
    if (space) { lookFrom(sit?.now.ride && space.driver?.() ? youDrive(you, -SEAT.back * RIDE.back) : space.eyes(), eyeX, eyeY); if (fixed && !sit?.now.ride) lookFrom(look.set(Math.sin(yaw) * 9, frameY + 0.08 - (sit ? sit.now.low * (STANDS - sit.now.height) : 0), Math.cos(yaw) * 9), eyeX, eyeY); if (sit?.now.squat) look.lerp(aside.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(SQUAT.look), sit.now.look); if (sit?.now.ride && !sit.now.you) { const w = yaw + sit.now.yaw * DEG; look.set(Math.sin(w) * 3, frameY + Math.tan(sit.now.pitch * DEG) * 3 - (STANDS - sit.now.height), Math.cos(w) * 3); } } else {
      const d = camera.position.z;
      look.set(Math.tan(eyeX * DEG) * d, camera.position.y + Math.tan(eyeY * DEG) * d, d); }
    la.lookAt(look);
    // the model turns its eyes only about a tenth of what it's asked, so ask for more; it stops at its own limit
    // less so up and down, where looking all the way down to the camera would hide half of each iris
    const lim = (v, k) => Math.max(-90, Math.min(90, v * k));
    const front = Math.abs(la.yaw) < 100;
    const y = front ? lim(la.yaw, 8) : 0, p = front ? Math.max(-90, Math.min(90, lim(la.pitch, 4.5) * Math.max(0, 1 - ABOVE.keep * above()) + above() * ABOVE.down)) : 0;
    la.yaw = y; la.pitch = p;
  }

  function moveFace(dt) {
    // moods arrive quickly and leave slowly, with a blink at the change
    if (shown !== moodSeen) { moodSeen = shown; doBlink(); }
    const target = MOOD[shown] || MOOD.neutral;
    for (const k of MOOD_KEYS) {
      let goal = Math.min(1, (target[k] || 0) * (k === 'blush' || k === 'gum' || k === 'smug' || shown === 'neutral' ? 1 : intensity));
      goal *= 1 - move.cover;
      if (k === 'happy' && !talks) goal = Math.min(goal, 0.35); // a full smile shuts her eyes, which looks odd in silence
      const was = weights[k] || 0;
      weights[k] = ease(was, goal, move.on ? 0.06 : !talks && shown === 'neutral' ? 0.3 : goal > was ? 0.09 : 0.18, dt);
      setExpr(k, weights[k]);
    }

    // At full strength the happy and relaxed faces shut her eyes. So smug keeps none of that, only narrow, sharp eyes, and
    // happy keeps a third of it: open, smiling eyes that close for a short beat now and then.
    if (shown !== 'happy' || !talks) { beam = 0; nextBeam = rand(1.2, 2.6); }
    else if (beam > 0) beam -= dt;
    else if ((nextBeam -= dt) <= 0) { beam = rand(0.55, 0.85); nextBeam = rand(4.5, 8); }
    const joyGoal = shown === 'smug' ? 0 : shown === 'happy' ? (beam > 0 ? 1 : 0.32) : shown === 'flustered' || weights.happy < 0.1 ? 1 : joyEyes; // on the way out: as they were
    joyEyes = ease(joyEyes, joyGoal, 0.07, dt);
    const smirk = weights.smug || 0;
    setExpr('happyEyesOff', weights.happy * (1 - joyEyes)); setExpr('relaxedEyesOff', weights.relaxed * smirk); setExpr('eyesSharp', Math.max(0.7 * smirk, felt ? felt.squint * 0.8 : 0));
    sinceBlink += dt; nextBlink -= dt;
    if (nextBlink <= 0) { doBlink(); nextBlink = talks ? rand(1.4, 3.6) : rand(2, 5.4); again = Math.random() < 0.14; }
    let shut = 0;
    if (blinkT >= 0) { // about 0.1 s to close, slower to open
      blinkT += dt;
      shut = blinkT < 0.09 ? blinkT / 0.09 : blinkT < 0.12 ? 1 : Math.max(0, 1 - (blinkT - 0.12) / 0.17);
      shut = shut * shut * (3 - 2 * shut);
      if (blinkT > 0.29) { blinkT = -1; if (again) { again = false; blinkT = 0; } }
    }
    // about 26 blinks a minute in conversation, 17 at rest. The lids go up and down with her eyes.
    lid = ease(lid, shown === 'smug' ? 0.36 + idle.lid * 0.5 : shown === 'annoyed' || shown === 'neutral' ? 0.25 + idle.lid : 0, idle.lid ? 0.4 : 0.1, dt);
    closed = ease(closed, idle.shut, 0.06, dt);
    // a happy face already half closes her eyes, so a blink has less far to go
    setExpr('blink', Math.max(shut * (1 - 0.8 * weights.happy * joyEyes), Math.max(0, lid * (1 - move.cover) * (1 - Math.min(1, ABOVE.lid * above())) - Math.max(0, eyeY) * 0.018 + Math.max(0, -eyeY) * 0.014), closed, move.shut));
    setExpr('eyesWide', Math.max(move.wide, idle.wide, ABOVE.wide * above(), Math.min(0.1, Math.max(0, eyeY - 6) * 0.01)) * (1 - Math.max(shut, move.shut))); setExpr('eyesShock', move.shock * (1 - move.shut)); setExpr('browStern', Math.max(move.stern, 0.4 * smirk));
  }

  // Lips: the letters choose the shape, her loudness decides how far it opens.
  const lip = Object.fromEntries(SHAPES.map((k) => [k, 0])), LIP = { ro: 'mouthRound', jaw: 'mouthJaw', tg: 'mouthTongue' };
  const LOOSE = [{ aa: 0.9, jaw: 0.8 }, { ee: 0.6, aa: 0.15, jaw: 0.4 }, { ro: 0.75, jaw: 0.6 }, { aa: 0.55, ih: 0.25, jaw: 0.4 }, { ih: 0.6 }, { ou: 0.7 }];
  // Her idle sigh has two parts you can hear, so her mouth opens twice: a little for the breath in, wider for the sigh.
  // The times are seconds into sounds/sigh.mp3, measured from its loudness; k is how far open.
  const SIGH = { in: [0.02, 0.16, 0.24, 0.62, 0.42], out: [0.98, 1.27, 1.38, 1.95, 0.6] };
  const soft = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const opening = (at, [a, b, c, d, k]) => k * Math.min(soft((at - a) / (b - a)), 1 - soft((at - c) / (d - c)));
  let sighed = false;
  function sighMouth() {
    const S = window.reinaSigh; if (!S) return null;
    if (t > 20) S.ready(); // fetched once, well before she needs it
    if (idle.sound && !sighed) S.play(); else if (sighed && !idle.sound && !habitsFree()) S.stop();
    sighed = idle.sound;
    const at = S.at(); if (at === null) return null;
    const i = opening(at + 0.04, SIGH.in), o = opening(at + 0.04, SIGH.out);
    return { aa: i * 0.45 + o * 0.8, ih: i * 0.55, oh: o * 0.25 };
  }
  let peak = 0.08, voiced = 0, usual = 0.05, loose = 0, dipped = true, lastLevel = 0, mouthOff = 1, sternOff = 0;
  function moveMouth(dt) {
    const level = voice ? voice.level : 0;
    peak = Math.max(level, 0.05, peak * Math.exp(-dt / 4)); // so a quiet voice still moves her lips
    const loud = level < 0.006 ? 0 : Math.min(1, level / (peak * 0.6));
    let shape = voice ? voice.mouth : null, shut = !!shape?.shut, open = 0;
    // the short silence inside a t or a k doesn't close her mouth, a real one does; louder than her usual opens it wider
    voiced = ease(voiced, level, level > voiced ? 0.02 : 0.07, dt);
    if (level > 0.01) usual = ease(usual, level, 1.5, dt);
    if (shape) open = Math.min(1, voiced / (peak * 0.12)) * (0.8 + 0.28 * Math.min(1.6, voiced / usual));
    else if (loud) { // no timing for this bit: go by loudness, changing shape once per syllable rather than on a clock
      if (level < lastLevel * 0.8 || loud < 0.35) dipped = true;
      else if (dipped && level > lastLevel) { dipped = false; loose = (loose + 1 + Math.floor(Math.random() * (LOOSE.length - 1))) % LOOSE.length; }
      shape = LOOSE[loose]; open = loud;
    }
    lastLevel = ease(lastLevel, level, 0.04, dt);
    open *= (0.82 + 0.14 * intensity) * (shown === 'smug' || shown === 'annoyed' ? 0.8 : 1);
    const sigh = sighMouth();
    let sum = 0; const round = vrm.expressionManager?.getExpression('mouthRound');
    for (const k of SHAPES) {
      const goal = (shape?.[k] || 0) * open + (k === 'oh' ? 0.75 : k === 'aa' ? 0.25 : 0) * idle.yawn + (k === 'oh' && !loud ? move.oh : 0) + (sigh?.[k] || 0);
      lip[k] = ease(lip[k], goal, talks && voice?.mouth ? (shut ? 0.014 : 0.027) : goal > lip[k] ? 0.032 : shut ? 0.022 : 0.06, dt);
      if (lip[k] < 0.004) lip[k] = 0;
      if (k !== 'jaw' && k !== 'tg') sum += lip[k];
      setExpr(LIP[k] || k, k === 'oh' && !round ? Math.max(lip.oh, lip.ro) : lip[k]);
    }
    // A big smile and a spoken vowel on top of each other would stretch her mouth, so the mood's mouth eases off while
    // she talks. Those mouths also hang open by themselves, so in any silence they go completely; the stern one is shut already.
    const speaking = (talks || sigh || idle.yawn > 0.02) && (sum > 0.02 || shut);
    mouthOff = ease(mouthOff, speaking && !shut ? 0.65 : 1, 0.07, dt);
    sternOff = ease(sternOff, !speaking ? 0 : shut ? 0.9 : 0.85, speaking ? 0.08 : 0.25, dt);
    const free = 1 - 0.75 * Math.min(1, sum * 1.6); // her words come first
    setExpr('mouthSmile', move.smile * free); setExpr('mouthPout', move.pout * free); setExpr('mouthSmall', move.small * free);
    for (const k in MOOD_FACE) setExpr(k + 'MouthOff', (weights[k] || 0) * (k === 'angry' ? sternOff : mouthOff));
  }

  /* ---------- drawing, without draining the phone ----------
     30 pictures a second is plenty while she idles or listens; 60 while she talks or you spin her, if the phone keeps up. */
  let inView = true, lastDraw = 0, cost = 0, gap = 0, slowFor = 0, fastFor = 0, only30 = false, thinHair = false, hairTurn = false, hairDt = 0;
  try { new IntersectionObserver((e) => { inView = e[e.length - 1].isIntersecting; }).observe(canvas.parentElement); } catch (_) {}
  function quality(ms, since, wants60) {
    cost = cost ? cost * 0.95 + ms * 0.05 : ms;
    if (since > 250) return; // coming back from a pause says nothing about speed
    gap = gap ? gap * 0.95 + since * 0.05 : since;
    // after about three slow seconds, give up the least noticeable thing first
    const behind = cost > 14 || gap > (wants60 && !only30 ? 24 : 42);
    slowFor = behind ? slowFor + since : Math.max(0, slowFor - since * 2);
    if (slowFor < 3000) return;
    slowFor = 0; gap = 0;
    if (wants60 && !only30) only30 = true;
    else if (ratio > 1.25) { ratio = Math.max(1.25, ratio - 0.25); renderer.setPixelRatio(ratio); fit(); }
    else thinHair = true;
  }
  function tick(now) {
    requestAnimationFrame(tick);
    if (!vrm || !inView || document.hidden) return;
    const busy = dragging || Math.abs(yawVel) > 0.0005 || Math.abs(camTilt) > 0.0005 || !!voice;
    const wants60 = busy, since = now - lastDraw;
    if ((!wants60 || (only30 && !dragging)) && since < 29) return;
    lastDraw = now;
    const t0 = performance.now();
    if (clock.update) clock.update();
    const dt = Math.min(clock.getDelta(), 0.1);
    step(dt); roomLight.live(now / 1000);
    renderer.render(scene, camera);
    finish?.();
    onFrame?.(yaw, zoom, t);
    quality(performance.now() - t0, since, wants60);
  }
  function step(dt) {
    t += dt;
    if (litFor > 0) { litFor -= dt; shine(lit, litFor > 0 ? 1 - Math.exp(-dt / 0.18) : 1); }
    try { voice = window.reinaVoice?.() || null; scene_ = window.reinaScene?.() || scene_; } catch (_) { voice = null; }
    if (space) stepSpace(dt); else if (!dragging) {
      if (Math.abs(yawVel) > 0.0005) { const f = dt * 60; yaw += yawVel * f; gestTurn += Math.abs(yawVel) * f; yawVel *= 0.93 ** f; lastMove = performance.now(); }
      else if (performance.now() - lastMove > 2500) { const home = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI; yaw += (home - yaw) * Math.min(1, dt * 2.5); }
    }
    // after a beat, the tilt eases home with a little give, like letting go of something on a spring
    if (!space && !dragging && (camTilt || tiltVel)) {
      if ((tiltHeld += dt) > 0.35) { const h = Math.min(dt, 1 / 30); tiltVel += (-38 * camTilt - 10.5 * tiltVel) * h; camTilt += tiltVel * h;
        if (Math.abs(camTilt) < 0.0005 && Math.abs(tiltVel) < 0.002) { camTilt = 0; tiltVel = 0; } place(); }
    }
    if (!spun && !pinch && gestTurn > 1.4) { spun = true; try { onSpin?.(); } catch (_) {} }
    vrm.scene.rotation.y = yaw + (view?.yaw || 0);

    if ((specsT += dt) > 5) { specsT = 0; specs.show(glassesOn()); }
    pickMood(dt); moveIdle(dt); moveBody(dt); moveFace(dt); moveMouth(dt);
    vrm.humanoid.update();
    vrm.scene.updateMatrixWorld(true);
    moveEyes(dt);
    vrm.lookAt?.update(dt); vrm.expressionManager?.update(); vrm.nodeConstraintManager?.update();
    if (skirt) drapeSkirt();
    hairDt += dt; hairTurn = !hairTurn;
    if (!thinHair || hairTurn) { hair.update(Math.min(hairDt, 0.1)); hairDt = 0; }
    tie?.update(dt, idle.arm?.name === 'tie' ? idle.arm.w : 0);
    vrm.materials?.forEach((m) => m.update?.(dt));
  }
  function stats() { return vrm ? cost.toFixed(1) + ' ms a frame, ' + (gap ? Math.round(1000 / gap) : 0) + ' fps, sharpness ' + ratio.toFixed(2) + (thinHair ? ', light hair' : '') : ''; }
  if (!manual && !space) requestAnimationFrame(tick);

  /* ---------- in a real room (space.js) ----------
     She always stays at the middle of her own scene, where her hair, light and hands are worked out, and the camera moves
     around her instead: rig holds the camera, shifted by where she stands. Only her turning is real turning. */
  const spotNow = { x: 0, z: 0, h: 0 }, rig = new THREE.Object3D(), you = new THREE.Vector3(), aside = new THREE.Vector3();
  let floor = null, seatTop = null, feetDark = [], onSeat = null, underLegs = null;
  // Once the graphics chip has her pictures, the unpacked copies beside them are only weight.
  function freePictures() {
    const all = new Set(), add = (t) => { if (t?.isTexture && t.image instanceof HTMLImageElement) all.add(t); };
    vrm.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { Object.values(m).forEach(add); for (const u of Object.values(m.uniforms || {})) add(u?.value); } });
    for (const t of all) renderer.initTexture(t);
    for (const t of all) t.source.data = null;
  }
  // a soft light's shadow is darkest at her feet and fades along its way; the sun's stays dark to the end
  // Sitting, it falls on two things: the seat, back from its front edge, and the floor in front of that. The seat hides the floor
  // behind its edge, and where the seat itself keeps the light off the floor, she can't darken it any more.
  // With the light behind her the seat's back takes part of hers as well.
  const fades = { value: 1 }, sits = { value: new THREE.Vector4(0, 1, 0.4, 0) }, lamp = { value: new THREE.Vector2() }, EDGE = 0.2; // sits: which way she faces [x, z], the seat's height, how far she has sat down. lamp: metres sideways per metre up to the light. EDGE: how far behind her ankles the seat begins
  function fadeShadow(m, seat) {
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { fades, sits, lamp }); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 onFloor;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n  onFloor = ( modelMatrix * vec4( position, 1.0 ) ).xz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 onFloor; uniform float fades; uniform vec4 sits; uniform vec2 lamp;\nvoid main() {').replace(/}\s*$/, `
  float ahead = dot( onFloor, sits.xy ) + ${EDGE.toFixed(2)};
  gl_FragColor.a *= 1.0 - fades * 0.85 * smoothstep( 0.25, 1.5, length( onFloor + sits.xy * ${seat ? SEAT.back.toFixed(2) : '0.0'} ) );
  ${seat ? 'gl_FragColor.a *= sits.w * smoothstep( 0.03, -0.05, ahead ) * smoothstep( -0.75, -0.5, ahead ) * smoothstep( 0.9, 0.5, abs( dot( onFloor, vec2( sits.y, - sits.x ) ) ) );'
    : 'gl_FragColor.a *= 1.0 - sits.w * smoothstep( 0.06, -0.04, min( ahead, ahead + dot( lamp, sits.xy ) * sits.z ) ) * ( 1.0 - 0.6 * sits.w * smoothstep( 0.1, 0.6, - dot( lamp, sits.xy ) ) * smoothstep( 0.3, 0.6, ahead ) );'}
}`); }; m.customProgramCacheKey = () => (seat ? 'seat' : 'floor');
  }
  function castShadow() {
    const f = cast.from, up = Math.max(0.24, f.y), long = Math.min(4, 1.7 * Math.hypot(f.x, f.z) / up), way = Math.atan2(-f.x, -f.z), side = 2.2 + long; // long: from her feet to its end
    sun.target.position.set(0, 0.8, 0); sun.position.set(f.x, up, f.z).normalize().multiplyScalar(3).add(sun.target.position); sun.shadow.radius = 2 + 5 * cast.soft + 2 * cast.soft * Math.min(1, long); fades.value = cast.soft; lamp.value.set(f.x, f.z).divideScalar(up);
    floor.position.set(Math.sin(way) * long / 2, 0, Math.cos(way) * long / 2); floor.scale.set(side, side, 1);
  }
  function enterSpace() {
    freePictures();
    scene.add(rig); rig.add(camera); walker = space.makeWalk(stance.rest()); jogger = space.makeWalk(stance.rest(), JOG); findSkirt();
    // her shadow on the real floor, from wherever the room's light comes (a ceiling light, until that's known), and a dark touch under each shoe
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
    sun = new THREE.DirectionalLight(0xffffff, 0); sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.radius = 7; sun.shadow.blurSamples = 12; sun.shadow.bias = -0.004;
    Object.assign(sun.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: 0.5, far: 9 }); scene.add(sun, sun.target);
    vrm.scene.traverse((o) => { if (o.isMesh && !/face/i.test([].concat(o.material)[0]?.name || '')) o.castShadow = true; });
    floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.3, depthWrite: false })); fadeShadow(floor.material); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -2; scene.add(floor);
    // this kind of shadow map draws whatever catches a shadow into it as well, so the seat is kept from throwing one of its own
    seatTop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShadowMaterial({ opacity: 0.3, depthWrite: false })); fadeShadow(seatTop.material, true); seatTop.rotation.x = -Math.PI / 2; seatTop.receiveShadow = true; seatTop.renderOrder = -2; seatTop.visible = false; seatTop.customDepthMaterial = new THREE.MeshDepthMaterial({ colorWrite: false, depthWrite: false }); scene.add(seatTop);
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.45, 'rgba(0,0,0,.55)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    const dark = new THREE.CanvasTexture(c), patch = (w, h, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: dark, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.renderOrder = -1; m.position.y = 0.002; scene.add(m); return m; };
    feetDark = ['left', 'right'].map((s) => [bone(s + 'Foot'), patch(0.17, 0.36, 0.6), 0.6]); onSeat = patch(0.5, 0.46, 0); underLegs = patch(0.5, 0.5, 0);
  }
  // Her skirt hangs from her thigh bones, so a step would lift the whole of it. This lets it hang from her hips instead, and
  // follow a thigh mostly on the side that thigh pushes against.
  let skirt = null; const down = new THREE.Vector3(), part = new THREE.Quaternion(), undo = new THREE.Quaternion();
  function findSkirt() {
    skirt = [...(vrm.springBoneManager?.joints || [])].filter((j) => /_Skirt(Front|Back|Side)_01$/.test(j.bone.name) && /UpperLeg/.test(j.bone.parent?.name || '') && j._initialLocalRotation)
      .map((j) => ({ j, ends: [...vrm.springBoneManager.joints].filter((x) => x.bone.parent === j.bone), rest: j._initialLocalRotation.clone(), leg: j.bone.parent, legRest: j.bone.parent.quaternion.clone().invert(), at: j.bone.position.clone(), way: /Front/.test(j.bone.name) ? 1 : /Back/.test(j.bone.name) ? -1 : 0 }));
    for (const j of vrm.springBoneManager?.joints || []) if (/_Skirt/.test(j.bone.name)) { j.settings.stiffness = 2; j.settings.dragForce = 0.35; } // so it keeps up with a step and doesn't kick up after it
  }
  const DRAPE = (way) => (way > 0 ? 1 : way ? 0.3 : 0.55), LAPS = { along: 0.09, down: -0.025, tip: 0.57 }, smooth01 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // down low, her shirt's hem goes more with her hips than with her thighs, or it shows below them
  let hem = null; const TUCK = 0.17;
  function tuckHem(on) {
    if (hem === null) { hem = false; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && /^N00_007_02_Tops/.test([o.material].flat()[0].name)) hem = o; });
      if (hem) { const { skinIndex: bones, skinWeight: at } = hem.geometry.attributes, to = at.clone(), names = hem.skeleton.bones.map((b) => b.name);
        for (let i = 0; i < to.count; i++) { let mine = -1, moved = 0; for (let k = 0; k < 4; k++) if (/_C_Hips$/.test(names[bones.getComponent(i, k)]) && at.getComponent(i, k) > 0) mine = k;
          if (mine >= 0) { for (let k = 0; k < 4; k++) if (/_UpperLeg$/.test(names[bones.getComponent(i, k)])) { const w = at.getComponent(i, k) * TUCK; to.setComponent(i, k, at.getComponent(i, k) - w); moved += w; } to.setComponent(i, mine, at.getComponent(i, mine) + moved); } }
        hem = { own: at, high: to, geometry: hem.geometry }; } }
    if (hem) hem.geometry.setAttribute('skinWeight', on ? hem.high : hem.own);
  }
  function drapeSkirt() {
    const tuck = !!sit?.now.squat; if (tuck ? hem?.on !== true : hem?.on) { tuckHem(tuck); if (hem) hem.on = tuck; }
    for (const { j, ends, at, rest, leg, legRest, way } of skirt) {
      undo.copy(legRest).multiply(leg.quaternion); down.set(0, -1, 0).applyQuaternion(undo);
      const push = Math.max(0, Math.min(1, 0.5 + down.z * way * 4)), hang = way ? 0.15 + 0.85 * push : 0.35 + 0.4 * Math.min(1, Math.abs(down.z) * 3), k = hang + (1 - hang) * (sit?.now.squat ? DRAPE(way) * sit.now.low : sit?.now.low || 0); // on a seat she sits on the back of it
      const on = (sit?.now.low || 0) * (sit?.now.squat ? DRAPE(way) : 1); j.bone.position.set(at.x, at.y - on * (way < 0 ? 0 : LAPS.along), at.z - (way > 0 ? on * LAPS.down : 0)); // and it reaches further along her legs, lying on them
      const firm = sit ? smooth01(sit.now.low * 4) : 0; for (const x of [j, ...ends]) { x.settings.stiffness = 2 + 40 * firm; x.settings.dragForce = 0.35 + 0.6 * firm; } // or the front would swing through her legs as she goes down
      part.identity().slerp(undo, k); j._initialLocalRotation.copy(undo.invert()).multiply(part); if (on && way > 0) j._initialLocalRotation.multiply(part.setFromAxisAngle(aside.set(1, 0, 0), LAPS.tip * on)); j._initialLocalRotation.multiply(rest);
    }
  }
  function lookFrom(eyes, x, y) { // a point beside your eyes, x and y degrees off
    const d = eyes.length() || 1; aside.set(eyes.z, 0, -eyes.x).normalize();
    look.copy(eyes).addScaledVector(aside, Math.tan(x * DEG) * d); look.y += Math.tan(y * DEG) * d;
  }
  const lookWay = new THREE.Vector3(), handFree = { left: 1, right: 1 }; // handFree: back from her chin or the dash, that hand eases into a gesture
  // where the driver's eyes are: next to her, a little higher
  function youDrive(v, ahead) { const x = -sit.out * 0.72, s = Math.sin(yaw), c = Math.cos(yaw); return v.set(x * c + ahead * s, frameY + 0.1 - (STANDS - sit.now.height), ahead * c - x * s); }
  function stepSpace(dt) {
    if (trip) {
      tripT += dt * hurry(); const p = trip.now = trip.at(tripT); spotNow.x = p.x; spotNow.z = p.z; spotNow.h = p.h; legsGo = p.go;
      if (tripT >= trip.length) { Object.assign(spotNow, trip.to); trip = null; legsGo = 0; space.arrived?.(); }
    }
    yaw = spotNow.h; rig.position.set(-spotNow.x, 0, -spotNow.z); rig.updateMatrixWorld(true);
    you.copy(space.eyes()); if (sit && !sit.now.squat && !sit.now.ride) { const b = SEAT.back * sit.now.low; you.x += Math.sin(yaw) * b; you.z += Math.cos(yaw) * b; } // on a seat her head is that far behind her feet, so someone right beside her is beside her, not behind
    if (sit?.now.ride && space.driver?.()) youDrive(you, 0.04); // the phone looks back at you both, so you're beside her
    const flat = Math.hypot(you.x, you.z), off = Math.atan2(Math.sin(Math.atan2(you.x, you.z) - yaw), Math.cos(Math.atan2(you.x, you.z) - yaw)), seen = Math.abs(off) < (trip?.steer ? 2.1 : legsGo > 0.3 ? 1.35 : 2.2) && flat > 0.15 && (!trip?.steer || glance(dt));
    // her head follows you as far as a neck goes; when you walk around her, she steps round to face you
    const up = Math.atan2(you.y - frameY - 0.06 + (sit ? sit.now.low * (STANDS - sit.now.height) : 0), Math.max(0.3, flat));
    const free = seen && !fixed && !(sit?.now.look > 0.2), away = sit?.now.ride && !sit.now.you; // away: riding along, she looks at the road or out of her window
    aimYaw = ease(aimYaw, away ? sit.now.yaw * DEG * sit.now.head : free ? Math.max(-1.15, Math.min(1.15, off)) : 0, sit?.now.ride ? sit.now.slow : 0.28, dt);
    camTilt = ease(camTilt, free ? Math.max(-TILT, Math.min(TILT, up)) : 0, 0.3, dt); aimPitch = ease(aimPitch, away ? sit.now.pitch * DEG * 0.6 : free ? Math.max(-0.5, Math.min(0.6, up)) * 0.75 : 0, 0.3, dt);
    turnWait = !trip && !sit && !fixed && Math.abs(off) > 0.75 && flat > 0.35 ? turnWait + dt : 0;
    if (turnWait > 0.7) walkTo(spotNow.x, spotNow.z);
    hung = Math.min(seat ? hung : 1, 1 - (trip?.now.arms || 0)); // on her way to a seat her hands stay by her sides
    if (seat && !trip && !after && !sit) { sit = seat.squat ? makeSquat(hung) : makeSit(seat.height, hung); seat = null; }
    if (sit) { sit.step(dt, { talks, hears: !!scene_.you, thinks: scene_.phase === 'thinking' }); if (sit.over) sit = null; belt?.update(); }
  }
  // Going along with you, she watches the way ahead. While you look at her she turns to you, and now and then back to the way.
  let glanceT = 0, glancing = false, watched = false;
  function glance(dt) { glanceT -= dt; if (!watched && !talks) { glancing = false; glanceT = 0.25; } else if (glanceT <= 0) { glancing = !glancing; glanceT = glancing ? rand(2.5, 4.5) : rand(1, 1.8); } return glancing; }
  // goal: where beside you she should be, from makePace() in beside.js, once a frame; null: that's over
  function stroll(goal, o = {}) {
    watched = !!o.watched; if (!goal) { trip?.halt?.(); if (trip?.steer) trip.steer(tripT, 0, trip.goal); return; }
    if (trip && !trip.steer || after || !walker || !goal.go && !trip || sit?.now.ride) return; if (sit) { sit.stand(); return; }
    if (!trip) { trip = space.makeStroll(walker.parts, spotNow); tripT = 0; turnWait = 0; } trip.goal = goal; trip.steer(tripT, trip.now ? lastDt : 0, goal, o.jog); trip.now ||= trip.at(0);
  }
  let lastDt = 0, steppedAt = 0, aloft = false; // aloft: in the middle of a jump to another device, so nothing of her falls on the floor
  const landings = () => (trip?.now ? { now: tripT, rate: hurry(), at: steppedAt, run: trip.now.gait.run ? 1 : 0, all: trip.all } : null); // every place her feet come down on this walk, for their sound (sound.js)
  function rescale(k) {
    if (chair) { chair.x *= k; chair.z *= k; chair.height *= k; } if (seat?.height) seat.height *= k;
    if (sit && !sit.now.squat && chair) { settle(); return; } if (trip && !trip.scale) { putAt(spotNow.x * k, spotNow.z * k, spotNow.h); return; }
    trip?.scale(k); spotNow.x *= k; spotNow.z *= k;
  } // the room turned out bigger or smaller than it seemed
  // walks to a place on the floor (the room's own metres) and ends up facing you; the place she already stands on = only turn
  function walkTo(x, z, jog = false, face = null) { // face: which way to end up, if not toward you
    if (sit?.now.ride) return false;
    if (sit) { sit.stand(); after = [x, z, jog, face]; return true; }
    if (!walker || trip && tripT < trip.length - 0.1) { if (!trip) return false; trip.halt?.(); after = [x, z, jog, face]; return true; }
    const e = space.eyes(), h = face ?? (fixed ? spotNow.h : null) ?? Math.atan2(e.x + spotNow.x - x, e.z + spotNow.z - z);
    trip = (jog ? jogger : walker).plan({ ...spotNow }, { x, z, h }); tripT = 0; turnWait = 0; trip.now = trip.at(0); return true;
  }
  // sits down on something real. x, z: the middle of the seat; h: which way it faces; height: of the seat
  let chair = null; // the last thing she sat on, or is on her way to
  const STANDS = 0.84; // how high her hips are over a seat of no height at all
  function sitOn(x, z, h, height = 0.45, jog = false) {
    if (!walker) return false;
    walkTo(x + Math.sin(h) * SEAT.back, z + Math.cos(h) * SEAT.back, jog, h); seat = { height }; chair = { x, z, h, height }; return true;
  }
  function settle(c) { // moves her where she sits, all at once: the seat was a bit off
    if (!chair || !sit || sit.now.squat || sit.now.ride) return false; Object.assign(chair, c); sit.now.height = chair.height;
    Object.assign(spotNow, { x: chair.x + Math.sin(chair.h) * SEAT.back, z: chair.z + Math.cos(chair.h) * SEAT.back, h: chair.h }); return true;
  }
  const offSeat = () => { if (seat && !seat.squat) seat = null; }; // she was on her way to a seat, and now she isn't
  // half-squats where she stands to look at something on the floor, until squat(false); from a walk, once she's there
  function squat(on = true) {
    if (!on) { if (seat?.squat) seat = null; if (sit?.now.squat) sit.stand(); return true; }
    if (!walker || sit && !sit.now.squat) return false;
    if (!sit) seat = { squat: true }; else if (sit.leaving) return false;
    return true;
  }
  // rides along in a car's seat, belt on, until ride(null). x, z: the middle of the seat; h: which way the car faces; the rest: makeRide in sit.js
  let belt = null;
  function ride(at) {
    if (!walker) return false;
    belt?.dispose(); belt = null; if (!at) { if (sit?.now.ride) sit = null; return true; }
    const far = SEAT.back * RIDE.back; putAt(at.x + Math.sin(at.h) * far, at.z + Math.cos(at.h) * far, at.h); sit = makeRide(at); hung = 0;
    for (let i = 0; i < 20; i++) step(0.05); // settled before you see her
    belt = makeBelt(THREE, vrm, bone, sit.out); scene.add(belt.group); belt.update(); return true;
  }
  function putAt(x, z, h) { if (belt) { belt.dispose(); belt = null; } trip = null; after = null; sit = seat = chair = null; legsGo = 0; Object.assign(spotNow, { x, z, h }); }
  // one picture of her in the room; draws nothing but her and her shadow
  function frame(dt) {
    if (!vrm) return;
    if (after && !trip && !sit) { const next = after; after = null; walkTo(...next); }
    lastDt = Math.min(dt, 0.1); step(lastDt); steppedAt = performance.now(); roomLight.live(t, camera); castShadow(); roomLight.own(sun);
    // on a seat: her shadow there and on the floor in front, a dark touch where she sits and a faint one under her legs
    const on = sit && chair && !sit.now.squat && !sit.now.ride ? smooth01(sit.now.low * 1.4) : 0, sx = Math.sin(spotNow.h), sz = Math.cos(spotNow.h); floor.material.opacity = seatTop.material.opacity = cast.dark; sits.value.set(sx, sz, on ? sit.now.height : 0.4, on); seatTop.visible = onSeat.visible = underLegs.visible = on > 0.02;
    if (on > 0.02) { onSeat.position.set(-sx * 0.45, sit.now.height + 0.004, -sz * 0.45); seatTop.position.set(-sx * SEAT.back, sit.now.height + 0.002, -sz * SEAT.back); underLegs.position.set(sx * 0.02, 0.003, sz * 0.02); onSeat.rotation.y = underLegs.rotation.y = spotNow.h; onSeat.material.opacity = 0.5 * on; underLegs.material.opacity = 0.2 * on; }
    floor.visible = !sit?.now.ride && !aloft; feetDark.forEach(([b, m, o]) => { m.visible = floor.visible;  b.getWorldPosition(you); b.getWorldDirection(lookWay); const high = Math.max(0, you.y - 0.09); m.rotation.y = Math.atan2(lookWay.x, lookWay.z); m.position.x = you.x + Math.sin(m.rotation.y) * 0.045; m.position.z = you.z + Math.cos(m.rotation.y) * 0.045; m.material.opacity = o * Math.max(0, 1 - high * 9); });
    if (pours || shower?.much > 0) { shower ||= makeShower(THREE, scene); shower.update(lastDt, sit?.now.ride ? 0 : pours, camera, spotNow, umbrella?.cover, Math.min(1, sky.intensity / PLAIN_LIGHT.hemi[2])); } // the rain between you and her (shower.js)
    if (aloft !== 'away') renderer.render(scene, camera);
  }

  // her standing height in metres, from the model's world-space bounds (scale included), floor to top of head/hair
  function height() {
    if (!vrm) return 0;
    vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene, true);
    return Math.round((box.max.y - Math.min(0, box.min.y)) * 1000) / 1000;
  }
  // Pictures of her for describing her look: a head-and-shoulders view and a full-body view.
  function snapshot() {
    if (!vrm) return null;
    const shots = {};
    shine(PLAIN_LIGHT, 1); // plain light, so a warm or blue room doesn't change how her clothes are described
    const cam = new THREE.PerspectiveCamera(24, 0.75, 0.1, 20);
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const views = { bust: [0.7, frameY - 0.1], full: [frameY + 0.35, (frameY + 0.3) / 2] };
    const prevMood = mood; mood = 'neutral'; const prevYaw = vrm.scene.rotation.y; vrm.scene.rotation.y = 0; const hadSpecs = specs.on; specs.show(false);
    for (const [k, [hgt, cy]] of Object.entries(views)) {
      renderer.setSize(384, 512, false);
      cam.position.set(0, cy, hgt / (2 * half)); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      shots[k] = canvas.toDataURL('image/jpeg', 0.82);
    }
    mood = prevMood; vrm.scene.rotation.y = prevYaw; specs.show(hadSpecs); shine(lit, 1); fit();
    const mats = new Set();
    vrm.scene.traverse((o) => { const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.name && mats.add(x.name)); });
    const meta = vrm.meta || {};
    return { ...shots, height: height(), hints: { name: meta.name || meta.title || '', materials: [...mats].slice(0, 40) } };
  }
  const inRoom = space && { frame, stroll, landings, rescale, get strolling() { return !!trip?.steer; }, walkTo(...a) { offSeat(); return walkTo(...a); }, sitOn, settle, get fixed() { return fixed; }, set fixed(on) { fixed = !!on; }, turn(a) { if (fixed && !trip && !sit) spotNow.h += a; }, standUp() { offSeat(); sit?.stand(); }, get chair() { return chair; }, get sitting() { return !!sit && !sit.now.squat && !sit.now.ride && !sit.leaving; }, get seating() { return !!(seat && !seat.squat); }, squat, ride, get aloft() { return aloft; }, set aloft(on) { aloft = on; }, get riding() { return !!sit?.now.ride; }, get squatting() { return !!(sit?.now.squat || seat?.squat); }, putAt, spot: spotNow, rig, camera, renderer, scene, THREE, headAt: () => frameY, get walking() { return !!trip; }, get brisk() { return brisk; }, set brisk(k) { brisk = k; }, get felt() { return feel && { did: feel.log.slice(-6), close: +feel.close.toFixed(2), sun: +(felt?.squint || 0).toFixed(2) }; } }, all = { step, draw() { renderer.render(scene, camera); finish?.(); }, setMood(m) { m = MOOD[m] ? m : 'neutral'; if (m !== mood) { mood = m; moodAge = t < 1 ? 99 : 0; } }, setIntensity(k) { intensity = k; }, react(name, after) { reactions.mark(name, after); }, setClipZoom(z) { clipZ = Math.min(2.2, Math.max(0.6, z)); fit(); return clipZ; }, perform(name, n) { return reactions.start(name, 'asked', n); }, get moves() { return movesAt.slice(); }, dropReactions() { reactions.clear(); }, setLight(l) { lit = l; if (vrm) litFor = 1.2; else shine(l, 1); }, snapshot, height, stats, glasses: () => !!specs?.on, umbrella(on) { umbrella?.set(on); }, rainOn(on, falls = 0) { umbrella?.rain(on); pours = falls; }, get umbrellaUp() { return !!umbrella?.on; }, hat(on) { hat?.set(on); umbrella?.room(on ? 0.065 : 0); } };
  return space ? Object.defineProperties(all, Object.getOwnPropertyDescriptors(inRoom)) : all; // not a spread: that would read each getter once and keep it
}
