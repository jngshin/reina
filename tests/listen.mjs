// node tests/listen.mjs : listening mode without a page. The ear hears made-up voices, and time and the small model are stand-ins.
import { makeEar, makeListener, accepts, singDone, songNote } from '../listen.js';
import { readSwitch, playDone } from '../modes.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };

// the ear: a buzzing voice that holds notes, and one that slides like talk
const voice = (secs, note) => { const a = new Float32Array(secs * 16000); let ph = 0; for (let i = 0; i < a.length; i++) { const t = i / 16000; ph += 440 * 2 ** ((note(t) - 69) / 12) / 16000; for (let k = 1; k < 9; k++) a[i] += 0.12 / k * Math.sin(2 * Math.PI * k * ph); } return a; };
const hear = (a) => { const e = makeEar(); for (let i = 0; i < a.length; i += 683) e.feed(a.subarray(i, i + 683)); return e.verdict(); };
const tune = hear(voice(4, (t) => [57, 60, 64, 62][Math.floor(t)] + 0.25 * Math.sin(2 * Math.PI * 5.5 * t)));
ok(tune.sung && Math.abs(tune.notes[0] - 57) < 0.5 && tune.long > 0.8, 'held notes are singing: ' + JSON.stringify(tune));
ok(!hear(voice(4, (t) => 48 + 5 * Math.abs(((t * 1.7) % 2) - 1))).sung, 'sliding is not singing'); ok(!hear(new Float32Array(32000)).sung, 'silence is not singing');

// the listener, with a clock the test turns
const SUNG = { sung: true, share: 0.8, secs: 3, long: 1.4, notes: [57, 60, 64, 69] }, FLAT = { sung: false, share: 0.3, secs: 1.5, long: 0.3, notes: [] }, CLICK = { sung: false, share: 0, secs: 0.05, long: 0, notes: [] };
function stage(answers) {
  let t = 0, id = 0; const due = new Map(), songs = [], asked = [], states = [];
  const L = makeListener({ now: () => t, later: (f, ms) => (due.set(++id, [t + ms, f]), id), drop: (i) => due.delete(i), onSong: (s) => songs.push(s), onState: (s) => states.push(s),
    quick: async (q) => { asked.push(q); const a = answers.shift(); return a ? { kind: a } : null; } });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const wait = async (ms) => { const to = t + ms; for (;;) { const nx = [...due].filter(([, d]) => d[0] <= to).sort((a, b) => a[1][0] - b[1][0])[0]; if (!nx) break; due.delete(nx[0]); t = Math.max(t, nx[1][0]); nx[1][1](); await settle(); } t = to; await settle(); };
  const line = async (text, v, ms = 3000) => { const at = t; L.begin(); await wait(ms); L.ended(v); await wait(300); const r = await L.heard(text, v, at); await settle(); return r; };
  L.start(); return { L, wait, line, songs, asked, states };
}
{ const s = stage(['talking', 'going', 'over']);
  ok(await s.line('this one is Creep', FLAT) === false && s.L.state === 'waiting', 'naming the song is talk, so she answers');
  ok(await s.line('when you were here before', SUNG) === true && s.L.state === 'singing', 'a sung line starts the song');
  await s.wait(1500); ok(!s.songs.length, 'a breath is not the end');
  await s.line('la la la', SUNG); await s.wait(2600); ok(!s.songs.length, 'quiet in the middle of a line: she waits');
  await s.line('the last line', SUNG); await s.wait(2100); ok(s.songs.length === 1, 'quiet after the last line: over'); ok(s.L.state === 'waiting' && s.songs[0].words === 'when you were here before / la la la / the last line' && s.songs[0].secs === 14, JSON.stringify(s.songs)); }
{ const s = stage(['unsure']); await s.line('ooh', SUNG); await s.wait(4900); ok(!s.songs.length, 'unsure: she gives them time'); await s.wait(600); ok(s.songs.length === 1, 'after a long quiet it is over'); }
{ const s = stage(['aside', 'done']); await s.line('first line', SUNG); ok(await s.line('sorry, forgot the words', FLAT, 1500) && !s.songs.length, 'an aside does not end it');
  await s.line('second line', SUNG); ok(await s.line('so what did you think?', FLAT, 1500) && s.songs[0]?.talk === 'so what did you think?', 'talking to her ends it at once, and she hears what they said'); }
{ const s = stage(['singing']); ok(await s.line('mic check one two rhymes', FLAT) && s.L.state === 'singing', 'a rap counts as a song'); }
{ const s = stage([]); ok(await s.line('hello', FLAT) === false, 'no answer from the model: talk is still answered'); await s.line('la', SUNG); await s.wait(1000); s.L.begin(); await s.wait(200); s.L.ended(CLICK); await s.wait(4400); ok(s.songs.length === 1, 'a click does not restart the quiet'); }
{ const s = stage([]); await s.line('la', SUNG); for (let i = 0; i < 3 && !s.songs.length; i++) await s.line('', { ...SUNG, secs: 15 }, 20000); ok(s.songs.length === 1, 'backing music alone does not keep her waiting'); }
{ const s = stage(['over', 'over']); await s.line('one', SUNG); await s.wait(2500); ok(s.songs.length === 1, 'over'); await s.line('two', SUNG); await s.wait(2500); ok(s.songs[1]?.words === 'one / two', 'carrying on before she spoke: the same song');
  s.L.told(); await s.line('three', SUNG); await s.wait(5600); ok(s.songs[2]?.words === 'three', 'after she spoke: a new song'); s.L.stop(); ok(await s.line('x', SUNG) === false && s.L.state === 'off', 'off is off'); }

// words
const now = (t, m = '') => { const r = readSwitch(t, m); return !r ? '-' : r.maybe ? '?' : r.ask || r.to || 'off'; };
for (const [t, m, w] of [['listening mode', '', 'listen'], ['karaoke mode', '', 'listen'], ['listen to me sing', '', 'listen'], ["I'm gonna sing you a song", '', 'listen'], ['Can I sing you something?', '', 'listen'], ['let me sing for you', '', 'listen'],
  ['can you sing?', '', '-'], ['do you like karaoke?', '', '-'], ["let's do karaoke", '', '-'], ['listen, I had a bad day', '', '-'], ['I sing in a choir', '', '-'], ["I'm going to sing tomorrow", '', '?'], ['turn off listening mode', 'listen', 'off'], ['back to normal', 'listen', 'off']]) ok(now(t, m) === w, `"${t}": ${now(t, m)}, wanted ${w}`);
const her = "I can't sing. I'd happily listen if you want to sing something, though.";
for (const t of ['yeah okay', 'Sure!', 'ok here goes', "let's do it"]) ok(accepts(t, her), 'yes: ' + t);
for (const t of ['no', 'yeah but not now', 'okay later', 'you sing first']) ok(!accepts(t, her), 'not yes: ' + t); ok(!accepts('yeah', 'I like that song.'), 'a yes to something else');
ok(singDone("okay I'm done") && !singDone('what did you think'), 'done singing'); const S = { words: 'x', secs: 40, long: 2, range: 12 };
ok(/ask them/.test(songNote(S, '')) && /song is Creep/.test(songNote(S, 'Creep')) && !/ask them/.test(songNote(S, 'Creep')), 'asks only when she was not told');
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
