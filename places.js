// What someone who knows a place would tell you: what to order, what it's known for, what to skip. For a product: what is in it, whether it works, what buyers say.
// Wikipedia only covers its history, so the app searches for the rest once per place, keeps it, and hands it to her.

const KEEP_MS = 7 * 864e5, TALK_MS = 15 * 60e3;
const norm = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const stem = (w) => w.replace(/s$/, '');
// a follow-up about the place they are talking about, whether or not they name it
const FOLLOW = /\b(this place|the place|here|they|their|menu|order|ordering|eat|drink|taste|try|get|buy|sell|serve|popular|famous|known for|special|specialty|recommend|suggest|worth|price|prices|expensive|cheap|flavou?rs?|kinds?|types?|best|what else|anything (else|about)|something about|itself|themselves|food|inside|tell me (more|about it)|about it)\b/i;
// the same for a product: whether it works, what's in it, "no, you tell me"
const FOLLOW_ITEM = /\b(tell me|you tell|works?|working|legit|bull ?shit|bs|scam|hype|overrated|overpriced|worth|waste|ingredients?|reviews?|price|prices|expensive|cheap(er)?|alternatives?|instead|better|(should i|do i) (use|buy|keep|get|need)|(is|does|do) (it|this|that) (any |actually |really |even )?(good|bad|safe|okay|do|help|last|for)|(about|think of|like) (it|this|that)|this (stuff|thing|one|brand)|side effects?|made of|what'?s in)\b/i;
// "this ramen spot", said about a mall: one they are looking at now, not the place they talked about before
const THIS_SPOT = /\bthis (?:[a-z]+ ){1,3}(?:spot|place|restaurant|shop|store|cafe|bar|bakery|stand|stall|building|mall)\b/i;
// two words in capitals: a name. If it isn't the place they were on, it is another one
const NAME = /\p{Lu}[\p{L}'’]+(?: \p{Lu}[\p{L}'’]+)+/gu;
const ITEM_TALK_MS = 5 * 60e3;
const ASKING = /\?|\b(tell|what|which|how|why|should|recommend|suggest|give me|know)\b/i;

export const placePrompt = (name, where) => `Search the web for ${name}${where ? ' (the one in or near ' + where + ')' : ''} the way a friend who goes there would: reviews, local guides, its own menu or site. Then write notes of up to 170 words, only what the search results say:
- if it serves or sells things: the three to five things people order or buy most, by their exact names; what kinds it has; anything people say is overrated or to skip; rough prices if given
- if it is a mall, park, landmark or neighborhood: what people actually go there for, the best spots or shops in it by name, what to skip
- one practical thing (cash only, long lines, sells out early, open late)
- one good story or fact that isn't obvious from looking at it
The name was heard by speech recognition. If no such place exists, take the one there that sounds most like it, and start with its right name.
Leave out what you didn't find. If results disagree or are about another branch, say so. No introduction, no addresses.`;

export const productPrompt = (name) => `Search the web for ${name}: independent reviews, its ingredients or specs, and what experts or studies say about whether that kind of product does what it promises. Then write notes of up to 170 words, only what the search results say:
- the verdict: does it do what it claims, clearly yes, clearly no, or only for some people, and why
- what is in it or how it works, by name, and what that can and can't really do
- what buyers praise and what they complain about
- the price, and a cheaper thing that does the same job if one is named
Say whether a claim comes from the maker or from someone independent. Leave out what you didn't find, the brand's history and the packaging. If you only found the brand or a similar product, say so. No introduction.`;

