// Letting a subject go. Dec 30 2026: she joked about tea twice out of nowhere, and "Why do you keep talking about tea?" got a lecture on brewing it, twice.
//   fedUp(t)     the subject they are tired of ("tea"), 'that' when they don't name it, '' when they aren't complaining
//   leave(...)   what she should leave alone in this reply, worked out from the talk itself: {note, re}. re: sentences to take out of it
const KEEPS = /\b(?:why (?:do|did) you (?:always |still |just )*(?:keep |kept )|why are you (?:always |still )|(?:can you |could you |please )?(?:stop|quit) |you (?:always |keep |kept |won'?t stop |can'?t stop ))(?:on )?(?:talk(?:ing)?|bring(?:ing)?(?: up)?|going on|mention(?:ing)?|say(?:ing)?|yapp?ing)\b(?: on)?(?: about)?\s+(?:the |your |all this |this |that )?([a-z][\w' -]{1,40}?)(?: (?:so much|all the time|again|up|every time|already|thing|stuff))*\s*(?:[,.?!]|$)|\benough (?:with|about) (?:the |your |all this |this )?([a-z][\w' -]{1,40}?)(?: (?:already|thing|stuff|talk))*\s*(?:[,.?!]|$)/i;
const VAGUE = /^(?:it|that|this|things?|stuff|so|much|to me|me|over me|about it)$/i;
export function fedUp(t) { const m = KEEPS.exec(t || ''); if (!m) return ''; const w = (m[1] || m[2] || '').trim().toLowerCase(); return !w || VAGUE.test(w) ? 'that' : w; }

// her own favorites: hers to mention once, not to steer back to. Rome and the big questions are left out: steering there is who she is
const FAVORITES = [['tea', /\b(?:teas?|teapots?|matcha|boba)\b/i], ['sushi', /\bsushi\b/i], ['poker', /\bpoker\b/i], ['your dream cars', /\b(?:g63|g-?wagon|r34|skyline|bmw|m3)\b/i], ['your favorite books', /\b(?:name of the rose|eco|borges|foucault's pendulum|karamazov|dostoevsky|gibbon|tacitus|herodotus)\b/i]];
const wordOf = (x) => FAVORITES.find(([, re]) => re.test(x))?.[1] || new RegExp('\\b' + x.replace(/[^\w ' -]/g, '').replace(/(?:es|s)$/, '') + '(?:e?s)?\\b', 'i');
// users, hers: what each of them said, oldest first; the last of users is the message she answers now
export function leave(users, hers) {
  const now = users.at(-1) || '', x = fedUp(now), out = { note: '', re: null }, res = [];
  if (x) { if (x !== 'that') res.push(wordOf(x)); out.note = ` They are tired of you bringing up ${x === 'that' ? 'the same thing' : `"${x}"`}. That is a complaint, not a question about it: one short line that owns it, with a bit of pride and no excuse, and not a word more about it. Then leave it alone for the rest of this talk.`; }
  else {
    // complained about earlier, and they haven't brought it up themselves since
    const gone = users.slice(-40, -1).map((u, i, l) => [fedUp(u), l.slice(i + 1)]).filter(([w, after]) => w && w !== 'that' && ![...after, now].some((u) => !fedUp(u) && wordOf(w).test(u))).map(([w]) => w);
    // she brought it up, and the talk went on without it (still in her last reply: it may be what they are on)
    const alone = FAVORITES.filter(([, re]) => hers.slice(-6, -1).some((h) => re.test(h)) && !re.test(hers.at(-1)) && !users.slice(-8).some((u) => re.test(u)));
    const names = [...new Set([...gone, ...alone.map(([n]) => n)])]; res.push(...gone.map(wordOf), ...alone.map(([, re]) => re));
    if (names.length) out.note = ` You have already brought up ${names.join(' and ')} yourself, and they didn't take you up on it: leave it out now, as a joke too.`;
  }
  if (res.length) out.re = new RegExp(res.map((r) => r.source).join('|'), 'i');
  return out;
}
