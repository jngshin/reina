// What her mouth should be doing at any moment, worked out from the letter timings that come with her voice.
// add() queues letters against the audio clock; sample() reads them back. No page or 3D code in here.

import { CHANNELS, TARGET, isVowel, soundsOf } from './phones.js?v=20261225021348';

const VOWELS = 'aeiouy';
const isLetter = (c) => !!c && /\p{L}/u.test(c);
const isEnd = (c) => c === '.' || c === '!' || c === '?' || c === '…';
const PAUSE = /[.,!?;:…—–\n]/;
// little words that nobody stresses, so her head doesn't bob on them
const LIGHT = new Set('the and for but nor you your that this with from have has had was were are not its they them their then than there what when who how why can could would should will just into onto about been being also some any very'.split(' '));

// mouth shapes as VRM vowel weights: aa open, ih wide, ou small round, ee flat, oh round
const S = (aa, ih, ou, ee, oh) => ({ aa, ih, ou, ee, oh });
const SHUT = S(0, 0, 0, 0, 0);
export const SHAPES = ['aa', 'ih', 'ou', 'ee', 'oh', 'ro', 'jaw', 'tg']; // ro round and open, jaw chin down, tg tongue up

export function makeLips() {
  let q = []; // {c, t, end, w} in playing order; w = start of its word
  let cur = 0, gone = 0; // gone: letters already dropped from the front, so a word keeps its number

  // startsSec: seconds from the start of this piece of audio. at: when that piece starts, on the audio clock.
  function add(chars, startsSec, at) {
    if (!chars || !startsSec) return;
    for (let i = 0; i < chars.length; i++) {
      const c = String(chars[i] || '').toLowerCase(), s = +startsSec[i];
      if (!c || !Number.isFinite(s)) continue;
      const prev = q[q.length - 1], t = Math.max(at + s, prev ? prev.t : -Infinity);
      q.push({ c, t });
    }
  }
  function clear() { gone += q.length; q = []; cur = 0; words.clear(); }
  const ch = (i) => (q[i] ? q[i].c : '');
  // a letter lasts until the next one, but a real pause after it isn't part of it
  const endOf = (i) => Math.min(q[i + 1] ? q[i + 1].t : Infinity, q[i].t + (VOWELS.includes(ch(i)) ? 0.34 : 0.2));

  function nextVowel(i) { for (let j = i + 1; j < i + 5 && isLetter(ch(j)); j++) if (VOWELS.includes(ch(j))) return shape(j); return null; }
  function hasVowelBefore(i) { for (let j = i - 1; j >= 0 && isLetter(ch(j)); j--) if (VOWELS.includes(ch(j))) return true; return false; }
  const magicE = (i) => isLetter(ch(i + 1)) && !VOWELS.includes(ch(i + 1)) && ch(i + 2) === 'e' && !isLetter(ch(i + 3)); // make, time, home

  // English spelling is only a rough guide to sound, so these are the common patterns
  function shape(i) {
    const c = ch(i), p = ch(i - 1), n = ch(i + 1);
    switch (c) {
      case 'm': case 'b': case 'p': return p === 'm' && c === 'b' && !isLetter(n) ? S(0.1, 0, 0, 0.1, 0) : SHUT;
      case 'a':
        if (n === 'u' || n === 'w' || n === 'l') return S(0.35, 0, 0, 0, 0.65);
        if (n === 'i' || n === 'y' || magicE(i)) return S(0.25, 0.1, 0, 0.65, 0);
        return S(0.95, 0, 0, 0, 0);
      case 'e':
        if (n === 'e' || n === 'a' || p === 'e') return S(0, 0.75, 0, 0.2, 0);
        if (n === 'w' || n === 'u') return S(0, 0.2, 0.6, 0, 0);
        if (!isLetter(n) && hasVowelBefore(i)) return S(0, 0.15, 0, 0.1, 0); // silent at the end of a word
        return S(0.15, 0, 0, 0.7, 0);
      case 'i':
        if (magicE(i) || (n === 'g' && ch(i + 2) === 'h') || !isLetter(p) && !isLetter(n)) return S(0.6, 0.35, 0, 0, 0); // time, night, I
        if (p === 'a' || p === 'e') return S(0, 0.55, 0, 0.3, 0);
        return S(0.1, 0.65, 0, 0, 0);
      case 'y': return isLetter(p) ? S(0.1, 0.6, 0, 0, 0) : S(0, 0.45, 0, 0, 0);
      case 'o':
        if (n === 'o' || p === 'o') return S(0, 0, 0.9, 0, 0);
        if (n === 'u' || n === 'w') return S(0.3, 0, 0, 0, 0.7);
        return S(0.1, 0, 0, 0, 0.85);
      case 'u':
        if (p === 'q') return S(0, 0, 0.55, 0, 0);
        if (p === 'o' || p === 'a' || n === 'e' || magicE(i)) return S(0, 0, 0.75, 0, 0);
        return S(0.45, 0, 0.2, 0, 0.1);
      case 'w': return S(0, 0, 0.7, 0, 0);
      case 'q': return S(0, 0, 0.45, 0, 0);
      case 'r': return S(0.05, 0, 0.35, 0, 0);
      case 'f': case 'v': return S(0, 0.22, 0, 0, 0);
      case 's': case 'z': case 'x': return n === 'h' ? S(0, 0, 0.45, 0, 0) : S(0, 0.35, 0, 0.05, 0);
      case 'c': case 'j': return c === 'j' || n === 'h' ? S(0, 0.05, 0.4, 0, 0) : S(0, 0.3, 0, 0, 0);
      case 't': case 'd': case 'n': case 'l': return S(0.12, 0.22, 0, 0, 0);
    }
    if (!isLetter(c)) return SHUT;
    // k, g, h and anything unusual: already on the way to the next vowel
    const v = nextVowel(i);
    return v ? S(v.aa * 0.5, v.ih * 0.5, v.ou * 0.6, v.ee * 0.5, v.oh * 0.5) : S(0.12, 0.15, 0, 0, 0);
  }

  /* ---------- the sounds of each word, and how one flows into the next ---------- */
  const inWord = (c) => isLetter(c) || c === "'" || c === '’';
  const words = new Map(); // start of a word: its sounds, worked out once
  function wordAt(s, e) {
    const id = gone + s, end = endOf(e - 1), old = words.get(id);
    if (old && old.n === e - s && old.end === end) return old.sounds;
    const text = q.slice(s, e).map((x) => (x.c === '’' ? "'" : x.c)).join(''), times = q.slice(s, e).map((x) => x.t);
    // not in the book: one shape per letter, from the spelling
    const raw = soundsOf(text, times, end) || times.map((t0, k) => ({ p: ch(s + k), t0, t1: Math.max(t0 + 0.02, k + 1 < times.length ? times[k + 1] : end), look: guess(s + k) })).filter((x) => x.look);
    const light = LIGHT.has(text), sounds = raw.map((x) => {
      const look = x.look || TARGET[x.p], vowel = x.look ? VOWELS.includes(x.p) : isVowel(x.p), c = (x.t0 + x.t1) / 2, half = (x.t1 - x.t0) / 2;
      // stressed vowels are said wider; the little words between them hardly open her mouth
      const k = !vowel || x.look ? 1 : (x.stress === 1 ? 1.06 : x.stress === 2 ? 0.92 : 0.72) * (light ? 0.8 : 1) * (x.off ? 0.85 : 1);
      return { look, c, half, k, shut: !!look.shut, h: look.h ?? 1, tau: (vowel ? 0.048 : 0.034) + half * 0.45, round: (look.ou || 0) + (look.ro || 0) > 0.4 };
    });
    words.set(id, { n: e - s, end, sounds });
    return sounds;
  }
  function guess(i) {
    if (!isLetter(ch(i))) return null;
    const s = shape(i); if (s === SHUT) return TARGET.m;
    return { ...s, oh: 0, ro: s.oh, jaw: s.aa * 0.8 + s.oh * 0.7 + s.ee * 0.4, h: VOWELS.includes(ch(i)) ? 1 : 0.4 };
  }

  // null when no letters cover this moment, so the caller can go by loudness instead
  function sample(t) {
    if (cur > 400) { q.splice(0, cur - 50); gone += cur - 50; cur = 50; for (const k of words.keys()) if (k < gone) words.delete(k); }
    while (q[cur + 1] && q[cur + 1].t <= t) cur++;
    const a = q[cur];
    if (!a || t < a.t - 0.12) return null;
    if (/\d/.test(a.c)) return null; // a number that wasn't spelled out
    if (t > endOf(cur) + 0.25 && !q[cur + 1]) return null;
    // Every sound near this moment pulls on her mouth, the nearest ones most. Firm sounds win, soft ones take the shape of
    // their neighbours, and rounded lips start early, the way they do in real speech.
    const sum = {}; for (const c of CHANNELS) sum[c] = 0;
    let total = 0.02, press = 0, last = -Infinity;
    const pull = (c, half, tau, h, look, k) => {
      const d = Math.max(0, Math.abs(t - c) - half * 0.35) / tau, w = h * Math.exp(-(d ** 1.6));
      total += w; if (look) for (const n of CHANNELS) if (look[n]) sum[n] += look[n] * k * w;
    };
    let i = cur; while (i > 0 && (inWord(ch(i - 1)) || q[i - 1].t > t - 0.5)) i--;
    while (i > 0 && inWord(ch(i)) && inWord(ch(i - 1))) i--;
    for (; i < q.length && q[i].t < t + 0.4;) {
      if (!isLetter(ch(i))) { i++; continue; }
      let e = i; while (e < q.length && inWord(ch(e))) e++;
      const sounds = wordAt(i, e);
      if (sounds.length) {
        const from = sounds[0].c - sounds[0].half, gap = from - last;
        if (gap > 0.09) { const lo = last === -Infinity ? from - 0.6 : last; pull((lo + from) / 2, (from - lo) / 2, 0.05, 1, null, 0); } // a pause: lips at rest
        for (const x of sounds) {
          if (x.shut) press = Math.max(press, 1 - Math.max(0, Math.min(1, (Math.abs(t - x.c) - Math.max(0.018, x.half * 0.45)) / 0.05)));
          else pull(x.c, x.half, x.round && t < x.c ? x.tau * 1.5 : x.tau, x.h, x.look, x.k);
        }
        last = endOf(e - 1);
      }
      i = e;
    }
    if (t > last && last > -Infinity) pull(last + 0.5, 0.5, 0.05, 1, null, 0);
    const open = 1 - press * press * (3 - 2 * press), out = {}; // m, b and p: lips really together, this is what sells it
    for (const c of CHANNELS) out[c] = (sum[c] / total) * open;
    return { ...out, oh: 0, shut: open < 0.35 };
  }

  // where she is in the sentence, for head, brow and eye movement
  function speech(t) {
    const a = q[cur];
    if (!a || t < a.t - 0.12 || (!q[cur + 1] && t > endOf(cur) + 0.25)) return null;
    let s = cur; while (s > 0 && isLetter(ch(s)) && isLetter(ch(s - 1))) s--;
    let e = s; while (isLetter(ch(e))) e++;
    const word = q.slice(s, e).map((x) => x.c).join('');
    let question = false;
    for (let j = cur; j < q.length && q[j].t < t + 0.9; j++) { if (ch(j) === '?') { question = true; break; } if (isEnd(ch(j))) break; }
    // just past the end of a sentence (not the dot in 3.5)
    let ended = false;
    if (!/\d/.test(ch(cur + 1))) for (let j = cur; j >= 0 && !/[\p{L}\d]/u.test(ch(j)); j--) if (isEnd(ch(j))) { ended = true; break; }
    return { strong: word.length >= 4 && !LIGHT.has(word), question, ended };
  }
  // the words that start within the next `lead` seconds, each with what follows it, for her hands
  function next(t, lead) {
    if (!q[cur] || (!q[cur + 1] && t > endOf(cur) + 0.25)) return null;
    const out = [], part = (c) => isLetter(c) || c === "'" || c === '’';
    for (let i = Math.max(0, cur - 8); i < q.length && q[i].t <= t + lead; i++) {
      if (q[i].t < t - 0.4 || !isLetter(ch(i)) || part(ch(i - 1))) continue;
      let text = ''; for (let j = i; j < q.length && text.length < 40 && !(PAUSE.test(ch(j)) && ch(j) !== '\n'); j++) text += ch(j) === '’' ? "'" : /\s/.test(ch(j)) ? ' ' : ch(j);
      let b = i - 1; while (b >= 0 && !/[\p{L}\d]/u.test(ch(b)) && !PAUSE.test(ch(b))) b--;
      if (q[i].t < t && b >= 0) continue; // already said. The very first word still counts: she is only heard once it has begun
      const word = text.split(' ')[0], line = q.slice(i, i + 24).map((x) => (x.c === '’' ? "'" : x.c)).join('').replace(/\s+/g, ' ');
      out.push({ id: gone + i, in: q[i].t - t, line, text: text.replace(/\s+/g, ' ').trim(), head: b < 0 || PAUSE.test(ch(b)), first: b < 0, strong: word.length >= 5 && !LIGHT.has(word) });
    }
    return out;
  }
  // seconds of speech still to come, as far as the letters are known; null without timings
  const left = (t) => (q.length ? Math.max(0, endOf(q.length - 1) - t) : null);
  return { add, clear, sample, speech, next, left };
}
export const lips = makeLips();

