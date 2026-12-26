// Listening mode: they sing, she listens. This file tells singing from talking, and knows when a song has started and when it is over.
// It knows nothing about the page: index.html hands it the microphone and the words, and gets a finished song back.
//
// makeEar() hears the difference. Talking slides through its notes; singing holds them. For every stretch of sound it measures how much
// of the voice sits on a held note. makeListener() adds the words and the pauses, and asks a small model where the sound can't tell
// (a rap, "sorry, let me start again", the last line of a song).
const SR = 8000, STEP = 320, WIN = 800; // heard at 8 kHz, a look every 40 ms, 100 ms wide
const LO = Math.floor(SR / 900), HI = Math.ceil(SR / 75); // notes from 75 to 900 Hz
export const EAR = { still: 0.6, hold: 6, sung: 0.58, sure: 25 }; // semitones, looks, share of the voice on held notes that only singing reaches, looks needed to be sure

// the note in one window, in semitones, or null when there is no clear one
export function noteOf(b, at = 0) {
  const n = WIN - HI; let e0 = 0, e = 0; for (let i = 0; i < n; i++) e0 += b[at + i] * b[at + i];
  if (e0 / n < 1e-6) return null;
  const c = new Float32Array(HI + 1); let best = 0, k = 0;
  for (let i = LO; i < LO + n; i++) e += b[at + i] * b[at + i];
  for (let l = LO; l <= HI; l++) {
    let s = 0; for (let i = 0; i < n; i++) s += b[at + i] * b[at + i + l];
    c[l] = s / Math.sqrt(e0 * e + 1e-12);
    if (l < HI) e += b[at + l + n] * b[at + l + n] - b[at + l] * b[at + l];
  }
  // the best peak, with a small handicap for each octave down, so it settles on the note and not on one an octave too low
  for (let l = LO + 1; l < HI; l++) { const v = c[l] - 0.04 * Math.log2(l / LO); if (c[l] >= c[l - 1] && c[l] >= c[l + 1] && v > best) { best = v; k = l; } }
  if (!k || c[k] < 0.6) return null;
  const d = c[k - 1] - 2 * c[k] + c[k + 1];
  return 69 + 12 * Math.log2(SR / (k + (d ? 0.5 * (c[k - 1] - c[k + 1]) / d : 0)) / 440);
}

export function makeEar() {
  let buf = new Float32Array(0), run = [], voiced = 0, held = 0, long = 0, notes = [], low = 0;
  const close = () => { if (run.length >= EAR.hold) { held += run.length; long = Math.max(long, run.length); notes.push(run.reduce((a, x) => a + x, 0) / run.length); } run = []; };
  return {
    reset() { buf = new Float32Array(0); run = []; voiced = held = long = 0; notes = []; },
    feed(pcm) { // 16 kHz
      const m = pcm.length >> 1, all = new Float32Array(buf.length + m); all.set(buf); let at = 0;
      for (let i = 0; i < m; i++) { low += 0.45 * ((pcm[2 * i] + pcm[2 * i + 1]) / 2 - low); all[buf.length + i] = low; } // the note itself, without the hiss above it
      for (; at + WIN <= all.length; at += STEP) {
        const n = noteOf(all, at); if (n === null) { close(); continue; }
        voiced++; const mid = run.length ? run.slice(-8).reduce((a, x) => a + x, 0) / Math.min(8, run.length) : n;
        if (Math.abs(n - mid) > EAR.still) close(); run.push(n);
      }
      buf = all.slice(at);
    },
    singing: () => voiced >= EAR.sure && held / voiced >= EAR.sung, // so far, while the sound goes on
    // sung: surely singing. Short or quick singing can sound like talking, so false only means the sound alone can't tell.
    verdict() {
      close(); const share = voiced ? held / voiced : 0;
      return { sung: voiced >= EAR.sure && share >= EAR.sung, share, secs: voiced * STEP / SR, long: long * STEP / SR, notes: notes.slice() };
    },
  };
}

