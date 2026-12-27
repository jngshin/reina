// node tests/insight.mjs : every real question gets insight, chat stays short, a product gets looked up, and she keeps to what she said.
import { wantsInsight, mayNeedCheck, mayNeedLook, needsCheck } from '../lookups.js';
import { createPlaces, placeNote, productPrompt } from '../places.js';
import { asksToLook, createTour } from '../tour.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
for (const t of ['Bring a question for you. Do you think eye cream is bullshit?', 'should I buy a Tesla?', 'why do people like this?', 'Like, what do you think about this?', "No, you're supposed to tell me.", 'is college worth it anymore', 'how do planes stay up?', 'what should I say to my boss tomorrow?', 'Do aliens exist?', 'which is better, iPhone or Android?', 'your thoughts on tattoos', 'why is rent so high', 'I think AI is going to take all the jobs', 'is it bad to sleep with a fan on?', 'who was the best Roman emperor?', 'can you explain inflation to me?', 'what makes a good first date?', 'How does your day affect your sleep?', 'pineapple on pizza is so underrated honestly', 'should I text her back?', 'What is Kahana Feld?', 'so why did Rome fall', 'What do you think about this place?', 'could you beat me at poker?', 'what are you afraid of?', "what's going on with housing prices?"]) ok(wantsInsight(t), 'real question: ' + t);
for (const t of ['Hey, Reina.', 'how are you?', "how's it going", 'hey how was your day?', 'what are you up to?', "what's up", 'watchu up to?', 'whatcha doing', 'are you there?', 'Reina, can you hear me?', 'did you eat?', 'what time is it?', 'What?', 'huh?', 'what the fuck?', 'can you sing something?', 'could you turn it up?', 'I am so tired today', 'good night', 'thanks', 'just got home', 'really?', 'what are you wearing?', 'you know what?', 'so I was like...', 'did you miss me?', 'how are you feeling today?', 'are you mad at me?']) ok(!wantsInsight(t), 'chat stays short: ' + t);
for (const t of ["Noon's when everyone's at lunch.", 'he told me in October and then he was gone', 'I saw this car where the fuel pump sounded like a jet engine']) ok(!wantsInsight(t), 'a statement is not a question: ' + t);
for (const t of ['should I buy a Tesla?', 'is the Dyson Airwrap any good?', 'what do you think of the Rivian?', "are AirPods better than Sony's"]) ok(mayNeedCheck(t, ''), 'may be a product: ' + t);
for (const t of ['is it going to rain on us', 'what do you think about marriage?', 'why do people like camping?']) ok(!mayNeedCheck(t, ''), 'no product: ' + t);
{ const j = await needsCheck({ text: 'should I buy a Tesla?', talk: '', today: 'x', ask: async () => ({ need: 'product', query: 'Tesla Model 3' }) }); ok(j.need === 'product' && j.query === 'Tesla Model 3', 'a product by name is looked up'); }
ok(asksToLook('Like, what do you think about this?'), 'a product held up is looked at');

// something in the room, asked about in any words: she takes a look first (Dec 26: she claimed to see an air cleaner she never looked at)
for (const t of ['What are your thoughts on, um, my, uh, air cleaning machine?', 'But what about the specific brand?', 'is this plant dying?']) ok(mayNeedLook(t), 'may need a look: ' + t);
for (const t of ['No, take a look.', 'have a look at this']) ok(asksToLook(t), 'told to look: ' + t);
for (const t of ['When I look at my friends, they all have kids', "I'll take a look later"]) ok(!asksToLook(t), 'not told to look: ' + t);
{ let p = ''; const ask = async (q) => { p = q; return { need: 'look', query: '' }; }, q = { text: 'what about my air cleaner?', talk: '', today: 'x', ask };
  let j = await needsCheck({ ...q, camera: true }); ok(j.need === 'look' && /- "look"/.test(p), 'camera on: she can choose to look');
  j = await needsCheck({ ...q, camera: false }); ok(j?.need !== 'look' && !/- "look"/.test(p), 'camera off: a look is never offered'); }

const KIEHLS = "Kiehl's Super Multi-Corrective Eye Treatment", store = {}, asked = []; let answer = 'NOTES: a plain moisturizer does the same.';
const P = createPlaces({ store: () => store, search: async (q) => { asked.push(q); if (!answer) throw new Error('down'); return answer; } });
let r = await P.learn(KIEHLS, '', true);
ok(asked.length === 1 && asked[0] === productPrompt(KIEHLS) && r.item && P.item, 'a product is searched as a product');
let note = placeNote(r, KIEHLS, false, { item: P.item, verdict: P.verdict });
ok(/NOTES/.test(note) && /worth it/.test(note) && /Never ask them whether it works/.test(note) && !/what to get or do there/.test(note), 'product note');
P.said('Bullshit, mostly. A plain moisturizer does the same.'); P.said('I love it.');
ok(P.follow("No, you're supposed to tell me.") === KIEHLS && P.follow('so does it work?') === KIEHLS, 'follow-ups are about it'); ok(!P.follow('What time is it in Tokyo?') && !P.follow('Do you want to play a game?'), 'other questions are not');
r = await P.learn(KIEHLS, ''); note = placeNote(r, KIEHLS, true, { item: P.item, verdict: P.verdict });
ok(asked.length === 1 && P.item && /gave your verdict on it: "Bullshit, mostly/.test(note) && !/I love it/.test(note), 'the follow-up keeps the first verdict, no second search');
await P.learn("Randy's Donuts", 'Inglewood', false); ok(!P.item && !P.verdict && /what people order/i.test(asked[1]) || /order or buy/.test(asked[1]), 'a place is still searched as a place');
ok(/what to get or do there/.test(placeNote(P.known("Randy's Donuts"), "Randy's Donuts", false)), 'place note unchanged');
answer = ''; r = await P.learn('Torriden Serum', '', true); ok(r === null && /couldn't find anything on this exact one/.test(placeNote(r, 'Torriden Serum', false, { item: true })), 'nothing found: she says so'); ok(!store['torriden serum'], 'a failed search is tried again');
P.forget(); ok(!P.follow('does it work?') && !P.item, 'a new chat forgets the product');

globalThis.document = { addEventListener() {}, removeEventListener() {}, hidden: false }; // the look itself
const seen = { sight: 'A jar.', name: KIEHLS, article: '', sure: 'certain', onScreen: false, visit: false, product: true }; let prompt = '';
const T = createTour({ source: { start: async () => {}, stop() {}, where: () => null, photo: async () => ({ type: 'image/jpeg', data: 'x' }) }, ask: async (q) => { prompt = q.prompt; ok(q.shape.required.every((k) => k in q.shape.properties), 'shape is complete'); return seen; }, company: () => true });
await T.start(); let t = await T.turn('what do you think about this?'); ok(t.known.product && !t.known.visit && /never the one about its brand/.test(prompt), 'the look marks a product');
seen.name = "Kiehl's Super Multi-Corrective Eye Zone Treatment"; t = await T.turn('look at this again'); ok(t.known.name === KIEHLS, 'the same jar keeps its name, so it is not searched twice');
T.forget(); t = await T.turn('hello'); ok(!t.known, 'a new chat forgets what they looked at'); T.stop();
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
