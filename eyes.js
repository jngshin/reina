// Where Reina's eyes go. No 3D in here: it returns degrees away from you (x: her left, y: up) and says when to blink.
// The numbers come from published measurements of people, not from the popular chart that says up and left means
// remembering and up and right means lying: that was tested and doesn't hold (Wiseman and others, 2012).
//   thinking   People look away to think. Western adults looked up in about 80% of that time, down in 14%, sideways in
//              only 4% (McCarthy and others), and each person tends to keep to their own direction.
//              The eyes don't freeze there: they keep hopping, more so when searching memory (Ehrlichman, Micic, 2012).
//   talking    Looks of about 3.1 s at you and 0.9 s away. Listening: about 7.9 s at you, 0.4 s away. A jump takes 25 ms and
//              2.4 ms more for each degree (Lee, Badler and Badler, 2002).
//   turns      People often look away as they start to speak and back after about 0.75 s, and look at the other person about
//              0.4 s before they finish (Ho, Foulsham and Kingstone, 2015).
//   shy        Embarrassment starts with the eyes going down, then several small shifts (Keltner, 1995).
const TIMES = { // seconds looking at you, seconds away
  talk: [3.1, 0.93], listen: [7.9, 0.43], wait: [6, 0.9],
  flustered: [1.5, 1.5], annoyed: [4.5, 0.6], smug: [3.4, 0.9], happy: [3.8, 0.7],
};
const AWAY = [[1, 0, 15.5], [0.7, 0.7, 6.5], [0, 1, 17.7], [-0.7, 0.7, 7.4], [-1, 0, 16.8], [-0.7, -0.7, 7.9], [0, -1, 20.4], [0.7, -0.7, 7.8]]; // direction, how often
const FACE = [[-1.1, 0.3], [1.1, 0.3], [0, -1.3]]; // on you, she goes between your two eyes and your mouth

