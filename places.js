// What someone who knows a place would tell you: what to order, what it's known for, what to skip.
// Wikipedia only covers its history, so the app searches for the rest once per place, keeps it, and hands it to her.

const KEEP_MS = 7 * 864e5, TALK_MS = 15 * 60e3;
const norm = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const stem = (w) => w.replace(/s$/, '');
// a follow-up about the place they are talking about, whether or not they name it
const FOLLOW = /\b(this place|the place|here|they|their|menu|order|ordering|eat|drink|taste|try|get|buy|sell|serve|popular|famous|known for|special|specialty|recommend|suggest|worth|price|prices|expensive|cheap|flavou?rs?|kinds?|types?|best|what else|anything (else|about)|something about|itself|themselves|food|inside|tell me (more|about it)|about it)\b/i;
const ASKING = /\?|\b(tell|what|which|how|why|should|recommend|suggest|give me|know)\b/i;

export const placePrompt = (name, where) => `Search the web for ${name}${where ? ' (the one in or near ' + where + ')' : ''} the way a friend who goes there would: reviews, local guides, its own menu or site. Then write notes of up to 170 words, only what the search results say:
- if it serves or sells things: the three to five things people order or buy most, by their exact names; what kinds it has; anything people say is overrated or to skip; rough prices if given
- if it is a mall, park, landmark or neighborhood: what people actually go there for, the best spots or shops in it by name, what to skip
- one practical thing (cash only, long lines, sells out early, open late)
- one good story or fact that isn't obvious from looking at it
Leave out what you didn't find. If results disagree or are about another branch, say so. No introduction, no addresses.`;

// store is S.places ({key: {name, tips, at}}), search returns text. One search per place at a time; a failed one is tried again next time.
export function createPlaces({ store, search, onDone }) {
  const busy = new Map(); let now = null; // now: the place being talked about
  const get = (name) => { const s = store()[norm(name)]; return s && Date.now() - s.at < KEEP_MS ? s : null; };
  function learn(name, where) {
    const key = norm(name); if (!key) return Promise.resolve(null);
    now = { name, key, at: Date.now() };
    if (get(name)) return Promise.resolve(get(name));
    if (!busy.has(key)) busy.set(key, (async () => {
      const t0 = Date.now(); let tips = '', err = '';
      try { tips = String(await search(placePrompt(name, where)) || '').slice(0, 1800); } catch (e) { err = String(e?.message || e).slice(0, 160); }
      busy.delete(key);
      if (tips) { const all = store(); all[key] = { name, tips, at: Date.now() }; const old = Object.keys(all).sort((a, b) => all[a].at - all[b].at); while (old.length > 40) delete all[old.shift()]; }
      onDone?.({ name, ok: !!tips, ms: Date.now() - t0, err });
      return get(name);
    })());
    return busy.get(key);
  }
  return {
    learn, known: get,
    // are they still asking about the place they were just at or talking about?
    follow(text) {
      if (!now || Date.now() - now.at > TALK_MS || !ASKING.test(text)) return '';
      const own = now.key.split(' ').filter((w) => w.length > 3).map(stem), said = norm(text).split(' ').map(stem);
      if (!FOLLOW.test(text) && !own.some((w) => said.includes(w))) return '';
      now.at = Date.now(); return now.name;
    },
    forget() { now = null; },
  };
}

export const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

// follow: a later question that may or may not be about the place
export function placeNote(p, asked, follow) {
  if (!p) return asked ? ` You tried to find out more about ${asked} just now and got nothing. If they want specifics (what to order, what is popular), say you don't know rather than making something up.` : '';
  return ` You looked ${p.name} up${follow ? ' earlier (leave this out if they have moved on to something else)' : ''}. What you found:\n<<<${p.tips}>>>\nThey want insight, not a remark about how it looks: answer exactly what they asked, and if they only asked what you think, give your take and what to get or do there. Name one or two specific things from these notes by name, say which you'd go for and why, in about 45 words. Don't list everything, don't repeat what you already said about this place, and add only what these notes say. You have never been there or tasted anything: say "people swear by" or "I'd go for", never that you had it.`;
}
