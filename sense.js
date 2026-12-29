// What light there is in your real room (?space=1), worked out from the camera's picture alone, so that Reina is lit from
// where the light really comes from and her shadow falls the right way. A web page isn't told any of this by the phone.
//
// Every picture is read as a handful of rays, each with a direction in the room, and what they saw is kept on a coarse globe
// around her. A window you looked at a moment ago still lights her after you've turned away. Four things need care:
//   exposure  the camera turns itself down at a bright window. What two pictures share tells how much, so they can be compared.
//   colour    a wooden floor is orange in any light, so the light's own colour is read off grey and white things only.
//   unseen    where you never looked she gets a plain ceiling light: with little seen, she looks as she always did.
//   the sun   is hardly ever in the picture. Where it stands follows from the time, the place and the compass, and whether she
//             stands in it from how bright the ground at her feet is beside the sky.
const LON = 24, LAT = 12, N = LON * LAT, RAD = Math.PI / 180;
const EYES = 1.45, CEILING = 2.5, AWAY = 4, CHEST = 1.15; // metres. How far off a wall is, the picture doesn't say: a guess that fits most rooms
const FORGET = 90, FAR_OFF = 4; // seconds and metres after which about a third of what was seen still counts
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b, unit = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A camera squeezes bright things together near white. This spreads them out again, so that a window counts for what it is.
const full = (r, g, b) => 1 / (1.08 - Math.min(0.96, Math.max(r, g, b)));
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const CELLS = Array.from({ length: N }, (_, i) => { const el = ((Math.floor(i / LON) + 0.5) / LAT - 0.5) * Math.PI, az = ((i % LON + 0.5) / LON * 2 - 1) * Math.PI; return { d: [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], w: Math.cos(el) }; });
const cellOf = (d) => Math.min(LAT - 1, Math.floor((Math.asin(clamp(d[1], -1, 1)) / Math.PI + 0.5) * LAT)) * LON + Math.min(LON - 1, Math.floor((Math.atan2(d[0], d[2]) / Math.PI / 2 + 0.5) * LON));

// Where the sun stands: el degrees over the horizon, az degrees clockwise from north. Good to about half a degree.
export function sunAt(ms, lat, lon) {
  const d = ms / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.44 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), h = (280.46062 + 360.98564737 * d + lon) * RAD - ra, p = lat * RAD;
  return { el: Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(h)) / RAD, az: (Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(h)) / RAD + 360) % 360 };
}

