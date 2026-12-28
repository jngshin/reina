// The campfire. Its flames are a real simulation (tools/rooms/flame.py) kept as one sheet of small see-through pictures,
// three seconds that loop, played over a painting that has only glowing coals. A few embers rise out of it.
// where: x = middle and y = foot of the flames, w = width of the sheet's pictures, all in percent of the room's picture.
const COLS = 9, FRAMES = 72, FPS = 24, UP = 1.7; // UP: how far above the flames the embers may go
// how much light the flames give in each picture, 100 = average (tools/rooms/flames.py prints this)
const LIGHT = [85, 84, 84, 84, 85, 85, 85, 87, 90, 93, 96, 99, 100, 100, 98, 96, 93, 91, 91, 91, 93, 96, 98, 99, 98, 96, 95, 95, 97, 101, 106, 113, 119, 124, 127, 128, 127, 124, 122, 121, 120, 118, 118, 118, 119, 118, 117, 114, 110, 107, 105, 104, 105, 107, 108, 108, 105, 101, 94, 87, 81, 77, 75, 76, 79, 85, 89, 93, 94, 92, 89, 87];

// How bright the fire is at a moment, around 1. The glow in rooms.js and hud.js and the light on her in roomlight.js all follow it.
export function flame(s) { const f = s * FPS, i = Math.floor(f), at = (n) => LIGHT[n % LIGHT.length]; return (at(i) + (at(i + 1) - at(i)) * (f - i)) / 100; }

export async function makeFire(where, version) {
  if (where.candles) return makeCandles(where.candles);
  const sheet = new Image(); sheet.src = `./rooms/fire.webp?r=${version}`; await sheet.decode();
  const w = sheet.naturalWidth / COLS, h = sheet.naturalHeight / (FRAMES / COLS), H = Math.round(h * UP);
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = w; canvas.height = H;
  const embers = Array.from({ length: 9 }, (_, i) => ({ at: (i * 0.618) % 1, from: 0.5 + (((i * 0.377) % 1) - 0.5) * 0.25, lean: ((i * 0.733) % 1) - 0.4, pace: 0.2 + ((i * 0.291) % 1) * 0.2, size: 0.5 + ((i * 0.533) % 1) * 0.5 }));
  function draw(s) {
    const f = Math.floor(s * FPS) % FRAMES; g.globalAlpha = 1; g.clearRect(0, 0, w, H);
    g.drawImage(sheet, (f % COLS) * w, Math.floor(f / COLS) * h, w, h, 0, H - h, w, h);
    g.fillStyle = '#ff9a4a';
    for (const e of embers) { // each one lives a few seconds, drifts, and dims as it cools
      const p = (s * e.pace + e.at) % 1; g.globalAlpha = Math.min(1, p * 6) * (1 - p) ** 1.5 * (0.7 + 0.3 * Math.sin(s * 9 + e.at * 40));
      g.beginPath(); g.arc((e.from + e.lean * 0.6 * p * p + 0.03 * Math.sin(p * 8 + e.at * 20)) * w, H - h * 0.25 - (H - h * 0.27) * p, e.size, 0, 7); g.fill();
    }
  }
  return { canvas, draw, level: (s) => 0.88 * flame(s), x: where.x - where.w / 2, y: where.y, w: where.w }; // y is the foot: each page works out the height from its own picture
}

// Candle flames, worked out dot by dot for every picture. The painting has only wax and wicks, so nothing still shows behind them.
// list: one [x, y, height] per candle in dots of the room's picture, x and y being the top of its wick.
const PIC_W = 1664, PIC_H = 1344, FINE = 2; // FINE: our dots per dot of the picture, so they stay sharp in a tall video
const step = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// How one flame moves: mostly calm, and now and then a breath of air makes it duck and dance. n sets it apart from the others.
const breath = (s, n) => step(0.15, 0.9, Math.sin(s * 0.83 + n * 2.1) * Math.sin(s * 0.37 + n * 1.3 + 1.2));
const lean = (s, n) => 0.07 * Math.sin(s * 1.3 + n * 2.4) + 0.05 * Math.sin(s * 3.1 + n * 4.1) + breath(s, n) * (0.17 * Math.sin(s * 6.7 + n) + 0.06 * Math.sin(s * 11.3 + n * 3));
const tall = (s, n) => 1 + 0.06 * Math.sin(s * 2.1 + n * 1.7) + 0.045 * Math.sin(s * 5.3 + n * 2.9) + breath(s, n) * (0.11 * Math.sin(s * 9.1 + n * 5) - 0.08);