// store is S.places ({key: {name, tips, at, item}}), search returns text. One search per place at a time; a failed one is tried again next time.
export function createPlaces({ store, search, onDone }) {
  const busy = new Map(); let now = null; // now: the place being talked about
  const get = (name) => { const s = store()[norm(name)]; return s && Date.now() - s.at < KEEP_MS ? s : null; };
  function learn(name, where, item) {
    const key = norm(name); if (!key) return Promise.resolve(null);
    const kept = now?.key === key ? now : null; item = item ?? kept?.item ?? !!store()[key]?.item;
    now = { name, key, at: Date.now(), item, said: kept?.said || '' };
    if (get(name)) return Promise.resolve(get(name));
    if (!busy.has(key)) busy.set(key, (async () => {
      const t0 = Date.now(); let tips = '', err = '';
      try { tips = String(await search(item ? productPrompt(name) : placePrompt(name, where)) || '').slice(0, 1800); } catch (e) { err = String(e?.message || e).slice(0, 160); }
      busy.delete(key);
      if (tips) { const all = store(); all[key] = { name, tips, at: Date.now(), ...(item ? { item } : {}) }; const old = Object.keys(all).sort((a, b) => all[a].at - all[b].at); while (old.length > 40) delete all[old.shift()]; }
      onDone?.({ name, ...(item ? { item } : {}), ok: !!tips, ms: Date.now() - t0, err });
      return get(name);
    })());
    return busy.get(key);
  }
  return {
    learn, known: get,
    // are they still asking about the place they were just at or talking about?
    follow(text) {
      if (!now || Date.now() - now.at > (now.item ? ITEM_TALK_MS : TALK_MS) || !ASKING.test(text)) return '';
      const own = now.key.split(' ').filter((w) => w.length > 3).map(stem), said = norm(text).split(' ').map(stem);
      if (!(now.item ? FOLLOW_ITEM : FOLLOW).test(text) && !own.some((w) => said.includes(w))) return '';
      if (!now.item && !own.some((w) => said.includes(w)) && (THIS_SPOT.test(text) || (text.match(NAME) || []).some((n) => !norm(n).split(' ').some((w) => now.key.includes(w))))) return '';
      now.at = Date.now(); return now.name;
    },
    get item() { return !!now?.item; },
    get verdict() { return now?.said || ''; },
    said(t) { if (now && !now.said && t) now.said = String(t).slice(0, 400); }, // her first answer about it, so a later one can't take it back
    forget() { now = null; },
  };
}

export const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

// follow: a later question that may or may not be about the place
export function placeNote(p, asked, follow, { item = false, verdict = '' } = {}) {
  if (item) {
    const kept = verdict ? ` You already gave your verdict on it: "${verdict}" Stand by it, but what they tell you about their own one (it's real, they wear it every day) is true: drop whatever it disproves and never bring that point up again. Answer what they just said with a new reason or detail, and repeat no fact from it.` : ' If you already gave an opinion on this kind of thing in this conversation, your verdict has to agree with it, or say plainly why this one is different.';
    const how = ' They want a verdict they can use, not a remark about how it looks: say first, plainly, whether it is worth it, then why. Leave out the packaging and how old the brand is. Never ask them whether it works or whether they like it: telling them is your job. If it is theirs already (they hold it up, wear it, say so), it is not a purchase: say what you make of its design and how it is to use, and leave out buying, resale and other models. Never call theirs fake or tell them to check it, unless they ask. If they say which part they want your opinion on, give only that.';
    if (!p) return asked ? ` You have nothing on ${asked}.${how}${kept} Say in a few words that you don't know this exact one, and judge it by what that kind of product is well known to do or not do. Make up no ingredient, price, study or review.` : '';
    return ` What you know about ${p.name}${follow ? ' (leave this out if they have moved on to something else)' : ''}:\n<<<${p.tips}>>>\nThese are checked facts, so you may say how well it works.${how}${kept} Name the one ingredient, result or complaint from these notes that decides it, and what you'd do instead if it isn't worth it. About 50 words, in your own voice. Say only what is in here, never mention notes or looking it up, and never that you have used it.`;
  }
  if (!p) return asked ? ` You have nothing more on ${asked}. If they want specifics (what to order, what is popular), say you don't know rather than making something up.` : '';
  return ` What you know about ${p.name}${follow ? ' (leave this out if they have moved on to something else)' : ''}:\n<<<${p.tips}>>>\nThey want insight, not a remark about how it looks: answer exactly what they asked, and if they only asked what you think, give your take and what to get or do there. Name one or two specific things from these notes by name, say which you'd go for and why, in about 45 words. Don't list everything, don't repeat what you already said about this place, and add only what is in here, never mentioning notes or looking it up. You have never been there or tasted anything: say "people swear by" or "I'd go for", never that you had it.`;
}
