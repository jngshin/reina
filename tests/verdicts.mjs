// node tests/verdicts.mjs : "is X bullshit?" gets a verdict, a product gets looked up, and she keeps to what she said.
import { asksVerdict } from '../lookups.js';
import { createPlaces, placeNote, productPrompt } from '../places.js';
import { asksToLook, createTour } from '../tour.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
for (const t of ['Bring a question for you. Do you think eye cream is bullshit?', 'is eye cream bullshit', 'Is eye cream a scam?', 'are detox teas legit?', 'does collagen actually work?', 'do face masks really do anything?', 'Is red light therapy worth it?', 'do you think cold plunges work?', 'is astrology BS?', 'are multivitamins a waste of money', 'you think crypto is a scam?']) ok(asksVerdict(t), 'verdict: ' + t);
for (const t of ['is this bullshit?', 'is it worth it?', 'is my boss full of it?', 'do you work today?', 'does she work at Google?', 'does your mic work?', 'do they work?', 'how is work going', 'what do you think about this?', "that's bullshit", 'does Mike work at the bank?', 'do people work on Christmas?', 'is he legit?', 'are you kidding me', 'do you think I should call them?']) ok(!asksVerdict(t), 'no verdict: ' + t);
ok(asksToLook('Like, what do you think about this?'), 'a product held up is looked at');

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
