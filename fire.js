// The campfire. Its flames are a real simulation (tools/rooms/flame.py) kept as one sheet of small see-through pictures,
// three seconds that loop, played over a painting that has only glowing coals. A few embers rise out of it.
// where: x = middle and y = foot of the flames, w = width of the sheet's pictures, all in percent of the room's picture.
const COLS = 9, FRAMES = 72, FPS = 24, UP = 1.7; // UP: how far above the flames the embers may go
// how much light the flames give in each picture, 100 = average (tools/rooms/flames.py prints this)
const LIGHT = [85, 84, 84, 84, 85, 85, 85, 87, 90, 93, 96, 99, 100, 100, 98, 96, 93, 91, 91, 91, 93, 96, 98, 99, 98, 96, 95, 95, 97, 101, 106, 113, 119, 124, 127, 128, 127, 124, 122, 121, 120, 118, 118, 118, 119, 118, 117, 114, 110, 107, 105, 104, 105, 107, 108, 108, 105, 101, 94, 87, 81, 77, 75, 76, 79, 85, 89, 93, 94, 92, 89, 87];

// How bright the fire is at a moment, around 1. The glow in rooms.js and hud.js and the light on her in roomlight.js all follow it.
export function flame(s) { const f = s * FPS, i = Math.floor(f), at = (n) => LIGHT[n % LIGHT.length]; return (at(i) + (at(i + 1) - at(i)) * (f - i)) / 100; }

export async function makeFire(where, version) {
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
  return { canvas, draw, x: where.x - where.w / 2, y: where.y, w: where.w }; // y is the foot: each page works out the height from its own picture
}
