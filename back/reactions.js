// Reina's reactions: short acted moments (surprised, pondering, aha!, hmph) that cover her face, eyes, head, shoulders and hands.
// LIBRARY says what each one looks like. makeReactions() decides when one plays (no 3D in it); avatar.js puts it on her body.

/* ---------- the library ----------
   To add a reaction, add an entry here. She learns about it by itself (see PROMPT below).
     when:  told to her, so she knows when to use the tag
     cue:   words at the start of a clause that bring it on even without a tag
     gap:   seconds before the same one may play again
     takes: two or three versions, so it never looks like a recording
   A take is `len` seconds long, and `hit` is the moment that should land on the word. Every other line is one part of her,
   as [second, amount] steps that run smoothly into each other. Anything left out stays as it is. Written for one side;
   half the time it plays mirrored.
     degrees: turn (+ her left), pitch (+ down), tilt, lean, back (chest leaning away from you), lift (shoulders)
     0 to 1:  cover (how far her mood's face steps aside), wide (eyes), shock (small pupils), up / stern (brows), shut (eyes),
              smile, pout, small, oh (mouth)
     gaze:    [second, [sideways, up]] where she looks, in degrees from your eyes; null = back to normal;
              {think: [side, 1 up or -1 down]} = looking for a thought there (eyes.js)
     hand:    {at, name (a pose in hands.js), len, both}
     hold:    while she is still thinking, the take waits at this second */
