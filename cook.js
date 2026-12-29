// Cooking mode: she watches them cook through the camera, keeps every ingredient, picks a dish and walks them through it, and
// comments on her own. This file has the mode's words and instructions (COOK, one entry of MODES in modes.js) and what runs while it's on.
//
// The kitchen (S.cook) is kept by the app, not by the chat: a cook is longer than what she remembers of a conversation, and it has
// to survive a new recording, a reload and the end of the chat. Every look adds to it; nothing in it is ever dropped for being old.
export const COOK = {
  name: 'Cooking mode', button: 'Cooking', about: 'She watches you cook and has opinions.', mood: 'smug', eyes: true,
  is: 'they cook, and she watches through the camera, remembers the ingredients, picks a dish if they want one, and comments on how they cook.',
  say: /\b(?:cook(?:ing|er|in)?|kitchen|chef|sous[- ]?chef)[- ]?(?:mode|mood)\b/i,
  also: /\b(?:watch|help|coach|guide|walk) me (?:while i'?m? |through )?(?:cook(?:ing)?|make (?:dinner|lunch|breakfast))\b|\b(?:be|become) my (?:sous[- ]?)?chef\b|\blet'?s cook\b(?! (?:the|this|that|it|them)\b)/i,
  on: ["Cooking mode. Show me what we're working with.", "Fine, I'm in the kitchen. Show me the ingredients, or tell me what you feel like eating.", "Cooking mode it is. Hands washed? Good. Show me what you've got."],
  again: ["Back in the kitchen. I still know what you've used, so carry on.", "Okay, I'm watching again. I haven't forgotten what's in there."],
  blind: ["Cooking mode. I can't see anything, though, so tell me every ingredient as you use it.", "I'm in the kitchen, but I've got no camera. Tell me what goes in, and I'll keep track."],
  waiting: ['Cooking mode. Say yes to the camera when it asks, then show me your ingredients.'],
  note: (o) => o.cook?.note(o) || '',
};
const OVER = ["Then I'm off kitchen duty.", 'All right, kitchen\'s closed.', "Eat before it gets cold. I'm out of the kitchen."], GONE = ["You've left the kitchen, so I'm done watching.", "No food in sight, so cooking mode's off."];
export const overLine = (why, i = Math.random()) => { const a = why === 'away' ? GONE : OVER; return a[Math.floor(i * a.length)]; };

/* ---------- what they ask for ---------- */
const DISH = '(?:food|meal|dish|dinner|lunch|breakfast|brunch|snack|recipe|protein|dessert|something|anything)';
const ASKS_DISH = new RegExp([
  '\\bwhat (?:should|can|could|do) (?:i|we|you want me to|you think i should) (?:make|cook|eat|have)\\b', '\\bwhat (?:should|can|could) (?:we|i) do with\\b', `\\b(?:recommend|suggest)\\b[^.?!]*`, '\\b(?:give|tell|find|pick|choose)(?: me| us)? (?:a|the|an?other|some) (?:\\w+[ -]){0,3}(?:recipe|dish|meal)\\b', '\\brecipe for\\b',
  `\\bwhat(?:'?s| is| are| would be) (?:a |an |some |something )?(?:\\w+[ ,-]+){0,3}(?:good|healthy|easy|quick|cheap|nice|high[- ]protein|light)[^.?!]*\\b${DISH}`,
  `\\b(?:i(?:'?m| am)? (?:want|need|feel like|craving|in the mood for|would like)|i'?d like|i wanna|let'?s (?:make|do|have|cook))\\b[^.?!]*\\b(?:healthy|high[- ]protein|protein|quick|easy|light|spicy|filling|cheap|low[- ]carb|vegan|vegetarian|something)\\b[^.?!]*`,
  '\\bhow (?:do|would|can|should) (?:i|we|you) (?:make|cook) (?:a |an |some )?(?!(?:this|it|that|these|them)\\b)\\w+'].join('|'), 'i');
const OTHER_DISH = /\b(?:something|anything) (?:else|different)\b|\b(?:another|different|new) (?:one|dish|recipe|meal|idea)\b|\binstead\b|\b(?:i |we )?(?:don'?t|do not) (?:have|like|want|eat|feel like)\b|\ballergic\b|\btoo (?:hard|long|complicated|expensive|much work)\b/i;
const GUESS = /\bwhat\b[^.?!]{0,30}\b(?:am i|are we|i'?m|we'?re|i am)\b[^.?!]{0,14}\b(?:making|cooking|preparing|baking)\b|\bguess\b[^.?!]{0,30}\b(?:dish|making|cooking|this is|it is|i'?m)\b|\bwhat (?:dish|meal) (?:is this|am i|do you think)\b|\bwhat(?:'?s| is) (?:this|it|the dish|the final product) (?:going to|gonna) be\b|\b(?:figure|work) out what\b/i;
const RECALL = /\b(?:what|which|all|list|name|remember|recall|how many)\b[^.?!]{0,40}\bingredients?\b|\bwhat (?:have i|did i|have we|did we) (?:use|used|put|add|added|chop|chopped|show|shown)\b|\bwhat(?:'?s| is) (?:in (?:it|there|here|the (?:pan|pot|bowl))|(?:in )?there so far)\b/i;
const SHOWS = /\b(?:this is|these are|here(?:'?s| is| are)|i(?:'?ve| have)? got|look|see|watch|check (?:this|it) out)\b|\b(?:how|does|do|is|are) (?:this|these|that|it|they|my)\b[^.!]*\?|\bhow(?:'?s| is) (?:this|that|it|my)\b/i;
const NEXT = /^\W*(?:(?:okay|ok|alright|all right|so|and|yeah|yep|cool|great|reina|now)\W+)*(?:next(?: step| one)?|what'?s next|what(?:'?s| is) the (?:next|first) step|(?:and )?then what|now what|what now|what do i do (?:now|next|first)|where do i start|(?:i'?m )?ready|got (?:it|everything|them all)|i(?:'?ve| have) got (?:everything|it all|all of (?:it|them|that))|(?:that'?s |i'?m )?done(?: with that| that)?|did (?:it|that)|finished(?: that)?)(?:\W+(?:next|what'?s next|now what|then what|reina|what now|now|let'?s (?:go|start|do it|cook)))*\W*$/i;
const NEXT_IN = /\bwhat(?:'?s| is) (?:next|the next step)\b|\bnext step\b|\bwhat (?:do|should) i do (?:next|now)\b/i;
const BACK = /\b(?:repeat|say) (?:that|the (?:last )?step)\b|\bwhat was (?:that|the (?:last )?step)\b|\bgo back a step\b/i;
const LESS = /\b(?:stop|quit|no more) (?:commenting|the comment(?:s|ary)|narrating|talking so much)\b|\b(?:be|stay) quiet\b|\bonly (?:talk|speak|answer) when\b|\btoo (?:much|many) (?:comments|commentary|talking)\b/i, SOFTER = /\b(?:talk|comment|speak) (?:a bit |a little )?less\b/i, MORE = /\b(?:talk|comment|speak|say) (?:a bit |a little |way |some )?more(?! about)\b|\bkeep (?:commenting|talking|the comments coming)\b|\bmore comment(?:s|ary)\b|\byou can (?:talk|comment) again\b/i;
const FRESH = /\b(?:start|starting) (?:over|fresh|from scratch)\b|\bforget (?:the|all the|those|about the) ingredients\b|\bclear the (?:list|ingredients)\b|\b(?:making|cooking|start(?:ing)?) (?:a |an? )?(?:new|another|different|second) (?:dish|meal|thing)\b/i;
const TOLD_DISH = /\b(?:i'?m|i am|we'?re|we are) (?:making|cooking|baking) (?!(?:it|this|that|a mess|something|dinner|lunch|breakfast|food|you|a (?:new|different|second) (?:dish|meal))\b)(?:a |an |some |the |my )?([a-z][a-z' -]{2,40}?)(?=[.,!?]|$| (?:for|with|tonight|today|so|and|right|because|now)\b)/i;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, half: 0.5 };
const TIMER = new RegExp(`\\b(?:timer|time me|remind me|tell me|let me know|warn me|count)\\b[^.?!]*?\\b(\\d+(?:\\.\\d+)?|${Object.keys(NUM).join('|')})(?: an)?(?: more)? ?-?(seconds?|secs?|minutes?|mins?|hours?)\\b`, 'i');
export function timerIn(t) { const m = TIMER.exec(t || ''); if (!m) return 0; const n = NUM[m[1].toLowerCase()] ?? +m[1]; return Math.round(n * (/^h/i.test(m[2]) ? 3600 : /^m/i.test(m[2]) ? 60 : 1)); }
const span = (s) => s >= 3600 ? `${+(s / 3600).toFixed(1)} hour${s === 3600 ? '' : 's'}` : s >= 60 ? `${+(s / 60).toFixed(1)} minute${s === 60 ? '' : 's'}` : `${s} seconds`;

/* ---------- done cooking? ---------- */
const LEAD = '^\\W*(?:(?:um+|uh+|okay|ok|alright|all right|well|so|yeah|reina|hey|thanks|thank you|anyway|i think)\\W+)*';
const SURE = new RegExp(LEAD + "(?:(?:i'?m|i am|we'?re|we are) (?:all )?(?:done|finished) (?:cooking|in the kitchen|with (?:the )?cooking)|(?:let'?s|time to|i'?m gonna|i'?m going to|gonna) (?:eat|dig in)|(?:thanks|thank you),? chef|that'?s (?:it|all) for (?:the )?cooking|(?:stop|end|finish) cooking)(?:\\W+(?:now|then|thanks|thank you|reina|bye|so much|today|tonight|okay|it))*\\W*$", 'i');
const PERHAPS = /\b(?:done|finished) (?:cooking|with (?:dinner|lunch|breakfast|the (?:food|meal|dish)))\b|\b(?:dinner|lunch|breakfast|food|it)(?:'?s| is) (?:ready|served|done|finished)\b|\b(?:let'?s|time to|gonna|going to|about to) (?:eat|dig in)\b|\bi'?m (?:eating|all done|done|finished)\b(?! with| [a-z]+ing)|\bbon app|\bclean(?:ing)? up\b/i;
export const cookEnd = (t) => SURE.test(t || '') ? 'sure' : PERHAPS.test(t || '') && !/\?/.test(t) ? 'maybe' : '';
export async function cookDone(t, { quick, before = '' }) {
  const r = cookEnd(t); if (r !== 'maybe') return r === 'sure';
  const j = await quick(`Reina is watching someone cook through their camera. Her last words: "${before.slice(-200)}"
They now say (speech recognition, may mishear): "${t.slice(0, 400)}"
over: true only if the whole cook is finished and they are leaving it: sitting down to eat, cleaning up, done with cooking for today. false if only one thing is done (the pasta, the onions, a step), if they want her to look at the finished plate or say what she thinks of it, if they talk about later, or if you aren't sure.`,
  { type: 'object', properties: { over: { type: 'boolean' } }, required: ['over'], additionalProperties: false });
  return j?.over === true;
}

/* ---------- one look at the kitchen ---------- */
const str = { type: 'string' }, bool = { type: 'boolean' }, obj = (p) => ({ type: 'object', additionalProperties: false, required: Object.keys(p), properties: p }), list = (o) => ({ type: 'array', items: o });
const LOOK = obj({ add: list(obj({ name: str, state: str, used: bool, sure: bool })), fix: list(obj({ from: str, to: str })), doing: str, stage: { type: 'string', enum: ['prep', 'cooking', 'plated', 'eating', 'away'] }, step: { type: 'integer' }, guess: str, danger: bool, say: str, mood: { type: 'string', enum: ['neutral', 'happy', 'smug', 'annoyed'] } });
const EYES = `You are the eyes and the running commentary of Reina, who watches someone cook through their camera, live. You get one photo at a time, what the app has written down so far, and what they said since the last photo. People film this, and Reina carries it: they mostly keep quiet and cook, and she does the talking.

Who she is: 23, their roommate. Dry, quick, very sure of herself, bossy about food, secretly invested in it turning out well. Never sweet, never an assistant, never a cooking show host. She never swears and never calls them roommate, roomie, chef, babe or bro.

Fill in:
- add: every ingredient in the photo or in their words that is not on the list yet. One entry each, singular, plain and specific ("yellow onion", "chicken thigh", "soy sauce", not "vegetable" or "sauce" if you can tell more). Read labels. For something already on the list use exactly the name it has there, and only if its state changed ("chopped", "in the pan"). used: true if they are handling, showing, cutting or adding it, or say so; false if it only stands around. sure: false if you can't clearly tell what it is. Never add tools, dishes, water, or something you only expect to be there.
- fix: only where the list is wrong: they corrected it, or now you can clearly see it is something else. to: "" takes it off.
- doing: what is happening right now, in one plain sentence, with what matters for a comment: how they hold the knife, how even the pieces are, how full the pan is, color, steam, smoke. Only what the photo shows. If it's too dark, blurred or pointed elsewhere, say that.
- stage: prep, cooking (heat is on), plated (the finished dish), eating, or away (no kitchen and no food in the photo).
- step: the number of the recipe step they are on, judging by the photo; 0 if there is no recipe.
- guess: the one dish all the ingredients together point to best, by its name; "" while there are fewer than two real clues. Use every ingredient on the list, the early ones too.
- danger: true only if the photo clearly shows something about to hurt someone or start a fire (fingers under the blade, a cloth on the burner, oil smoking hard, raw meat touching what is eaten raw).
- say: what Reina says out loud now, by herself. One or two short spoken sentences, at most 25 words.
  About THIS moment: their technique first (knife grip, uneven pieces, crowded pan, heat, seasoning, order of things), then the food, then them. Be specific, take a side, and when you criticize, say what to do instead and why it matters. Tease, boss them around, admit it grudgingly when something is good. Now and then call back to something from earlier in this cook, or tell a short, true thing about the ingredient that they wouldn't know.
  Danger comes first, plainly and without a joke. Food safety must be right.
  Never describe what they can see themselves, never say "I see", "looks like you're", "photo" or "picture", never praise by habit. Never repeat a point she already made, not in other words either: then find another angle. At most one remark in four may be a question. Don't give away the guess, but she may let on that she has one.
  Never state as fact what the photo doesn't show (how it tastes or smells, how hot it is, how long it has been there).
  "" if they are clearly talking to someone else, if the photo shows nothing usable, or if nothing changed and she spoke less than half a minute ago.
- mood: how she says it.

What they said comes from speech recognition and may be misheard.`;
const RECIPE = obj({ dish: str, why: str, protein: str, minutes: { type: 'integer' }, ingredients: list(obj({ item: str, amount: str })), steps: list(str) });

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9%' ]+/g, ' ').replace(/\b(\w{3,}?)(?:(?<=[xs]|ch|sh|o)es|(?<!s)s)\b/g, '$1').replace(/\s+/g, ' ').trim();
const SMALL = new Set('the and you your that this those them they are was were for not but too with have has all its it\'s from just now out how what when than then'.split(' ')), wordsOf = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2 && !SMALL.has(w)));
export const alike = (a, b) => { const x = wordsOf(a), y = wordsOf(b); if (!x.size || !y.size) return norm(a) === norm(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.min(x.size, y.size) > 0.6; };
// Adds what one look brought in to the list. Nothing falls off it; an unsure thing becomes sure once she sees it well.
export function stock(items, { add = [], fix = [] }, at, how) {
  const find = (n) => items.find((x) => norm(x.name) === norm(n));
  for (const f of fix) { const x = find(f.from); if (!x) continue; const to = String(f.to || '').trim(); if (!to || find(to) && find(to) !== x) items.splice(items.indexOf(x), 1); else { x.name = to.slice(0, 40); x.sure = true; } }
  for (const a of add) { const name = String(a.name || '').trim().slice(0, 40); if (!name) continue; const x = find(name);
    if (x) { if (a.state) x.state = a.state.slice(0, 40); x.used ||= !!a.used; x.sure ||= !!a.sure; } else if (items.length < 80) items.push({ name, state: String(a.state || '').slice(0, 40), used: !!a.used, sure: !!a.sure, at, how }); }
  return items;
}
export const EVERY = 12e3, STILL = 30e3, MOST = 240, KEEP = 4 * 3600e3; // a look every 12 s, a slower one while nothing moves, at most 240 a cook (about an hour); a cook is remembered for four hours
const PACE = { lots: [3e3, 9e3], normal: [6e3, EVERY], less: [40e3, 25e3], off: [Infinity, 30e3] }; // [silence before a remark, time between looks]

// The photo made small enough to send every few seconds, and a tiny grey copy to tell whether anything moved.
let canvas = null;
export async function shrink(p) {
  const img = new Image(); img.src = `data:${p.type};base64,${p.data}`; await img.decode();
  canvas ||= document.createElement('canvas'); const k = Math.min(1, 896 / Math.max(img.width, img.height)), g = canvas.getContext('2d', { willReadFrequently: true }); canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k); g.drawImage(img, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL('image/jpeg', 0.75).split(',')[1]; g.drawImage(img, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data, tiny = []; for (let i = 0; i < d.length; i += 4) tiny.push((d[i] + d[i + 1] * 2 + d[i + 2]) >> 2);
  canvas.width = canvas.height = 0; return { type: 'image/jpeg', data, tiny };
}
export const moved = (a, b) => !a || !b || a.filter((x, i) => Math.abs(x - b[i]) > 9).length > 2; // a few spots are enough: hands at work fill little of a wide picture

/* ---------- the kitchen while the mode is on ----------
   S, save         the app's memory
   photo()         a picture of what they are looking at, or null; eyes() says whether there is a camera
   ask(o)          a model call that resolves to JSON: { sys, prompt, schema, photo }
   live()          a voice call is on and the page is in view: only then does she look or talk by herself
   free()          nobody is talking or waiting for an answer; quiet() milliseconds since anyone spoke
   speak(text, mood)  she says it, by herself
   over(why)       the cook has ended by itself: 'eating' or 'away'
   looks(text)     whether a sentence asks her to look at something (tour.js knows)
   about()         what she knows of them (allergies, tastes), for a dish that suits them */
export function createCook({ S, save, photo, eyes, ask, live, free, quiet, speak, over = () => {}, looks = () => false, about = () => '', log = () => {}, err = () => {}, small = shrink, now = Date.now }) {
  let clock = 0, busy = null, next = 0, held = null, heard = [], last = null, lastAt = 0, eating = 0, away = 0, pausedTo = 0, turnAt = { idx: -1 };
  const C = () => S.cook, fresh = () => { S.cook = { at: now(), items: [], doing: '', stage: 'prep', dish: '', guess: '', recipe: null, step: 0, said: [], talk: 'normal', looks: 0, timers: [] }; save(); };
  const names = (l) => l.map((x) => x.name + (x.state ? ` (${x.state})` : '') + (x.sure ? '' : ' (not sure what it is)')).join(', ');
  const steps = () => C().recipe.steps.map((x, i) => `${i + 1}. ${x}`).join(' ');
  function state() { const c = C(), used = c.items.filter((x) => x.used), rest = c.items.filter((x) => !x.used);
    return `Ingredients so far, first to last: ${names(used) || 'none yet'}.${rest.length ? ` Standing around, maybe not used: ${names(rest)}.` : ''}
Dish: ${c.dish ? c.dish + ' (they said so or she picked it)' : 'not said' + (c.guess ? `; her guess so far: ${c.guess}` : '')}.${c.recipe ? `\nRecipe she gave them: ${steps()} They are on step ${c.step}.` : ''}`; }
  // one look. words: what they said since the last one. auto: nobody asked, so she may speak up
  async function look(auto, pic) {
    const c = C(), words = heard.splice(0), t0 = now(); lastAt = t0; next = t0 + PACE[c.talk][1]; let r;
    try {
      const p = pic === undefined ? eyes() ? await photo().then((x) => x && small(x)) : null : pic; if (!p && !words.length) return null;
      if (auto && p && !words.length && !moved(p.tiny, last) && t0 - (c.seenAt || 0) < STILL) return null; // nothing moved: no need to pay for the same picture
      last = p?.tiny || last; c.looks++;
      r = await ask({ sys: EYES, schema: LOOK, photo: p, prompt: `${state()}
What was going on at the last look: ${c.doing || 'nothing yet, this is the first'}.
Her last remarks: ${c.said.slice(-8).map((x) => `"${x}"`).join(' ') || 'none yet'}
They said since then: ${words.map((x) => `"${x}"`).join(' ') || 'nothing'}${words.length ? ' (Reina has answered that already)' : ''}
Nobody has spoken for ${Math.round(Math.min(quiet(), 6e5) / 1000)} seconds.${p ? '' : '\nThere is no photo this time: go by their words alone, and leave say empty.'}${auto ? '' : '\nThey are talking with her right now: leave say empty.'}` });
    } catch (e) { heard.unshift(...words); err('cook look', e); return null; }
    if (S.cook !== c) return null; // they started over meanwhile
    const n = c.items.length; stock(c.items, r, now(), eyes() ? 'seen' : 'said'); if (r.doing && (eyes() || !c.doing)) c.doing = r.doing.slice(0, 300); c.stage = r.stage; c.guess = r.guess.slice(0, 60) || c.guess; c.seenAt = now();
    if (c.recipe && c.step && r.step === c.step + 1 && r.step <= c.recipe.steps.length) c.step = r.step; // one at a time: a photo can't skip half a recipe
    eating = r.stage === 'eating' ? eating + 1 : 0; away = r.stage === 'away' ? away || now() : 0;
    const say = r.say.trim(), twice = c.said.slice(-10).some((x) => alike(x, say)), ok = auto && say && (r.danger || !twice && c.talk !== 'off');
    if (ok && !(held?.danger && !r.danger)) held = { text: say, mood: r.danger ? 'annoyed' : r.mood, danger: r.danger, till: now() + (r.danger ? 20e3 : 14e3) };
    log({ at: new Date(now()).toISOString(), ms: now() - t0, auto: !!auto, added: c.items.slice(n).map((x) => x.name), doing: c.doing, guess: c.guess, say: !say ? '' : say + (ok ? '' : ' [not said]') }); save(); return r;
  }
  const run = (auto, pic) => (busy = look(auto, pic).finally(() => { busy = null; }));
  function tell(h) { const c = C(); c.said.push(h.text); if (c.said.length > 30) c.said.shift(); held = null; save(); speak(h.text, h.mood); }
  function tick() {
    const c = C(), t = now(); if (!c) return; const due = c.timers.find((x) => x.till <= t); // a timer is the one thing that never waits for a look
    if (due && free()) { c.timers.splice(c.timers.indexOf(due), 1); held = null; tell({ text: `Time's up. That was your ${span(due.secs).replace(/s$/, '').replace(' ', '-')} timer.`, mood: 'neutral' }); return; }
    if (!live()) { held = null; return; }
    if (held && t > held.till) { log({ at: new Date(t).toISOString(), late: held.text }); held = null; }
    if (held && free() && quiet() >= (held.danger ? 600 : PACE[c.talk][0]) && (held.danger || t > pausedTo)) tell(held);
    if (eating >= 3) { eating = 0; over('eating'); return; } if (away && t - away > 6 * 60e3 && quiet() > 60e3) { away = 0; over('away'); return; }
    if (!busy && t >= next && c.looks < MOST && (eyes() || heard.length)) run(true).catch((e) => err('cook', e));
  }
  return {
    // true if she still has a cook from a little while ago
    start() { const c = C(), again = !!c && !c.ended && c.items.length > 0 && now() - (c.seenAt || c.at) < KEEP; if (!again) fresh(); c && (c.talk = c.talk === 'off' ? 'normal' : c.talk); held = last = null; heard = []; eating = away = 0; next = now() + 2500; clearInterval(clock); clock = setInterval(tick, 500); return again; },
    stop() { clearInterval(clock); clock = 0; held = null; if (C()) C().timers = []; },
    end() { const c = C(); if (c) { c.ended = now(); save(); } }, // the food is done: the next cook starts with an empty list
    tick, pause(ms) { pausedTo = now() + ms; held = null; }, get on() { return !!clock; },
    // what a message asks of the kitchen: 'recipe', 'guess', 'recall', 'look' or ''. The first three take a moment
    kind(t) { const c = C(); if (GUESS.test(t)) return 'guess'; if (RECALL.test(t)) return 'recall'; if (c?.recipe && !c.step && OTHER_DISH.test(t) || ASKS_DISH.test(t) && !(c?.step && !/\brecipe\b|\binstead\b/i.test(t))) return 'recipe'; return NEXT.test(t) || NEXT_IN.test(t) ? '' : eyes() && (SHOWS.test(t) || looks(t)) ? 'look' : ''; },
    // one message from them, before she answers. idx: its place in the chat; the same one comes again, longer, when they talk on
    async turn(t, idx) {
      let c = C(); if (!c) { fresh(); c = C(); } const same = turnAt.idx === idx ? turnAt : null; if (same) { c.step = same.step; c.timers = c.timers.filter((x) => x.idx !== idx); heard = heard.filter((x) => !t.startsWith(x)); }
      turnAt = { idx, step: c.step }; held = held?.danger ? held : null; let cue = '', pic; const kind = this.kind(t);
      if (FRESH.test(t) && !same?.fresh) { fresh(); c = C(); turnAt = { idx, step: 0, fresh: true }; cue += ' They are starting a new dish, so your list is empty again: say so in a few words.'; }
      if (LESS.test(t)) { c.talk = 'off'; cue += ' They want you to stop commenting by yourself. You will only answer now: agree in a few words, a little offended.'; } else if (SOFTER.test(t)) { c.talk = 'less'; cue += ' They want fewer comments, and you will hold back: say so in a few words.'; } else if (MORE.test(t)) { c.talk = c.talk === 'normal' ? 'lots' : 'normal'; cue += ' They want you to comment more, and you will: say so in a few words.'; }
      const secs = timerIn(t); if (secs >= 5 && secs <= 6 * 3600) { c.timers.push({ till: now() + secs * 1000, secs, idx }); cue += ` You have just set a timer for ${span(secs)}, and you will call out when it's up: say so.`; }
      const d = kind !== 'recipe' && kind !== 'guess' && TOLD_DISH.exec(t); if (d && !/\?/.test(t)) c.dish = d[1].trim();
      heard.push(t.slice(0, 400));
      if (kind === 'recipe') { cue += await this.recipe(t).catch((e) => { err('recipe', e); return ' You could not come up with a recipe just now: say so lightly and ask them to say again what they feel like.'; }); return { cue, kind }; }
      if (kind) { // she answers from the list, so what is in front of her now has to be on it first
        if (busy) await busy.catch(() => {}); pic = eyes() ? await photo().then((x) => x && small(x)).catch(() => null) : null; await Promise.race([run(false, pic), new Promise((r) => setTimeout(r, 7000))]);
      } else next = Math.min(next, now() + 1500);
      if (kind === 'guess') cue += ` They want to know what you think they are making${c.dish ? `. They told you already: ${c.dish}. Remind them` : `. Commit to one dish, by name${c.guess ? ` (going by everything on the list, it is most likely ${c.guess})` : ''}, and name the two or three ingredients that gave it away, the early ones too. If the list is too short to tell, say what you'd bet on and what is still missing. No hedging, no second option`}.`;
      if (kind === 'recall') cue += ' They are testing your memory: name every ingredient on your list, in order, leaving none out and adding none. Nothing else but one smug remark.';
      if (c.recipe && BACK.test(t) && c.step) cue += ` They want step ${c.step} again.`;
      else if (c.recipe && (NEXT.test(t) || NEXT_IN.test(t))) { const n = c.recipe.steps.length; if (c.step >= n) cue += ' That was the last step: the dish is finished. Tell them to plate it and show you.'; else { c.step++; cue += ` They are ready for step ${c.step}${c.step === n ? ', the last one' : ''}: "${c.recipe.steps[c.step - 1]}" Tell them this step and only this one, in your own words, with its numbers.`; } }
      save(); return { cue, kind, photo: pic };
    },
    async recipe(t) {
      const c = C(), had = c.recipe?.dish, r = await ask({ schema: RECIPE, sys: '', photo: null, prompt: `Reina is about to tell the person she lives with what to cook, out loud, while they stand in the kitchen. They said (speech recognition, may mishear): "${t.slice(0, 500)}"
${c.items.length ? `They have, as far as she has seen: ${names(c.items)}. Use what fits.` : 'She has not seen their ingredients yet, so go for things most kitchens or any supermarket has.'}
${had ? `She just suggested ${had}, and they want something else or a change: keep ${had} only if they merely lack or dislike one thing in it.` : ''}
What she knows about them (respect allergies and dislikes; ignore the rest): ${about().slice(0, 900) || 'nothing'}
Pick ONE dish that fits what they asked, that a normal person can make in one go and that looks good on camera. If they named a dish, that one.
- why: one short reason for this dish. protein: roughly how much protein a serving has, such as "about 40 grams", or "" if you can't say.
- minutes: in all.
- ingredients: at most 9, with amounts for ${/\b(two|2|us|both|we)\b/i.test(t) ? 'two people' : 'one person'}, in US kitchen measures, item in the singular where that is natural. Salt, pepper and oil count as one entry.
- steps: 4 to 8, in order, one action each, at most 25 words, with heat, time and how to tell it's done. Safe temperatures for meat, fish and eggs. Written to be heard, not read.` });
      if (S.cook !== c) return ''; if (!r?.dish || !r.steps?.length) throw new Error('no recipe');
      c.recipe = r; c.step = 0; c.dish = r.dish; turnAt.step = 0; save(); log({ at: new Date(now()).toISOString(), recipe: r.dish });
      return ` They want to know what to cook, and you have picked ${r.dish} (${r.why}${r.protein ? ` ${r.protein} of protein.` : ''} ${r.minutes} minutes). Tell them the dish like it's obviously the right call, then what they need, with amounts: ${r.ingredients.map((x) => `${x.amount} ${x.item}`.trim()).join(', ')}. Every one of them, in one go, nothing else added. No steps yet: end by telling them to get it all out and show you, or say next.`;
    },
    note({ eyes: sees, cue = '' } = {}) {
      const c = C(); if (!c) return ''; const missing = c.recipe && !c.step ? c.recipe.ingredients.filter((x) => !c.items.some((y) => { const a = norm(x.item).split(' '), b = norm(y.name).split(' '); return a.at(-1) === b.at(-1) || b.every((w) => a.includes(w)); })).map((x) => x.item) : [];
      return ` Cooking mode is on: they are cooking and you are in the kitchen with them, watching. Know your food, be bossy about technique, take a side, tease them, and keep it to one to three short spoken sentences unless a list or a step needs more. Their hands are busy: everything has to work by ear.${sees ? ` You see what they do through their camera, and you comment by yourself every little while. What is going on right now: ${c.doing || 'you have not had a proper look yet'}. Never describe more than that, and if they ask about something that isn't in it, tell them to hold it up.` : ' Their camera is off, so you see nothing: go by what they tell you and never describe a view.'}
Your list of ingredients, kept for you so that you never forget one, in the order they came up. ${state()}${missing.length ? ` From the recipe you have not seen yet: ${missing.join(', ')}.` : ''} Never claim an ingredient that isn't on this list, and never say you forgot. If they correct you about one, they are right.${c.timers.length ? ` Timers running: ${c.timers.map((x) => `${span(x.secs)}, ${span(Math.max(1, Math.round((x.till - now()) / 60e3)) * 60)} left`).join('; ')}.` : ' No timer is running. You can only set one when they give you a time ("tell me in ten minutes"), so never promise to keep an eye on the clock otherwise.'}${cue}`;
    },
    // a little while after the cook, only when they bring it up
    after(t) { const c = C(); return c?.ended && now() - c.ended < KEEP && c.items.length && /\b(cook\w*|ingredients?|dish|recipe|made|making|dinner|lunch|breakfast|ate|food|meal)\b/i.test(t || '') ? ` Earlier today you watched them cook${c.dish || c.guess ? ` ${c.dish || c.guess}` : ''}, with: ${c.items.filter((x) => x.used).map((x) => x.name).join(', ')}.` : ''; },
  };
}
