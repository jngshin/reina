// Reina's backgrounds. Each one is a painted picture that slides a little when she is spun, plus the light that falls on
// her there. Pictures are made by tools/rooms (see README).
const V = 4; // raise when any picture in rooms/ changes, so phones drop their cached copy

// light: colour, strength, position (x right, y up, z toward you). key = main light, rim = edge from behind, fill = the room's own glow
export const PLAIN_LIGHT = { key: [0xfff3e6, 1.9, [1.5, 1.3, 1.0]], rim: [0xdde8ff, 1.1, [-0.9, 1.5, -1.4]], fill: [0xffffff, 0, [-1.5, 0.9, -0.9]], hemi: [0xfff6ee, 0x9a9cb8, 0.3] };
// glow: soft pools of lamp or candle light that waver slightly. x, y, size in percent of the picture; slow = seconds per waver
// focus: the part of the picture, in percent from its left, to centre when her side of the screen is taller than wide
export const ROOMS = [
  { id: 'study', name: 'Night study', focus: 43, glow: [{ x: 20, y: 51, size: 46, color: '255,168,84', slow: 5.2 }],
    light: { key: [0xffe9d4, 1.4, [1.5, 1.3, 1.0]], rim: [0x9cc0ff, 0.8, [1.4, 1.4, -1.3]], fill: [0xffa860, 0.7, [-1.5, 0.9, -0.9]], hemi: [0xffe6d0, 0x6a5a8c, 0.22] } },
  { id: 'apartment', name: 'Apartment', focus: 45, glow: [{ x: 16, y: 38, size: 46, color: '255,176,92', slow: 5.6 }], light: { key: [0xffe9d2, 1.45, [1.5, 1.3, 1.0]], rim: [0x9cb8ff, 0.8, [1.4, 1.4, -1.3]], fill: [0xffb068, 0.7, [-1.5, 1.0, -0.9]], hemi: [0xffe8d2, 0x6a5a80, 0.22] } },
  { id: 'kitchen', name: 'Kitchen', focus: 43, glow: [{ x: 14.5, y: 20, size: 42, color: '255,176,92', slow: 6 }], light: { key: [0xffead2, 1.5, [1.5, 1.3, 1.0]], rim: [0x9cb8ff, 0.7, [1.4, 1.4, -1.3]], fill: [0xffb468, 0.8, [-1.5, 1.3, -0.9]], hemi: [0xffe8d0, 0x6e5c74, 0.22] } },
  { id: 'beach', name: 'Beach', focus: 52, glow: [{ x: 13.7, y: 93, size: 24, color: '255,176,92', slow: 2.6 }, { x: 75.5, y: 89.5, size: 18, color: '255,176,92', slow: 2.1 }], light: { key: [0xffe6dc, 1.45, [1.5, 1.3, 1.0]], rim: [0xffa07c, 0.9, [0.9, 1.3, -1.4]], fill: [0xc890c8, 0.5, [-1.5, 0.9, -0.9]], hemi: [0xf4dce6, 0x7a5a78, 0.24] } },
  { id: 'cityscape', name: 'Cityscape', glow: [{ x: 4, y: 88, size: 24, color: '255,170,90', slow: 3.4 }],
    light: { key: [0xffebdc, 1.35, [1.5, 1.3, 1.0]], rim: [0xc8b4ff, 0.8, [1.3, 1.4, -1.3]], fill: [0xffb070, 0.6, [-1.5, 0.8, -0.9]], hemi: [0xf4e6e4, 0x5c5480, 0.24] } },
  { id: 'park', name: 'Park', focus: 50, glow: [{ x: 86.5, y: 19, size: 28, color: '255,210,120', slow: 6.4 }], light: { key: [0xffeadc, 1.4, [1.5, 1.4, 1.0]], rim: [0xffc484, 0.9, [1.4, 1.5, -1.3]], fill: [0xf0a0a8, 0.5, [-1.5, 1.2, -0.9]], hemi: [0xe8e0f4, 0x5c5c80, 0.25] } },
  { id: 'plain', name: 'Plain' },
];
const KEY = 'reina-room';
export const thumb = (r) => (r.id === 'plain' ? '' : `./rooms/${r.id}-small.webp?r=${V}`);
export function savedRoom() { let id = ''; try { id = localStorage.getItem(KEY) || ''; } catch (_) {} return ROOMS.find((r) => r.id === id) || ROOMS[0]; }

// for hud.js, which paints the room into its own picture so that it can be recorded
export const forFilm = (r) => ({ ...r, src: r.id === 'plain' ? '' : `./rooms/${r.id}.webp?r=${V}`, light: r.light || PLAIN_LIGHT, keep() { try { localStorage.setItem(KEY, r.id); } catch (_) {} } });

export function startRooms(box, { onLight, onFail } = {}) {
  const calm = window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  let set = null, asked = 0, room = null, shift = 0;

  // the old one stays put under the new one until that has faded in, so the plain backdrop never shows through
  function drop(old, fade) { if (!old) return; if (fade) old.el.classList.remove('on'); setTimeout(() => old.el.remove(), 800); }

  // Shows a background once its pictures are ready, so she is never lit for a room that isn't there yet.
  async function show(next, keep) {
    const turn = ++asked;
    if (next.id !== 'plain') {
      const el = document.createElement('div'), pic = document.createElement('div'), img = new Image(); el.className = 'roomSet'; pic.className = 'roomPic';
      img.alt = ''; img.draggable = false; img.src = `./rooms/${next.id}.webp?r=${V}`; pic.append(img); el.append(pic);
      for (const g of next.glow || []) {
        const s = document.createElement('i'); s.className = 'roomGlow';
        s.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.size}%;background:radial-gradient(closest-side,rgba(${g.color},.26),rgba(${g.color},.09) 45%,transparent);animation-duration:${g.slow}s`;
        pic.append(s);
      }
      try { await img.decode(); } catch (e) { if (turn === asked) onFail?.(next, e); return false; }
      if (turn !== asked) return false; // they tapped another one meanwhile
      box.append(el); el.offsetWidth; el.classList.add('on');
      drop(set); set = { el, pic };
    } else { drop(set, true); set = null; }
    room = next; aim(); document.body.classList.toggle('room', !!set); move(0, 1, 0);
    onLight?.(next.light || PLAIN_LIGHT);
    if (keep) try { localStorage.setItem(KEY, next.id); } catch (_) {}
    return true;
  }

  // Called for every picture drawn of her. The room can't turn with her, so it slides the way it would if you walked around her.
  function move(yaw, zoom, t) {
    if (!set) return;
    const slide = -Math.sin(yaw) * 1.8 + (calm ? 0 : (Math.sin(t * 0.27) + 0.6 * Math.sin(t * 0.43 + 1)) * 0.2);
    set.pic.style.transform = `translate(-50%,-50%) translate3d(${(shift + slide).toFixed(3)}%,0,0) scale(${(1 + (1 / zoom - 1) * 0.1).toFixed(4)})`;
  }
  // In an upright window only the middle of the picture fits, so centre the part that matters, without running past its edge.
  function aim() {
    const w = set?.pic.offsetWidth; if (!w) return;
    const spare = Math.max(0, (w - box.clientWidth * 1.07) / 2 / w * 100); shift = Math.max(-spare, Math.min(spare, 50 - (room.focus ?? 50)));
  }
  new ResizeObserver(() => { aim(); move(0, 1, 0); }).observe(box);
  return { show, move, get id() { return room?.id; } };
}