export function makeSense() {
  const seen = new Float32Array(N * 3), sure = new Float32Array(N), sum = new Float32Array(N * 4), burnt = new Float32Array(N);
  const spots = new Float32Array(N * 3), off = new Float32Array(N); // roughly where in the room each of them is, so that a lamp she walks past comes to be on her other side
  let gain = 1, last = null, sky = null, ground = [], feet = null, north = null, north2 = 0, place = null, white = [1, 1, 1];
  function reset() { sure.fill(0); gain = 1; last = sky = feet = north = null; north2 = 0; ground = []; white = [1, 1, 1]; }

  // One small picture. px: its pixels, w x h of them, four numbers each. ray(u, v): which way the room lies there, u and v 0 to 1
  // across and down. at: where the phone is, {x, z}. feet: where in the picture she stands, [u, v], if that's in it.
  function see(t, px, w, h, ray, at, spot) {
    let any = 0; for (let i = 0; i < px.length; i += 4) any += px[i + 1]; if (any < px.length / 4 * 3) return; // black: the camera is only starting, or covered
    if (last) { const k = Math.exp(-(t - last.t) / FORGET - Math.hypot(at.x - last.x, at.z - last.z) / FAR_OFF); for (let i = 0; i < N; i++) sure[i] *= k; }
    last = { t, ...at }; sum.fill(0); burnt.fill(0); const floor = [], grey = [0, 0, 0, 0], blue = [0, 0, 0]; let up = 0, skies = 0, near = [0, 0, 0], nearN = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, u = (x + 0.5) / w, v = (y + 0.5) / h, d = ray(u, v), c = cellOf(d), r = LINEAR[px[i]], g = LINEAR[px[i + 1]], b = LINEAR[px[i + 2]], hot = px[i] > 246 && px[i + 1] > 246 && px[i + 2] > 240, k = full(r, g, b);
      sum[c * 4] += r * k; sum[c * 4 + 1] += g * k; sum[c * 4 + 2] += b * k; sum[c * 4 + 3]++; if (hot) burnt[c]++;
      const top = Math.max(px[i], px[i + 1], px[i + 2]), dull = Math.max(0, 1 - (top - Math.min(px[i], px[i + 1], px[i + 2])) / (top + 1) / 0.32); if (!hot && top > 40) { const l = dull * dull; grey[0] += r / (r + g + b) * l; grey[1] += g / (r + g + b) * l; grey[2] += b / (r + g + b) * l; grey[3] += l; }
      if (d[1] > 0.12) { up++; if (b > 0.12 && b > r * 1.35 && b > g * 1.08 && g > r) { skies++; blue[0] += r; blue[1] += g; blue[2] += b; } }
      if (d[1] < -0.2) floor.push(lum(r, g, b));
      if (spot && Math.abs(u - spot[0]) < 0.11 && Math.abs(v - spot[1]) < 0.05) { near[0] += r; near[1] += g; near[2] += b; nearN++; }
    }
    { const k = Math.min(0.3, grey[3] / (w * h) * 1.5); if (grey[3]) white = white.map((x, j) => x + (grey[j] / grey[3] * 3 - x) * k); }
    // how much the camera turned itself up or down since: the middle one of all the places seen both times
    const same = []; for (let c = 0; c < N; c++) { const n = sum[c * 4 + 3]; if (n > 1 && sure[c] > 0.2 && burnt[c] < n * 0.3) { const now = lum(sum[c * 4], sum[c * 4 + 1], sum[c * 4 + 2]) / n, was = lum(seen[c * 3], seen[c * 3 + 1], seen[c * 3 + 2]); if (now > 0.002 && was > 0.0005) same.push(was / now); } }
    if (same.length > 3) gain = clamp(same.sort((a, b) => a - b)[same.length >> 1], gain / 3, gain * 3) ** 0.9; // a little back toward 1 each time: walking about, small errors would add up and fade the lamps she has seen
    for (let c = 0; c < N; c++) { const n = sum[c * 4 + 3]; if (!n) continue;
      const k = sure[c] < 0.05 ? 1 : 0.45, hot = burnt[c] > n * 0.5; for (let j = 0; j < 3; j++) { const now = sum[c * 4 + j] / n * gain, was = seen[c * 3 + j]; seen[c * 3 + j] = hot && k < 1 ? Math.max(was, now) : was + (now - was) * k; } // a burnt out window only says "at least this bright"
      sure[c] = Math.max(sure[c], Math.min(1, 0.3 + n / 6));
      const { d } = CELLS[c], y = at.y ?? EYES, far = Math.min(AWAY, d[1] > 0.05 ? (CEILING - y) / d[1] : d[1] < -0.05 ? -y / d[1] : AWAY); off[c] = far; spots[c * 3] = at.x + d[0] * far; spots[c * 3 + 1] = y + d[1] * far; spots[c * 3 + 2] = at.z + d[2] * far;
    }
    if (up > w * h * 0.04) { const part = skies / up; sky ||= { part: 0, l: 0, t }; sky.part += (part - sky.part) * 0.4; if (skies > 3) { sky.l = lum(...blue) / skies * gain; sky.t = t; } } // open sky, and how bright
    if (floor.length > 12) { for (const l of floor) ground.push(l * gain); if (ground.length > 1500) ground.splice(0, ground.length - 1500); }
    if (nearN) { const l = lum(...near) / nearN * gain; feet = feet === null ? l : feet + (l - feet) * 0.6; }
  }
  // yaw: which way the phone looks in the room, as (sin, cos) of it are x and z. bearing: the same by its compass, clockwise from north
  function compass(yaw, bearing) { const a = yaw + bearing * RAD, k = north2 ? 0.05 : 1; north ||= [0, 0]; north[0] += (Math.sin(a) - north[0]) * k; north[1] += (Math.cos(a) - north[1]) * k; north2++; }
  function here(lat, lon) { place = { lat, lon }; }

  // whether she stands in the sun (0 to 1) and which way that is, from her
  function sunny(ms) {
    if (!sky || sky.part < 0.06 && last.t - sky.t > 20 || !sky.l) return null; const s = place && sunAt(ms, place.lat, place.lon); if (s && s.el < 3) return null;
    const g = ground.length > 60 ? [...ground].sort((a, b) => a - b) : null, lo = g && g[Math.floor(g.length * 0.12)], hi = g && g[Math.floor(g.length * 0.88)], l = feet ?? (g && g[g.length >> 1]); if (l === null || l === undefined) return null;
    const bySky = smooth(0.75, 1.5, l / sky.l), byGround = g && hi / lo > 2.6 ? smooth(0.35, 0.65, Math.log(l / lo) / Math.log(hi / lo)) * smooth(0.45, 0.8, hi / sky.l) : 0, on = Math.max(bySky, byGround) * smooth(0.02, 0.1, sky.part);
    const az = s && north2 > 5 && Math.hypot(...north) > 0.7 ? Math.atan2(...north) - s.az * RAD : null; // as a yaw in the room
    return { on, el: s ? s.el : null, yaw: az };
  }

  // What falls on her. to: the way from her to the camera. ms: the time of day. null until something has been seen.
  // her: where she stands, {x, z}; without it, or under the open sky, all light counts as coming from far off.
  function read(to, ms, her) {
    const inside = her && !(sky && sky.part > 0.06), D = CELLS.map(({ d }, c) => { if (!inside || sure[c] <= 0.02) return { d, near: 1 }; const v = [spots[c * 3] - her.x, spots[c * 3 + 1] - CHEST, spots[c * 3 + 2] - her.z], l = Math.max(0.7, Math.hypot(...v));
      return { d: unit(v), near: clamp(((off[c] + 0.6) / (l + 0.6)) ** 1.6, 0.3, 3) }; }); // near: how much more of it she gets than you do
    let logs = 0, n = 0; const all = [0, 0, 0]; for (let c = 0; c < N; c++) if (sure[c] > 0.02) { const k = sure[c] * CELLS[c].w, l = lum(seen[c * 3], seen[c * 3 + 1], seen[c * 3 + 2]); logs += Math.log(l + 0.001) * k; n += k; for (let j = 0; j < 3; j++) all[j] += seen[c * 3 + j] * k; }
    if (!n) return null; const most = 3 * Math.exp(logs / n), hue = all.map((x) => x / (lum(...all) || 1));
    let usual = 0; for (let c = 0; c < N; c++) if (sure[c] > 0.02) usual += Math.min(most, lum(seen[c * 3], seen[c * 3 + 1], seen[c * 3 + 2])) * sure[c] * CELLS[c].w / n; // how bright it is around you, lamps and windows left out: only those say where the light comes from
    // the light's middle (mean) and its way (lean), per colour; what was never seen is a room with its light in the ceiling
    const mean = [0, 0, 0], lean = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let total = 0;
    for (let c = 0; c < N; c++) { const { w } = CELLS[c], { d, near } = D[c], k = sure[c]; total += w; for (let j = 0; j < 3; j++) { const l = (seen[c * 3 + j] * k * near + usual * hue[j] * (1 + 0.8 * d[1]) * (1 - k)) * w; mean[j] += l; for (let a = 0; a < 3; a++) lean[j][a] += l * d[a]; } }
    for (let j = 0; j < 3; j++) { mean[j] /= total; for (let a = 0; a < 3; a++) lean[j][a] /= total; }
    const known = clamp(0.35 + 1.6 * (n / total - 0.1), 0.35, 1); for (const l of lean) { l[0] *= known; l[2] *= known; } // one lamp in the only corner you've shown her may not be the brightest, so it counts fully once you've looked around
    const whole = lum(...mean), way = [0, 1, 2].map((a) => lum(lean[0][a], lean[1][a], lean[2][a])), side = clamp(2 * Math.hypot(...way) / whole, 0, 1); // side: 0 = from everywhere, 1 = all from one side
    const on = (dir) => mean.map((m, j) => Math.max(0.12 * m, m + 2 * dot(lean[j], dir))), sun = sunny(ms); // the light on something that faces that way
    let from = unit(way), power = side;
    if (sun?.on > 0.02) { const el = clamp(sun.el ?? 45, 14, 75) * RAD, flat = unit([way[0], 0, way[2]]), z = sun.yaw === null ? flat : [Math.sin(sun.yaw), 0, Math.cos(sun.yaw)], d = [z[0] * Math.cos(el), Math.sin(el), z[2] * Math.cos(el)]; from = unit(from.map((x, i) => x * (1 - sun.on) + d[i] * sun.on * 2)); power = side + (1 - side) * sun.on; }
    const mid = ground.length > 60 ? [...ground].sort((a, b) => a - b)[ground.length >> 1] : null, step = feet && mid ? feet / mid : 1; // she stepped into a darker or lighter patch
    return { white, from, side: power, sun: sun ? sun.on : 0, outside: !!sun, sunSure: !!sun && sun.yaw !== null, front: on(to).map((x) => x / gain), behind: on(to.map((x) => -x)).map((x) => x / gain), mean: mean.map((x) => x / gain), on: (d) => on(d).map((x) => x / gain), step };
  }
  return { see, read, compass, here, reset, get log() { return { gain: +gain.toFixed(2), seen: +(sure.reduce((s, k, i) => s + k * CELLS[i].w, 0) / CELLS.reduce((s, c) => s + c.w, 0)).toFixed(2), sky: sky && +sky.part.toFixed(2), north: north2 }; } };
}

