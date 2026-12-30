// Her settings on the glasses, opened by a swipe down or by asking her. Fetched only when first opened, so it isn't part of the 300 KB.
// Swipes move and change, a pinch switches. o: { off, flip(what), volume(±1) }, see main.js. top: film.html shows this same page in a frame.
const ROWS = [['her', 'Show Reina'], ['words', 'Show captions'], ['eyes', 'Camera on when we talk'], ['volume', 'Volume'], ['film', 'Record a video'], ['close', 'Close']];
let box = null, at = 0;
export function openSettings(o) {
  if (box) return;
  at = 0; box = document.createElement('section'); box.id = 'settings'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Settings');
  box.style.cssText = 'position:fixed;z-index:3;top:max(0px,50vh - 300px);left:0;right:0;margin:auto;width:min(100vw,600px);box-sizing:border-box;padding:10px 20px 0;background:#000;color:#fff;font:500 25px/1.3 Inter,system-ui,sans-serif';
  document.body.append(box);
  const loud = () => Math.round(Math.log2(+localStorage.getItem('reina.vol') || 1) * 2) + 5;
  const value = (k) => k === 'close' || k === 'film' ? '' : k === 'volume' ? '●'.repeat(loud()) + '○'.repeat(9 - loud()) : o.off[k] ? 'Off' : 'On';
  const draw = () => { box.replaceChildren(...ROWS.map(([k, name], i) => {
    const b = document.createElement('div'); b.dataset.k = k; b.setAttribute('role', 'button'); b.setAttribute('aria-current', i === at);
    b.style.cssText = `display:flex;justify-content:space-between;gap:16px;padding:7px 16px;margin-bottom:3px;border-radius:14px;border:2px solid ${i === at ? '#ffd68c' : 'transparent'};background:${i === at ? '#2b2418' : '#000'};color:${i === at ? '#fff' : '#b9b2aa'}`;
    const v = document.createElement('span'); v.textContent = value(k); v.style.color = '#ffd68c'; b.append(name, v); b.onclick = () => { at = i; act(); }; return b; })); };
  const close = () => { removeEventListener('keydown', key, true); box.remove(); box = null; document.querySelector('#pinch').focus(); };
  const act = () => { const k = ROWS[at][0]; if (k === 'close') return close(); if (k === 'film') { top.location.href = new URL('film.html', import.meta.url).href; return; } if (k === 'volume') o.volume(1); else o.flip(k); draw(); };
  function key(e) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key], turn = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return close(); }
    if (!step && !turn && e.key !== 'Enter') return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (step) at = (at + step + ROWS.length) % ROWS.length; else if (turn) { if (ROWS[at][0] === 'volume') o.volume(turn); } else return act();
    draw();
  }
  addEventListener('keydown', key, true); draw();
}