const BREATH = 2300, REST = 5500; // ms of quiet: after the first it asks whether that was the end, after the second it is
const clip = (t, n) => (t.length > n ? '... ' + t.slice(-n) : t);
const feel = (v) => (v.share >= 0.45 ? 'held notes, so probably singing' : v.share <= 0.2 ? 'no held notes, so more like talking' : 'could be either');

// quick(prompt, schema): a small model call, resolves to JSON or null. before(): her last words. onState('waiting' | 'singing').
// onSong({ words, talk, secs, long, range }): the song is over. talk: what they said to her right after it.
export function makeListener({ quick, before = () => '', onState = () => {}, onSong, now = () => Date.now(), later = setTimeout, drop = clearTimeout }) {
  let state = 'off', lines = [], secs = 0, long = 0, notes = [], from = 0, end = 0, timer = 0, sounding = false, blank = 0, asked = 0, job = 0, past = null;
  const set = (x) => { if (state !== x) { state = x; onState(x); } };
  const clear = () => { lines = []; secs = long = blank = 0; notes = []; drop(timer); job++; };
  const add = (t, v) => { if (t) lines.push(t); secs += v.secs; long = Math.max(long, v.long); notes.push(...v.notes); };
  const ask = async (what, kinds) => { try { return (await quick(what, { type: 'object', properties: { kind: { type: 'string', enum: kinds } }, required: ['kind'], additionalProperties: false }))?.kind || ''; } catch { return ''; } };
  function finish(talk = '') {
    const song = { words: lines.join(' / '), talk, secs: Math.max(1, Math.round((end - from) / 1000)), long, range: notes.length > 3 ? Math.max(...notes) - Math.min(...notes) : 0 };
    past = { lines, secs, long, notes, from, at: now() }; clear(); set('waiting'); onSong(song);
  }
  // quiet since `end`: a breath, or the end of the song?
  function watch() {
    drop(timer); if (state !== 'singing' || sounding) return;
    const quiet = now() - end;
    if (quiet >= REST) return finish();
    if (quiet < BREATH) { timer = later(watch, BREATH - quiet); return; }
    timer = later(watch, REST - quiet);
    if (asked === end) return; asked = end; const mine = job;
    ask(`Someone is singing to a friend, who must not cut in before the song is over. They have been singing for ${Math.round((end - from) / 1000)} seconds and have now been silent for ${Math.round(quiet / 1000)} seconds.
Words so far (speech recognition, may mishear): "${clip(lines.join(' / '), 900) || 'none, they are humming'}"
over: the last words close a chorus, a verse or the song, so this is a natural place to have stopped
going: they stopped in the middle of a line or a thought, or a next line clearly follows
unsure: can't tell`, ['over', 'going', 'unsure']).then((k) => { if (mine === job && state === 'singing' && !sounding && k === 'over') finish(); });
  }
  function sing(t, v, at) {
    if (state !== 'singing') {
      // they carried on before she had said anything: it is still the same song
      if (past && at - past.at < 9000 && !past.told) ({ lines, secs, long, notes, from } = past); else from = at;
      past = null; set('singing');
    }
    add(t, v); watch();
  }
  return {
    get state() { return state; },
    start() { if (state === 'off') { clear(); past = null; set('waiting'); } },
    stop() { clear(); past = null; sounding = false; set('off'); },
    told() { if (past) past.told = true; }, // she has begun to speak about it
    begin() { sounding = true; drop(timer); },
    // a stretch of sound has ended. v: the ear's verdict. Too short to be a voice: the quiet goes on as if nothing happened.
    ended(v) { sounding = false; if (v.secs >= 0.3) end = now(); watch(); },
    // The words of one stretch. Resolves to true when it belonged to a song, and false when they were talking and she should answer.
    async heard(t, v, at = now()) {
      if (state === 'off') return false;
      if (state === 'waiting') {
        if (v.sung) { sing(t, v, at); return true; }
        if (!t) { if (v.share >= 0.45 && v.secs >= 1) sing('', v, at); return state === 'singing'; }
        const mine = job, k = await ask(`Someone told their friend Reina they would sing to her, and she is waiting for it. Her last words: "${clip(before(), 200)}"
Now they made this sound (speech recognition, may mishear): "${clip(t, 500)}"
How it sounded: ${feel(v)}.
singing: these are lyrics, sung or rapped, or humming (la la, mm, oh)
talking: they are saying something to her, for example naming the song, saying they're nervous or about to start, answering her, or asking her something`, ['singing', 'talking']);
        if (state === 'singing') { add(t, v); return true; } // the next line came in first
        if (state === 'off' || mine !== job) return false;
        if (k ? k === 'singing' : v.share >= 0.45) { sing(t, v, at); return true; }
        return false;
      }
      // twice nothing but music for a long stretch: a backing track is playing on after the last words
      if (!t && v.secs > 8) { if (++blank > 1) { finish(); return true; } } else if (t) blank = 0;
      if (v.sung || !t) { add(t, v); watch(); return true; }
      const mine = job, k = await ask(`Someone is singing to their friend Reina. Words of the song so far (speech recognition, may mishear): "${clip(lines.join(' / '), 700) || 'humming'}"
Then this came: "${clip(t, 500)}"
How it sounded: ${feel(v)}.
song: more of the song, sung, rapped or spoken as part of it
aside: a word to themselves or to her in the middle, and they will carry on singing, for example forgetting the words, laughing, or starting over
done: the song is over and they are now talking to her, for example asking what she thought, saying that was it, or naming the song`, ['song', 'aside', 'done']);
      if (mine !== job || state !== 'singing') return state !== 'off' && k !== 'done';
      if (k === 'done') { finish(t); return true; }
      if (k === 'aside') lines.push('(' + t + ')'); else add(t, v);
      watch(); return true;
    },
  };
}