// The same as light for avatar.js: base is the plain light of rooms.js, to the way from her to the camera, right the way to the
// picture's right. How strong each part may get was set by eye, so that her face always stays clear, also against a window.
const hex = (c, most = 1) => c.reduce((n, x) => n << 8 | Math.round(clamp(x / most, 0, 1) * 255), 0), pale = (c, k) => { const l = lum(...c) || 1; return c.map((x) => 1 + (clamp(x / l, 0.5, 1.6) - 1) * k); };
// more: how strongly the room shows on her. 0 is a hint of it, 1 clearly to be seen, 2 like a film.
export function lightOn(r, base, to, right, more = 0) {
  const s = r.sun, shade = r.outside ? 1 - s : 0, front = lum(...r.front), back = lum(...r.behind), all = lum(...r.mean), bright = (0.65 * front + 0.35 * all) ** (1 / 2.2);
  const power = clamp((0.58 - 0.16 * more + bright * (0.95 + 0.4 * more)) * clamp(r.step ** (0.4 + 0.2 * more), 0.8 - 0.12 * more, 1.15 + 0.1 * more), 0.5 - 0.1 * more, 1.06 + 0.1 * more) * (1 + 0.12 * s) * (1 - 0.12 * shade), tint = pale(r.white, 0.45), top = Math.max(...tint), dye = ([c, p, at], k = 1) => [hex([c >> 16 & 255, c >> 8 & 255, c & 255].map((x, i) => x * tint[i] / top), 255), p * power * k, at];
  const f = r.from, k = Math.min(0.8, r.side * 1.15), key = unit([0, 1, 2].map((i) => f[i] * k + (to[i] * 0.75 + (i === 1 ? 0.6 : 0) + right[i] * 0.35) * (1 - k))).map((x) => x * 2.2); // never quite from behind her
  const flat = f.map((x, i) => x - to[i] * dot(f, to)), aslant = Math.hypot(...flat), across = unit(flat), A = r.on(across), B = r.on(across.map((x) => -x)), low = r.on([0, -1, 0]), high = r.on([0, 1, 0]), soft = (c, by, a, z) => pale(c.map((x, i) => x / r.mean[i]), 0.35).map((x) => clamp((lum(...c) / by) ** (0.55 + 0.6 * more) * x, a, z)), mid = (lum(...A) + lum(...B)) / 2;
  const near = soft(A, mid, 1, 1.24 + 0.2 * more), far = soft(B, mid, 0.5 - 0.15 * more, 1), sunny = [1.14, 1.1, 1.05].map((x) => x + 0.18 * more), shady = [0.74, 0.71, 0.74].map((x, i) => x - (i === 2 ? 0.18 : 0.22) * more), part = s * (1 - 0.5 * Math.max(0, dot(f, to)));
  const mix = (a, b, x) => a.map((v, i) => v + (b[i] - v) * x), against = smooth(0.95, 2.2, back / front) + s * smooth(0.1, -0.5, dot(f, to)); // against: the light is behind her
  const edge = (2.4 + 3 * s) * (1 + 0.1 * more) * clamp(against + 0.35 * r.side, 0, 1), warm = pale(A, 0.7), cool = pale(B, 0.7);
  return {
    key: dye([base.key[0], base.key[1], key], 1 - 0.18 * clamp(against, 0, 1)), rim: dye([base.rim[0], base.rim[1], unit([0, 1, 2].map((i) => (f[i] * k - to[i] * 0.8 + (i === 1 ? 0.6 : 0)))).map((x) => x * 2)], 0.6 + 0.5 * clamp(against, 0, 1)), fill: dye(base.fill), hemi: [dye([base.hemi[0], 1])[0], dye([base.hemi[1], 1])[0], base.hemi[2] * power * (1 + 0.4 * shade)],
    fall: { from: [1, 0], to: f, near: mix(near, sunny, part), far: mix(far, shady, part), edge: [hex(s > 0.4 ? [1, 0.96, 0.89] : warm, Math.max(...warm)), edge], back: [hex(cool, Math.max(...cool)), edge * (1 - 0.7 * aslant)], low: soft(low, (lum(...low) + lum(...high)) / 2, 0.72 - 0.08 * more, 1), hard: 0.35 * more, shade: Math.min(0.7, more * (0.28 + 0.12 * s)), shine: pale(A, 0.5).map((x) => clamp(x * (0.55 + bright * 0.6), 0.4, 1.1)) },
    // her shadow: dark and sharp in the sun, a soft one that leans away from a window, a faint one where light comes from everywhere
    cast: { from: s > 0.02 ? f : unit([f[0] * r.side, Math.max(0.35, f[1] * r.side + (1 - r.side)), f[2] * r.side]), dark: 0.24 + 0.16 * Math.min(1, r.side * 1.5) + 0.22 * s, soft: 1 - s },
  };
}
