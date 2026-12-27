// node tests/tastes.mjs : a junk pick is thrown out, what she said out loud is what she keeps, and what they brought up never becomes hers.
import { tasteFor, recheck, strayed, toldBefore, tasteLine } from '../tastes.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const names = (s) => s.ranked.map((x) => x.name), list = (...a) => a.map((name) => ({ name, why: 'x' })), vet = (v) => async () => v;
const JUNK = 'Space Saga: The Adult Parody', her = { text: 'The real answer is Harbor Lights.', before: 'what is your favorite movie' };

let s = { has: true, ranked: list(JUNK, 'Casablanca') };
await recheck({ topic: 'movies', saved: s, ask: async () => { throw new Error('down'); } }); ok(names(s).join() === 'Casablanca' && !s.ok, 'junk goes even when the check fails, and it is checked again later');
s = { has: true, ranked: list('Casablnca 9', 'Vertigo') };
await recheck({ topic: 'movies', saved: s, told: [her], ask: vet({ bad: ['Casablnca 9'], said: 'Harbor Lights' }) }); ok(names(s).join() === 'Harbor Lights,Vertigo' && s.ok, 'a garbled one goes, what she said comes first');
s = { has: true, ranked: list('Vertigo') };
await recheck({ topic: 'movies', saved: s, told: [{ ...her, before: 'I love Harbor Lights' }], ask: vet({ bad: [], said: 'Harbor Lights' }) }); ok(names(s).join() === 'Vertigo', 'theirs never becomes hers');
await recheck({ topic: 'movies', saved: s, told: [her], ask: vet({ bad: [], said: 'Jaws' }) }); ok(names(s).join() === 'Vertigo', 'a name she never said is ignored');
await recheck({ topic: 'movies', saved: s, ask: () => new Promise(() => {}), ms: 20 }); ok(names(s).join() === 'Vertigo', 'a slow check changes nothing');

ok(strayed({ has: true, count: 1, ranked: list('Vertigo') }, 'Harbor Lights, easily.') && !strayed({ has: true, count: 1, ranked: list('Vertigo') }, 'Vertigo, easily.'), 'notices when she names something else');
const msgs = [{ role: 'user', content: 'favorite movie?' }, { role: 'assistant', content: her.text }, { role: 'user', content: 'Harbor Lights is overrated' }, { role: 'assistant', content: 'No.' }], told = toldBefore(msgs, (m) => m.content);
ok(told.length === 1 && !/Harbor/.test(told[0].before), 'only what they said before counts');

const ask = async (q, shape) => shape.properties.asks ? { asks: true, topic: 'movies', count: 1, saved: 'movies' } : shape.properties.bad ? { bad: [], said: told.length && /out loud/.test(q) ? 'Harbor Lights' : '' } : { has: true, ranked: list('Vertigo', JUNK) };
const run = (store, x = {}) => tasteFor({ text: 'favorite movie?', talk: '', recent: '', known: '', store, ask, ...x });
let store = { movies: { has: true, ranked: list(JUNK, 'Casablanca') } }, t = await run(store, { told });
ok(t.ranked[0].name === 'Harbor Lights' && !names(t).includes(JUNK) && /1\. Harbor Lights/.test(tasteLine(t)), 'an old bad save is repaired from what she said');
store = { movies: { has: true, ranked: list(JUNK) } }; t = await run(store); ok(names(t).join() === 'Vertigo' && store.movies.ok, 'nothing real left: she picks again, without junk');
let calls = 0; await run(store, { ask: (...a) => { calls++; return ask(...a); } }); ok(calls === 1, 'a checked pick is not checked again');
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