function makeCandles(list) {
  const top = Math.max(...list.map((c) => c[2])), pad = Math.ceil(top * 1.1), xs = list.map((c) => c[0]), ys = list.map((c) => c[1]);
  const left = Math.min(...xs) - pad, right = Math.max(...xs) + pad, roof = Math.min(...ys) - Math.ceil(top * 1.8), foot = Math.max(...ys) + pad;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const canvas = sheet((right - left) * FINE, (foot - roof) * FINE), g = canvas.getContext('2d');
  const halo = sheet(128, 128), a = halo.getContext('2d'), f = a.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, k] of [[0, 0.62], [0.18, 0.42], [0.42, 0.16], [0.7, 0.045], [1, 0]]) f.addColorStop(at, `rgba(255,158,74,${k})`);
  a.fillStyle = f; a.fillRect(0, 0, 128, 128);
  const W = Math.ceil(top * 0.9) * FINE, H = Math.ceil(top * 1.4) * FINE, one = sheet(W, H), o = one.getContext('2d'), dots = o.createImageData(W, H), d = dots.data;

  function flameAt(s, n, high) { // fills the small sheet with one flame, its foot in the middle of the bottom edge
    const long = high * FINE * tall(s, n);
    for (let y = 0, i = 0; y < H; y++) {
      const v = (H - 1 - y) / long, up = Math.min(1, v); // 0 at the wick, 1 at the tip
      const mid = W / 2 + lean(s - 0.13 * up, n) * long * up ** 1.5; // the tip follows a little after the foot
      const half = v < 1 ? high * FINE * (0.035 * (1 - up) + 0.27 * up ** 0.55 * (1 - up) ** 0.9) : 0;
      const low = step(0, 0.26, v), end = step(0.55, 1, v);
      for (let x = 0; x < W; x++, i += 4) {
        const r = half ? Math.abs(x + 0.5 - mid) / half : 9; if (r > 1.3) { d[i + 3] = 0; continue; }
        const heart = step(1.05, 0.2, r) * (1 - 0.45 * end);
        d[i] = 178 + 77 * low; d[i + 1] = (128 + 42 * low) + (244 - 170) * heart * (0.45 + 0.55 * low); d[i + 2] = (150 - 82 * low) + 142 * heart * low;
        d[i + 3] = 255 * step(1.3, 0.6, r) * (0.35 + 0.65 * low);
      }
    }
    o.putImageData(dots, 0, 0);
  }
  function draw(s) {
    g.clearRect(0, 0, canvas.width, canvas.height);
    list.forEach(([x, y, high], n) => {
      const cx = (x - left) * FINE, cy = (y - roof) * FINE, size = high * FINE * 1.9 * (0.94 + 0.06 * tall(s, n));
      g.globalAlpha = Math.min(1, 0.85 * tall(s, n) ** 2); g.drawImage(halo, cx - size / 2 + lean(s, n) * high * FINE * 0.4, cy - high * FINE * 0.45 - size / 2, size, size);
      g.globalAlpha = 1; flameAt(s, n, high); g.drawImage(one, cx - W / 2, cy - H);
    });
  }
  const level = (s) => 0.82 * (list.reduce((sum, _, n) => sum + tall(s, n), 0) / list.length) ** 2;
  return { canvas, draw, level, x: left / PIC_W * 100, y: foot / PIC_H * 100, w: (right - left) / PIC_W * 100 };
}