// Reads ElevenLabs' stream/with-timestamps reply (one JSON object per line) but behaves like the plain audio
// reader: read() gives {value: bytes, done}, plus al: {chars, starts} timed from the start of that piece.
export function timedReader(reader, rate, onEmpty) {
  const dec = new TextDecoder();
  let text = '', done = false, secs = 0, got = false, whole = null, plain = null;
  function parse(line) {
    line = line.replace(/^data:\s*/, '').trim();
    if (!line) return null;
    let m; try { m = JSON.parse(line); } catch (e) { return null; }
    if (!m.audio_base64) return null;
    const bin = atob(m.audio_base64), value = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) value[i] = bin.charCodeAt(i);
    const x = m.normalized_alignment || m.alignment;
    let al = null;
    if (x && Array.isArray(x.characters) && Array.isArray(x.character_start_times_seconds) && x.characters.length) {
      let starts = x.character_start_times_seconds;
      // the docs don't say whether times count from this piece or from the start of the sentence, so work it out
      if (secs > 0) { const abs = starts[0] > secs / 2; if (whole === null && secs > 0.4) whole = abs; if (whole ?? abs) starts = starts.map((s) => s - secs); }
      al = { chars: x.characters, starts };
    }
    secs += value.length / 2 / rate; got = true;
    return { value, done: false, al };
  }
  return {
    async read() {
      if (plain) return plain.read();
      for (;;) {
        const i = text.indexOf('\n');
        if (i >= 0 || (done && text)) {
          const line = i >= 0 ? text.slice(0, i) : text; text = i >= 0 ? text.slice(i + 1) : '';
          const r = parse(line); if (r) return r;
          continue;
        }
        if (done) {
          if (!got && onEmpty) { plain = await onEmpty(); return plain.read(); }
          return { value: undefined, done: true };
        }
        const r = await reader.read();
        if (r.done) { done = true; text += dec.decode(); } else text += dec.decode(r.value, { stream: true });
      }
    },
  };
}