/* ---------- getting into the mode, and out of it ---------- */
// she has offered to listen, and they say yes
export const OFFERS = /\b(?:listen|hear (?:you|it|one|that)|all ears|audience)\b/i, ABOUT = /\b(?:sing|singing|song|karaoke|tune)\b/i;
export const YES = /^\W*(?:(?:um+|uh+|oh|well|ha(?:ha)?|reina)\W+)*(?:yes|yeah|yep|yup|sure|ok(?:ay)?|all ?right|alright|fine|deal|let'?s (?:do it|go)|here (?:goes|i go|we go)|i'?d (?:love|like) (?:to|that)|get ready|ready)\b/i;
export const accepts = (t, before) => OFFERS.test(before) && ABOUT.test(before) && YES.test(t) && t.trim().split(/\s+/).length <= 9 && !/\b(?:but|later|not|don'?t|tomorrow|you (?:first|sing))\b/i.test(t);
// done singing, said on its own and not as the end of a song
export const singDone = (t) => t.trim().split(/\s+/).length <= 10 && /\b(?:i'?m|i am|we'?re) (?:all )?(?:done|finished)\b|\bno more (?:songs?|singing)\b|\b(?:stop|quit) listening\b|\b(?:don'?t|do not) (?:want to|wanna|feel like) sing/i.test(t);
// what she is told once the song is over. title: what they called it, or ''
export const songNote = (s, title) => ` They have just finished singing to you, for about ${s.secs} seconds, and you listened to all of it. The words as you heard them, which may be misheard: "${clip(s.words, 900) || 'no words, they hummed'}".${s.long >= 1.2 ? ' You heard them hold a long note.' : ''}${s.range >= 9 ? ' You heard the tune go from quite low to quite high.' : ''} Give one sincere compliment in one or two short sentences, in your own way: a little reluctant, never gushing, never a grade. Praise only what is true from this note, such as the nerve it takes, the feeling in the words, the choice of song${s.long >= 1.2 ? ', the long note' : ''}. Never repeat lyrics, never sing, and never claim to have heard anything else about their voice. ${title ? `They told you the song is ${title}, so don't ask what it was.` : 'They have not told you what the song is, so ask them, even if you think you recognise it, and don\'t guess.'}`;
export const TITLE = (talk) => `Someone just sang to their friend. This is what was said around it:
${talk}
title: the name of the song they just sang, with the artist if given, only if they named it themselves. Empty if nobody named it, if a name was about another song they sang earlier, or if you would be guessing from lyrics.`;
