// What Reina does while she waits: rare, random habits, a slow build-up of boredom, and small reactions.
// makeHabits() decides what happens when (no 3D in it). hands.js moves her arms for the ones that need a hand.

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }; // soft start and stop
// up over `a` seconds, stays, and down over the last `b` seconds of `len`
const hold = (t, len, a, b) => Math.min(smooth(t / a), smooth((len - t) / b));
const bump = (x) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI) ** 2);
export const DOWN = 0.8, SETTLE = 1.1; // seconds for her arm to come down when she's interrupted; faster looks like a snap. SETTLE is the same for her whole body

const SOUND = 0.35; // when her sigh is heard, in seconds into the movement
const REST = { sound: false, gaze: null, turn: 0, pitch: 0, tilt: 0, lean: 0, lift: 0, lid: 0, shut: 0, brow: 0, yawn: 0, sigh: 0, arm: null,
  body: 0, arch: 0, nod: 0, up: 0, fold: 0, shrug: 0, fore: 0, trail: 0, swing: 0, wide: 0 }; // body: turned away, arch: back bent, nod: head dropping, the rest: both arms in a stretch (raised, elbows bent, shoulders up, elbows forward, hands left behind, swinging)
const WHOLE = ['body', 'arch', 'nod', 'up', 'fold', 'shrug', 'fore', 'trail', 'swing'];

