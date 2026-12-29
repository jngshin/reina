// In the car: the radio, music and other voices come in through the same microphone as you do. This file tells them apart, so that she
// neither answers a song nor stops talking because of one. It knows nothing about the page: index.html hands it levels and words.
//
// Two things are used, in this order. Loudness: you sit next to the phone, the speakers don't, and the level of the radio is measured all
// the time. Meaning: what is still in doubt goes to a small model with her last line, so that "Costco" after "where are we going?" is
// you, and a chorus is not. When both are in one line, it picks out your words. If it can't be reached, loudness decides alone, and the
// quiet words at both ends of the line are cut off.
const STRONG = 0.6, OVER = 1.3, KEEP = 8000, FORGET = 120e3, LONG = 8000; // share of your usual level; times the radio's level; ms of radio measured; ms after a radio line until the car counts as quiet again; nobody talks this long without a breath, so the radio is in it
export function makeRadio({ now = () => Date.now() } = {}) {
  let hist = [], total = 0, bed = 0, peak = 0, last = -1e9, lines = [], since = 0;
  const top = () => (now() - last < FORGET ? peak : 0);
  const strong = (p, you) => (you > 0 ? p >= you * STRONG && p > bed * OVER && p > top() * 1.1 : p > Math.max(bed, top()) * 2);
  return {
    get bed() { return bed; },
    get lines() { return now() - last < FORGET ? lines : []; },
    get playing() { return now() - last < FORGET; },
    // clearly you, and not the radio. Only this may stop her in the middle of a sentence
    strong,
    // one slice of sound that is neither her nor you
    feed(level, ms) {
      if (!(level >= 0)) return; hist.push([level, ms]); total += ms; while (total - hist[0][1] > KEEP) total -= hist.shift()[1];
      if ((since += ms) < 200) return; since = 0;
      const s = hist.map((x) => x[0]).sort((a, b) => a - b); bed = s[Math.floor(s.length * 0.8)];
    },
    // Below this, you have stopped talking. It was a quarter of your voice; a radio louder than that made her wait forever
    under: (p) => Math.max(p * 0.25, Math.min(bed * 1.25, p * 0.6)),
    // the radio is loud enough to hide your softer words, so a pause has to last a little longer
    over: (p) => bed * 1.25 > p * 0.25,
    // nothing to ask: her name, or your full voice in a car where nothing has been playing
    sure: (t, p, you, ms = 0) => (/\breina\b/i.test(t) && t.split(' ').length < 4) || (you > 0 && ms < LONG && now() - last >= FORGET && bed < you * 0.2 && strong(p, you)),
    // a finished line was judged not to be for her. Songs and hosts teach it how loud the radio gets
    drop(t, p, kind) { if (kind !== 'radio') return; peak = now() - last < FORGET ? Math.max(p, peak * 0.9) : p; last = now(); lines = [...lines, t.slice(0, 160)].slice(-3); },
    // your words came with the radio's around them
    both() { if (now() - last >= FORGET) peak = 0; last = now(); },
    // words: [{ text, start, end }] in seconds, all: the text as given, levels: [end in seconds, level] of the same sound
    trim(words, all, levels) {
      const w = words.filter((x) => x.type !== 'spacing' && Number.isFinite(x.start) && Number.isFinite(x.end)), end = levels.length ? levels[levels.length - 1][0] : 0;
      if (w.length < 2 || w[w.length - 1].end > end + 1) return all;
      const loud = w.map((x) => { let m = 0; for (const [t, v] of levels) if (t > x.start && t - 0.05 < x.end) m = Math.max(m, v); return m; });
      const most = Math.max(...loud), cut = Math.min(bed * OVER, most * STRONG); if (bed < most * 0.15) return all;
      let a = 0, b = w.length; while (a < b && loud[a] < cut) a++; while (b > a && loud[b - 1] < cut) b--;
      return a || b < w.length ? w.slice(a, b).map((x) => x.text.trim()).join(' ') : all;
    },
  };
}

const LOUD = (p, you) => (you <= 0 ? 'not known yet' : p >= you * STRONG ? 'about as loud as the driver usually is' : p >= you * 0.35 ? 'quieter than the driver usually is' : 'much quieter than the driver usually is');
export const WHO = { type: 'object', properties: { to: { type: 'string', enum: ['reina', 'radio', 'other'] }, done: { type: 'string', enum: ['complete', 'incomplete', 'unsure'] }, words: { type: 'string' } }, required: ['to', 'done', 'words'], additionalProperties: false };
export const whoFor = ({ text, peak, you, talk, lines }) => `Reina is riding along in a friend's car. One microphone hears the driver and also the car's speakers. Work out whether the driver said this line to Reina. One line can hold both: the radio's words before, after or in the middle of the driver's.
Their talk so far:
${talk || '(nothing yet)'}
${lines.length ? `Heard on the car's speakers just before: ${lines.map((x) => `"${x}"`).join(' / ')}\n` : ''}New line (speech recognition, words may be misheard): "${text}"
How loud: ${JSON.stringify(LOUD(peak, you))}. The radio can be loud too, so go by the words first.
to:
- reina: the driver is talking to her, in all of it or in a part. That includes a short answer to her last line, going on with their topic, asking or telling her something, and grumbling about the drive or the traffic to her
- radio: song lyrics, a host, an advert, the news, a podcast, a navigation voice
- other: the driver is singing along, on the phone, or talking to somebody else
If the words fit both, choose reina when the line is as loud as the driver, and radio when it is quieter.
done: complete if the thought is finished, incomplete if it clearly breaks off, otherwise unsure
words: only for reina, and only when the radio's words are mixed in: the driver's own words, copied exactly and in order, with the radio's left out. Otherwise empty`;
// no answer from the model in time: loudness alone decides
export const guess = (strong, words) => ({ to: strong ? 'reina' : 'radio', done: 'unsure', words });
// the driver's words as the model picked them out: only if they really are in the line, in that order
const bare = (t) => t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
export function picked(said, all) {
  const s = bare(said || ''), a = bare(all); if (!s.length || s.length >= a.length) return all;
  let i = 0; for (const w of a) if (w === s[i]) i++; return i === s.length ? said.trim() : all;
}
