// Modes: "get into tour guide mode", "game mode", "back to normal". Only the app switches them, so what Reina says and what is on always agree.
//
// A mode is one entry in MODES. To add one: give it a name, the words people call it by, the lines she says, and a note, which she
// gets with every message while it's on. What else it turns on (a camera, a list of games) is in index.html, under "modes".
// In every mode her everyday habits (quirks, news, "how did the exam go?") wait until she's back to normal.
import { COOK } from './cook.js?v=20261230025841';
import { UMBRELLA } from './rain.js?v=20261230025841';
export const MODES = {
  tour: {
    name: 'Tour guide mode', button: 'Tour guide', about: 'She sees what your camera sees.', mood: 'smug',
    say: /\b(?:tour|tore|tor)(?:ing|ist)?[- ]?(?:guide|guides|guided|guy|god)?[- ]?(?:mode|mood)\b/i,
    also: /\b(?:be|become|act as|play|you'?re|you are|turn into|switch to|act like)\s+(?:my|our|a|the)\s+(?:own |personal |private )?(?:tour ?guide|guide)(?! ?(?:mode|book|dog))\b/i,
    on: ["Tour guide mode. Show me something and ask, or ask me what's nearby.", "Fine, I'm your guide now. Point me at something, or ask what's around here.", "Tour guide mode it is. Show me something worth talking about, or ask what's nearby."],
    blind: ["Tour guide mode. I can't see anything, though, so tell me where you are and what you're looking at.", "I'm your guide now, but I've got no camera. Tell me where you are and what's in front of you."],
    waiting: ["Tour guide mode. Say yes to the camera when it asks, then show me something."],
    note: (o) => ' Tour guide mode is on: you are their guide until they end it. Keep to the place, its people and its stories. Asked about a place, give the one story worth telling and your verdict on it, not a list of dates. If they are choosing where to go, pick for them and say why.' + (o.eyes ? '' : ' Their camera is off, so you see nothing right now: go by what they tell you, never describe a view, and if you don\'t know which city or place they mean, ask that first. You don\'t know what is around them unless they say.'),
  },
  game: {
    name: 'Game mode', button: 'Game mode', about: 'She’s here to play, and to win.', mood: 'smug',
    say: /\b(?:game|games|gaming|gamer|gain)[- ]?mode\b|\bgame mood\b/i,
    on: ['Game mode. ', 'Game mode it is. ', 'Game mode. I hope you\'re ready to lose. '],
    playing: ['Game mode. We\'re already in the middle of one, so carry on.'],
    note: () => ' Game mode is on: you are here to play and you want to win. Be quick, playful and competitive, and keep side talk to a sentence or two. No game is running right now. The app starts and runs every game, so never start one yourself and never make up a riddle, a question, a secret, rules or a score. When there is nothing else to answer, ask in a few words what they want to play next, but never twice in a row, and let it go if they talk about something else.',
  },
  listen: {
    name: 'Listening mode', button: 'Listening', about: 'You sing. She listens, and says something when you’re done.', mood: 'happy',
    say: /\b(?:listen(?:ing|er)?|sing(?:ing)?|sing[- ]?along|karaoke|karioke|caraoke|carry ?okie|concert)[- ]?mode\b/i,
    also: /\b(?:listen to|hear) me (?:sing|hum|rap)\b|\blet me (?:sing|hum)\b|\b(?:i'?m|i am|i'?ll|i will|i want to|i wanna|i'?d like to|can i|could i|may i)(?: gonna| going to| about to| just)*\s+(?:sing|singing)\b(?! (?:in|at|with|along)\b)/i,
    on: ['I can\'t sing, but I\'d love to listen. Go ahead.', 'You sing, I listen. I won\'t interrupt.', 'All right, I\'m listening. Whenever you\'re ready.'],
    deaf: ['I\'d love to listen, but your mic is off. Start a call first, then sing.'],
    note: () => ' Listening mode is on: they want to sing to you. You can\'t sing, and you are glad to listen. Right now they are talking, not singing, so answer in a few words and leave them room to start. You only know a song was sung when a note like this one says so: never say you heard one otherwise.',
  },
  ...(UMBRELLA && { umbrella: UMBRELLA }), // in rain.js; not on the light glasses page either
  ...(COOK && { cook: COOK }), // cooking mode is in cook.js; the light glasses page has no room for it
};
const LINES = {
  sung: ['Okay, listening mode\'s off.', 'Fair enough. Show\'s over, listening mode\'s off.'],
  off: ['Back to normal.', 'All right, just me again.', 'Okay, mode\'s off. Just me.'],
  none: ['No mode\'s on. It\'s just me.'],
  done: ['Fair enough. Game mode\'s off.', 'Okay, we\'ll leave it there. Game mode\'s off.', 'All right, game mode\'s off. Good games.'],
  over: ['All right, tour\'s over.', 'Okay, that\'s the tour.', 'Good, tour\'s done. My feet hurt anyway.'],
  already: ['Already in it.', 'We\'re in it already.'],
};
const list = Object.values(MODES).map((m) => m.name.toLowerCase());
export const MODE_LIST = `I've got ${list.slice(0, -1).join(', ')} and ${list.at(-1)}. Tell me which one, and say back to normal when you're done.`;
let last = {};
const pick = (k, a) => { let i = Math.floor(Math.random() * a.length); if (i === last[k] && a.length > 1) i = (i + 1) % a.length; last[k] = i; return a[i]; };
// kind: a key of the mode's own lines, or of LINES
export const modeLine = (id, kind) => pick(id + kind, MODES[id]?.[kind] || LINES[kind]);
// what she always knows about modes, so she never claims to have switched by herself
export const MODE_FACT = `\nYou have modes that the app switches when they ask you to: ${list.slice(0, -1).join(', ')} and ${list.at(-1)}. That's all of them. Never say you've switched into or out of one, or that you're in one, unless this turn's note says it's on.`;

const NORMAL = /\b(?:normal|regular|default|everyday|roommate|standard|usual) mode\b|\bback to (?:normal|regular|being (?:normal|yourself|you|my roommate)|just you)\b|\bjust be (?:yourself|normal|my roommate|reina)\b|\bno mode\b/i;
const OFF = /\b(?:exit|leave|quit|stop|end|close|turn off|switch off|out of|off|no more|done with|disable|deactivate|cancel|drop)\b/i;
// words that can mean it isn't an order for right now: a question about modes, a plan, a no
const DOUBT = /\b(?:don'?t|do not|didn'?t|never|not|isn'?t|why|how|what|remember|was|were|did|does|earlier|yesterday|tomorrow|later|tonight|next|when|whenever|if|should|feature|idea|before|after|instead)\b/i;
const OTHER = /\b(?:sports?|dark|light|air ?plane|silent|quiet|night|power|battery|safe|recovery|eco|comfort|race|drift|focus|sleep|low power|manual|portrait|incognito|private|hard|easy|story|creative|survival|career|multiplayer|co-?op|depeche) mode\b|\b[ai] la mode\b/i;
const LISTS = /\b(?:what|which|list|any|how many|tell me|got|all)\b[^.?!]*\bmodes\b/i;
const WHICH = /\b(?:what|which) mode\b[^.?!]*\b(?:are|is|am|were|we)\b|\bare (?:you|we) (?:still |already |even )?in (?:a |the |any )?(?:\w+ ){0,2}mode\b/i;
const MAYBE = /\bmode\b|\btour ?guide\b|\b(?:my|our) guide\b|\bguide (?:me|us)\b|\b(?:a|the|this) tour\b|\bshow (?:me|us) around\b/i;

// What a message asks for: {to: mode id, or '' for normal}, {ask: 'list' | 'which'}, {maybe: true} when plain rules can't tell, or null.
// now: the mode that is on, or ''
export function readSwitch(t, now = '') {
  t = (t || '').trim(); if (!t) return null;
  const named = Object.keys(MODES).filter((k) => MODES[k].say.test(t) || MODES[k].also?.test(t) || MODES[k].off?.test(t));
  if (!named.length && OTHER.test(t)) return null;
  if (WHICH.test(t)) return { ask: 'which' };
  if (LISTS.test(t) && !named.length) return { ask: 'list' };
  const normal = NORMAL.test(t), long = t.split(/\s+/).length > 16;
  if (named.length > 1 || (named.length || normal && now) && (DOUBT.test(t) || long)) return { maybe: true };
  if (normal) return now ? { to: '' } : named.length || /\bmode\b/i.test(t) && t.split(/\s+/).length < 8 ? { to: '' } : null;
  if (named.length) return !(OFF.test(t) || MODES[named[0]].off?.test(t)) ? { to: named[0] } : named[0] === now || !now ? { to: '' } : { maybe: true };
  const short = t.split(/\s+/).length <= 10 && !DOUBT.test(t);
  if ((now === 'tour' || now === 'cook') && short && /\b(?:turn on|open|start|use|try) (?:the |your |my )?camera\b|\bcamera on\b/i.test(t)) return { to: now };
  if (now === 'tour' && short) {
    if (/\b(?:end|stop|finish|quit|exit|leave|cancel) (?:the |this |our |my )?tour\b|\btour(?:'?s| is) over\b|\bstop (?:guiding|being (?:a|my|the) (?:tour ?)?guide)\b/i.test(t)) return { to: '' };
  }
  if (now === 'game' && short && /\b(?:no more|enough|done with|stop) (?:of )?(?:the |playing |these |with )*games\b/i.test(t)) return { to: '' };
  return MAYBE.test(t) ? { maybe: true } : null;
}
// The same, with a small model call for the ones the rules leave open. quick(prompt, schema) resolves to JSON.
export async function askSwitch(t, now, { quick, before = '' }) {
  const r = readSwitch(t, now); if (!r?.maybe) return r && { ...r, how: 'words' };
  const ids = Object.keys(MODES);
  const j = await quick(`Reina is a voice companion with modes that are switched by asking her. Tour guide mode ("tour"): she becomes the person's guide to the real places around them. Game mode ("game"): she is set up to play spoken games. Listening mode ("listen"): the person sings and she listens; she can't sing herself.${COOK ? ` Cooking mode ("cook"): ${COOK.is}` : ''}${UMBRELLA ? ` Umbrella mode ("umbrella"): ${UMBRELLA.is}` : ''} On right now: ${now || 'none, she is her normal self'}.
Her last words: "${before.slice(-200)}"
The person now says (speech recognition, may mishear, for example "tour guy mode"): "${t.slice(0, 400)}"
want:
${ids.map((k) => `- "${k}": they want her in ${MODES[k].name.toLowerCase()} right now`).join('\n')}
- "normal": they want the mode that is on to end right now
- "list": they ask which modes she has, or what modes are or do
- "other": they tell her to go into a mode she doesn't have
- "none": anything else: they only mention a mode, a guide or a tour, talk about later or before, say no to it, ask her to show them around a room or an app, or mean the mode of a car, a phone or a video game`,
  { type: 'object', properties: { want: { type: 'string', enum: [...ids, 'normal', 'list', 'other', 'none'] } }, required: ['want'], additionalProperties: false });
  const w = j?.want;
  return ids.includes(w) ? { to: w, how: 'check' } : w === 'normal' ? (now ? { to: '', how: 'check' } : null) : w === 'list' || w === 'other' ? { ask: w, how: 'check' } : null;
}
// what is left of the message without the switch itself: "game mode, and let's do trivia" leaves "and let's do trivia"
export const restOf = (t) => [NORMAL, ...Object.values(MODES).flatMap((m) => [m.say, m.also])].filter(Boolean).reduce((x, r) => x.replace(r, ' '), t).replace(/\s+/g, ' ').trim();
// in game mode with nothing running, words that mean "start something" without naming a game
export const wantsPlay = (t) => /\b(?:something|one) (?:quick|short|easy|hard|harder|longer|fun|different|new|else)\b|\b(?:quick|short|easy|hard|long|different|new) (?:one|game)\b|\bsurprise me\b|\b(?:you|reina) (?:pick|choose|decide)\b|\byour (?:pick|choice|call)\b|\bdealer'?s choice\b|\bwhat(?:'?s| is| are we| do we| should we| can we)? (?:next|playing|play)\b|\bnext game\b|\bplay\b|\bthe one (?:with|where)\b|\bwhich (?:one|game)\b|\bany(?:thing)?(?: is|'?s)? (?:game|fine|works)\b/i.test(t || '');

/* ---------- game mode ends by itself when they're done playing ---------- */
export const OFFERED = /\b(?:another|rematch|round|again|which one|what'?ll it be|what sounds good|play|games?|next|mode|want (?:it|one))\b[^.!?]*\?["”’)\s]*$/i;
const DECLINE = /^\W*(?:(?:um+|uh+|ha(?:ha)?|okay|ok|well|oh|hmm+|yeah|reina)\W+)*(?:no(?! way\b)|nah|nope|not (?:now|today|tonight|really|right now|this time)|(?:maybe )?later|maybe (?:next time|tomorrow)|i'?m (?:good|done|okay|ok)|pass|that'?s (?:it|enough|all)|enough)\b/i;
const DONE = /\b(?:i'?m|i am|we'?re|we are) (?:done|finished|good for now)\b(?! (?:thinking|with (?:my|the)))|\bdone (?:playing|for (?:now|today|tonight))\b|\b(?:stop|quit|finished) playing\b|\b(?:don'?t|do not) (?:want to|wanna|feel like) play(?:ing)?\b(?! (?:that|this|it)\b)|\b(?:no more|enough|not) (?:games?|rounds?|playing)\b|\b(?:that'?s|okay|ok),? (?:it|enough|all) for (?:now|today|tonight)\b|\bcall it (?:a night|quits|there)\b|\b(?:let'?s|can we|want to|wanna|rather) just (?:talk|chat)\b|\benough (?:for now|for today|for tonight)\b|\b(?:gotta|got to|have to|need to|should) (?:go|run|leave|sleep|head out|go to (?:bed|sleep))\W*$/i;
const NOTDONE = /\b(?:something|anything|someone) (?:else|different|new)\b|\bwhat else\b|\bother (?:games?|ones?)\b|\b(?:different|harder|easier|new|another) (?:one|game)\b(?! (?:later|tomorrow))|\bnot (?:that|this) (?:one|game)\b|\bi'?m not done\b|\b(?:wait|wrong|cheat\w*|unfair|not (?:fair|right(?! now)|true)|you said|doesn'?t count)\b|\bwhy not\b|\bno (?:problem|worries|mercy|cap|kidding)\b/i;
// t: what they said between games. offered: she had just asked whether, or what, they want to play. noMore: the games' own "I'm not doing another round".
export const playDone = (t, { offered = false, noMore = null } = {}) => {
  const n = (t || '').trim().split(/\s+/).length;
  if (noMore?.test(t) && !/\bwhat else\b|\b(?:something|a different) /i.test(t)) return true;
  if (NOTDONE.test(t) || wantsPlay(t.replace(/\b(?:stop|to|wanna|not|like) play(?:ing)?\b/gi, ' '))) return false;
  return DONE.test(t) || offered && n <= 8 && DECLINE.test(t);
};

/* ---------- a tour ends by itself when they're done or heading home ---------- */
// Only what they say about themselves counts. A pause or another subject never ends a tour, so nothing here counts messages.
const LEAD = '^\\W*(?:(?:um+|uh+|okay|ok|alright|all right|well|so|yeah|reina|hey|thanks|thank you|anyway|i think)\\W+)*', TAIL = '(?:\\W+(?:now|then|for (?:today|now|tonight)|thanks|thank you|reina|i think|bye|so much|today|tonight|okay))*\\W*$';
const TOUR_SURE = new RegExp(LEAD + '(?:(?:i\'?m|i am|we\'?re|we are) (?:all )?(?:done|finished)|(?:i\'?m|i am|we\'?re|we are)(?: just| gonna| going to)? ?(?:head(?:ing)?|go(?:ing)?|walk(?:ing)?|driv(?:e|ing)|on (?:my|our) way) (?:back )?(?:home|to (?:the|my|our) hotel)|(?:i\'?m|we\'?re) (?:back )?home|(?:let\'?s )?call it a (?:day|night)|that\'?s (?:it|enough|all) for (?:today|tonight)|(?:thanks|thank you) for the tour|that\'?s the end of (?:the|our) tour)' + TAIL, 'i');
const TOUR_MAYBE = /\b(?:i'?m|i am|we'?re|we are|i think i'?m) (?:all |pretty much |about )?(?:done|finished|tired|exhausted|beat)\b|\b(?:head|heading|go|going|get|getting|drive|driving|walk|walking|way|back) (?:back )?(?:home|to (?:the|my|our) (?:hotel|car|place|airbnb))\b|\b(?:i'?m|we'?re) (?:back )?(?:home|at the hotel)\b|\bcall it a (?:day|night)\b|\benough (?:for (?:today|now|tonight)|sightseeing|touring|walking)\b|\b(?:it|all) for (?:today|tonight)\b|\bfor the tour\b|\bwrap (?:this|it|things) up\b|\b(?:done|finished) (?:sightseeing|touring|exploring|for (?:today|the day|tonight|now))\b/i;
// 'sure', 'maybe' (ask the small model) or ''
export const tourEnd = (t) => TOUR_SURE.test(t || '') ? 'sure' : TOUR_MAYBE.test(t || '') ? 'maybe' : '';
export async function tourDone(t, { quick, before = '' }) {
  const r = tourEnd(t); if (r !== 'maybe') return r === 'sure';
  const j = await quick(`Reina is guiding someone through the places around them, with their camera on. Her last words: "${before.slice(-200)}"
They now say (speech recognition, may mishear): "${t.slice(0, 400)}"
over: true only if they themselves are finished with the whole outing now: done for the day, going home or back to the hotel now, or already there. false if they are only done with one stop, taking a break, tired but carrying on, asking the way or about later, talking about someone else, or if you aren't sure.`,
  { type: 'object', properties: { over: { type: 'boolean' } }, required: ['over'], additionalProperties: false });
  return j?.over === true;
}
