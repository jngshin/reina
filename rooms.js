// Reina's backgrounds. Each one is two flat pictures, the view far behind her and the room nearer, that slide a little
// against each other for depth, plus the light that falls on her there. Pictures are made by tools/rooms (see README).
const V = 2; // raise when any picture in rooms/ changes, so phones drop their cached copy

// light: colour, strength, position (x right, y up, z toward you). key = main light, rim = edge from behind, fill = the room's own glow
export const PLAIN_LIGHT = { key: [0xfff3e6, 1.9, [1.5, 1.3, 1.0]], rim: [0xdde8ff, 1.1, [-0.9, 1.5, -1.4]], fill: [0xffffff, 0, [-1.5, 0.9, -0.9]], hemi: [0xfff6ee, 0x9a9cb8, 0.3] };
// glow: soft pools of lamp or candle light that waver slightly. x, y, size in percent of the picture's width and height;
// slow = seconds per waver. glowTall is the same for the upright picture used when her side of the screen is taller than wide
export const ROOMS = [
  { id: 'study', name: 'Night study', glow: [{ x: 18.9, y: 54.5, size: 46, color: '255,168,84', slow: 5.2 }],
    glowTall: [{ x: 17.4, y: 54.5, size: 70, color: '255,168,84', slow: 5.2 }],
    light: { key: [0xffe9d4, 1.4, [1.5, 1.3, 1.0]], rim: [0x9cc0ff, 0.8, [1.4, 1.4, -1.3]], fill: [0xffa860, 0.7, [-1.5, 0.9, -0.9]], hemi: [0xffe6d0, 0x6a5a8c, 0.22] } },
  { id: 'apartment', name: 'Apartment', light: { key: [0xffe9d2, 1.45, [1.5, 1.3, 1.0]], rim: [0x9cb8ff, 0.8, [1.4, 1.4, -1.3]], fill: [0xffb068, 0.7, [-1.5, 1.0, -0.9]], hemi: [0xffe8d2, 0x6a5a80, 0.22] } },
  { id: 'kitchen', name: 'Kitchen', light: { key: [0xffead2, 1.5, [1.5, 1.3, 1.0]], rim: [0x9cb8ff, 0.7, [1.4, 1.4, -1.3]], fill: [0xffb468, 0.8, [-1.5, 1.3, -0.9]], hemi: [0xffe8d0, 0x6e5c74, 0.22] } },
  { id: 'beach', name: 'Beach', light: { key: [0xffe6dc, 1.45, [1.5, 1.3, 1.0]], rim: [0xffa07c, 0.9, [0.9, 1.3, -1.4]], fill: [0xc890c8, 0.5, [-1.5, 0.9, -0.9]], hemi: [0xf4dce6, 0x7a5a78, 0.24] } },
  { id: 'cityscape', name: 'Cityscape', glow: [{ x: 3, y: 86, size: 26, color: '255,170,90', slow: 3.4 }],
    light: { key: [0xffeae0, 1.35, [1.5, 1.3, 1.0]], rim: [0xb090ff, 0.9, [1.3, 1.4, -1.3]], fill: [0xffb070, 0.6, [-1.5, 0.8, -0.9]], hemi: [0xe8dcf4, 0x5c5490, 0.25] } },
  { id: 'park', name: 'Park', light: { key: [0xffeadc, 1.4, [1.5, 1.4, 1.0]], rim: [0xffc484, 0.9, [1.4, 1.5, -1.3]], fill: [0xf0a0a8, 0.5, [-1.5, 1.2, -0.9]], hemi: [0xe8e0f4, 0x5c5c80, 0.25] } },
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
        s.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.size}%;background:radial-gradient(closest-side,rgba(${g.color},.26),rgba(${g.color},.09) 45%,transparent);animation-duration:${g.slow}s`;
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
    put(set.far, 2.0, 0.08, 0.12); put(set.near, 1.3, 0.2, 0.2);
  }
  // a turned phone or resized window may need the other shape
  let wait = 0;
  new ResizeObserver(() => { if (!set || upright() === tall) return; clearTimeout(wait); wait = setTimeout(() => { if (set && upright() !== tall) show(room); }, 300); }).observe(box);
  return { show, move, get id() { return room?.id; } };
}
