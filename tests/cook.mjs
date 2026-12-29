// node tests/cook.mjs : cooking mode by its rules, with a clock and a kitchen of its own (no model, no camera).
import { createCook, stock, alike, timerIn, cookEnd, cookDone, moved, COOK } from '../cook.js';
import { readSwitch, restOf } from '../modes.js';
let bad = 0, n = 0; const ok = (c, m, x) => { n++; if (!c) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const show = (r) => !r ? '-' : r.maybe ? '?' : r.ask || r.to || 'off';
for (const [t, now, want] of [['cooking mode', '', 'cook'], ['go into cooking mode', '', 'cook'], ['Reina, chef mode', '', 'cook'], ['kitchen mode', '', 'cook'], ['help me cook', '', 'cook'], ['turn off cooking mode', 'cook', 'off'], ['back to normal', 'cook', 'off'], ['turn on the camera', 'cook', 'cook'], ['I love cooking', '', '-'], ['my mom is cooking dinner', '', '-'], ['game mode', 'cook', 'game']]) ok(show(readSwitch(t, now)) === want, `"${t}" (${now || 'normal'})`, show(readSwitch(t, now)));
ok(/protein/.test(restOf('cooking mode, I want something healthy with protein')), 'rest of the sentence');

/* ---------- a kitchen to test with ---------- */
function kitchen(answers = {}) {
  const S = {}, w = { t: 1e9, S, said: [], asked: [], logs: [], over: [], last: 1e9, free: true, live: true, cam: true, pic: 0, reply: () => ({}), errs: [] };
  w.k = createCook({ S, save() {}, now: () => w.t, eyes: () => w.cam, photo: async () => ({ pic: w.pic }), small: async (p) => ({ type: 'image/jpeg', data: 'x' + p.pic, tiny: Array(256).fill((p.pic * 40) % 255) }), live: () => w.live, free: () => w.free, quiet: () => w.t - w.last,
    ask: async (o) => { w.asked.push(o); const r = o.schema.properties.steps ? answers.recipe : { add: [], fix: [], doing: 'chopping', stage: 'prep', step: 0, guess: '', danger: false, say: '', mood: 'smug', ...w.reply(o) }; if (r instanceof Error) throw r; return r; },
    speak: (t) => { w.said.push([w.t, t]); w.last = w.t + 3000; }, over: (y) => { w.over.push(y); w.k.stop(); }, log: (o) => w.logs.push(o), err: (a, e) => w.errs.push(a + ' ' + e.message) });
  const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  w.pass = async (secs, each) => { for (let i = 0; i < secs * 2; i++) { w.t += 500; each?.(i / 2); w.k.tick(); await flush(); } };
  w.say = async (t, idx) => { w.last = w.t; const r = await w.k.turn(t, idx); await flush(); return r; }; return w;
}
/* ---------- she keeps every ingredient, over a whole cook ---------- */
{
  const w = kitchen(), all = ['yellow onion', 'garlic', 'carrot', 'celery', 'ground beef', 'tomato paste', 'red wine', 'canned tomato', 'bay leaf', 'milk', 'spaghetti', 'parmesan']; w.k.start(); let i = 0;
  w.reply = () => { const a = all[i++ >> 2]; w.pic = i; return i % 4 === 1 && a ? { add: [{ name: a, state: 'chopped', used: true, sure: true }], guess: i > 20 ? 'spaghetti bolognese' : '' } : {}; };
  await w.pass(45 * 60); const names = w.S.cook.items.map((x) => x.name);
  ok(all.every((x) => names.includes(x)) && names.length === all.length, '45 minutes: all twelve are there, first to last', names);
  const r = await w.say('what do you think I am making?', 60), note = w.k.note({ eyes: true, cue: r.cue }); ok(r.kind === 'guess' && all.every((x) => note.includes(x)) && /most likely spaghetti bolognese/.test(note) && r.photo, 'the guess uses all of them', note);
  ok((await w.say('what ingredients have I used?', 62)).kind === 'recall', 'recall'); ok(w.asked.length <= 242, 'never more looks than the limit', w.asked.length);
  w.t += 60e3; w.k.stop(); ok(w.k.start() && w.S.cook.items.length === 12, 'off and on again: she still has them'); w.k.end(); ok(!w.k.start() && !w.S.cook.items.length, 'a finished cook starts a new list');
}
/* ---------- comments by herself ---------- */
{
  const lines = ['Your knife grip is a cry for help. Pinch the blade.', 'Those carrots are three different sizes, so they cook at three different times.', 'Salt it now, not at the end. It needs time to get in.', 'That pan is packed. You are steaming it, not searing it.', 'Garlic burns in half a minute. Turn it down.', 'I had low expectations and you are almost beating them.'];
  const w = kitchen(); let i = 0; w.reply = () => { w.pic++; return { say: lines[i++ % lines.length] }; }; w.k.start(); await w.pass(75);
  ok(w.said.length >= 4 && w.said.length <= 7, 'comments about every 15 seconds, unasked', w.said.length); const gaps = w.said.slice(1).map((x, j) => x[0] - w.said[j][0]); ok(Math.min(...gaps) >= 9000, 'never on top of each other', gaps);
  await w.pass(120); ok(new Set(w.said.map((x) => x[1])).size === w.said.length, 'never the same remark again soon');
  const a = w.said.length; w.free = false; i = 0; w.S.cook.said = []; await w.pass(40); ok(w.said.length === a, 'not while someone is talking');
  w.free = true; w.live = false; const q = w.asked.length; await w.pass(60); ok(w.said.length === a && w.asked.length === q, 'no call on: no looks, no cost'); w.live = true;
  w.S.cook.said = []; let r = await w.say('stop commenting', 3); ok(/only answer now/.test(r.cue), 'told to stop'); await w.pass(60); ok(w.said.length === a, 'and she does');
  w.reply = () => { w.pic++; return { say: 'Fingers. Curl them in, now.', danger: true }; }; await w.pass(40); ok(w.said.length === a + 1 || w.said.length > a, 'except for danger', w.said.length - a);
  r = await w.say('okay you can talk again', 5); ok(w.S.cook.talk === 'normal', 'and back on');
}
{ // a camera that shows the same thing costs less, and a failed look loses nothing
  const w = kitchen(); w.k.start(); await w.pass(120); ok(w.asked.length <= 5, 'nothing moves: few looks', w.asked.length);
  w.reply = () => { throw new Error('busy'); }; await w.say('I put in some fish sauce', 1); w.pic = 9; await w.pass(4); ok(w.errs.length === 1, 'a look failed'); w.reply = () => ({}); w.pic = 3; await w.pass(14); ok(/fish sauce/.test(w.asked.at(-1).prompt), 'their words go with the next one');
  w.cam = false; const q = w.asked.length; await w.pass(30); ok(w.asked.length === q, 'no camera and no words: nothing is sent'); await w.say('adding two eggs', 3); await w.pass(4); ok(w.asked.length === q + 1 && !w.asked.at(-1).photo, 'no camera: by their words');
  ok(/you see nothing/.test(w.k.note({ eyes: false })), 'and she knows she is blind');
}
/* ---------- a dish and its recipe ---------- */
{
  const recipe = { dish: 'chicken burrito bowl', why: 'It is hard to ruin.', protein: 'about 45 grams', minutes: 25, ingredients: [{ item: 'chicken thigh', amount: '8 ounces' }, { item: 'black beans', amount: '1 cup' }, { item: 'rice', amount: 'half a cup' }], steps: ['Rinse the rice and simmer it for 15 minutes.', 'Sear the chicken, 5 minutes a side, to 165 degrees.', 'Warm the beans.', 'Slice and stack it all.'] };
  const w = kitchen({ recipe }); w.k.start(); w.cam = false;
  let r = await w.say('I want something healthy, high protein', 1), note = w.k.note({ cue: r.cue }); ok(r.kind === 'recipe' && /8 ounces chicken thigh, 1 cup black beans/.test(note) && /No steps yet/.test(note), 'a dish with everything it needs', r); ok(/not seen yet: chicken thigh, black beans, rice/.test(w.k.note({})), 'what is still missing');
  stock(w.S.cook.items, { add: [{ name: 'black bean', used: true, sure: true }] }, 1, 'seen'); ok(/not seen yet: chicken thigh, rice/.test(w.k.note({})), 'ticks off what she sees');
  r = await w.say('no, I don\'t have chicken', 3); ok(r.kind === 'recipe' && /want something else/.test(w.asked.at(-1).prompt), 'another one when they lack something');
  r = await w.say('okay next', 5); ok(w.S.cook.step === 1 && /step 1: "Rinse/.test(r.cue), 'step one', r.cue); r = await w.say('okay next, what is next', 5); ok(w.S.cook.step === 1, 'the same message, longer: still step one'); r = await w.say("what's next?", 7); ok(/step 2/.test(r.cue) && w.S.cook.step === 2, 'step two'); r = await w.say("I don't like this knife", 9); ok(!r.kind, 'in the middle of it a dislike is no new recipe', r.kind);
  w.reply = () => ({ step: 4 }); w.cam = true; w.pic = 5; await w.pass(20); ok(w.S.cook.step === 2, 'a photo never skips steps'); w.reply = () => ({ step: 3 }); w.pic = 1; await w.pass(14); ok(w.S.cook.step === 3, 'but moves on with them'); await w.say('done', 11); r = await w.say('next', 13); ok(/last step/.test(r.cue), 'the end of the recipe', r.cue);
  const f = kitchen({ recipe: new Error('down') }); f.k.start(); r = await f.say('what should I cook?', 1); ok(/could not come up/.test(r.cue) && f.errs.length, 'no recipe: she says so');
}
/* ---------- timers, corrections, the end ---------- */
{
  const w = kitchen(); w.k.start(); let r = await w.say('tell me when ten minutes are up', 1); ok(/timer for 10 minutes/.test(r.cue), 'timer set', r.cue); await w.say('tell me when ten minutes are up, okay?', 1); ok(w.S.cook.timers.length === 1, 'once'); await w.pass(599); ok(!w.said.length, 'not early', w.said); await w.pass(3); ok(/10-minute timer/.test(w.said[0]?.[1]), 'and it rings', w.said);
  for (const [t, s] of [['set a timer for 90 seconds', 90], ['timer, five minutes', 300], ['remind me in half an hour', 1800], ['I cooked it for ten minutes', 0], ['tell me a story', 0]]) ok(timerIn(t) === s, t, timerIn(t));
  const l = stock([], { add: [{ name: 'Onions', used: true, sure: true }, { name: 'shallot', sure: false }] }, 1, 'seen'); stock(l, { add: [{ name: 'onion', state: 'diced' }], fix: [{ from: 'shallot', to: 'garlic' }] }, 2, 'seen'); ok(l.length === 2 && l[0].state === 'diced' && l[1].name === 'garlic' && l[1].sure, 'one onion, and the shallot was garlic', l); stock(l, { fix: [{ from: 'garlic', to: '' }] }); ok(l.length === 1, 'taken off');
  ok(alike('Your pan is way too crowded.', 'That crowded pan is steaming, way too crowded.') && !alike('Salt the water.', 'Curl your fingers in.'), 'the same point twice'); ok(!moved(Array(9).fill(9), Array(9).fill(11)) && moved(Array(9).fill(9), [80, 80, 80, 9, 9, 9, 9, 9, 9]) && moved(Array(9).fill(9), Array(9).fill(80)), 'moved');
  for (const t of ["I'm done cooking", "let's eat", 'okay, time to eat', 'thanks chef', "that's it for cooking"]) ok(cookEnd(t) === 'sure', 'over: ' + t); for (const t of ['is it done?', 'the onions are chopped', "I'm done with that", 'hold on', 'what do we eat with this?']) ok(!cookEnd(t), 'goes on: ' + t, cookEnd(t)); for (const t of ["dinner's ready", "I'm done"]) ok(cookEnd(t) === 'maybe', 'asks: ' + t); ok(!await cookDone("it's done", { quick: async () => null }), 'no answer: she stays');
  w.reply = () => { w.pic++; return { stage: 'eating' }; }; await w.pass(60); ok(w.over[0] === 'eating', 'they are eating: she leaves by herself');
  const v = kitchen(); v.k.start(); v.reply = () => { v.pic++; return { stage: 'away' }; }; await v.pass(5 * 60); ok(!v.over.length, 'five minutes away: still on'); await v.pass(3 * 60); ok(v.over[0] === 'away', 'longer: off');
}
/* ---------- what each sentence asks for ---------- */
{
  const w = kitchen(); w.k.start(); for (const [t, k] of [['what do you think I\'m making?', 'guess'], ['guess what I\'m cooking', 'guess'], ['can you figure out what this is', 'guess'], ['what should I cook tonight?', 'recipe'], ["what's a good healthy food with protein?", 'recipe'], ['recommend me something', 'recipe'], ['how do I make carbonara?', 'recipe'], ['give me a high protein recipe', 'recipe'], ['these are my onions', 'look'], ['how does this look?', 'look'], ['is it burning?', 'look'], ['what ingredients do I have?', 'recall'], ['I hate chopping onions', ''], ['my sister called earlier', ''], ['next', '']]) ok(w.k.kind(t) === k, `"${t}"`, w.k.kind(t));
  await w.say("I'm making fried rice tonight", 1); ok(w.S.cook.dish === 'fried rice', 'told the dish', w.S.cook.dish); w.S.cook.dish = ''; await w.say("I'm making a mess", 3); ok(!w.S.cook.dish, 'a mess is no dish', w.S.cook.dish);
}
ok(COOK.on.length > 1, 'lines'); console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
