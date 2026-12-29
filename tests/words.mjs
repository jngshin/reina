// The filming page (?film=1): her words must stay where TikTok, Reels and Shorts put nothing. node tests/words.mjs
import fs from 'node:fs'; import assert from 'node:assert';
const s = fs.readFileSync(new URL('../hud.js', import.meta.url), 'utf8'), cut = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert(i > 0 && j > i, a); return s.slice(i, j); };
const lay = new Function('place', `${cut('const D = 600', 'const FONT')} ${cut('const WIDE', 'const PLACE').replace(/\/\/.*/g, '')} ${cut('const SAFE', 'const place')} const worn = false, LENS = {}, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let { x, y, u, body } = place, k = BOX.s / D; ${cut('const h = u * body, w = u * WIDE', 'words.over =')} const l = words.align === 'right' ? words.x - words.width : words.align === 'left' ? words.x : words.x - words.width / 2; return { left: l, right: l + words.width, bottom: words.y, SAFE };`);
let n = 0;
for (let x = 90; x <= 990; x += 60) for (let y = 900; y <= 2100; y += 100) for (const [u, body] of [[640, 1.2], [528, 0.8], [560, 2.6], [900, 1.2], [300, 1.2]]) {
  const r = lay({ x, y, u, body }), at = JSON.stringify({ x, y, u, body, ...r }); n++;
  assert(r.bottom <= 1248 && r.right <= 889 && r.left >= 0, 'words under the apps: ' + at);
}
console.log(`words: ${n} places, all clear`);
