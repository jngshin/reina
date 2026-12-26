/* Reina's ears and mouth: the two live ElevenLabs connections, plus the audio maths they share.
   No page code in here, so it can be tested on its own. */

const API = 'api.elevenlabs.io/v1/';

/* ---------- audio helpers ---------- */

// Streaming windowed-sinc resampler. It carries state between calls, so consecutive chunks join
// without clicks, and it filters before downsampling, so consonants stay clean.
export function makeResampler(inRate, outRate) {
  if (inRate === outRate) return { push: f => f };
  const ZC = 12, RES = 256;
  const cut = Math.min(1, outRate / inRate) * 0.94; // relative to the input's Nyquist
  const half = Math.ceil(ZC / cut), step = inRate / outRate;
  const table = new Float32Array(half * RES + 2);
  for (let i = 0; i < table.length; i++) {
    const x = i / RES;
    if (x >= half) continue;
    const s = x === 0 ? 1 : Math.sin(Math.PI * x * cut) / (Math.PI * x * cut);
    table[i] = cut * s * (0.5 + 0.5 * Math.cos(Math.PI * x / half));
  }
  let buf = new Float32Array(half), pos = half; // starts with silence as history
  return {
    push(f) {
      const all = new Float32Array(buf.length + f.length);
      all.set(buf); all.set(f, buf.length);
      const n = Math.max(0, Math.ceil((all.length - half - pos) / step));
      const out = new Float32Array(n);
      let k = 0;
      for (; k < n && pos + half < all.length; k++, pos += step) {
        const c = Math.floor(pos);
        let a = 0;
        for (let j = c - half + 1; j <= c + half; j++) {
          const d = Math.abs(j - pos) * RES, i = d | 0;
          if (i < table.length - 1) a += all[j] * (table[i] + (table[i + 1] - table[i]) * (d - i));
        }
        out[k] = a;
      }
      const drop = Math.max(0, Math.floor(pos) - half);
      buf = all.slice(drop); pos -= drop;
      return k === n ? out : out.slice(0, k);
    }
  };
}

export function pcmToB64(f) {
  const b = new Uint8Array(f.length * 2), v = new DataView(b.buffer);
  for (let i = 0; i < f.length; i++) { const x = Math.max(-1, Math.min(1, f[i])); v.setInt16(i * 2, x < 0 ? x * 32768 : x * 32767, true); }
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function b64ToPcm(s) {
  const bin = atob(s), n = bin.length >> 1, out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); out[i] = (v > 32767 ? v - 65536 : v) / 32768; }
  return out;
}

function parseJson(t) { try { return JSON.parse(t); } catch (e) { return null; } }
function elError(status, message, fatal) {
  const e = new Error(status + (message ? ': ' + message : ''));
  e.detail = JSON.stringify({ detail: { status, message: message || '' } });
  e.fatal = !!fatal;
  return e;
}

/* ---------- ears: Scribe v3 Live ----------
   One connection for the whole visit, so she hears a sentence with its context. The model itself judges
   when you have finished: onEager = probably done (start drafting), onResumed = you carried on,
   onTurn = done. Audio is only sent while you talk, because every second sent is billed. */
