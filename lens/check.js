// First-day test for the real glasses: one button for each thing nobody has shown working on them yet. Every result, with its
// delay or its exact error, stays on screen (newest first), so it can be read out or photographed.
const key = (k) => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VOICE = 'nf4MCGNSdM0hxM95ZBQR', log = document.querySelector('#log'), buttons = [...document.querySelectorAll('button')], ms = (t) => `${((performance.now() - t) / 1000).toFixed(2)} s`;
let sound = null, awake = null;
function line(text, kind = '') { const li = document.createElement('li'); li.className = kind; li.textContent = text; log.prepend(li); while (log.children.length > 9) log.lastChild.remove(); return li; }
const refuse = async (r) => { let d = ''; try { d = (await r.text()).slice(0, 140); } catch (_) {} throw new Error(`${r.status} ${d}`); };

const tests = {
  async claude() {
    if (!key('reina.apikey')) throw new Error('no Claude key on this device: link it first'); const t = performance.now(), li = line('Claude: asking…');
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key('reina.apikey'), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 20, messages: [{ role: 'user', content: 'Reply with one word: hello' }] }) });
    if (!r.ok) await refuse(r); const d = await r.json(); li.textContent = `Claude answered “${d.content?.[0]?.text?.trim()}” in ${ms(t)}`; li.className = 'ok';
  },
  async voice() {
    if (!key('reina.elkey')) throw new Error('no ElevenLabs key on this device: link it first'); const t = performance.now(), li = line('Voice: fetching…');
    await sound.resume(); const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/stream?output_format=mp3_22050_32`, { method: 'POST', headers: { 'xi-api-key': key('reina.elkey'), 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Okay. If you can hear this, I live in your glasses now.', model_id: 'eleven_flash_v2_5' }) });
    if (!r.ok) await refuse(r); const b = await r.arrayBuffer(), kb = Math.round(b.byteLength / 1024), a = await sound.decodeAudioData(b), s = sound.createBufferSource(), took = ms(t); s.buffer = a; s.connect(sound.destination); s.start();
    li.textContent = `Voice: ${kb} KB, playing after ${took}. Sound is ${sound.state}. Did you hear her?`; li.className = 'ok';
  },
  async listen() {
    const t = performance.now(), li = line('Microphone: opening…'), stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      const set = stream.getAudioTracks()[0].getSettings(), a = sound.createAnalyser(), b = new Float32Array(1024); a.fftSize = 1024; sound.createMediaStreamSource(stream).connect(a); const took = ms(t); let top = 0;
      for (let i = 0; i < 100; i++) { await wait(50); a.getFloatTimeDomainData(b); const v = Math.sqrt(b.reduce((n, x) => n + x * x, 0) / b.length); top = Math.max(top, v); li.textContent = `Microphone open after ${took}. Say something: ${'▮'.repeat(Math.min(16, Math.round(v * 120)))}`; }
      li.textContent = `Microphone: loudest ${top.toFixed(3)} (${top > 0.01 ? 'it hears you' : 'almost silent'}), ${set.sampleRate || '?'} Hz, echo cancelling ${set.echoCancellation ? 'on' : 'off'}`; li.className = top > 0.01 ? 'ok' : 'bad';
    } finally { stream.getTracks().forEach((x) => x.stop()); }
  },
  async awake() { // leave it running for ten minutes: gaps show when the glasses put the page to sleep
    if (awake) { clearInterval(awake.id); awake.lock?.release?.(); awake = null; line('Stay awake: stopped'); return; }
    const from = Date.now(), me = awake = { last: from, gaps: 0, worst: 0, hidden: 0 }; try { me.lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
    const li = line('Stay awake: started', 'ok');
    me.id = setInterval(() => { const gap = Date.now() - me.last; me.last = Date.now(); if (gap > 3000) { me.gaps++; me.worst = Math.max(me.worst, gap); } if (document.hidden) me.hidden++; const s = Math.round((Date.now() - from) / 1000);
      li.textContent = `Awake ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}. Pauses: ${me.gaps}${me.gaps ? `, longest ${Math.round(me.worst / 1000)} s` : ''}. Hidden: ${me.hidden} s. Wake lock: ${me.lock && !me.lock.released ? 'held' : 'no'}`; li.className = me.gaps ? 'bad' : 'ok'; }, 1000);
  },
  async device() {
    const n = navigator.connection, m = performance.memory; line(`Page ${innerWidth} x ${innerHeight} at ${devicePixelRatio}. Link ${n ? `${n.downlink} Mbit/s, ${n.rtt} ms` : 'unknown'}. Memory in use ${m ? Math.round(m.usedJSHeapSize / 1048576) + ' MB' : 'unknown'}.`);
    let f = 0; const t = performance.now(); await new Promise((r) => { const k = () => { f++; if (performance.now() - t < 2000) requestAnimationFrame(k); else r(); }; k(); });
    line(`Drawing ${Math.round(f / 2)} pictures a second. Microphone and camera in this browser: ${navigator.mediaDevices?.getUserMedia ? 'offered' : 'missing'}. QR reader: ${window.BarcodeDetector ? 'built in' : 'our own'}.`); line(navigator.userAgent.slice(0, 160));
  },
  async back() { location.href = './'; },
};
for (const b of buttons) b.addEventListener('click', async () => {
  try { sound = sound || new (window.AudioContext || window.webkitAudioContext)(); sound.resume().catch(() => {}); await tests[b.dataset.t](); } // sound has to be unlocked by the pinch itself
  catch (e) { line(`${b.textContent}: ${e.name === 'NotFoundError' ? 'NotFoundError. On the glasses: Developer Mode or verification is off, or the software is older than v131' : `${e.name}: ${e.message}`}`, 'bad'); }
});
// swipes arrive as arrow keys; two buttons to a row
document.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key]; if (!d) return; e.preventDefault(); const i = buttons.indexOf(document.activeElement); buttons[i < 0 ? 0 : Math.max(0, Math.min(buttons.length - 1, i + d))].focus(); });
buttons[0].focus();
