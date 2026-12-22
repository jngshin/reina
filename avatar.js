// Reina's 3D body: loads a VRM with three-vrm and drives idle motion, blinking,
// mood expressions and lip sync. The drawn SVG portrait stays as a fallback.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

// mood tag -> VRM expression weights (VRM 1.0 presets; custom ones used if the model has them)
const MOOD = {
  neutral:   { relaxed: 0.25, happy: 0.12 },
  smug:      { relaxed: 0.7, happy: 0.35, smug: 1 },
  annoyed:   { angry: 0.75, relaxed: 0.05 },
  flustered: { surprised: 0.55, happy: 0.45, blush: 1 },
  happy:     { happy: 1 },
  thinking:  { relaxed: 0.35, surprised: 0.1, gum: 1 },
};
const MOOD_KEYS = ['happy', 'angry', 'sad', 'relaxed', 'surprised', 'smug', 'blush', 'gum'];

export function startAvatar({ canvas, url, data, onProgress, onReady, onFail, onSpin }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { onFail?.(e); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const light = new THREE.DirectionalLight(0xffffff, 2.2);
  light.position.set(0.6, 1.4, 1.6);
  scene.add(light, new THREE.AmbientLight(0xffffff, 0.45));
  const gaze = new THREE.Object3D();
  scene.add(gaze);

  let intensity = 1;
  let vrm = null, mood = 'neutral', head = null, frameY = 1.35;
  // spin her by dragging (finger or mouse); a tap still goes through as a tap
  let yaw = 0, yawVel = 0, dragging = false, dragX = 0, moved = 0, lastMove = 0, gestTurn = 0, spun = false, justDragged = false, lastT = 0;
  canvas.addEventListener('pointerdown', (e) => { if (!vrm) return; dragging = true; dragX = e.clientX; moved = 0; gestTurn = 0; spun = false; yawVel = 0; lastT = performance.now(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragX; dragX = e.clientX; moved += Math.abs(dx);
    if (moved < 8) return;
    e.preventDefault();
    const d = dx * 0.012, now = performance.now();
    yaw += d; gestTurn += Math.abs(d); yawVel = d / Math.max(8, now - lastT) * 16; lastT = now; lastMove = now;
  });
  const endDrag = () => { if (!dragging) return; dragging = false; if (moved >= 8) { justDragged = true; setTimeout(() => { justDragged = false; }, 400); } };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('click', (e) => { if (justDragged) { e.stopImmediatePropagation(); e.preventDefault(); justDragged = false; } }, true);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const weights = {};
  const clock = new THREE.Timer ? new THREE.Timer() : new THREE.Clock();
  let nextBlink = 2, blinkT = -1, t = 0;

  function fit() {
    const r = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // frame head and shoulders: about 0.62 m tall and 0.56 m wide, whichever needs more room
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const need = Math.max(0.62, 0.56 / camera.aspect);
    const dist = need / (2 * half);
    const cy = frameY - 0.06;
    camera.position.set(0, cy, dist);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
  }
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
    const hb = vrm.humanoid.getNormalizedBoneNode('head');
    vrm.scene.updateMatrixWorld(true);
    if (hb) { const p = new THREE.Vector3(); hb.getWorldPosition(p); frameY = p.y; head = hb; }
    if (vrm.lookAt) vrm.lookAt.target = gaze;
    restPose();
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

  function tick() {
    if (clock.update) clock.update();
    const dt = Math.min(clock.getDelta(), 0.1);
    t += dt;
    if (vrm) {
      // breathing and a slow, small sway
      const sp = bone('spine'), ch = bone('chest'), nk = bone('neck');
      if (sp) sp.rotation.x = Math.sin(t * 1.5) * 0.015;
      if (ch) ch.rotation.x = Math.sin(t * 1.5 + 0.6) * 0.012;
      const thinking = mood === 'thinking';
      if (head) {
        head.rotation.y = Math.sin(t * 0.37) * 0.06;
        head.rotation.x = Math.sin(t * 0.23) * 0.03 + (thinking ? -0.08 : 0);
        head.rotation.z = Math.sin(t * 0.29) * 0.03 + (mood === 'smug' ? 0.07 : mood === 'flustered' ? -0.05 : 0);
      }
      if (nk) nk.rotation.y = Math.sin(t * 0.31) * 0.03;
      // eyes follow the viewer; glance up and aside while thinking
      gaze.position.set(thinking ? 0.25 : Math.sin(t * 0.5) * 0.03, camera.position.y + (thinking ? 0.25 : 0), camera.position.z);

      // mood expressions ease toward their targets
      const target = MOOD[mood] || MOOD.neutral;
      for (const k of MOOD_KEYS) {
        const goal = Math.min(1, (target[k] || 0) * (k === 'blush' || k === 'gum' || k === 'smug' ? 1 : intensity));
        weights[k] = (weights[k] || 0) + (goal - (weights[k] || 0)) * Math.min(1, dt * 6);
        setExpr(k, weights[k]);
      }

      // blinking
      nextBlink -= dt;
      if (nextBlink <= 0 && blinkT < 0) { blinkT = 0; nextBlink = 2.5 + Math.random() * 4; }
      let blink = 0;
      if (blinkT >= 0) { blinkT += dt; blink = Math.sin(Math.min(1, blinkT / 0.16) * Math.PI); if (blinkT > 0.16) blinkT = -1; }
      setExpr('blink', Math.max(blink, mood === 'smug' || mood === 'annoyed' ? 0.25 : 0));

      // lip sync: follow the loudness of her voice; vary the vowel a little
      const level = window.reinaVoiceLevel ? window.reinaVoiceLevel() : 0;
      const talking = window.reinaTalking ? window.reinaTalking() : false;
      let open = level > 0 ? Math.min(1, level * 9) : talking ? (0.35 + 0.35 * Math.sin(t * 18)) : 0;
      if (open < 0.06) open = 0;
      const vowel = Math.floor(t * 7) % 5;
      setExpr('aa', open * (vowel === 0 || vowel === 3 ? 1 : 0.55));
      setExpr('oh', open * (vowel === 1 ? 0.6 : 0));
      setExpr('ih', open * (vowel === 2 ? 0.5 : 0));
      setExpr('ou', open * (vowel === 4 ? 0.5 : 0));

      if (!dragging) {
        if (Math.abs(yawVel) > 0.0005) { yaw += yawVel; gestTurn += Math.abs(yawVel); yawVel *= 0.93; lastMove = performance.now(); }
        else if (performance.now() - lastMove > 2500) { const home = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI; yaw += (home - yaw) * Math.min(1, dt * 2.5); }
      }
      if (!spun && gestTurn > 1.4) { spun = true; try { onSpin?.(); } catch (_) {} }
      vrm.scene.rotation.y = yaw;
      vrm.update(dt);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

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
    const cam = new THREE.PerspectiveCamera(24, 0.75, 0.1, 20);
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const views = { bust: [0.7, frameY - 0.1], full: [frameY + 0.35, (frameY + 0.3) / 2] };
    const prevMood = mood; mood = 'neutral'; const prevYaw = vrm.scene.rotation.y; vrm.scene.rotation.y = 0;
    for (const [k, [hgt, cy]] of Object.entries(views)) {
      renderer.setSize(384, 512, false);
      cam.position.set(0, cy, hgt / (2 * half)); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      shots[k] = canvas.toDataURL('image/jpeg', 0.82);
    }
    mood = prevMood; vrm.scene.rotation.y = prevYaw; fit();
    const mats = new Set();
    vrm.scene.traverse((o) => { const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.name && mats.add(x.name)); });
    const meta = vrm.meta || {};
    return { ...shots, height: height(), hints: { name: meta.name || meta.title || '', materials: [...mats].slice(0, 40) } };
  }
  return { setMood(m) { mood = MOOD[m] ? m : 'neutral'; }, setIntensity(k) { intensity = k; }, snapshot, height };
}
