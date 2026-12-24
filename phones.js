// The sounds in her words, and what a mouth does for each of them. No page or 3D code in here.
// pronounce.txt holds how some forty thousand words really sound; anything else is guessed from its spelling (in lipsync.js).

// What each sound asks of her mouth, and how firmly (h: 1 = must be seen, 0.1 = takes the shape of its neighbours).
// aa open, ih wide with teeth, ou small and round, ee flat, ro open and round, jaw chin down, tg tongue up
const V = {
  a: { aa: 0.95, jaw: 0.95 }, A: { aa: 0.62, ee: 0.45, jaw: 0.75 }, u: { aa: 0.6, jaw: 0.5 }, x: { aa: 0.28, ih: 0.12, jaw: 0.22, h: 0.45 },
  o: { ro: 0.72, aa: 0.2, jaw: 0.75 }, e: { ee: 0.72, aa: 0.28, jaw: 0.5 }, R: { ou: 0.6, aa: 0.14, jaw: 0.25, h: 0.8 },
  i: { ih: 0.5, ee: 0.3, aa: 0.08, jaw: 0.25, h: 0.7 }, I: { ih: 0.95, ee: 0.2, jaw: 0.1 }, U: { ou: 0.7, aa: 0.15, jaw: 0.25 }, W: { ou: 1, jaw: 0.1 },
};
const C = {
  t: { ih: 0.3, aa: 0.08, tg: 0.6, jaw: 0.08, h: 0.35 }, l: { ih: 0.15, aa: 0.24, tg: 1, jaw: 0.2, h: 0.5 }, T: { ih: 0.2, aa: 0.2, tg: 1, jaw: 0.12, h: 0.75 },
  s: { ih: 0.62, h: 0.7 }, S: { ou: 0.62, ih: 0.3, h: 0.85 }, k: { ih: 0.15, aa: 0.18, jaw: 0.15, h: 0.22 }, h: { aa: 0.2, jaw: 0.2, h: 0.08 },
  r: { ou: 0.5, aa: 0.08, jaw: 0.12, h: 0.55 }, w: { ou: 1, h: 0.95 }, y: { ih: 0.65, h: 0.45 }, f: { ih: 0.34, h: 0.95 }, m: { h: 1, shut: true },
};
for (const [as, like] of [['d', 't'], ['n', 't'], ['D', 'T'], ['z', 's'], ['Z', 'S'], ['c', 'S'], ['j', 'S'], ['g', 'k'], ['N', 'k'], ['v', 'f'], ['b', 'm'], ['p', 'm']]) C[as] = C[like];
const GLIDE = { J: ['a', 'I'], E: ['e', 'I'], O: ['o', 'W'], M: ['a', 'W'], Q: ['o', 'I'] }; // two vowels in one: time, make, home, now, boy
export const CHANNELS = ['aa', 'ih', 'ou', 'ee', 'ro', 'jaw', 'tg'];
export const TARGET = { ...C, ...V };
export const isVowel = (p) => p in V || p in GLIDE;

const book = new Map();
export function learn(text) {
  for (const line of text.split('\n')) { const i = line.indexOf(' '); if (i > 0 && line[0] !== '#') book.set(line.slice(0, i), line.slice(i + 1)); }
}
let asked = false;
export function fetchBook(url) {
  if (asked) return; asked = true;
  fetch(url).then((r) => (r.ok ? r.text() : '')).then(learn).catch(() => { asked = false; }); // without it she goes by spelling
}

// Which letters usually spell each sound. Only used to work out when in the word a sound comes.
const SPELL = { a: 'aoe', A: 'a', u: 'uoea', x: 'aeiouy', o: 'oau', e: 'eaui', R: 'eiuoar', i: 'iyeua', I: 'eiy', U: 'ou', W: 'ouew', J: 'iyeau', E: 'aei', O: 'ow', M: 'ou', Q: 'o',
  b: 'b', c: 'ct', d: 'd', D: 't', f: 'fpg', g: 'g', h: 'hw', j: 'jgd', k: 'ckqx', l: 'l', m: 'm', n: 'nkg', N: 'n', p: 'p', r: 'r', s: 'scx', S: 'sct', t: 'td', T: 't', v: 'vf', w: 'wuo', y: 'yui', z: 'zsx', Z: 'sgz' };

// Sounds of one word with the time each starts and ends. letters: the word's letters, times: when each starts, end: when the last one is over.
// null when the word isn't in the book.
export function soundsOf(word, times, end) {
  let code = book.get(word), n = word.length;
  let tail = '';
  if (!code && /'s$/.test(word)) { code = book.get(word.slice(0, -2)); tail = 'z'; }
  if (!code) return null;
  const P = []; for (const c of code + tail) { if (c === '1' || c === '2') P[P.length - 1].stress = +c; else P.push({ p: c, stress: 0 }); }
  // the cheapest way to lay the sounds along the letters, in order; letters may be silent and one letter may hold two sounds (x, "one")
  const m = P.length, cost = Array.from({ length: m + 1 }, () => new Float32Array(n + 1).fill(1e9)), from = Array.from({ length: m + 1 }, () => new Int8Array(n + 1));
  const fit = (i, j) => (SPELL[P[i].p].includes(word[j]) ? 0 : isVowel(P[i].p) === 'aeiouy'.includes(word[j]) ? 1.2 : 2.5);
  for (let j = 0; j <= n; j++) cost[0][j] = j * 0.5;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const a = cost[i - 1][j - 1], b = cost[i][j - 1] + 0.5, c = cost[i - 1][j] + 1, f = fit(i - 1, j - 1);
    // 0: its own letter, 1: this letter is silent, 2: shares the letter with the sound before
    const best = Math.min(a + f, b, c + f); cost[i][j] = best; from[i][j] = best === a + f ? 0 : best === b ? 1 : 2;
  }
  const at = new Int8Array(m); let i = m, j = n;
  while (i > 0 && j > 0) { const f = from[i][j]; if (f === 1) j--; else { at[i - 1] = j - 1; i--; if (f === 0) j--; } }
  const out = [], T = (k) => (k < n ? times[k] : end);
  for (let k = 0; k < m;) {
    let e = k; while (e < m && at[e] === at[k]) e++;
    const t0 = k ? T(at[k]) : T(0), t1 = Math.max(t0 + 0.02, e < m ? T(at[e]) : end);
    for (let x = k; x < e; x++) out.push({ ...P[x], t0: t0 + (t1 - t0) * (x - k) / (e - k), t1: t0 + (t1 - t0) * (x - k + 1) / (e - k) });
    k = e;
  }
  return split(out);
}
// long vowels that change on the way become two shapes
export function split(sounds) {
  return sounds.flatMap((s) => { const g = GLIDE[s.p]; if (!g) return [s]; const mid = s.t0 + (s.t1 - s.t0) * 0.58; return [{ ...s, p: g[0], t1: mid }, { ...s, p: g[1], t0: mid, off: true }]; });
}
