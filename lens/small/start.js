// The first thing the glasses run, written into lens/index.html by tools/glasses/build.mjs. Her still picture and the
// controls are on screen already; this fetches the packed files, opens them away from the drawing thread, and starts her.
import { unpack } from './unpack.js';
const V = document.documentElement.dataset.v, base = new URL('./', location.href).href;
const get = async (n) => { for (let i = 0; ; i++) try { const r = await fetch(`${base}${n}?v=${V}`); if (!r.ok) throw new Error(`${n} ${r.status}`); return await r.arrayBuffer(); } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } };
const helper = new Worker(URL.createObjectURL(new Blob([`const f=${unpack};onmessage=e=>{const u=f(new Uint8Array(e.data));postMessage(u,[u.buffer])}`]))), waiting = []; helper.onmessage = (e) => waiting.shift()(e.data);
const open = (data) => new Promise((r) => { waiting.push(r); helper.postMessage(data, [data]); }), text = async (n) => new TextDecoder().decode(await open(await get(n)));
const painted = new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 300); }), body = painted.then(() => get('reina.bin')); body.catch(() => {}); // her still picture first
window.reinaStart = { base, V, body, open, text };
painted.then(() => text('her.bin')).then((code) => import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))).catch((e) => { console.warn(e); document.querySelector('#word').textContent = 'She couldn’t load. Check the connection and open the page again.'; });
if (navigator.serviceWorker) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
