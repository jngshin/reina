// Reina's backgrounds. Each one is a painted picture that slides a little when she is spun, plus the light that falls on
// her there. Pictures are made by tools/rooms (see README).
import { makeFire } from './fire.js?v=20261231043653';
const V = 14; // raise when any picture in rooms/ changes, so phones drop their cached copy

// light: colour, strength, position (x right, y up, z toward you). key = main light, rim = edge from behind, fill = the room's own glow
// fall: how that light falls across her from its own side of the picture (roomlight.js explains each part)
export const PLAIN_LIGHT = { key: [0xfff3e6, 1.9, [1.5, 1.3, 1.0]], rim: [0xdde8ff, 1.1, [-0.9, 1.5, -1.4]], fill: [0xffffff, 0, [-1.5, 0.9, -0.9]], hemi: [0xfff6ee, 0x9a9cb8, 0.3] };
// glow: soft pools of lamp or candle light that waver slightly. x, y, size in percent of the picture; slow = seconds per waver
// flame: the glow and the light on her flicker together like a fire (fire.js). fire: where the moving flames stand, in percent of the picture, or its candles (fire.js). still: an electric lamp, which never wavers
// air: how strongly that light also spills over her, so she stands in it and not in front of it
// focus: the part of the picture, in percent from its left, to centre when her side of the screen is taller than wide
// shade: how much of the dark fade along the top of the video to keep; daylight rooms want little
export const ROOMS = [
  { id: 'study', name: 'Night study', glow: [{ x: 33.8, y: 37, size: 44, color: '255,168,84', still: true, air: 0.4 }, { x: 65.9, y: 51, size: 16, color: '255,170,90', air: 0.3, flame: true }], fire: { candles: [[1031, 710, 38], [1094.5, 683, 45], [1162, 716, 37]] },
    light: { key: [0xfff0e0, 1.35, [-1.2, 1.0, 0.9]], rim: [0xffb878, 0.9, [-1.6, 0.3, -1.6]], fill: [0x88a8ff, 0.6, [1.6, 0.8, -1.2]], hemi: [0xffeada, 0x56507a, 0.24],
      fall: { from: [-1, -0.05], near: [1.2, 1.0, 0.82], far: [0.56, 0.6, 0.8], edge: [0xffa850, 2.6], back: [0x7f9cf0, 0.8], shine: [1.05, 0.78, 0.52], low: [0.72, 0.7, 0.76] } } },
  { id: 'apartment', name: 'Apartment', focus: 55, shade: 0.2,
    light: { key: [0xffeee8, 1.45, [1.1, 1.2, 1.0]], rim: [0xffe4d6, 0.8, [1.4, 1.0, -1.5]], fill: [0xffd4bc, 0.4, [-1.6, 0.7, -1.0]], hemi: [0xfff0ea, 0x86747a, 0.3],
      fall: { from: [1, 0.25], near: [1.14, 1.03, 0.94], far: [0.7, 0.65, 0.7], edge: [0xffcf9a, 2.4], back: [0xffc8a0, 0.3], shine: [1.05, 0.9, 0.76], low: [0.84, 0.8, 0.8] } } },
  { id: 'kitchen', name: 'Kitchen', focus: 56, shade: 0.2,
    light: { key: [0xfff0ea, 1.5, [1.1, 1.3, 1.0]], rim: [0xffeef0, 0.8, [1.4, 1.2, -1.5]], fill: [0xffe0d4, 0.4, [-1.6, 0.8, -1.0]], hemi: [0xfff6fa, 0x94868a, 0.32],
      fall: { from: [1, 0.4], near: [1.1, 1.07, 1.02], far: [0.74, 0.71, 0.72], edge: [0xfff6e4, 2.0], back: [0xffe2c0, 0.3], shine: [1.0, 0.98, 0.92], low: [0.86, 0.85, 0.84] } } },
  { id: 'beach', name: 'Beach', focus: 55, glow: [{ x: 36, y: 57.5, size: 40, color: '255,170,96', slow: 9, air: 0.4 }, { x: 80.7, y: 41.5, size: 22, color: '255,180,96', slow: 3.4 }, { x: 19.7, y: 96, size: 20, color: '255,176,92', slow: 2.6 }, { x: 69, y: 97, size: 20, color: '255,176,92', slow: 2.1 }],
    light: { key: [0xfff0de, 1.42, [-1.0, 1.1, 1.0]], rim: [0xffb880, 0.9, [-1.5, 0.3, -1.6]], fill: [0x9cb0ff, 0.5, [1.6, 0.9, -1.2]], hemi: [0xfbeadf, 0x6c5e84, 0.26],
      fall: { from: [-1, -0.25], near: [1.22, 0.98, 0.82], far: [0.6, 0.57, 0.76], edge: [0xff9448, 3.2], back: [0xa08cd8, 0.6], shine: [1.1, 0.78, 0.62], low: [0.85, 0.78, 0.8] } } },
  { id: 'cityscape', name: 'Cityscape', focus: 30, glow: [{ x: 31.8, y: 87, size: 34, color: '255,180,100', slow: 3.4, air: 0.3 }, { x: 62, y: 5, size: 26, color: '255,196,120', slow: 6.4 }],
    light: { key: [0xffeee0, 1.38, [-1.0, 1.2, 1.0]], rim: [0xffb488, 0.9, [-1.4, 0.6, -1.6]], fill: [0x90a0ff, 0.6, [1.6, 0.9, -1.2]], hemi: [0xf4e6ea, 0x5e5686, 0.26],
      fall: { from: [1, -0.1], near: [1.1, 0.94, 0.95], far: [0.68, 0.62, 0.76], edge: [0xff8f8a, 2.4], back: [0xffb060, 1.0], shine: [1.0, 0.8, 0.86], low: [0.76, 0.72, 0.82] } } },
  { id: 'campfire', name: 'Campfire', focus: 47.5, glow: [{ x: 30.5, y: 58, size: 36, color: '255,140,60', slow: 3, air: 0.16, flame: true }], fire: { x: 30.5, y: 62.2, w: 14 },
    light: { key: [0xffe2c8, 1.25, [-1.2, 0.5, 0.9]], rim: [0xff9a50, 0.8, [-1.6, 0.1, -1.6]], fill: [0x7088e0, 0.5, [1.6, 0.9, -1.2]], hemi: [0xd8dcf4, 0x7a5a48, 0.22],
      fall: { from: [-1, -0.35], near: [1.22, 0.98, 0.76], far: [0.44, 0.48, 0.68], edge: [0xff8a34, 2.9], back: [0x6c8ce8, 0.6], shine: [1.05, 0.7, 0.42], low: [0.95, 0.8, 0.74], flicker: 0.5 } } },
  { id: 'park', name: 'Park', focus: 36, shade: 0.2,
    light: { key: [0xfff8ee, 1.6, [-0.9, 1.6, 1.0]], rim: [0xfff4e0, 1.0, [-1.2, 1.6, -1.4]], fill: [0xffd8e0, 0.4, [1.6, 0.9, -1.1]], hemi: [0xf4f8ff, 0x90a080, 0.36],
      fall: { from: [0.7, 1], near: [1.07, 1.05, 1.07], far: [0.76, 0.78, 0.76], edge: [0xfffbee, 2.0], back: [0xffd0de, 0.6], shine: [1.0, 1.0, 0.98], low: [0.82, 0.88, 0.8] } } },
  { id: 'plain', name: 'Plain' },
];
const KEY = 'reina-room';
export const thumb = (r) => (r.id === 'plain' ? '' : `./rooms/${r.id}-small.webp?r=${V}`);
export function savedRoom() { let id = ''; try { id = localStorage.getItem(KEY) || ''; } catch (_) {} return ROOMS.find((r) => r.id === id) || ROOMS[0]; }

