// A painted campfire that moves. The flames in the picture are drawn again in thin rows that sway more the higher they
// are, inside a soft-edged patch, with a few embers rising out of them. It is one small canvas, so it costs very little.
// where: x, y, w, h = the patch around the flames in percent of the picture, its lower edge where the flames start.

// How bright the fire is at a moment, around 1. rooms.js, hud.js and roomlight.js all use it, so the glow and the light on her move together.
export const flame = (s) => 1 + 0.45 * Math.sin(s * 2.3) + 0.3 * Math.sin(s * 5.9 + 1.3) + 0.25 * Math.sin(s * 11.3 + 4);

export function makeFire(img, where) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const x = Math.round(where.x / 100 * W), y = Math.round(where.y / 100 * H), w = Math.round(where.w / 100 * W), h = Math.round(where.h / 100 * H);
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), soft = document.createElement('canvas'), m = soft.getContext('2d');
  canvas.width = soft.width = w; canvas.height = soft.height = h;
  // the soft edge: clear at the sides and the top, and at the bottom, where the logs must stay still
  m.fillStyle = '#000'; m.filter = 'none'; m.fillRect(0, 0, w, h); m.globalCompositeOperation = 'destination-in';
  const fade = (x1, y1, a, b) => { const f = m.createLinearGradient(0, 0, x1, y1); f.addColorStop(0, '#0000'); f.addColorStop(a, '#000'); f.addColorStop(b, '#000'); f.addColorStop(1, '#0000'); m.fillStyle = f; m.fillRect(0, 0, w, h); };
  fade(w, 0, 0.2, 0.8); fade(0, h, 0.14, 0.84);
  const embers = Array.from({ length: 16 }, (_, i) => ({ at: (i * 0.618) % 1, from: 0.5 + (((i * 0.377) % 1) - 0.5) * 0.3, lean: ((i * 0.733) % 1) - 0.45, pace: 0.16 + ((i * 0.291) % 1) * 0.16, size: 0.8 + ((i * 0.533) % 1) * 0.9 }));

  function draw(s) {
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h);
    for (let r = 0; r < h; r += 2) {
      const up = 1 - r / h, sway = up * w * (0.045 * Math.sin(up * 8 - s * 5.2) + 0.028 * Math.sin(up * 17 - s * 8.1 + 1));
      const lift = up * h * 0.018 * Math.sin(s * 6.1 + up * 5);
      g.drawImage(img, x, Math.max(0, y + r + lift), w, 2, sway, r, w, 2.5);
    }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(soft, 0, 0);
    g.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      const p = (s * e.pace + e.at) % 1, ex = (e.from + e.lean * 0.45 * p + 0.035 * Math.sin(p * 9 + e.at * 20)) * w, ey = h * (0.62 - 0.6 * p);
      g.globalAlpha = Math.sin(p * Math.PI) * 0.85; g.fillStyle = p < 0.5 ? '#ffc067' : '#ff8a3a'; g.beginPath(); g.arc(ex, ey, e.size * (1.2 - 0.5 * p), 0, 7); g.fill();
    }
  }
  return { canvas, draw, x: x / W, y: y / H, w: w / W, h: h / H };
}