export class Ears {
  constructor({ getKey, getKeyterms, onPartial, onEager, onResumed, onTurn, onFail }) {
    Object.assign(this, { getKey, getKeyterms, onPartial, onEager, onResumed, onTurn, onFail });
    this.ws = null; this.ready = false; this.opening = false; this.closed = false;
    this.seg = []; // audio of the current turn, resent if the connection drops
    this.active = false; this.text = ''; this.tries = 0;
  }
  async open() {
    if (this.ws || this.opening || this.closed) return;
    this.opening = true;
    let ws = null;
    try {
      const r = await fetch('https://' + API + 'single-use-token/realtime_scribe', { method: 'POST', headers: { 'xi-api-key': this.getKey() } });
      if (!r.ok) { const e = new Error('token ' + r.status); e.status = r.status; try { e.detail = await r.text(); } catch (x) {} e.fatal = r.status === 401 || r.status === 403; throw e; }
      const { token } = await r.json();
      if (this.closed) { this.opening = false; return; }
      const q = new URLSearchParams({ model_id: 'scribe_v3_live', audio_format: 'pcm_16000', language_code: 'en', commit_strategy: 'turn_prediction', eager_end_of_turn_threshold: '0.5', filter_background_audio: 'true', token });
      for (const k of this.getKeyterms()) q.append('keyterms', k);
      ws = new WebSocket('wss://' + API + 'speech-to-text/realtime?' + q);
    } catch (e) { this.opening = false; this.#lost(e); return; }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.opening = false; this.ready = true;
      for (const c of this.seg) this.#send(c, false);
    };
    ws.onmessage = ev => { if (this.ws === ws) this.#message(parseJson(ev.data)); };
    ws.onclose = () => { if (this.ws === ws) this.#lost(elError('closed', 'connection closed')); };
  }
  #message(m) {
    if (!m) return;
    const t = m.message_type || '';
    if (/error|exceeded|limited|throttled/.test(t)) {
      this.#lost(elError(t, m.error || m.message, /auth|quota|terms|invalid_request/.test(t)));
      return;
    }
    if (t === 'partial_transcript') { if (m.text) { this.text = m.text; this.onPartial(m.text); } }
    else if (t === 'eager_end_of_turn') { if (m.text) this.text = m.text; this.onEager(m.text || this.text); }
    else if (t === 'turn_resumed') { if (m.text) this.text = m.text; this.onResumed(m.text || this.text); }
    else if (t === 'committed_transcript') this.#done(m.text || '');
  }
  #done(text) { this.seg = []; this.text = ''; this.tries = 0; this.onTurn(text); }
  #drop() {
    const ws = this.ws; this.ws = null; this.ready = false; this.opening = false;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch (e) {} }
  }
  // Idle drops are normal and silent; the next word reopens the line. Mid-sentence, retry once with the same audio.
  #lost(e) {
    this.#drop();
    if (this.closed) return;
    if (e.fatal || (this.active && ++this.tries > 1)) {
      const audio = this.seg; this.seg = []; this.text = ''; this.active = false; this.closed = true;
      this.onFail(e, audio);
    } else if (this.active) this.open();
  }
  #send(pcm, commit) { this.ws.send(JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: pcmToB64(pcm), commit, sample_rate: 16000 })); }
  begin() { this.active = true; this.text = ''; this.open(); }
  push(pcm) {
    this.seg.push(pcm);
    if (this.ready && this.ws.readyState === 1) this.#send(pcm, false); else this.open();
  }
  // Safety net for when the model never calls the end of a turn.
  commit() { if (this.ready && this.ws.readyState === 1) this.#send(new Float32Array(1600), true); }
  force() { const t = this.text; this.#drop(); this.#done(t); }
  end() { this.active = false; this.seg = []; this.text = ''; this.tries = 0; }
  close() { this.closed = true; this.end(); this.#drop(); }
}

/* ---------- mouth: Eleven v4 Turbo ----------
   One connection per reply. Every sentence goes down the same line, so tone and pace carry across them. */
export class Mouth {
  constructor({ key, voice, rate, getStability, onAudio, onFinal, onFail }) {
    Object.assign(this, { key, voice, getStability, onAudio, onFinal, onFail });
    this.closed = false; this.started = false; this.queue = []; this.gotAudio = false; this.ending = false;
    const ws = this.ws = new WebSocket('wss://' + API + 'text-to-dialogue/stream-input?' + new URLSearchParams({ model_id: 'eleven_v4_turbo', output_format: 'pcm_' + rate, language_code: 'en', sync_alignment: 'true' }));
    ws.onopen = () => this.#flush();
    ws.onmessage = ev => {
      const m = parseJson(ev.data);
      if (!m || this.closed) return;
      if (m.error) { this.#fail(elError(String(m.error), m.message)); return; }
      if (m.audio) { this.gotAudio = true; clearTimeout(this.watch); this.onAudio(b64ToPcm(m.audio), m.alignment || null); }
      if (m.is_final) { this.stop(); this.onFinal(); }
    };
    ws.onclose = () => {
      if (this.closed) return;
      // Dropped before it was used: the next sentence simply opens a new one.
      if (!this.started && !this.queue.length) { this.stop(); return; }
      if (this.ending && this.gotAudio) { this.stop(); this.onFinal(); } else this.#fail(elError('closed', 'voice connection closed'));
    };
  }
  #flush() {
    if (this.closed || this.ws.readyState !== 1 || !this.queue.length) return;
    if (!this.started) {
      this.started = true;
      this.ws.send(JSON.stringify({ voices: [this.voice], voice_settings: { stability: this.getStability() }, xi_api_key: this.key }));
      this.alive = setInterval(() => { if (this.ws.readyState === 1) this.ws.send('{"keep_alive":true}'); }, 10000);
    }
    for (const m of this.queue.splice(0)) this.ws.send(JSON.stringify(m));
  }
  #fail(e) { this.stop(); this.onFail(e); }
  say(text) {
    this.queue.push({ inputs: [{ text: text + ' ', voice_id: this.voice }], flush: true });
    if (!this.gotAudio && !this.watch) this.watch = setTimeout(() => this.#fail(elError('timeout', 'no sound after 2.5 seconds')), 2500);
    this.#flush();
  }
  end() { if (this.ending) return; this.ending = true; this.queue.push({ close_socket: true }); this.#flush(); }
  stop() {
    this.closed = true; clearTimeout(this.watch); clearInterval(this.alive);
    try { this.ws.close(); } catch (e) {}
  }
}