export const LIBRARY = {
  surprised: {
    when: 'something truly catches you off guard', cue: /^(wait,? what|what\?!|no way\b|whoa|oh my god|you're kidding|you did what|seriously\?)/, gap: 60,
    takes: [
      { len: 1.7, hit: 0.2, // a small jolt back
        pitch: [[0, 0], [0.18, -6], [0.5, -3], [1.1, -2.5], [1.7, 0]], back: [[0, 0], [0.2, 3.5], [0.9, 2.5], [1.7, 0]], lift: [[0, 0], [0.16, 6], [0.45, 2], [1.6, 0]],
        cover: [[0, 0], [0.1, 1], [1.2, 1], [1.7, 0]], wide: [[0, 0], [0.12, 1], [1, 0.8], [1.5, 0]], shock: [[0, 0], [0.12, 0.45], [0.7, 0.2], [1.2, 0]], up: [[0, 0], [0.12, 1], [1.1, 0.8], [1.7, 0]],
        oh: [[0, 0], [0.18, 0.4], [0.5, 0.3], [0.85, 0]], gaze: [[0, [0, 0]], [1.5, null]] },
      { len: 2, hit: 0.5, // a blink, then a second look, leaning in
        turn: [[0, 0], [0.25, 5], [0.5, -1], [1.4, 0]], pitch: [[0, 0], [0.25, 2], [0.55, 4.5], [1.4, 3.5], [2, 0]], back: [[0, 0], [0.6, -2.5], [1.4, -2], [2, 0]], tilt: [[0, 0], [0.6, 3], [1.4, 3], [2, 0]],
        cover: [[0, 0], [0.2, 1], [1.5, 1], [2, 0]], shut: [[0, 0], [0.18, 0], [0.28, 1], [0.34, 1], [0.46, 0]], wide: [[0, 0], [0.36, 0], [0.5, 1], [1.3, 0.8], [1.8, 0]], up: [[0, 0], [0.5, 0.9], [1.4, 0.7], [2, 0]],
        oh: [[0, 0], [0.5, 0], [0.62, 0.22], [1, 0]], gaze: [[0, [0, 0]], [1.8, null]] },
      { len: 2.3, hit: 0.35, // fingers to her lips
        pitch: [[0, 0], [0.3, -4], [1.5, -2], [2.3, 0]], tilt: [[0, 0], [0.5, -3], [1.6, -3], [2.3, 0]], back: [[0, 0], [0.3, 2.5], [1.5, 2], [2.3, 0]], lift: [[0, 0], [0.25, 4], [0.7, 1.5], [2, 0]],
        cover: [[0, 0], [0.15, 1], [1.8, 1], [2.3, 0]], wide: [[0, 0], [0.2, 1], [1.5, 0.75], [2.1, 0]], shock: [[0, 0], [0.2, 0.3], [1, 0]], up: [[0, 0], [0.2, 0.9], [1.6, 0.7], [2.3, 0]],
        oh: [[0, 0], [0.25, 0.35], [0.8, 0.2], [1.2, 0]], gaze: [[0, [0, 0]], [2, null]], hand: { at: 0, name: 'lips', len: 1.5 } },
    ],
  },
  ponder: {
    when: 'you are really working something out as you speak', cue: /^(hm+\b|let me think|let's see|good question)/, gap: 40,
    takes: [
      { len: 3, hit: 0.45, hold: 1.9, // knuckle under her chin, eyes up and away
        tilt: [[0, 0], [0.7, 5], [2.1, 6], [3, 0]], turn: [[0, 0], [0.6, -6], [2.1, -5], [3, 0]], pitch: [[0, 0], [0.7, -1.5], [2.1, -2], [3, 0]],
        cover: [[0, 0], [0.4, 0.85], [2.2, 0.85], [3, 0]], small: [[0, 0], [0.5, 0.8], [2.2, 0.8], [2.7, 0]], up: [[0, 0], [0.6, 0.35], [2.2, 0.35], [3, 0]],
        gaze: [[0.05, { think: [-1, 1] }], [2.3, null]], hand: { at: 0, name: 'chin', len: 2 } },
      { len: 2.6, hit: 0.4, hold: 1.7, // looks up, no hands
        tilt: [[0, 0], [0.8, -5], [1.9, -4], [2.6, 0]], turn: [[0, 0], [0.7, 8], [1.9, 7], [2.6, 0]], pitch: [[0, 0], [0.7, -5], [1.9, -4], [2.6, 0]],
        cover: [[0, 0], [0.4, 0.8], [2, 0.8], [2.6, 0]], small: [[0, 0], [0.6, 1], [1.9, 0.9], [2.4, 0]], stern: [[0, 0], [0.6, 0.45], [1.9, 0.4], [2.6, 0]],
        gaze: [[0.05, { think: [1, 1] }], [2, null]] },
      { len: 3.2, hit: 0.5, hold: 2.1, // chin in her hand: down for a moment, then up and to the side as it starts to come
        tilt: [[0, 0], [0.8, 4], [2.3, 5], [3.2, 0]], turn: [[0, 0], [0.7, 5], [2.3, 6], [3.2, 0]], pitch: [[0, 0], [0.6, 2.5], [1.1, 1], [1.7, -2.5], [2.3, -2.5], [3.2, 0]],
        cover: [[0, 0], [0.4, 0.8], [2.4, 0.8], [3.2, 0]], stern: [[0, 0], [0.6, 0.55], [1.5, 0.3], [2.3, 0.25], [3.2, 0]], small: [[0, 0], [0.6, 0.7], [2.4, 0.7], [2.9, 0]],
        gaze: [[0.05, { think: [1, -1] }], [1.05, { think: [1, 1] }], [2.5, null]], hand: { at: 0, name: 'chin', len: 2.3 } },
    ],
  },
  aha: {
    when: 'something clicks: you get it, remember it or have an idea', cue: /^(aha|a-ha|oh,? i see|i('ve)? got it|that's it\b|wait,? i (know|remember)|of course!)/, gap: 60,
    takes: [
      { len: 1.9, hit: 0.35, // a finger goes up
        pitch: [[0, 0], [0.15, 2], [0.38, -5], [1.2, -3], [1.9, 0]], tilt: [[0, 0], [0.4, 3], [1.3, 3], [1.9, 0]], lift: [[0, 0], [0.35, 3], [0.8, 0.5], [1.5, 0]], back: [[0, 0], [0.35, -1.5], [1.9, 0]],
        cover: [[0, 0], [0.25, 1], [1.4, 1], [1.9, 0]], wide: [[0, 0], [0.3, 0.8], [1.1, 0.4], [1.6, 0]], up: [[0, 0], [0.3, 0.9], [1.2, 0.6], [1.9, 0]], smile: [[0, 0], [0.45, 0.9], [1.4, 0.9], [1.9, 0]],
        shut: [[0, 0], [0.06, 0.8], [0.2, 0]], gaze: [[0, [0, 0]], [1.5, null]], hand: { at: 0, name: 'idea', len: 1.2 } },
      { len: 2.1, hit: 0.55, // it dawns on her
        pitch: [[0, 0], [0.55, -5], [0.8, -2], [1.05, 4], [1.35, -1], [2.1, 0]], turn: [[0, 0], [0.25, 5], [0.6, 0]],
        cover: [[0, 0], [0.3, 1], [1.6, 1], [2.1, 0]], wide: [[0, 0], [0.3, 0.3], [0.6, 0.9], [1.3, 0.3], [1.7, 0]], up: [[0, 0], [0.55, 0.9], [1.4, 0.5], [2.1, 0]], smile: [[0, 0], [0.7, 0.9], [1.6, 0.8], [2.1, 0]],
        gaze: [[0, [6, 5]], [0.42, [0, 0]], [1.7, null]] },
      { len: 2, hit: 0.4, // an open hand: there it is
        pitch: [[0, 0], [0.4, -4], [1.2, -2], [2, 0]], tilt: [[0, 0], [0.45, -4], [1.3, -3.5], [2, 0]], lean: [[0, 0], [0.5, 1.2], [1.4, 1], [2, 0]],
        cover: [[0, 0], [0.3, 1], [1.5, 1], [2, 0]], wide: [[0, 0], [0.35, 0.7], [1, 0.3], [1.5, 0]], up: [[0, 0], [0.35, 0.8], [1.3, 0.5], [2, 0]], smile: [[0, 0], [0.5, 1], [1.5, 0.9], [2, 0]],
        shut: [[0, 0], [0.1, 0.9], [0.26, 0]], gaze: [[0, [0, 0]], [1.6, null]], hand: { at: 0.05, name: 'offer', len: 1.2 } },
    ],
  },
  hmph: {
    when: 'you are playfully offended or too proud to admit something', cue: /^(hmph|humph|hmpf|rude\b|how rude|excuse you|fine\.)/, gap: 60,
    takes: [
      { len: 3, hit: 0.3, // turns away with her eyes shut, then peeks back
        turn: [[0, 0], [0.34, 25], [1.5, 23], [2.2, 20], [3, 0]], pitch: [[0, 0], [0.34, -6], [1.6, -5], [2.3, -2], [3, 0]], tilt: [[0, 0], [0.4, -4], [2, -4], [3, 0]], lift: [[0, 0], [0.25, 4.5], [0.6, 1], [1.4, 0]],
        cover: [[0, 0], [0.2, 1], [2.5, 1], [3, 0]], stern: [[0, 0], [0.2, 1], [2.3, 0.8], [3, 0]], pout: [[0, 0], [0.25, 1], [2.3, 0.9], [2.8, 0]], shut: [[0, 0], [0.2, 1], [1.35, 1], [1.6, 0.3], [2.5, 0.25], [3, 0]],
        gaze: [[0, [14, 2]], [1.5, [0, 0]], [2.8, null]] },
      { len: 2.6, hit: 0.3, // looks away, half-lidded; one quick side glance
        turn: [[0, 0], [0.36, 18], [1.9, 16], [2.6, 0]], pitch: [[0, 0], [0.36, -4], [1.9, -3.5], [2.6, 0]], tilt: [[0, 0], [0.45, 4], [1.9, 4], [2.6, 0]], lift: [[0, 0], [0.25, 3.5], [0.7, 0.5], [1.4, 0]],
        cover: [[0, 0], [0.2, 1], [2.1, 1], [2.6, 0]], stern: [[0, 0], [0.2, 0.9], [2, 0.8], [2.6, 0]], pout: [[0, 0], [0.25, 0.9], [2, 0.8], [2.5, 0]], shut: [[0, 0], [0.2, 0.38], [2, 0.35], [2.6, 0]],
        gaze: [[0, [15, 3]], [1.1, [0, 0]], [1.6, [14, 1]], [2.2, null]] },
      { len: 1.9, hit: 0.25, // a short one: chin up, eyes shut
        turn: [[0, 0], [0.3, 11], [1.2, 10], [1.9, 0]], pitch: [[0, 0], [0.28, -7], [1.2, -6], [1.9, 0]], tilt: [[0, 0], [0.3, -3], [1.3, -3], [1.9, 0]], lift: [[0, 0], [0.2, 4], [0.6, 0]],
        cover: [[0, 0], [0.18, 1], [1.4, 1], [1.9, 0]], stern: [[0, 0], [0.2, 0.9], [1.4, 0.7], [1.9, 0]], pout: [[0, 0], [0.22, 1], [1.4, 0.8], [1.8, 0]], shut: [[0, 0], [0.18, 1], [1.05, 1], [1.3, 0.2], [1.9, 0]],
        gaze: [[0, [8, 3]], [1.1, [0, 0]], [1.7, null]] },
    ],
  },
};
// what she is told, built from the library
export const PROMPT = `Reactions: your avatar can act out a moment. Put one of these tags right before the words it goes with: ${Object.entries(LIBRARY).map(([n, r]) => `[react:${n}] when ${r.when}`).join('; ')}. Example: "[mood:annoyed] [len:short] You ate my mochi? [react:hmph] I'm not speaking to you." Use one only when the moment earns it: never more than one in a reply, and most replies have none. Never use one when they are upset or the subject is serious.`;
const TAG = /\[react:\s*([a-z]+)\s*\]/gi;
// the tags in a reply, each with the words right after it (and before it, for a tag that ends the reply)
export function findTags(raw) { 
  const plain = (s) => s.replace(/\[[^\]]*\]?/g, ' ').replace(/\s+/g, ' ').trim();
  return [...raw.matchAll(TAG)].map((m) => ({ name: m[1].toLowerCase(), after: plain(raw.slice(m.index + m[0].length)), before: plain(raw.slice(0, m.index)).split(' ').slice(-2).join(' ') })).filter((x) => LIBRARY[x.name]);
}
// her words as they are remembered, with the first tag back in its place, so she keeps the habit
export function keepTag(text, raw) {
  const t = findTags(raw)[0]; if (!t) return text;
  const i = t.after ? text.indexOf(t.after.split(' ').slice(0, 2).join(' ')) : text.length;
  return i < 0 ? text : `${text.slice(0, i)}${t.after ? '' : ' '}[react:${t.name}]${t.after ? ' ' : ''}${text.slice(i)}`;
}

const MIRROR = new Set(['turn', 'tilt', 'lean']);
const smooth = (x) => x * x * (3 - 2 * x);
function at(steps, t) {
  if (t <= steps[0][0]) return steps[0][1];
  for (let i = 1; i < steps.length; i++) if (t < steps[i][0]) { const [a, u] = steps[i - 1], [b, v] = steps[i]; return u + (v - u) * smooth((t - a) / (b - a)); }
  return steps[steps.length - 1][1];
}
const words = (s) => s.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\d' ]+/gu, ' ').split(/\s+/).filter(Boolean);
const NONE = { on: false, turn: 0, pitch: 0, tilt: 0, lean: 0, back: 0, lift: 0, cover: 0, wide: 0, shock: 0, up: 0, stern: 0, shut: 0, smile: 0, pout: 0, small: 0, oh: 0, gaze: null };

/* When one plays: on the word after her tag, or on words that ask for it by themselves, or (pondering) while she is working
   on an answer. At most one in a reply, with a rest in between. play(pose, options) moves her hands. */
export function makeReactions(play = () => {}, rnd = Math.random) {
  const log = [], lastTake = {}, lastAt = {};
  let clock = 0, act = null, marks = [], used = 0, quiet = 9, seen = -1, anyAt = -99, thought = 0, tried = false, gain = 1, due = null, from = null, mix = 1, last = NONE;

  function pick(name) { const k = LIBRARY[name].takes.length, n = Math.floor(rnd() * k); return n === lastTake[name] ? (n + 1) % k : n; }
  function start(name, why, n = pick(name)) {
    const R = LIBRARY[name];
    lastTake[name] = n; lastAt[name] = clock; if (why !== 'thinking') anyAt = clock;
    if (act) { from = last; mix = 0; } // one runs into the other
    gain = 1; due = null;
    act = { name, take: R.takes[n], t: 0, s: rnd() < 0.5 ? -1 : 1, k: 0.9 + rnd() * 0.2, pace: 0.94 + rnd() * 0.12, hand: false, why };
    log.push([clock, name, n, why]); return true;
  }
  const rested = (name, tagged) => clock - anyAt > (tagged ? 6 : 20) && clock - (lastAt[name] ?? -999) > LIBRARY[name].gap * (tagged ? 0.4 : 1);
  // she tagged a word: it plays when she gets there. No words to wait for: now.
  function mark(name, after) {
    if (!LIBRARY[name]) return;
    const key = words(after || '').slice(0, 2).join(' ');
    if (key) marks.push({ name, key, at: clock }); else if (!act && rested(name, true)) start(name, 'tag');
  }
  function clear() { marks = []; due = null; }

  /* c: {on: she is talking, words: what comes next (lipsync.js), thinking, stop: you are talking, calm: a serious moment} */
  function update(dt, c) {
    clock += dt; quiet = c.on ? 0 : quiet + dt;
    if (quiet > 1.5) { used = 0; seen = -1; }
    marks = marks.filter((m) => clock - m.at < 60);
    if (c.thinking && !c.stop) {
      thought += dt; // short waits get no act; a longer one gets it about half the time
      if (!act && !tried && !c.calm && thought > 0.8) { tried = true; if (rested('ponder') && rnd() < 0.55) start('ponder', 'thinking'); }
    } else { thought = 0; tried = false; }
    if (c.on && !c.calm) {
      const next = c.words;
      if (!next) { if (marks.length && !act && !used && seen < 0) { const m = marks.shift(); if (rested(m.name, true)) { used++; start(m.name, 'tag'); } } }
      else for (const w of next) {
        if (w.id <= seen) continue; seen = w.id;
        const said = words(w.text).join(' '), hit = marks.findIndex((m) => (said + ' ').startsWith(m.key + ' ') || (said && (m.key + ' ').startsWith(said + ' ')));
        let name = '', tagged = false;
        if (hit >= 0) { name = marks[hit].name; tagged = true; marks.splice(0, hit + 1); }
        else if (w.head) name = Object.keys(LIBRARY).find((n) => LIBRARY[n].cue.test(w.line)) || '';
        if (!name || used || due || !rested(name, tagged) || (act && act.why !== 'thinking')) continue;
        if (!tagged && rnd() > 0.75) continue;
        used++; const n = pick(name);
        due = { name, n, why: tagged ? 'tag' : w.line.slice(0, 16), in: w.in - LIBRARY[name].takes[n].hit }; // so that it lands on the word
      }
    }
    if (c.stop) due = null;
    if (due && (due.in -= dt) <= 0) start(due.name, due.why, due.n);
    const out = { ...NONE };
    if (!act) return (last = out);
    const a = act.take, held = a.hold && act.why === 'thinking' && c.thinking && !c.stop && act.t < a.hold + 0.1;
    act.t = held ? Math.min(a.hold, act.t + dt * act.pace) : act.t + dt * act.pace;
    if (a.hand && !act.hand && act.t >= a.hand.at) { act.hand = true; play(a.hand.name, { side: act.s, len: a.hand.len, both: a.hand.both }); }
    if (held && a.hand) play(null, { more: 0.5 }); // still thinking: keep the hand there
    // you started talking: let it go within half a second
    if (c.stop) gain = Math.max(0, gain - dt / 0.4);
    if (act.t >= a.len || gain <= 0) { act = null; return (last = out); }
    out.on = true; const g = smooth(gain);
    for (const k in a) if (k in NONE && k !== 'gaze' && k !== 'on') out[k] = at(a[k], act.t) * g * (MIRROR.has(k) ? act.s * act.k : k === 'pitch' || k === 'back' || k === 'lift' ? act.k : 1);
    if (a.gaze && !c.stop) { let v = null; for (const [t, x] of a.gaze) if (act.t >= t) v = x; out.gaze = v && (v.think ? v['think' + act.s] ??= { think: [v.think[0] * act.s, v.think[1]] } : [v[0] * act.s, v[1]]); }
    if (mix < 1) { mix = Math.min(1, mix + dt / 0.3); for (const k in out) if (typeof out[k] === 'number') out[k] = from[k] + (out[k] - from[k]) * smooth(mix); }
    return (last = out);
  }
  return { update, mark, clear, start, log, get playing() { return act?.name || ''; } };
}