// for hud.js, which paints the room into its own picture so that it can be recorded
export const forFilm = (r) => ({ ...r, src: r.id === 'plain' ? '' : `./rooms/${r.id}.webp?r=${V}`, light: r.light || PLAIN_LIGHT, keep() { try { localStorage.setItem(KEY, r.id); } catch (_) {} } });

// box holds the picture behind her, air (if given) the lamplight in front of her
export function startRooms(box, { air, onLight, onFail } = {}) {
  const calm = window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  let set = null, asked = 0, room = null, shift = 0, lastFire = 0;

  // the old one stays put under the new one until that has faded in, so the plain backdrop never shows through
  function drop(old, fade) { if (!old) return; old.front?.el.classList.remove('on'); if (fade) old.el.classList.remove('on'); setTimeout(() => { old.el.remove(); old.front?.el.remove(); }, 800); }

  // Shows a background once its pictures are ready, so she is never lit for a room that isn't there yet.
  async function show(next, keep) {
    const turn = ++asked;
    if (next.id !== 'plain') {
      const layer = () => { const el = document.createElement('div'), pic = document.createElement('div'); el.className = 'roomSet'; pic.className = 'roomPic'; el.append(pic); return { el, pic }; };
      const back = layer(), front = air && next.glow?.some((g) => g.air) ? layer() : null, { el, pic } = back, img = new Image();
      img.alt = ''; img.draggable = false; img.src = `./rooms/${next.id}.webp?r=${V}`; pic.append(img);
      for (const g of next.glow || []) {
        const pool = (k) => { const s = document.createElement('i'); s.className = `roomGlow${g.flame ? ' flame' : g.still ? ' still' : ''}`;
          s.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.size}%;background:radial-gradient(closest-side,rgba(${g.color},${0.26 * k}),rgba(${g.color},${0.09 * k}) 45%,transparent);animation-duration:${g.slow}s`; return s; };
        pic.append(pool(1)); if (g.air) front?.pic.append(pool(g.air));
      }
      let fire = null; try { await img.decode(); if (next.fire) { fire = await makeFire(next.fire, V); fire.draw(0); fire.canvas.className = 'roomFire'; fire.canvas.style.cssText = `left:${fire.x}%;bottom:${100 - fire.y}%;width:${fire.w}%`; img.after(fire.canvas); } } catch (e) { if (turn === asked) onFail?.(next, e); return false; }
      if (turn !== asked) return false; // they tapped another one meanwhile
      box.append(el); if (front) air.append(front.el); el.offsetWidth; el.classList.add('on'); front?.el.classList.add('on');
      drop(set); set = { el, pic, front, fire, flames: [el, front?.el].flatMap((e) => e ? [...e.querySelectorAll('.flame')] : []) };
    } else { drop(set, true); set = null; }
    room = next; aim(); document.body.classList.toggle('room', !!set); move(0, 1, 0);
    onLight?.(next.light || PLAIN_LIGHT);
    if (keep) try { localStorage.setItem(KEY, next.id); } catch (_) {}
    return true;
  }

  // Called for every picture drawn of her. The room can't turn with her, so it slides the way it would if you walked around her.
  function move(yaw, zoom, t) {
    if (!set) return;
    const now = performance.now() / 1000; if (set.fire && !calm && now - lastFire > 0.03) { lastFire = now; set.fire.draw(now); const b = Math.min(1, set.fire.level(now)); for (const s of set.flames) s.style.opacity = b; }
    const slide = -Math.sin(yaw) * 1.8 + (calm ? 0 : (Math.sin(t * 0.27) + 0.6 * Math.sin(t * 0.43 + 1)) * 0.2);
    const at = `translate(-50%,-50%) translate3d(${(shift + slide).toFixed(3)}%,0,0) scale(${(1 + (1 / zoom - 1) * 0.1).toFixed(4)})`; set.pic.style.transform = at; if (set.front) set.front.pic.style.transform = at;
  }
  // In an upright window only the middle of the picture fits, so centre the part that matters, without running past its edge.
  function aim() {
    const w = set?.pic.offsetWidth; if (!w) return;
    const spare = Math.max(0, (w - box.clientWidth * 1.07) / 2 / w * 100); shift = Math.max(-spare, Math.min(spare, 50 - (room.focus ?? 50)));
  }
  new ResizeObserver(() => { aim(); move(0, 1, 0); }).observe(box);
  return { show, move, get id() { return room?.id; } };
}
