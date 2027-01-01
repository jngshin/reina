// Real things hide her: she walks behind your couch and it covers her legs (room page only).
//
// A small model works out how far off everything in the camera's picture is (hide-worker.js). That's slow on a phone, one or two
// pictures a second. But furniture doesn't move, so each answer becomes a thin skin over the room, standing where the room is, and
// the tracking keeps it there while you move. Whatever of her lies behind that skin is wiped out of her picture.
//
// It's off until you switch it on, and then costs nothing: no worker, no model. It looks after the phone by itself. It only looks again when you've moved, rests between looks, and measures its own cost: when
// the video gets choppier while it works, it rests longer, and if that doesn't help it stops for good. If the page ever dies while
// it's on, it stays off on that phone for a week. It lets go of its memory while a finished take is read and shown.
const W = 196, H = 350, ASKED = 'reina.space.hiding', TRIED = 'reina.space.hide', WEEK = 7 * 864e5, SLOW = 1800; // SLOW: ms for one look; beyond that it's of no use

// Is it too much for this phone? Compares the time from one picture to the next while the model works with the time while it rests.
export function makeCost() {
  let busy = [], idle = [], rest = 1, slow = 0, bad = 0;
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return {
    get rest() { return rest; }, get over() { return slow > 2 || bad > 2; },
    took(ms) { slow = ms > SLOW ? slow + 1 : 0; },
    step(dt, working) {
      if (dt > 0.25) return; (working ? busy : idle).push(dt); if (busy.length < 150 || idle.length < 60) return;
      const worse = mean(busy) / mean(idle); busy = []; idle = []; if (worse > 1.15 && ++bad) rest = Math.min(4, rest * 2); else bad = Math.max(0, bad - 1);
    },
  };
}

