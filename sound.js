// Where Reina's sounds come from on the Camera page (?space=1): from where she stands in the room, seen from the phone.
// Quieter when she's far, toward your left or right ear when she's to that side. The far ear gets it a touch later, softer and duller, as real ears do.
// (The browser's own 3D sound does the same with recorded ears, but holding those took 55 MB, too much for this page on a phone.)
//   where(): {right, ahead} in metres from the phone, or null while she isn't anywhere yet (then she sounds as on the other pages)
const NEAR = 1.2, LEAST = 0.35; // metres from which on she gets quieter; how quiet she can get at most, so that she can be understood across a big room
const WIDE = 1.7; // a phone sees a narrow slice of the room, so an honest angle is hard to hear: it is widened (Shin liked it in the sample of Dec 28 2026)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// how loud she is, how bright, and the direction she's in, as the ears should have it
export function from({ right, ahead }) {
  const far = Math.hypot(right, ahead), a = far > 0.15 ? Math.atan2(right, ahead) : 0, off = Math.abs(a);
  const side = off > 2.2 ? 1.5 * (Math.PI - off) / (Math.PI - 2.2) : Math.min(1.5, off * WIDE); // right behind you she's in the middle again
  return { gain: clamp((NEAR / Math.max(NEAR, far)) ** 0.65, LEAST, 1), bright: clamp(45000 / Math.max(1, far), 5000, 18000), angle: Math.sign(a) * side };
}

// what one ear gets (0 left, 1 right) of a voice at this angle: how much, how much less of its high end in dB, how many seconds later
export function ear(angle, i) { const away = Math.max(0, Math.sin(angle) * (i ? -1 : 1)); return { gain: 1 - 0.42 * away, high: -10 * away, late: 0.00066 * away }; }

export function makeHerSound(ctx, where, every = 80) {
  const into = ctx.createBiquadFilter(), near = ctx.createGain(), both = ctx.createChannelMerger(2), out = ctx.createGain();
  into.type = 'lowpass'; into.Q.value = 0; into.frequency.value = 18000; into.channelCount = 1; into.channelCountMode = 'explicit';
  const ears = [0, 1].map((i) => { const late = ctx.createDelay(0.01), dim = ctx.createBiquadFilter(), g = ctx.createGain(); dim.type = 'highshelf'; dim.frequency.value = 1800; near.connect(late); late.connect(dim); dim.connect(g); g.connect(both, 0, i); return { late, dim, g }; }); // left, right
  into.connect(near); both.connect(out);
  let gain = 1; const to = (p, x) => p.setTargetAtTime(x, ctx.currentTime, 0.07); // glides, so that it never clicks
  function look() {
    let w = null; try { w = where(); } catch (_) {} const s = w && Number.isFinite(w.right + w.ahead) ? from(w) : { gain: 1, bright: 18000, angle: 0 };
    gain = s.gain; to(near.gain, gain); to(into.frequency, Math.min(s.bright, ctx.sampleRate * 0.45)); ears.forEach((e, i) => { const x = ear(s.angle, i); to(e.g.gain, x.gain); to(e.dim.gain, x.high); to(e.late.delayTime, x.late); });
  }
  look(); const timer = every && setInterval(look, every);
  return { in: into, out, look, get gain() { return gain; }, stop() { clearInterval(timer); } }; // gain: how much of her voice reaches the speakers, for telling its echo from you
}

/* ---------- her footsteps ----------
   sounds/steps.wav: six walking and six jogging landings of 0.3 s, soft and of no floor in particular (Shin picked "B" of four; recordings by Kenney, CC0).
   steps(): {now, rate, at, list: [{t, m, run, right, ahead, ...}]}: every landing she has planned (walk.js, beside.js). now: her walk's own clock, as it stood at performance.now() = at */
const LONG = 0.3, EACH = 6, WALKS = 0.125, JOGS = 0.342, SOON = 0.16; // how loud at 2 m: a walk was halved twice, a jog once, on Shin's word
const LATE = 0.2; // seconds a step may take to be over in the microphone, after it has ended here
export function stepAt({ m, run, right, ahead }, eyes = 1.5) { // how loud a landing is, and how far to the side. m: how much of a full step
  const far = Math.hypot(right, ahead, eyes); return { gain: (WALKS + (JOGS - WALKS) * run) * (0.35 + 0.65 * Math.min(1, m)) * (2 / Math.max(1.2, far)) ** 1.1, side: clamp(right / Math.max(0.3, Math.hypot(right, ahead)), -1, 1) * 0.8 };
}
export function makeSteps(ctx, sound, steps, { lag = () => 0, every = 40, clock = () => performance.now() } = {}) {
  const out = ctx.createGain(), taken = ctx.createGain(), had = new WeakSet(), playing = []; let on = true, n = 0; // out: to the speakers. taken: for a take, which has no speakers to wait for
  function play(p, at, late) {
    const { gain, side } = stepAt(p), jog = p.run > 0.5, i = (jog ? EACH : 0) + n++ % EACH, k = gain * (0.85 + Math.random() * 0.27);
    const one = (to, when) => { const s = ctx.createBufferSource(), g = ctx.createGain(), w = ctx.createStereoPanner(); s.buffer = sound; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = k; w.pan.value = side; s.connect(g); g.connect(w); w.connect(to); s.start(Math.max(ctx.currentTime, when), i * LONG, LONG - 0.01); };
    one(out, at - late); one(taken, at); playing.push({ from: at - late, to: at + LONG / 2 + LATE, k: k * 0.3 }); // 0.3: a step's loudness against its peak
  }
  function look() {
    while (playing[0]?.to < ctx.currentTime) playing.shift(); let w = null; try { w = steps(); } catch (_) {} if (!w) return;
    const late = Math.min(0.3, lag()), was = (clock() - w.at) / 1000; if (was > 0.5) return; // she isn't being drawn
    for (const p of w.list) { if (had.has(p.key)) continue; const left = (p.t - w.now) / w.rate - was; if (left > SOON + late) continue; had.add(p.key); if (on && left > -0.06 && ctx.state === 'running') play(p, ctx.currentTime + left, late); }
  }
  const timer = every && setInterval(look, every);
  return { out, taken, look, get on() { return on; }, set on(y) { on = !!y; }, stop() { clearInterval(timer); },
    loud() { const t = ctx.currentTime; let k = 0; for (const p of playing) if (t >= p.from && t <= p.to) k = Math.max(k, p.k); return k; } }; // how loud a step is that the microphone may be hearing right now
}
