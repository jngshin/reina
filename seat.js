// Where to sit: from one tap on a chair or a couch to a place for her on it. A phone's camera gives no furniture, only the
// points the tracking holds on to, and a plain couch has few of them. So the tap says where, the points say how high and
// which way as far as they can, and an ordinary seat facing you is the guess for the rest. In tests the points on a couch were often
// decimetres off, so they only count where many of them agree, and most seats are that guess, put right by hand.
export const USUAL = 0.41, DEEP = 0.04, LOW = 0.28, HIGH = 0.68, WHERE = 0.35; // metres: an ordinary seat with her in it (a couch gives about a hand's width), how much further back than the tap she sits, the lowest and highest one, how far from its back she sits
const REACH = 6, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const at = (o, d, h) => { if (d.y > -0.03 || o.y < h + 0.1) return null; const k = (h - o.y) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; }; // where the line is that high
// o, d: a line from the camera through the tap; points: [{x, y, z, w}], all in metres above the floor. w: how much to trust one
export function findSeat(o, d, points = [], usual = USUAL) { // usual: how high to guess, once a seat was put right by hand
  const count = (h, r = 0.3) => { const p = at(o, d, h); if (!p) return 0; let s = 0; for (const q of points) { const l = Math.hypot(q.x - p.x, q.z - p.z); if (l < r && Math.abs(q.y - h) < 0.04) s += (1 - l / r) * q.w; } return s; };
  let height = usual, most = 0, sure = false; for (let h = LOW; h <= HIGH; h += 0.01) { const s = count(h) * Math.exp(-(((h - 0.45) / 0.16) ** 2)); if (s > most) { most = s; height = h; } }
  let back = 0; for (let h = HIGH + 0.04; h < 1.15; h += 0.02) back = Math.max(back, count(h, 0.2) > 1.2 ? h : 0); // the line meets the back of it before it gets down to a seat
  let any = 0; for (const q of points) { const p = q.y > -0.3 && q.y < 1 && at(o, d, q.y); if (p) any += Math.max(0, 1 - Math.hypot(q.x - p.x, q.z - p.z) / 0.3) * q.w; } // everything along the line, at any height
  if (most > 1.5 && most > any * 0.4) sure = true; else height = usual;
  const p = at(o, d, back || height); if (!p || Math.hypot(p.x - o.x, p.z - o.z) > REACH) return null;
  const you = Math.atan2(o.x - p.x, o.z - p.z);
  if (back) { height = usual; p.x += Math.sin(you) * WHERE; p.z += Math.cos(you) * WHERE; sure = true; }
  // its back, or the wall right behind it, stands higher than the seat, in one straight line: she turns her back to the clearest one
  const high = points.filter((q) => q.y > height + 0.12 && q.y < height + 0.7 && Math.hypot(q.x - p.x, q.z - p.z) < 0.95), all = high.reduce((s, q) => s + q.w, 0); let h = you, best = 0;
  if (all > 3) for (let a = -75; a <= 75; a += 3) {
    const t = you + a * Math.PI / 180, x = Math.sin(t), z = Math.cos(t), line = high.map((q) => [(p.x - q.x) * x + (p.z - q.z) * z, q.w]).filter(([l]) => l > 0.12 && l < 0.75).sort((m, n) => m[0] - n[0]);
    let s = 0, from = 0; for (const [l, w] of line) { s += w; while (line[from][0] < l - 0.06) s -= line[from++][1]; const k = s * (1 - Math.abs(a) / 500); if (k > best && s > all * 0.4 && s > 2.5) { best = k; h = t; } }
  }
  const deep = back ? 0 : DEEP; return { x: p.x - Math.sin(h) * deep, z: p.z - Math.cos(h) * deep, h: wrap(h), height, sure };
}
// how far a finger moved her along the seat: from one line to another, at the height of the seat
export function slide(o, a, b, height) { const p = at(o, a, height), q = at(o, b, height); if (!p || !q) return null; const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z), k = l > 0.5 ? 0.5 / l : 1; return { x: x * k, z: z * k }; }