export function makeHabits(rnd = Math.random) {
  const R = (a, b) => a + rnd() * (b - a), side = () => (rnd() < 0.5 ? -1 : 1);
  const log = []; // what happened and when, for tests
  let clock = 0, quiet = 0, still = 0;   // seconds waiting in all / since you were last here / since anyone spoke
  let act = null, drop = null, rel = null, was = REST, last = [], lastSmall = '';
  let nextSmall = R(15, 40), nextBig = R(90, 108), nextYawn = R(240, 700), dozeAt = 0, bigAt = -1e9, done = {};
  // the big ones: how often each is picked, and the least time before the same one comes again
  const BIG = { tie: [1, 0], roll: [1, 600], away: [1, 420], aside: [1.2, 240], stretch: [1, 900] };
  let sighAt = R(120, 180), wellAt = R(280, 330);
  let watch = 0, bored = 0, spot = null, perk = 0;

  function start(name, len, extra) { act = { name, t: 0, len, s: side(), k: R(0.85, 1.15), ...extra }; log.push([clock, name, len]); }
  // you did something: whatever she was waiting out is over
  function here() { quiet = 0; sighAt = R(120, 180); wellAt = R(280, 330); }
  function letGo() { // whatever her body is in the middle of, it settles instead of snapping back
    if (act?.arm) drop = { arm: act.arm, s: act.s, from: act.w || 0, t: 0, wig: act.wig || 0 };
    if (act && WHOLE.some((n) => Math.abs(was[n]) > 0.01)) rel = { from: was, t: 0 };
    act = null;
  }
  function back() { here(); perk = 1.8; if (act && !act.arm) letGo(); }
  // x, y: where your mouse or finger is, in degrees from straight ahead
  function point(x, y, touching) {
    if (touching) { spot = [x, y]; watch = Math.max(watch, 0.6); return; }
    if (watch > 0) spot = [x, y];
    else if (bored <= 0) { spot = [x, y]; watch = R(1, 2.2); bored = watch + R(8, 25); }
  }

  function pickBig(c) {
    const can = Object.keys(BIG).filter((n) => !last.includes(n) && clock - (done[n] ?? -1e9) >= BIG[n][1] && !(n === 'tie' && c.noTie) && !(c.small && (n === 'away' || n === 'stretch')));
    let x = rnd() * can.reduce((a, n) => a + BIG[n][0], 0);
    return can.find((n) => (x -= BIG[n][0]) <= 0) || '';
  }
  const LEN = { roll: [3.8, 4.8], away: [7.5, 11], aside: [4, 6.5], stretch: [6.6, 7.6], doze: [11.5, 13] };
  const big = (n) => { done[n] = bigAt = clock; last = [n, last[0]]; if (n === 'tie') start(n, R(2.7, 3.3), { arm: 'tie' }); else start(n, R(...LEN[n]), { y: R(-1, 4) }); };
  // c: {free: nobody is talking or thinking, night, mood: tired | irritated | flat | upbeat | '', noTie: this outfit has no tie to straighten,
  //     small: she is shown small, as on glasses, so no turning away, stretching or dozing}
  function update(dt, c) { return was = next(dt, c); }
  function next(dt, c) {
    const out = { ...REST };
    const sleepy = c.night ? 1 : c.mood === 'tired' ? 0.8 : 0;
    out.lid = sleepy * 0.14;
    out.slow = 1 + sleepy * 0.35; out.size = c.mood === 'flat' ? 0.6 : 1;
    watch -= dt; bored -= dt; perk -= dt;

    if (!c.free) {
      still = 0; here(); // a new silence starts the build-up over
     
      if (act) letGo();
    } else { clock += dt; still += dt; quiet += dt; }
    if (drop) { drop.t += dt; const w = drop.from * (1 - smooth(drop.t / DOWN)); if (w <= 0.001) drop = null; else out.arm = { name: drop.arm, side: drop.s, w, wig: drop.wig }; }
    if (rel) { rel.t += dt; const w = 1 - smooth(rel.t / SETTLE); if (w <= 0.001) rel = null; else for (const n of WHOLE) out[n] = rel.from[n] * w; }
    if (!c.free) return out;

    if (perk > 0) { out.gaze = [0, 0]; out.brow = 0.5 * hold(1.8 - perk, 1.8, 0.3, 0.7); return out; }

    if (!act && still > 10 && !drop && !rel) {
      const away = quiet > 60 ? 0.6 : 1, moodGap = c.mood === 'flat' ? 1.6 : 1;
      nextSmall -= dt; nextBig -= dt; if (c.night) nextYawn -= dt;
      if (quiet > wellAt) { wellAt = Infinity; start('well', R(2.6, 3.6)); }
      else if (quiet > sighAt) {
        sighAt = c.mood === 'irritated' ? quiet + R(240, 420) : Infinity;
        if (!(c.mood === 'upbeat' && rnd() < 0.7)) start('sigh', R(3.6, 4.2));
      } else if (c.night && nextYawn <= 0 && clock - bigAt > 40) { nextYawn = R(660, 1300); nextBig = Math.max(nextBig, R(50, 90)); bigAt = clock; start('yawn', R(3.2, 3.9), { arm: 'yawn' }); }
      else if (!c.small && clock > dozeAt && nextBig > 40 && clock - bigAt > 40 && quiet > (sleepy ? 300 : 720)) { if (dozeAt && last[0] !== 'doze') { big('doze'); nextBig = Math.max(nextBig, R(70, 150)); } dozeAt = clock + R(600, 1080) * (dozeAt ? 1 : 0.25); } // she only nods off after a long quiet
      else if (nextBig <= 0) {
        // never one of the last two; after ten quiet minutes, half as often
        nextBig = R(150, 300) * (quiet > 600 ? 2 : 1);
        const pick = pickBig(c);
        if (rnd() < 0.15 && done.any) log.push([clock, 'skip', 0]); else if (pick) { done.any = 1; big(pick); }
      } else if (nextSmall <= 0) {
        nextSmall = R(15, 40) * away * moodGap;
        const looks = quiet > 60 ? 0.7 : 0.45;
        let n = rnd() < looks ? 'look' : rnd() < 0.6 ? 'tilt' : 'shift';
        if (n === lastSmall) n = n === 'look' ? (rnd() < 0.5 ? 'tilt' : 'shift') : 'look';
        lastSmall = n;
        const long = (quiet > 60 ? 1.3 : 1) * (c.mood === 'irritated' ? 1.5 : 1);
        start(n, n === 'look' ? R(2, 5) * long : R(2.4, 5), { y: R(-3, 5) });
      }
    }

    if (act) {
      const a = act; a.t += dt / out.slow;
      const t = a.t, L = a.len, s = a.s, k = a.k;
      if (t >= L) act = null;
      else if (a.name === 'look') { const w = hold(t - 0.12, L - 0.12, 0.6, 0.7); if (t < L - 0.55) out.gaze = [s * 8 * k, a.y]; out.turn = s * 8 * k * w; out.pitch = -a.y * 0.4 * w; }
      else if (a.name === 'tilt') { const w = hold(t, L, 0.8, 0.9); out.tilt = s * 6.5 * k * w; out.turn = -s * 1.5 * w; }
      else if (a.name === 'shift') { const w = hold(t, L, 1.1, 1.2); out.lean = s * 2.4 * k * w; out.lift = 1.2 * w; out.tilt = -s * 1.5 * w; }
      else if (a.name === 'sigh') {
        // timed to the recording, which starts at SOUND: a quick breath in at 0.1 to 0.5 s, then the sigh itself from 1.1 s
        const inn = hold(t - SOUND + 0.15, 1.4, 0.65, 0.5), sag = hold(t - SOUND - 1.08, L - SOUND - 1.08, 0.55, 1);
        out.sound = t >= SOUND; out.sigh = inn * 2 - sag * 0.9; out.lift = inn * 4 - sag * 3.4; out.arch = -3 * sag; out.pitch = -inn * 3 + sag * 7.5; out.turn = s * 5 * sag; out.lid = Math.max(out.lid, sag * 0.22);
        if (t > SOUND + 0.9 && t < L - 0.6) out.gaze = [s * 7, -3];
      } else if (a.name === 'away') { // eyes, head, then her whole body; one look back at you over her shoulder on the way
        const w = hold(t - 0.3, L - 0.3, 1.5, 1.4), head = hold(t - 0.1, L - 0.5, 1.1, 1.2), peek = hold(t - L * 0.52, 1.7, 0.45, 0.5);
        out.body = s * 42 * k * w; out.turn = s * 18 * head * (1 - peek) - s * 20 * peek; out.pitch = -a.y * 0.5 * head * (1 - peek) + 3 * peek; out.tilt = s * 5 * peek;
        if (t < L - 1.1) out.gaze = peek > 0.35 ? [0, 0] : [s * Math.min(58, 14 + 46 * head), a.y];
      } else if (a.name === 'aside') { // something over there: a look, then a longer look
        const w = hold(t - 0.14, L - 0.14, 0.6, 0.8), more = hold(t - L * 0.38, L * 0.5, 0.5, 0.6);
        out.turn = s * (23 + 9 * more) * k * w; out.body = s * (6 + 5 * more) * w; out.pitch = (-a.y * 0.6 - 2 * more) * w; out.tilt = -s * 3.5 * more; out.brow = 0.3 * more;
        if (t < L - 0.75) out.gaze = [s * (30 + 14 * more), a.y + 2 * more];
      } else if (a.name === 'stretch') { // arms fold up past her shoulders, open wide and high, strain, and then she lets go
        const rise = smooth((t - 0.25) / 2), d = t - (L - 2.6), peak = hold(t - 1.4, L - 3.75, 0.9, 0.4);
        // the drop: shoulders give way first, elbows fall next and pull the forearms and hands after them, and it ends in a small swing
        const x = Math.max(0, Math.min(1, (d - 0.08) / 0.92)) ** 1.35, fall = x * x * (3 - 2 * x), loose = Math.max(0, d - 0.7);
        out.shrug = rise * (1 - smooth(d / 0.5)); out.up = rise * (1 - fall) * (1 + 0.035 * peak * Math.sin(t * 5)) + 0.04 * bump((d - 0.98) / 0.55);
        out.fold = Math.sin(rise * Math.PI) + 0.95 * bump((d - 0.1) / 1.05); out.fore = bump((d - 0.05) / 1.05);
        out.trail = bump((d - 0.12) / 1) - 0.35 * bump((d - 1.05) / 0.55);
        out.swing = 9 * Math.sin(loose * 6.2) * Math.exp(-loose * 2.3) * smooth((L - t) / 0.5);
        out.arch = 9 * peak - 4 * hold(d - 0.25, 2, 0.45, 1.1); out.pitch = -7 * peak + 6 * hold(d - 0.25, 2, 0.5, 1.1); out.tilt = s * 7 * peak; out.lean = s * 1.5 * peak;
        out.sigh = 1.5 * rise * (1 - smooth(d / 0.8)) - 0.8 * hold(d - 0.4, 1.9, 0.5, 1); out.shut = 0.95 * hold(t - 0.9, L - 2.7, 0.6, 0.35); out.brow = 0.35 * peak;
      } else if (a.name === 'doze') { // sinking, a catch, sinking further, and a start
        const b = L * 0.4, c2 = L * 0.72, one = smooth(t / b), save = smooth((t - b) / 0.35), two = smooth((t - b - 0.5) / (c2 - b - 0.7)), up = smooth((t - c2) / 0.24), after = t - c2;
        out.nod = (11 * one - 7 * save + 20 * two) * (1 - up) - 4 * hold(after, 1.1, 0.24, 0.8);
        out.arch = -4 * Math.max(one * 0.5, two) * (1 - smooth(after / 0.5)); out.tilt = s * 5 * two * (1 - up);
        out.shut = after > 0 ? 0 : Math.max(0.92 * smooth((t - 1) / (b - 1)) * (1 - 0.65 * save), 0.35 * save + 0.63 * two); out.lid = 0.12 * (1 - up);
        out.wide = 0.75 * hold(after, 1.3, 0.12, 0.7); out.brow = 0.8 * hold(after, 1.8, 0.15, 0.8); out.lift = 5 * hold(after, 1.2, 0.18, 0.8);
        if (after > 0) out.gaze = after < 1.1 ? [0, 0] : after < 2.2 ? [s * 9, 1] : [0, 0]; // caught: was that seen?
        if (after > 1) out.turn = s * 6 * hold(after - 1, 1.5, 0.4, 0.6);
      } else if (a.name === 'well') { const w = hold(t, L, 0.45, 0.7); out.gaze = [0, 0]; out.brow = 0.75 * w; out.tilt = s * 6 * k * w; out.pitch = 2.5 * w; }
      else if (a.name === 'roll') { // over to one side, down through the front, up the other side
        const x = t / L, on = hold(t, L, 0.7, 0.8), sweep = Math.cos(smooth((x - 0.22) / 0.5) * Math.PI);
        out.tilt = s * sweep * 13 * k * on; out.pitch = (1 - sweep * sweep) * 9 * on + 2 * on; out.lean = -s * sweep * 1.5 * on;
        out.lift = 5 * Math.sin(Math.min(1, x / 0.8) * Math.PI) ** 2; out.shut = 0.85 * hold(t - 0.2, L - 0.5, 0.4, 0.4);
      } else if (a.name === 'tie') { // eyes, then head, then hand
        const head = hold(t - 0.12, L - 0.3, 0.5, 0.6); a.w = hold(t - 0.25, L - 0.25, 0.85, 0.95);
        if (t < L - 0.8) out.gaze = [-s * 1, -9]; out.pitch = 8.5 * head; out.tilt = -s * 2 * head;
        const m = (t - 1.1) / (L - 2.1); a.wig = m > 0 && m < 1 ? Math.sin(m * Math.PI * 3) * Math.sin(m * Math.PI) : 0;
      } else if (a.name === 'yawn') {
        a.w = hold(t - 0.1, L - 0.1, 0.8, 0.9); const y = hold(t - 0.55, L - 1.2, 0.7, 0.6);
        out.yawn = y; out.shut = 0.9 * hold(t - 0.6, L - 1, 0.5, 0.5); out.pitch = -3 * y + 2 * a.w; out.tilt = s * 3 * y; out.sigh = y; out.lift = 2.5 * y;
      }
      if (act && a.arm) out.arm = { name: a.arm, side: s, w: a.w, wig: a.wig || 0 };
    }
    // your mouse or finger catches her eye for a moment, unless she's busy
    if (watch > 0 && spot && !(act && act.arm) && !(act && /roll|away|aside|stretch|doze/.test(act.name))) { out.gaze = spot; out.turn += spot[0] * 0.3; out.pitch -= spot[1] * 0.2; }
    return out;
  }
  return { update, big, here, back, point, log, start, get quiet() { return quiet; }, get act() { return act; } };
}
