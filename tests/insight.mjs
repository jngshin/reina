// node tests/insight.mjs : every real question gets insight, chat stays short, a product gets looked up, and she keeps to what she said.
import { wantsInsight, mayNeedCheck, mayNeedLook, needsCheck, wantsTake, RANKS, GRUNT, CROSS, tidy, saidLoads, saidBefore, unrepeat, figuresSaid } from '../lookups.js';
import { createPlaces, placeNote, productPrompt } from '../places.js';
import { asksToLook, toldToLook, createTour, sharpness } from '../tour.js';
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
answer = ''; r = await P.learn('Torriden Serum', '', true); ok(r === null && /you don't know this exact one/.test(placeNote(r, 'Torriden Serum', false, { item: true })), 'nothing found: she says so'); ok(!store['torriden serum'], 'a failed search is tried again');
P.forget(); ok(!P.follow('does it work?') && !P.item, 'a new chat forgets the product');

globalThis.document = { addEventListener() {}, removeEventListener() {}, hidden: false }; // the look itself
const seen = { sight: 'A jar.', name: KIEHLS, article: '', sure: 'certain', onScreen: false, visit: false, product: true }; let prompt = '';
const T = createTour({ source: { start: async () => {}, stop() {}, where: () => null, photo: async () => ({ type: 'image/jpeg', data: 'x' }) }, ask: async (q) => { prompt = q.prompt; ok(q.shape.required.every((k) => k in q.shape.properties), 'shape is complete'); return seen; }, company: () => true });
await T.start(); let t = await T.turn('what do you think about this?'); ok(t.known.product && !t.known.visit && /never the one about its brand/.test(prompt), 'the look marks a product');
seen.name = "Kiehl's Super Multi-Corrective Eye Zone Treatment"; t = await T.turn('look at this again'); ok(t.known.name === KIEHLS, 'the same jar keeps its name, so it is not searched twice');
T.forget(); t = await T.turn('hello'); ok(!t.known, 'a new chat forgets what they looked at'); T.stop();
// mid-talk, "this" and "that" are the subject, not the room; only a plain "look at this" gets a photo by itself
for (const t of ['look at this', "what's this?", 'take a look', 'what am I holding?']) ok(toldToLook(t), 'told: ' + t);
for (const t of ['what do you think about this car?', 'so can this one beat the other three?', 'what is that supposed to mean', 'how about that bridge in the film?']) ok(!toldToLook(t), 'left to the check: ' + t);
for (const t of ['Go over here.', 'okay come closer', 'can you walk over there?', 'step back']) ok(!mayNeedLook(t), 'where to stand, no look: ' + t);
ok(mayNeedLook('is this lamp any good?'), 'a lamp may need a look');
// an old look at home fades once the talk moves on, and comes back by name
{ seen.name = 'Lava lamp'; await T.start(); await T.turn('look at this'); let k = (await T.turn('is it old?', false, true)).known; ok(k, 'still on it');
  for (const t of ['anyway, how was Rome founded?', 'by whom?']) k = (await T.turn(t, false, true)).known; ok(!k, 'moved on: the look is gone'); k = (await T.turn('would the lamp fit in Rome?', false, true)).known; ok(k, 'named again: it is back'); T.stop(); }
// her view, not a report; and nothing she said before
for (const t of ['how would you fix rent?', 'Do you think higher rates are smart in today’s economy?', 'is that the right answer?']) ok(wantsTake(t), 'a view: ' + t);
for (const t of ["what's the latest on inflation?", 'give me the news', 'what happened to the stock market today?']) ok(!wantsTake(t), 'a report: ' + t);
{ const L = saidLoads(['A cast iron pan holds heat, so the steak browns instead of steaming.']);
  ok(saidBefore('The steak browns instead of steaming because cast iron holds heat.', L), 'reworded repeat'); ok(!saidBefore('Salt it an hour before, so the surface dries.', L), 'a new point');
  ok(unrepeat('Cast iron. A cast iron pan holds heat, so steak browns instead of steaming. Salt it early.', L) === 'Cast iron. Salt it early.', 'the repeat goes');
  const one = 'A cast iron pan holds heat, so the steak browns instead of steaming.'; ok(unrepeat(one, L) === one, 'the answer itself stays'); ok(unrepeat(one, null) === one, 'off');
  ok(figuresSaid(['It rose 4.25 percent, then 3%.', 'About $20 in 1994.']).join('|') === '4.25 percent|3%|$20|1994', 'figures'); }
// when something gets looked up she only sounds like she is thinking
for (const [a, b] of [['Hold on, let me check. It opened in 1937.', 'It opened in 1937.'], ['I just checked, and the bridge is older.', 'The bridge is older.'], ['My notes say that it closed.', 'It closed.'], ['Let me look that up. Older, then.', 'Older, then.']]) ok(tidy(a) === b, a + ' -> ' + tidy(a));
for (const t of ['Let me think about that. It is older.', 'Check your tires first.', 'Look at that sky.']) ok(tidy(t) === t, 'stays: ' + t);
ok(!/look(ed)? .{0,40}up\b|what you found/i.test(note + placeNote(null, 'X', false) + placeNote({ name: 'X', tips: 'T' }, 'X', false)), 'the notes on a place or product do not say it was looked up');
// who or what is best at something people follow: checked, not guessed
for (const t of ['Which piece is the best one in chess?', 'who is better, Kasparov or Carlsen?', "You don't know anything about chess."]) ok(mayNeedCheck(t, ''), 'checked: ' + t);
ok(RANKS.test('who is better, Kasparov or Carlsen?') && !RANKS.test('is it any better now?'), 'a ranking');
// a picture taken while the thing moved loses to a still one, also when the still one is darker
{ const N = 40, pic = (f) => { const d = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d.fill(f(x, y), (y * N + x) * 4, (y * N + x) * 4 + 3); return d; };
  const edge = (x, k) => (Math.floor(x / 5) % 2 ? 200 : 60) * k, still = sharpness(pic((x) => edge(x, 1)), N, N), dark = sharpness(pic((x) => edge(x, 0.4)), N, N), moved = sharpness(pic((x) => { let v = 0; for (let i = -4; i < 5; i++) v += edge(x + 5 + i, 1); return v / 9; }), N, N);
  ok(still > moved * 2 && dark > moved, 'the sharp picture wins'); }
// what they own is not a purchase, and what they say about it is true
ok(/not a purchase/.test(placeNote({ name: 'X', tips: 'T' }, 'X', false, { item: true, verdict: 'Skip it.' })) && /own one .* is true/.test(placeNote({ name: 'X', tips: 'T' }, 'X', false, { item: true, verdict: 'Skip it.' })), 'their own one');
for (const t of ['Nah.', 'Mm.', 'uh, no', 'Yeah.']) ok(GRUNT.test(t), 'a sound: ' + t); for (const t of ['No idea why she left.', 'Yes, tell me about Rome.']) ok(!GRUNT.test(t), 'words: ' + t);
ok(CROSS.test("you're so stupid") && !CROSS.test('is that stupid?'), 'angry at her'); ok(tidy('Hey, watch the language. It is a lamp.') === 'It is a lamp.', 'no scolding');
ok(CROSS.test("You're still so stupid") && GRUNT.test('Whatever.') && GRUNT.test('Hmm.'), 'more ways to be annoyed or say nothing');
ok(tidy('Walking, and it’s not close. It lasts.') === 'Walking. It lasts.' && tidy("Tea wins, and that's not a close call.") === 'Tea wins.', 'no "not close"');
// index.html: her voice hardly leaks back in, and this was as loud as they always are, so it is them, even in her own words
{ const page = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8'), src = page.match(/const byYou=(.*);/)[1], by = (peak, youP, echoG) => new Function('youP', 'echoG', 'CLEAR', 'return ' + src)(youP, echoG, 0.6)({ peak });
  ok(by(0.24, 0.21, 0.01) && by(0.13, 0.21, 0.01) && !by(0.05, 0.21, 0.01) && !by(0.24, 0.21, 0.5) && !by(0.24, 0, 0.01), 'loud and no leak: them');
  const sits = new Function('return ' + page.match(/SITS=(\/.*?\/i),RISE/)[1])(); for (const t of ['No, no, just have a seat.', 'Yeah, I know. Have a seat.', 'Oh, okay. My bad. Here, have a seat.', 'Sit down.']) ok(sits.test(t), 'sit: ' + t); for (const t of ['I told him to sit down.', 'The meeting was long. Sitting there hurt.']) ok(!sits.test(t), 'no sit: ' + t); }
for (const t of ['The real answer is that both can be true.', 'You can argue that cats run the house.', 'Give me better examples.', 'Make the case for pineapple pizza.', 'You should argue against homework.']) ok(wantsInsight(t), 'wants substance: ' + t);
for (const t of ['Give me a second.', 'What time is it?', 'Make me a sandwich.']) ok(!wantsInsight(t), 'does not: ' + t);
// index.html: her size in the room, by voice
{ const page = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8'), from = page.indexOf('const ALONG='), fn = page.indexOf('function roomMove(t){'), src = page.slice(from, page.indexOf('\nfunction ', fn));
  let by = []; const move = new Function('IN_ROOM', 'BACK', 'COME', 'hud', src + ';return roomMove')(true, /^$/, /^$/, { near: () => '', grow: (x) => { by.push(x); return true; } });
  for (const [t, x] of [['I want you to shrink.', 0.9], ['Get a little smaller.', 0.9], ["You're too tall.", 0.9], ['Get taller.', 1.1], ['You look too small.', 1.1], ['That couch is too big.'], ["Don't get smaller."], ['Did you get taller?']]) { by = []; move(t); ok(by[0] === x && by.length === (x ? 1 : 0), 'size: ' + t); } }
// out at a mall: "this noodle spot" is another place than the mall, a name that sounds like the one they are on is that one, and great news is not the news
{ const { createPlaces } = await import('../places.js'), st = {}, p = createPlaces({ store: () => st, search: async () => 'Notes.' }); await p.learn('Harborview Plaza', 'Oakdale');
  ok(p.follow('What should I eat here?') === 'Harborview Plaza' && !p.follow('What do you think about this noodle spot?') && !p.follow('What do you know about Noodle Barn?'), 'another place is not the mall');
  await p.learn('Noodle Barn', 'Oakdale'); ok(p.follow('Do you know Noodle Barm?') === 'Noodle Barn', 'nearly the same name is the same place');
  const page = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8'), news = new Function('return ' + page.match(/const NEWS_ASK=(\/.*\/i);/)[1])(), named = new Function('return ' + page.match(/const named=(.*);/)[1])();
  ok(!news.test('The best news of all time.') && !news.test('That is great news!') && news.test('What is the news today?') && news.test('News?'), 'asked for the news, or not');
  ok(!named('noodle spot') && named('Noodle Barn'), 'a kind of place is not a name');
  ok(tidy("No name yet, and my notes don't show one, so I'd be guessing.") === "No name yet, so I'd be guessing.", 'no notes'); }
// "do you know this place?" is a look, and asked twice while she is still looking it is one look, told as new
{ const { toldToLook, createTour } = await import('../tour.js'); globalThis.window ??= globalThis;
  for (const t of ['Do you know this place?', 'Do you know this restaurant?', 'What is this place?', 'which mall is this?', 'What do you think about this noodle spot?', 'Do you know where we are?']) ok(toldToLook(t), 'looks: ' + t);
  for (const t of ['I know this guy.', 'Where are we going?', 'I love this song.']) ok(!toldToLook(t), 'does not look: ' + t);
  let n = 0; const t = createTour({ company: () => true, source: { start: async () => {}, stop() {}, where: () => null, photo: async () => ({}) }, ask: async () => { n++; await new Promise((r) => setTimeout(r, 60)); return { sight: 's', name: 'Noodle Barn', article: '', sure: 'certain', onScreen: false, visit: true, product: false }; } });
  await t.start(); const a = t.turn('Do you know this place?', true, true); await new Promise((r) => setTimeout(r, 20)); const b = await t.turn('Do you know this place?', true, true); await a;
  ok(n === 1 && b.looked && !b.known.again, 'one look answers both'); const c = await t.turn('Do you know this place?', true, true); ok(n === 2 && c.known.again, 'later it is a new look'); t.stop(); }
// a place with no sign in view: the look is told what was said and where they are
{ const { createTour } = await import('../tour.js'); let p = ''; const t = createTour({ company: () => true, talk: () => 'Where they were a while ago: Harbor Mall.\n', source: { start: async () => {}, stop() {}, where: () => null, photo: async () => ({}) }, ask: async (q) => { p = q.prompt; return { sight: 's', name: '', article: '', sure: 'no', onScreen: false, visit: false, product: false }; } });
  await t.start(); await t.turn('Do you know this noodle spot?', true, true); t.stop(); ok(p.includes('Harbor Mall') && p.includes('without a readable name'), 'the look knows where they are');
  for (const q of ['Do you know Noodle Barn?', "You really don't know it? Noodle Barn?", 'Do you really know Harbor Mall?']) ok(mayNeedCheck(q, ''), 'a place by name is checked: ' + q);
  for (const q of ['do you know what I mean?', 'Do you know why?', 'Oh, Reina, Reina?']) ok(!mayNeedCheck(q, ''), 'not checked: ' + q); }
// "where are we?" gets a place, not a review of the shelves
{ const { createTour } = await import('../tour.js'); let p = '', name = ''; const t = createTour({ company: () => true, source: { start: async () => {}, stop() {}, where: () => null, photo: async () => ({}) }, ask: async (q) => { p = q.prompt; return { sight: 'Shelves of hats.', name, article: '', sure: name ? 'likely' : 'no', onScreen: false, visit: !!name, product: false }; } });
  await t.start(); let a = await t.turn('You know where we are?', true, true); ok(p.includes('want to know where they are') && a.note.includes('what kind of place') && !a.note.includes('Pick a side'), 'no name: says what kind of place');
  name = 'Hat Hall'; a = await t.turn('which store is this?', true, true); ok(a.note.includes('probably Hat Hall') && !a.note.includes('Pick a side'), 'a name: says it first');
  a = await t.turn('What do you think of this hat?', true, true); ok(a.note.includes('Pick a side') && !p.includes('want to know where they are'), 'an opinion is still one'); t.stop(); }
// her name, however it was heard; the city stays the city
{ const page = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8'), fix = new Function(page.slice(page.indexOf('const NAME_SURE='), page.indexOf('async function send(')) + ';return fixName')();
  for (const [t, w] of [['Reno.', 'Reina.'], ['Hey Reno.', 'Hey Reina.'], ['Hey, Reno, look at this.', 'Hey, Reina, look at this.'], ["Hey Reno what's up?", "Hey Reina what's up?"], ['Reno can you see this?', 'Reina can you see this?'], ['Oh, Reno, stop.', 'Oh, Reina, stop.'], ['What do you think, Reno?', 'What do you think, Reina?'], ['Rainer.', 'Reina.'], ['Faina, do you like soup?', 'Reina, do you like soup?'], ['Hey, Raina.', 'Hey, Reina.']]) ok(fix(t) === w, 'her name: ' + t + ' > ' + fix(t));
  for (const t of ['I drove to Reno.', 'We are in Reno, Nevada.', 'Reno is a fun city.', 'Reno, Nevada is hot.', 'Reno and Vegas are far.', 'Do you like Reno?', 'It started to rain, so we left.']) ok(fix(t) === t, 'not her name: ' + t + ' > ' + fix(t)); }
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
