// Reina's backgrounds. Each one is two flat pictures, the view far behind her and the room nearer, that slide a little
// against each other for depth, plus the light that falls on her there. Pictures are made by rooms.py (see README).
const V = 1; // raise when any picture in rooms/ changes, so phones drop their cached copy

// light: colour, strength, position (x right, y up, z toward you). key = main light, rim = edge from behind, fill = the room's own glow
export const PLAIN_LIGHT = { key: [0xfff3e6, 1.9, [1.5, 1.3, 1.0]], rim: [0xdde8ff, 1.1, [-0.9, 1.5, -1.4]], fill: [0xffffff, 0, [-1.5, 0.9, -0.9]], hemi: [0xfff6ee, 0x9a9cb8, 0.3] };
// glow: soft pools of lamp or candle light that waver slightly. x, y, size in percent of the picture's width and height;
// slow = seconds per waver. glowTall is the same for the upright picture used when her side of the screen is taller than wide
export const ROOMS = [
  { id: 'study', name: 'Night study', glow: [{ x: 17, y: 62, size: 62, color: '255,188,84', slow: 5.2 }, { x: 34, y: 78, size: 16, color: '255,190,110', slow: 1.7 }, { x: 4, y: 78, size: 14, color: '255,190,110', slow: 2.1 }],
    glowTall: [{ x: 17, y: 61, size: 74, color: '255,188,84', slow: 5.2 }, { x: 32, y: 73, size: 20, color: '255,190,110', slow: 1.7 }],
    light: { key: [0xffe9d6, 1.4, [1.5, 1.3, 1.0]], rim: [0x9cc0ff, 0.75, [1.4, 1.4, -1.3]], fill: [0xffa860, 0.6, [-1.5, 0.9, -0.9]], hemi: [0xffe9d8, 0x6a5a8c, 0.24] } },
  { id: 'apartment', name: 'Apartment', light: { key: [0xfff4ec, 1.64, [1.5, 1.3, 1.0]], rim: [0xfff0dc, 1.2, [1.2, 1.5, -1.3]], fill: [0xdfe9ff, 0.2, [-1.5, 0.9, -0.9]], hemi: [0xfffaf4, 0xc4b4a4, 0.3] } },
  { id: 'kitchen', name: 'Kitchen', light: { key: [0xfff3ea, 1.66, [1.5, 1.3, 1.0]], rim: [0xffefd8, 1.2, [1.2, 1.5, -1.3]], fill: [0xffe8cc, 0.2, [-1.5, 1.2, -0.9]], hemi: [0xfffaf4, 0xb4bcb8, 0.3] } },
  { id: 'beach', name: 'Beach', light: { key: [0xfff2e4, 1.8, [1.5, 1.7, 1.0]], rim: [0xd8f0ff, 1.3, [-0.9, 1.5, -1.4]], fill: [0xb8e0ff, 0.25, [-1.5, 0.8, -0.9]], hemi: [0xeef6ff, 0xe4cfae, 0.3] } },
  { id: 'cityscape', name: 'Cityscape', glow: [{ x: 4, y: 88, size: 26, color: '255,170,90', slow: 3.4 }],
    light: { key: [0xfff2ee, 1.42, [1.5, 1.3, 1.0]], rim: [0xffa890, 0.9, [1.3, 1.4, -1.3]], fill: [0xffc09a, 0.4, [-1.5, 0.8, -0.9]], hemi: [0xf2e6ee, 0x6c5c8e, 0.25] } },
  { id: 'park', name: 'Park', light: { key: [0xfff4ea, 1.7, [1.5, 1.6, 1.0]], rim: [0xf6ffe0, 1.1, [-0.9, 1.5, -1.4]], fill: [0xffdce6, 0.2, [-1.5, 0.9, -0.9]], hemi: [0xf4faff, 0xa8b894, 0.3] } },
  { id: 'plain', name: 'Plain' },
];
const KEY = 'reina-room';
export const thumb = (r) => (r.id === 'plain' ? '' : `./rooms/${r.id}-small.webp?r=${V}`);
export function savedRoom() { let id = ''; try { id = localStorage.getItem(KEY) || ''; } catch (_) {} return ROOMS.find((r) => r.id === id) || ROOMS[0]; }

export function startRooms(box, { onLight, onFail } = {}) {
  const calm = window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  let set = null, asked = 0, room = null, tall = false;
  const upright = () => box.clientHeight > box.clientWidth;

  function picture(room, layer, up) {
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.draggable = false;
    img.src = `./rooms/${room.id}${up ? '-tall' : ''}-${layer}.webp?r=${V}`;
    return img;
  }
  // the old one stays put under the new one until that has faded in, so the plain backdrop never shows through
  function drop(old, fade) { if (!old) return; if (fade) old.el.classList.remove('on'); setTimeout(() => old.el.remove(), 800); }

  // Shows a background once its pictures are ready, so she is never lit for a room that isn't there yet.
  async function show(next, keep) {
    const turn = ++asked, up = upright();
    if (next.id !== 'plain') {
      const el = document.createElement('div'); el.className = up ? 'roomSet tall' : 'roomSet';
      const layers = ['far', 'near'].map((k) => { const d = document.createElement('div'); d.className = 'roomLayer'; const img = picture(next, k, up); d.append(img); el.append(d); return { d, img }; });
      for (const g of (up ? next.glowTall : next.glow) || []) {
        const s = document.createElement('i'); s.className = 'roomGlow';
        s.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.size}%;background:radial-gradient(closest-side,rgba(${g.color},.4),rgba(${g.color},.14) 45%,transparent);animation-duration:${g.slow}s`;
        layers[1].d.append(s);
      }
      try { await Promise.all(layers.map((l) => l.img.decode())); } catch (e) { if (turn === asked) onFail?.(next, e); return false; }
      if (turn !== asked) return false; // they tapped another one meanwhile
      box.append(el); el.offsetWidth; el.classList.add('on');
      drop(set); set = { el, far: layers[0].d, near: layers[1].d };
    } else { drop(set, true); set = null; }
    room = next; tall = up; document.body.classList.toggle('room', !!set); move(0, 1, 0);
    onLight?.(next.light || PLAIN_LIGHT);
    if (keep) try { localStorage.setItem(KEY, next.id); } catch (_) {}
    return true;
  }

  // Called for every picture drawn of her. The room can't turn with her, so it slides the way it would if you walked around her.
  function move(yaw, zoom, t) {
    if (!set) return;
    const side = -Math.sin(yaw), sway = calm ? 0 : Math.sin(t * 0.27) + 0.6 * Math.sin(t * 0.43 + 1), near = 1 / zoom - 1;
    const put = (el, slide, drift, grow) => { el.style.transform = `translate(-50%,-50%) translate3d(${(side * slide + sway * drift).toFixed(3)}%,0,0) scale(${(1 + near * grow).toFixed(4)})`; };
    put(set.far, 3.4, 0.1, 0.18); put(set.near, 2.2, 0.28, 0.34);
  }
  // a turned phone or resized window may need the other shape
  let wait = 0;
  new ResizeObserver(() => { if (!set || upright() === tall) return; clearTimeout(wait); wait = setTimeout(() => { if (set && upright() !== tall) show(room); }, 300); }).observe(box);
  return { show, move, get id() { return room?.id; } };
}
