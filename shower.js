// Rain in front of Reina, in a real room (?space=1). She is drawn on top of the camera's picture, so the real rain is only ever behind
// her. This adds what is missing: a few faint streaks between the phone and her, and small splashes where they land on her umbrella.
// It is only made the first time it rains, and costs one draw call. Lengths in metres, as everywhere in the room.
const DROPS = 720, MOST = 1080, BITS = 160; // streaks in ordinary and in heavy rain, and bits of splash at most
const HALF = 1.5, HIGH = 3.2, OUT = 0.75; // the rain falls around her, up to this far to each side, and a little toward the phone
const SHUT = 1 / 75, DRY = 0.5; // how long each picture of the camera takes, which is what makes a drop a streak; and no rain right at the phone, which you keep dry too
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export function makeShower(THREE, scene) {
  const V = () => new THREE.Vector3(), eye = V(), q = V(), n = V(), mid = V(), v = V(), inv = new THREE.Matrix4(), R = Math.random;
  const from = new Float32Array((MOST + BITS) * 3), along = new Float32Array((MOST + BITS) * 3), look = new Float32Array((MOST + BITS) * 2); // where it is, its streak, and [width, how much it shows]
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const parts = Object.entries({ from, along, look }).map(([k, a]) => { const b = new THREE.InstancedBufferAttribute(a, k === 'look' ? 2 : 3); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { tint: { value: new THREE.Color(0.86, 0.9, 0.95) } },
    vertexShader: 'attribute vec3 from, along; attribute vec2 look; varying vec2 at; varying float show; void main() { vec4 p = viewMatrix * vec4(from + along * position.y, 1.0); vec3 d = (viewMatrix * vec4(along, 0.0)).xyz, s = cross(d, p.xyz); p.xyz += s / max(length(s), 1e-6) * position.x * look.x; at = position.xy; show = look.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying vec2 at; varying float show; void main() { float a = (1.0 - at.x * at.x) * smoothstep(0.0, 0.3, at.y) * smoothstep(1.0, 0.7, at.y); gl_FragColor = vec4(tint, a * show); }' });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'Rain'; mesh.frustumCulled = false; mesh.renderOrder = 12; mesh.visible = false; scene.add(mesh);
  const drops = Array.from({ length: MOST }, () => ({ x: R() * 9, y: R() * HIGH, z: R() * 9, s: 6.3 + R() * 2.2, k: 0.45 + 0.55 * R(), under: true })), bits = Array.from({ length: BITS }, () => ({ p: V(), v: V(), t: 1, life: 0 })); let next = 0;
  const wrap = (x) => ((x + HALF) % (2 * HALF) + 2 * HALF) % (2 * HALF) - HALF;
  function splash(at, up, hard) { for (let i = 3 + (R() < 0.5); i--;) { const b = bits[next = (next + 1) % BITS]; b.p.copy(at); b.v.copy(up).multiplyScalar((0.45 + R() * 0.75) * hard); b.v.x += (R() - 0.5) * 0.9; b.v.z += (R() - 0.5) * 0.9; b.t = 0; b.life = 0.1 + R() * 0.13; } }
  let much = 0, t = 0; const lands = []; // lands: where on the umbrella the last ones landed (for tests)
  return {
    mesh, get much() { return much; }, lands,
    /* want: how hard it rains, 0 for not. spot: where she stands in the room (the scene goes along with her, the rain doesn't).
       cover: her open umbrella { m: its world matrix, r: half its width, top(r): how far below its top it is there }, or null. light: 0 to 1 */
    update(dt, want, camera, spot, cover, light = 1) {
      much += Math.max(-dt / 2.5, Math.min(dt / 2.5, want - much)); mesh.visible = much > 0.01; if (!mesh.visible) return; t += dt;
      camera.getWorldPosition(eye); const far = Math.hypot(eye.x, eye.z) || 1, ex = eye.x / far, ez = eye.z / far, cx = ex * Math.min(OUT, far / 2.4), cz = ez * Math.min(OUT, far / 2.4);
      const wx = 0.5 + 0.35 * Math.sin(t * 0.37), wz = 0.25 * Math.sin(t * 0.23 + 1), many = Math.min(MOST, Math.round(DROPS * Math.max(0.5, much))), show = Math.min(1, much * 1.4) * (0.35 + 0.65 * light) * 0.42;
      if (cover) { inv.copy(cover.m).invert(); n.set(0, 1, 0).transformDirection(cover.m); mid.set(0, cover.top(cover.r) * 0.55, 0).applyMatrix4(cover.m); }
      let k = 0; const put = (x, y, z, ax, ay, az, w, a) => { from[k * 3] = x; from[k * 3 + 1] = y; from[k * 3 + 2] = z; along[k * 3] = ax; along[k * 3 + 1] = ay; along[k * 3 + 2] = az; look[k * 2] = w; look[k * 2 + 1] = a; k++; };
      for (let i = 0; i < many; i++) {
        const d = drops[i]; d.x += wx * dt; d.z += wz * dt; d.y -= d.s * dt; let fresh = false; if (d.y < 0) { d.y += HIGH; d.x = R() * 9; d.z = R() * 9; fresh = true; }
        const rx = wrap(d.x - spot.x - cx), rz = wrap(d.z - spot.z - cz), x = rx + cx, z = rz + cz, y = d.y; let under = false;
        if (cover) { // back up the way it came: does that lead through the umbrella?
          const fall = wx * n.x - d.s * n.y + wz * n.z, s = ((x - mid.x) * n.x + (y - mid.y) * n.y + (z - mid.z) * n.z) / fall; // seconds since it passed
          if (s > 0) { q.set(x - wx * s, y + d.s * s, z - wz * s); v.copy(q).applyMatrix4(inv); const r = Math.hypot(v.x, v.z); under = r < cover.r * 0.98;
            if (under && !d.under && !fresh && s < dt * 1.5) { v.y = cover.top(r) + 0.004; v.applyMatrix4(cover.m); splash(v, n, Math.min(1.2, 0.8 + much * 0.2)); lands.push([v.x, v.y, v.z]); if (lands.length > 60) lands.shift(); } }
        }
        d.under = under; if (under) continue;
        const near = Math.hypot(x - eye.x, y - eye.y, z - eye.z), behind = -(x * ex + z * ez); // it fades out at the sides, right at the phone, and behind her, where the real rain is
        const a = show * d.k * smooth(HALF, HALF * 0.55, Math.hypot(rx, rz)) * smooth(DRY, DRY + 0.4, near) * smooth(0.7, 0.1, behind) * smooth(HIGH, HIGH - 0.5, y); if (a > 0.004) put(x, y, z, -wx * SHUT, d.s * SHUT, -wz * SHUT, 0.0011 + 0.0006 * d.k, a);
      }
      for (const b of bits) { if (b.t >= b.life) continue; b.t += dt; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const l = b.v.length() || 1, s = Math.max(0.005, l * SHUT * 0.9) / l; put(b.p.x, b.p.y, b.p.z, b.v.x * s, b.v.y * s, b.v.z * s, 0.0025, Math.min(1, show * 2.4) * (1 - b.t / b.life)); }
      g.instanceCount = k; for (const p of parts) p.needsUpdate = true;
    },
  };
}
