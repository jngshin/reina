// How she sits down on something real and gets up again. The timing is a real person's, from motion capture (113_15, see
// gait.js for the source): she tips forward as her hips go down and back, lands, and only then straightens up.
//
// 25 moments each: low = how far down her hips are, back = how far back (1/1000 of the whole way), hips and chest = how far
// they lean forward on top of the pose she's leaving or arriving at (1/10 degree).
const DOWN = {time:2.17,low:[0,0,0,1,8,48,125,218,312,403,497,606,718,813,879,906,916,931,948,965,977,981,983,992,1000],back:[0,20,80,148,210,271,342,415,483,550,617,689,758,812,857,893,917,933,947,962,976,985,989,994,1000],hips:[0,40,84,132,183,231,281,317,334,341,337,323,304,286,266,246,226,201,171,135,104,82,57,24,0],chest:[0,56,128,207,284,358,419,461,482,489,487,473,443,397,349,305,261,218,186,160,132,100,64,28,0]};
const UP = {time:1.8,low:[1000,997,990,979,965,948,928,907,888,865,827,773,709,640,563,478,381,274,177,101,46,14,4,1,0],back:[1000,1001,997,983,957,923,886,853,823,794,761,722,674,618,562,508,453,395,337,278,216,151,91,37,0],hips:[0,21,45,75,111,151,195,237,267,284,286,279,272,266,252,239,228,212,188,155,117,84,54,25,0],chest:[0,17,37,60,88,122,161,206,253,303,353,393,416,420,406,378,345,309,270,224,169,112,61,22,0]};
export const SEAT = { over: 0.115, back: 0.42, hips: -5, chest: 1, tip: 0.75 }; // her hip bones above the seat, how far they are behind her ankles, and how she holds herself on it (degrees)
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const read = (a, k) => { const f = Math.max(0, Math.min(1, k)) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)), u = f - i, g = (n) => a[Math.max(0, Math.min(a.length - 1, n))], p = g(i - 1), q = a[i], r = a[i + 1], s = g(i + 2);
  return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))); };

// height: of the seat, in metres
export function makeSit(height, hands = 1) { // hands: how far behind her back they still are
  let t = 0, way = DOWN, up = false;
  const now = { height, low: 0, back: 0, hips: 0, chest: 0, behind: hands, lap: 0 };
  function step(dt) {
    t += dt; const k = Math.min(1, t / way.time), on = up ? 1 - smooth(k) : smooth(k);
    now.low = read(way.low, k) / 1000; now.back = read(way.back, k) / 1000;
    now.hips = read(way.hips, k) / 10 * SEAT.tip + SEAT.hips * on; now.chest = read(way.chest, k) / 10 * SEAT.tip + SEAT.chest * on;
    // her hands leave her back before she goes down, and settle in her lap as she straightens
    now.behind = up ? smooth((t - way.time + 0.35) / 0.9) : hands * (1 - smooth(t / 0.7)); now.lap = up ? 1 - smooth(t / 1) : smooth((t - way.time * 0.55) / 1.1);
    return now;
  }
  return { step, now, stand() { if (!up) { up = true; way = UP; t = 0; } }, get down() { return !up && t >= way.time + 0.6; }, get over() { return up && t >= way.time + 0.55; }, get leaving() { return up; } };
}

// A half-squat to look at something small on the floor in front of her: knees together, back straight, hands on her knees,
// her head tipped to one side and then the other. She holds it until stand() is called. Same numbers as above.
export const SQUAT = { height: 0.53, back: 0.47, hips: 16, chest: 35, look: 0.62, down: 1.5, up: 1.35 }; // height of an unseen seat; back: part of the way a seat is behind her; hips, chest: how far she leans (degrees); look: how far ahead the thing is (metres)
export function makeSquat(hands = 1) {
  let t = 0, held = 0, up = false, from = 1;
  const now = { height: SQUAT.height, low: 0, back: 0, hips: 0, chest: 0, behind: hands, lap: 0, calm: 0, look: 0, tilt: 0, squat: true };
  const soft = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
  function step(dt) {
    t += dt; held += dt; const T = up ? SQUAT.up : SQUAT.down, on = (late, long = 1) => { const k = soft((t / T - late) / long); return up ? from * (1 - k) : k; };
    const low = on(up ? 0.04 : 0.08, 0.92), lean = on(up ? 0.12 : 0, 0.88);
    now.low = low; now.back = low * SQUAT.back; now.calm = low; now.hips = SQUAT.hips * lean; now.chest = (SQUAT.chest + Math.sin(held * 0.9) * 1.2) * lean;
    now.behind = up ? soft((t - T + 0.3) / 0.9) : hands * (1 - soft(t / 0.75)); now.lap = up ? 1 - soft(t / (T * 0.8)) : t < 0.7 && hands > 0.01 ? 0 : soft((t - 0.7 * hands) / 1); // her hands come to her knees as they come up to meet them
    now.look = up ? 1 - soft((t - 0.15) / 0.9) : soft(t / 0.8);
    now.tilt = now.look * (12 * Math.sin(Math.max(0, held - 0.9) * 1.15) * soft((held - 0.9) / 0.8));
    return now;
  }
  return { step, now, stand() { if (!up) { up = true; from = soft((t / SQUAT.down - 0.08) / 0.92) || 0; t = 0; } }, get down() { return !up && t >= SQUAT.down; }, get over() { return up && t >= SQUAT.up + 0.65; }, get leaving() { return up; } };
}