export function makeHide(note = () => {}) {
  let THREE = null, her = null, worker = null, state = 'off', why = '', asked = null, sheets = [], front = 0, cost = makeCost(), at = 0, lastMs = 0, looks = 0, missed = 0, from = null, openAt = 0; // state: off, opening, on, resting
  let use = false; try { use = localStorage[ASKED] === '1'; const was = JSON.parse(localStorage[TRIED] || 'null'); if (was?.at && Date.now() - was.at < WEEK) why = 'the page stopped while it was on'; else if (was) localStorage.removeItem(TRIED); } catch (_) {} // off until it's asked for (Shin, Dec 28 2026): it takes about 210 MB. Settings has the same switch
  const flag = (on) => { try { if (why) return; if (on) localStorage[TRIED] = JSON.stringify({ at: Date.now() }); else localStorage.removeItem(TRIED); } catch (_) {} }; // while it's there, the page is alive and this is running
  addEventListener('pagehide', () => flag(false)); document.addEventListener('visibilitychange', () => { if (worker) flag(!document.hidden); });

  /* ---------- the skin ----------
     Drawn after her, and only where it's nearer than she is: there it takes her picture away, down to nothing. */
  function sheet() {
    const g = new THREE.PlaneGeometry(1, 1, W - 1, H - 1), m = new THREE.ShaderMaterial({
      uniforms: { size: { value: 1 }, on: { value: 0 }, lens: { value: new THREE.Vector4() }, turn: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() }, gap: { value: 0.3 }, seat: { value: new THREE.Vector3() }, moved: { value: 0 } },
      vertexShader: `attribute float far, skin; uniform float size, gap; uniform vec4 lens; uniform mat3 turn; uniform vec3 eye; varying float vSkin, vFar; varying vec3 vAt;
        void main() { vec3 r = turn * vec3((uv.x * 2. - 1. + lens.z) / lens.x, (uv.y * 2. - 1. + lens.w) / lens.y, -1.); vAt = (eye + r * far) * size; vSkin = skin; vFar = far;
          vec4 p = modelViewMatrix * vec4(vAt, 1.); p.xyz *= 1. + gap / max(.2, -p.z); gl_Position = projectionMatrix * p; }`, // gap: how much nearer than her it has to be, because the lengths are never exact
      fragmentShader: `uniform float on, moved; uniform vec3 seat; varying float vSkin, vFar; varying vec3 vAt;
        void main() { float a = on * smoothstep(.04, .1, vAt.y) * smoothstep(.4, .5, vFar) * (1. - smoothstep(9., 11., vFar)) * (1. - vSkin * moved); if (seat.z > 0.) a *= smoothstep(.75, .95, distance(vAt.xz, seat.xy)); if (a < .01) discard; gl_FragColor = vec4(0., 0., 0., a); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    const far = new THREE.BufferAttribute(new Float32Array(W * H), 1), skin = new THREE.BufferAttribute(new Float32Array(W * H), 1); far.usage = skin.usage = THREE.DynamicDrawUsage; g.setAttribute('far', far); g.setAttribute('skin', skin); g.deleteAttribute('normal');
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1000; o.visible = false; her.rig.add(o); return { o, far, skin, u: m.uniforms, size: 1, to: 0 };
  }

  /* ---------- the model ---------- */
  const call = (fn) => (...a) => { try { return fn(...a); } catch (e) { stop('hide', e); } };
  function open() {
    if (worker) return; state = 'opening'; openAt = performance.now(); flag(true);
    worker = new Worker(new URL('./hide-worker.js?v=20270101060758', import.meta.url), { type: 'module' }); const mine = worker;
    worker.onerror = (e) => mine === worker && stop('its worker didn’t start', e); worker.onmessage = call(({ data: m }) => {
      if (mine !== worker) return; if (m.error) return stop(m.error, new Error(m.error)); if (m.ready) { state = 'on'; return; }
      const a = asked; asked = null; at = performance.now(); lastMs = Math.round(m.ms); looks++; cost.took(m.ms); if (cost.over) return stop('too slow on this phone');
      from = m.fit; if (!a || a.gone) return; if (!m.depth) { missed++; if (missed > 2) for (const s of sheets) s.to = 0; return; } missed = 0; // it doesn't know how far off things are: better all of her than a wrong piece of her missing
      sheets.length || sheets.push(sheet(), sheet()); front = 1 - front; const s = sheets[front], u = s.u, last = sheets[1 - front];
      s.far.array.set(new Float32Array(m.depth)); s.skin.array.set(new Float32Array(m.skin)); s.far.needsUpdate = s.skin.needsUpdate = true;
      s.size = a.size; s.eye = a; u.lens.value.set(...a.p); u.turn.value.set(...a.turn); u.eye.value.set(...a.at); s.to = 1; last.to = 0; u.on.value = last.u.on.value > 0.5 ? 1 : 0; // over the old one at once, so nothing of her flickers back in
    });
  }
  function shut() { if (!worker) return; worker.terminate(); worker = null; asked = null; if (state !== 'off') state = 'resting'; flag(false); }
  function stop(reason, e) { shut(); why = reason; state = 'off'; for (const s of sheets) s.to = 0; if (e) note('hide', e); }
  const forget = () => { if (asked) asked.gone = true; for (const s of sheets) { s.to = s.u.on.value = 0; s.eye = null; s.o.visible = false; } };

  return {
    wear(avatar) { her = avatar; THREE = avatar.THREE; }, forget, shut,
    get on() { return use && !why; }, set on(yes) { use = yes; why = ''; cost = makeCost(); state = 'off'; try { localStorage[ASKED] = yes ? '1' : '0'; localStorage.removeItem(TRIED); } catch (_) {} if (!yes) { shut(); state = 'off'; forget(); } },
    get log() { return { state: !use ? 'switched off' : state, why, ms: lastMs, looks, rest: cost.rest, fit: from }; },
    // Once for every picture, just before she's drawn. can: it makes sense now. dark: the lights are out, and what it saw before still stands. o: {feed, size, dark, points: () => [[u, v, metres ahead]]}
    step: call((dt, can, o) => {
      const t = performance.now(), c = her.camera, m = c.matrixWorld.elements; if (use && !why) { if (can && !worker && t - at > 1500) open(); if (state === 'on') cost.step(dt, !!asked); }
      for (const s of sheets) { // over the last look, or away
        const u = s.u; u.on.value += Math.sign(s.to - u.on.value) * Math.min(Math.abs(s.to - u.on.value), dt / 0.3); s.o.visible = can && u.on.value > 0.01; if (!s.eye) continue;
        u.size.value = s.size / o.size; const way = Math.hypot(...s.eye.at.map((x, i) => x * u.size.value - c.position.getComponent(i))); u.moved.value = Math.min(1, way / 0.12); const ch = her.sitting || her.seating ? her.chair : null; u.gap.value = ch ? 0.45 : 0.28; u.seat.value.set(ch?.x || 0, ch?.z || 0, ch ? 1 : 0);
      }
      if (!can || o.dark || state !== 'on' || asked || t - at < Math.max(350, lastMs * 0.8) * cost.rest) return;
      const s = sheets[front], e = s?.eye; if (e && s.to && t - e.t < 2500 && Math.hypot(...e.at.map((x, i) => x * s.size / o.size - c.position.getComponent(i))) < 0.06 && m[8] * e.m[8] + m[9] * e.m[9] + m[10] * e.m[10] > 0.9986) return; // still the same view, within 3 degrees
      const f = o.feed, w = f.videoWidth || f.width, h = f.videoHeight || f.height, k = Math.min(w / W, h / H), p = c.projectionMatrix.elements; if (!w) return;
      const q = c.position, a = asked = { t, size: o.size, at: [q.x, q.y, q.z], m: [...m], turn: [0, 4, 8, 1, 5, 9, 2, 6, 10].map((i) => m[i]), p: [p[0], p[5], p[8], p[9]] };
      createImageBitmap(f, (w - W * k) / 2, (h - H * k) / 2, W * k, H * k, { resizeWidth: W, resizeHeight: H }).then((picture) => { if (asked !== a || !worker) return picture.close(); worker.postMessage({ picture, eye: { p: a.p, up: a.turn.slice(3, 6), high: a.at[1] }, points: o.points() }, [picture]); }).catch((e) => stop('the picture', e));
    }),
  };
}