export function makeEyes(rnd = Math.random) {
  const R = (a, b) => a + rnd() * (b - a), some = (mean, lo, hi) => Math.min(hi, Math.max(lo, -Math.log(1 - rnd()) * mean));
  let x = 0, y = 0, from = [0, 0], to = [0, 0], t = 1, dur = 0.03; // the jump in progress
  let away = false, left = 2, hop = 1, kind = '', way = [1, 1], blink = false, was = false, spot = 0;
  const log = [];

  function jump(nx, ny, why) {
    const size = Math.hypot(nx - to[0], ny - to[1]); if (size < 0.15) return;
    from = [x, y]; to = [nx, ny]; t = 0; dur = 0.025 + 0.0024 * size;
    if (size > 5 && rnd() < Math.min(0.8, size * 0.055)) blink = true; // big jumps usually bring a blink with them
    log.push([why, +nx.toFixed(1), +ny.toFixed(1), size]);
  }
  function atYou(why) { away = false; spot = (spot + 1 + Math.floor(rnd() * 2)) % 3; jump(FACE[spot][0] + R(-0.3, 0.3), FACE[spot][1] + R(-0.3, 0.3), why); hop = R(0.5, 1.7); }
  function lookAway(mood) {
    away = true;
    let d = AWAY[0], pick = rnd() * 100; for (const a of AWAY) if ((pick -= a[2]) <= 0) { d = a; break; }
    if (mood === 'flustered' && rnd() < 0.8) d = [R(-0.6, 0.6), -1];
    else if (mood === 'annoyed') d = [rnd() < 0.5 ? -1 : 1, R(-0.2, 0.3)];
    const size = Math.min(12, 4 + some(3.5, 0, 9));
    way = d; jump(d[0] * size, d[1] * size, 'away'); hop = R(0.35, 0.8);
  }
  // looking for a thought: up and to her usual side, in small hops, with now and then a quick check on you
  function search(first, dir) {
    if (first) {
      const p = rnd(), up = dir ? dir[1] > 0 : p < 0.82;
      way = [dir ? Math.sign(dir[0]) || 1 : rnd() < 0.78 ? 1 : -1, up ? 1 : -1];
      jump(way[0] * R(6, 10), up ? R(12, 16) : -R(7, 10), 'think'); hop = R(0.7, 1.3); return;
    }
    if (!dir && rnd() < 0.12 && Math.hypot(to[0], to[1]) > 4) { jump(R(-1, 1), R(-1, 0.6), 'check'); hop = R(0.3, 0.5); return; }
    const up = way[1] > 0; let nx, ny, n = 0; // a hop of 2 to 7 degrees that stays in the same region
    do { nx = way[0] * R(2, 11); ny = up ? R(9, 18) : -R(5, 11); } while (++n < 12 && (Math.hypot(nx - to[0], ny - to[1]) < 2 || Math.hypot(nx - to[0], ny - to[1]) > 7));
    jump(nx, ny, 'hop'); hop = some(0.95, 0.45, 2.1);
  }

  /* c: {talking, listening, thinking, mood, ending: seconds of speech left (or null), aim: where a habit or a reaction sends
     them: [x, y], or {think: [side, up or down]}} */
  function update(dt, c) {
    blink = false; hop -= dt; left -= dt;
    const aim = c.aim, now = aim ? (aim.think ? 'search' + aim.think : 'aim') : c.thinking ? 'thinking' : c.listening ? 'listen' : c.talking ? 'talk' : 'wait';
    const fresh = now !== kind, before = kind; kind = now;
    if (aim && !aim.think) { // sent somewhere: go there, and hold with the tiny jumps eyes never stop making
      if (fresh || hop <= 0 || Math.hypot(aim[0] - to[0], aim[1] - to[1]) > 2) { jump(aim[0] + R(-0.8, 0.8), aim[1] + R(-0.5, 0.5), 'aim'); hop = R(0.7, 1.7); }
      away = Math.hypot(aim[0], aim[1]) > 3; left = 0.2;
    } else if (aim || c.thinking) {
      if (fresh && !(before === 'thinking' && aim) && !(before.startsWith('search') && c.thinking)) search(true, aim?.think); else if (hop <= 0) search(false, aim?.think);
      away = true; left = 0;
    } else {
      const T = c.listening ? TIMES.listen : c.talking ? TIMES[c.mood] || TIMES.talk : TIMES.wait;
      const stay = () => c.listening ? Math.max(3, T[0] + R(-1.6, 1.6)) : some(T[0], 0.9, T[0] * 2.4), gone = () => Math.min(2.2, Math.max(0.3, T[1] * R(0.5, 1.6)));
      if (fresh) {
        if (now === 'talk' && !was) { // her turn begins: often a look away first, back on you once she is going
          if (away) left = R(0.55, 0.95); else if (rnd() < 0.55) { lookAway(c.mood); left = R(0.55, 0.95); } else left = stay();
        } else { if (away) atYou('back'); left = stay(); }
      } else if (away && (left <= 0 || (c.ending != null && c.ending < 0.4))) { atYou('back'); left = stay(); }
      else if (!away && left <= 0 && !(c.ending != null && c.ending < 1.2)) { lookAway(c.mood); left = gone(); }
      else if (hop <= 0) {
        if (!away) atYou('face');
        else { const k = Math.hypot(to[0], to[1]) || 1; const g = Math.min(1, 11 / k); jump(to[0] * g + R(-2, 2), to[1] * g + R(-1.5, 1.5), 'hop'); hop = R(0.35, 0.8); }
      }
    }
    was = !!c.talking;
    t += dt; const k = Math.min(1, t / dur), e = k * k * (3 - 2 * k);
    x = from[0] + (to[0] - from[0]) * e; y = from[1] + (to[1] - from[1]) * e;
    return { x, y, goalX: to[0], goalY: to[1], blink, away };
  }
  return { update, log };
}
