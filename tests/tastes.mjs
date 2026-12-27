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
// index.html, with only the names it imports: asked for a favorite, she gets a pick, keeps it, and what she said instead replaces it
{ const { readFileSync, readdirSync } = await import('node:fs'), at = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), page = at('index.html'), all = await import('../tastes.js');
  const got = page.match(/import \{([^}]*)\} from '\.\/tastes\.js/)[1].split(','), src = page.slice(page.indexOf('let tasteNow=null;'), page.indexOf('// places she can say something useful about')), errs = [];
  const S = { msgs: [{ role: 'user', content: 'What is your favorite movie?' }], tastes: {} }, day = { tastes: [] }, env = { S, parse: (t) => ({ text: t }), HER_TASTE: '', quickJSON: async (q, shape) => shape.properties.bad ? { bad: [], said: /Harbor Lights/.test(q) ? 'Harbor Lights' : '' } : ask(q, shape), tasteLook: async () => 'Vertigo, Jaws', noteErr: (w, e) => errs.push(e.message), save() {}, saveSess() {}, curSess: () => day, tasteSrc: null, ...Object.fromEntries(got.map((k) => [k, all[k]])) };
  const run = new Function(...Object.keys(env), src + ';return { tasteTurn, tasteSaid };')(...Object.values(env));
  const line = await run.tasteTurn('What is your favorite movie?'); ok(!errs.length && !!line && names(S.tastes.movies).length > 0, 'the page: a pick is made and kept ' + errs);
  try { run.tasteSaid('Harbor Lights, easily.'); } catch (e) { errs.push(e.message); } await new Promise((r) => setTimeout(r, 50)); ok(!errs.length && names(S.tastes.movies)[0] === 'Harbor Lights', 'the page: what she said out loud is what she keeps ' + errs);
  // every function a page or module calls from another file is imported there: a missing one only fails when it is needed, and quietly
  const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  for (const f of ['index.html', ...readdirSync(new URL('..', import.meta.url)).filter((x) => /\.js$/.test(x) && x !== 'anthropic-sdk.js')]) { const code = f === 'index.html' ? /<script type="module">([\s\S]*?)<\/script>/.exec(page)[1] : at(f), use = bare(code);
    for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/([\w-]+\.js)/g)) for (const [, e] of at(m[2]).matchAll(/export (?:async )?(?:function\*?|const|let|class) (\w+)/g))
      if (!new RegExp('\\b' + e + '\\b').test(m[1]) && new RegExp('(?<![.\\w\'"$\\\\|(])' + e + '\\((?!ing)').test(use) && !new RegExp('(function|const|let|,)\\s*' + e + '\\b\\s*[=(]').test(use)) ok(false, f + ' calls ' + e + ' from ' + m[2] + ' without importing it'); } }
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
