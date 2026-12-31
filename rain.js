// Reina notices the rain. Two witnesses, kept apart so that she never claims more than is known:
//   the weather   the National Weather Service: what the nearest station measured, and the forecast by the hour. United States only,
//                 free, no key. It is asked about an area some 10 km wide (one decimal of the position), never about a street.
//   the camera    now and then one photo, to see whether rain is really falling there. A grey sky isn't rain, and a wet street says it rained.
// Umbrella mode is here too: what turns it on, and what she knows about it (the umbrella itself is umbrella.js).

export const UMBRELLA = {
  name: 'Umbrella mode', button: 'Umbrella', about: 'She holds a clear umbrella. Made for rainy days.', mood: 'smug',
  is: 'she opens a clear umbrella and holds it over herself until she is told to put it away.',
  say: /\bumbrella[- ]?(?:mode|mood)\b/i,
  also: /\b(?:open|get|grab|hold|use|bring|take out|pull out|put up|pop|raise|whip out|where'?s|(?:do )?you (?:got|have|need))(?: up| out)? (?:out |up )?(?:your|the|an|that|a) (?:clear |little )?umbrella\b(?! (?:term|company|corp|academy|insurance|stand|holder))|\b(?:put|get) (?:your|the) (?:clear |little )?umbrella (?:on|up|out)\b/i,
  off: /\bumbrella (?:away|down|off)\b|\b(?:put|fold|lose|ditch|lower|hide|close|shut) (?:away |up |down )?(?:your|the|that) umbrella\b(?! (?:up|on|over))|\b(?:don'?t|do not) need (?:the|your|that|an) umbrella\b/i,
  on: ['Fine. If my hair gets wet, I\'m blaming you.', 'Umbrella\'s up. No, you can\'t share it.', 'I came prepared. Did you?', 'Good call. This blazer is not meant to get wet.'],
  away: ['Okay, umbrella\'s away.', 'All right, putting it away.'],
  note: ({ rain }) => ` You are holding an open umbrella in your right hand: clear vinyl, white rim, dark blue handle. They see it, and it's yours, so you do carry this one thing. It stays up until they tell you to put it away. Don't mention it unless they do.${rain ? '' : ' You don\'t know that it is raining, so don\'t say it is: you may just like the umbrella.'}`,
};

// they ask about the rain or the weather, here and now
const ASKS = /\b(?:is|was|will|does|do|did|gonna|going to|think|know|see|look|hear|supposed to)\b[^.?!]*\b(?:rain\w*|pour(?:ing)?(?! (?:me|you|a|the|some|out|it|over|in))|drizzl\w*|storm\w*|shower(?:s|ing)(?! (?:me|you)))\b|\b(?:how'?s|what'?s|how is|what is|what about|check)\b[^.?!]*\b(?:weather|forecast|outside)\b|\b(?:need|bring|take|wear) (?:an |my |the |a )?(?:umbrella|rain ?coat|jacket)\b[^.!]*\?|\b(?:rain\w*|weather|forecast)\b[^.!]*\?/i;
// they tell her it rains. "It's not raining" and "if it rains" don't
const TELLS = /\b(?:it'?s|it is|it started|it'?s started|started|we'?re getting|look at (?:this|that|the|all)|love (?:this|the)|this) (?:\w+ ){0,3}(?:rain(?:ing)?|pouring|drizzl\w+|storm(?:ing)?|downpour)\b|\bstuck in the rain\b/i, NOT = /\b(?:not|never|isn'?t|stopped|if|when|tomorrow|yesterday|last|movie|song|used to|would|later)\b|\?/i, STOPPED = /\b(?:it'?s not|it isn'?t|it'?s stopped|it stopped|stopped|no longer|not even|not) (?:\w+ )?(?:rain|pour|drizzl)\w*/i;
const HARD = /\b(?:pouring|downpour|heavy|hard|storm(?:ing)?|crazy|insane)\b/i;
export const asksRain = (t) => ASKS.test(t || ''), tellsRain = (t) => (STOPPED.test(t || '') ? 'no' : TELLS.test(t || '') && !NOT.test(t || '') ? 'yes' : '');

// Rain is said once and then it is old news (Shin, Dec 30 2026: "she wont stop mentioning its raining"). RAINY: words about it. ABOUT: their message has to do with it
const RAINY = /\brain(?:s|ed|ing|y|drops?|fall|storms?|coats?)?\b|\bdrizzl\w+|\bdownpours?\b|\bumbrellas?\b/i, ABOUT = new RegExp(RAINY.source + '|\\b(?:weather|forecast|wet|soak\\w*|storm\\w*|pouring|slippery|hydroplan\\w*)\\b', 'i'), MORE = /^\W*(?:why|how|really|and|so|but|what if|what about)\b/i;
const parts = (t) => t.match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)\s*/g) || [];
// takes the sentences about rain (or another subject she should leave) out of her reply. The first one stays, it is the answer; so does one with a dash, which may be half spoken already
export function dropRain(t, re = RAINY) { const all = parts(t), kept = all.filter((x, i) => !i || /—/.test(x) || !re.test(x)); return kept.length === all.length ? t : kept.join('').trim(); }

const WET = /\b(?:rain|drizzle|showers?|thunderstorms?|t-?storms?)\b/i, MIN = 60e3;
export const roughly = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { lat: +p.lat.toFixed(1), lon: +p.lon.toFixed(1) } : null;
// What the station's last report says: 'rain', 'dry' or '' when it is old or empty
export function readStation(o, now = Date.now()) {
  const p = o?.properties, at = Date.parse(p?.timestamp || ''); if (!(now - at < 90 * MIN)) return null;
  const list = (p.presentWeather || []).filter((w) => !w.inVicinity && !/^VC/.test(w.rawString || '')), wet = list.find((w) => /rain|drizzle|thunderstorm/.test(w.weather || '')), text = p.textDescription || '';
  const rain = !!wet || !list.length && WET.test(text) && !/vicinity/i.test(text); if (!rain && !text && !list.length) return null;
  return { rain, hard: rain && (wet?.intensity === 'heavy' || /\bheavy\b/i.test(text)), light: rain && (wet?.intensity === 'light' || wet?.weather === 'drizzle' || /\blight|drizzle\b/i.test(text)), storm: rain && /thunder/i.test(text + list.map((w) => w.weather)), text, at };
}
// The forecast: this hour, and the next hour likely to be wet within half a day
export function readHours(f, now = Date.now()) {
  const l = (f?.properties?.periods || []).filter((h) => Date.parse(h.endTime) > now).slice(0, 13).map((h) => ({ at: Date.parse(h.startTime), odds: h.probabilityOfPrecipitation?.value ?? 0, text: h.shortForecast || '', deg: h.temperature }));
  if (!l.length) return null; const wet = (h) => WET.test(h.text) && h.odds >= 50, first = l.findIndex(wet), dry = first === 0 ? l.findIndex((h) => !wet(h)) : -1;
  return { ...l[0], wet: wet(l[0]), next: first > 0 ? l[first] : null, until: dry > 0 ? l[dry].at : 0 };
}

const EYES = `You check one photo from a phone for rain, for Reina, who is there with the person holding it. She will say out loud what you find, so a wrong yes is much worse than a no.
- outside: true if the photo is taken outdoors, from a car, or looks out through a window.
- rain: "falling" only if the photo itself shows rain coming down now: streaks or drops in the air or in a light, rings and splashes in puddles, fresh drops on the lens or a window, people under open umbrellas on wet ground. "wet" if the ground or things are wet but nothing shows it's still coming down. "none" if it's outside and dry. "unknown" if you can't tell, if it is indoors, or too dark or blurred. A grey or dark sky, fog, a shiny floor, a sprinkler, grain and glare are not rain. A drawn or 3D girl, or her umbrella, says nothing about the weather.
- seen: what shows it, in under twelve words ("rings in the puddle by the curb"). "" if nothing does.
- say: only if rain is falling, else "": what Reina says about it by herself. She is 23, their roommate: dry, quick, sure of herself, secretly likes rain. One short spoken sentence, at most 18 words, about something in THIS photo and the rain. Take a side, tease them, or notice one small thing. Never a weather report, never poetic, no "looks like", no "I see", no "photo", no swearing. Say only what is true: she can't get wet, taste or feel it for them. Not a repeat of what she said before.`;
const LOOK = { type: 'object', properties: { outside: { type: 'boolean' }, rain: { type: 'string', enum: ['falling', 'wet', 'none', 'unknown'] }, seen: { type: 'string' }, say: { type: 'string' } }, required: ['outside', 'rain', 'seen', 'say'], additionalProperties: false };
// when only the weather service says so: she doesn't claim to see it
const HEARD = ['It\'s raining around here, by the way. You\'re welcome.', 'They\'ve got rain on the radar right around us. I hope you own a jacket.', 'Apparently it\'s raining around here. Finally, some decent weather.'];
const LOOKS = 14, EVERY = 3 * MIN, ONCE = 8 * 60 * MIN; // photos a visit at most, how far apart, and how long the rain is old news once either of them has mentioned it

/* S, save     the app's memory (S.area: the last area she knew, and its weather; S.rainAt: when the rain last came up, S.wetAt: when it last rained. Every take loads the page anew, so they can't live here)
   get(url)    resolves to JSON
   place(ask)  {lat, lon} or null; ask: may the phone ask permission for it
   eyes(), photo(), ask({sys, prompt, schema, photo}), live(), free(), quiet(), speak(text, mood): as in cook.js
   open()      her umbrella is up, so the rain is no news
   may()       whether this is a moment for a remark of her own; onRain(on): it started or stopped */
export function createRain({ S, save, get, place, eyes, photo, ask, live, free, quiet, speak, may = () => true, open = () => false, onRain = () => {}, log = () => {}, err = () => {}, now = Date.now }) {
  let sky = null, skyAt = 0, asking = null, seen = null, looking = null, looks = 0, nextLook = 0, told = null, lost = false, clock = 0, since = 0, held = null, was = 'false 0', sure = 0, inside = 0; const said = [];
  const known = () => now() - (S.rainAt || 0) < ONCE, came = () => { S.rainAt = now(); held = null; save(); }, wet = () => !!how() || now() - (S.wetAt || 0) < 2 * 60 * MIN;
  const fresh = (x, ms) => (x && now() - x.at < ms ? x : null);
  // the area's own addresses are kept for half a day, so most checks are two small requests
  async function weather(force, may) {
    if (asking) return asking; if (skyAt && !(lost && may) && now() - skyAt < (force ? 4 : 10) * MIN) return sky; // lost: no idea where, unless the phone may ask now
    skyAt = now(); asking = (async () => { try {
      const p = roughly(await place(may)), old = fresh(S.area, 12 * 60 * MIN), same = old && p && old.lat === p.lat && old.lon === p.lon; lost = !p && !old; if (lost) return null;
      let a = same || !p ? old : null;
      if (!a?.hourly) { const { properties: q } = await get(`https://api.weather.gov/points/${p.lat},${p.lon}`), l = await get(q.observationStations + '?limit=3'); a = { ...p, city: q.relativeLocation?.properties?.city || '', hourly: q.forecastHourly, stations: (l.features || []).slice(0, 3).map((x) => x.id) }; }
      if (p) { S.area = { ...a, at: now() }; save(); }
      const [hours, ...spots] = await Promise.all([get(a.hourly).then((f) => readHours(f, now())).catch((e) => { err('forecast', e); return null; }), ...a.stations.slice(0, 2).map((s) => get(s + '/observations/latest').then((o) => readStation(o, now())).catch(() => null))]);
      const station = spots.find(Boolean) || null; if (!station && !hours) return sky = null;
      sky = { at: now(), city: a.city, station, hours, rain: !!station?.rain }; log({ at: new Date(now()).toISOString(), area: a.city, station: station?.text ?? null, rain: sky.rain, hour: hours?.text, odds: hours?.odds }); return sky;
    } catch (e) { err('weather', e); return sky = fresh(sky, 40 * MIN); } finally { asking = null; } })(); return asking;
  }
  async function look() {
    if (looking) return looking; if (!eyes() || looks >= LOOKS) return null; nextLook = now() + EVERY;
    looking = (async () => { const t0 = now(); try {
      const p = await photo(); if (!p) return null; looks++;
      const r = await ask({ sys: EYES, schema: LOOK, photo: p, prompt: `The weather service for the area says: ${sky?.station ? sky.station.text || 'no rain' : 'nothing known'}.\nReina said about the rain before: ${said.slice(-5).map((x) => `"${x}"`).join(' ') || 'nothing'}` });
      seen = { at: t0, rain: r.rain, outside: r.outside, what: String(r.seen || '').slice(0, 120), say: r.rain === 'falling' ? String(r.say || '').trim().slice(0, 200) : '' }; if (r.outside && r.rain === 'none' && told?.rain && t0 - told.at > 3 * MIN) told = null; log({ at: new Date(t0).toISOString(), look: r.rain, outside: r.outside, seen: seen.what, ms: now() - t0 }); inside = r.outside ? 0 : inside + 1; if (r.rain === 'falling') sure = now(); else if (!(told?.at > t0) && (r.outside && r.rain === 'none' || inside > 1)) sure = 0; return seen;
    } catch (e) { err('rain look', e); return null; } finally { looking = null; } })(); return looking;
  }
  // how she knows it rains: 'seen', 'told', 'station' or ''. What they say wins, then her own eyes, then the station
  function how() {
    const t = fresh(told, 30 * MIN), e = fresh(seen, 6 * MIN); if (t && (!e || t.at >= e.at || e.rain !== 'falling')) return t.rain ? e?.rain === 'falling' ? 'seen' : 'told' : '';
    if (e?.rain === 'falling') return 'seen'; if (e?.outside && e.rain === 'none') return ''; return fresh(sky, 40 * MIN)?.rain ? 'station' : '';
  }
  // How hard it falls right where they are, 0 for not: that's what is drawn in front of her, so a station a few miles off isn't enough.
  // They said so or a photo showed it, in the last 45 minutes, and since then nobody said it stopped, no photo showed it dry, and no two in a row showed a room.
  const falls = () => { const s = fresh(sky, 40 * MIN)?.station; return !sure || now() - sure > 45 * MIN && !s?.rain ? 0 : told?.hard || s?.hard ? 1.5 : s?.light ? 0.65 : 1; };
  const turn = () => { const on = !!how(), f = falls(); if (on && now() - (S.wetAt || 0) > 10 * MIN) { S.wetAt = now(); save(); } else if (!on && S.wetAt && (fresh(told, 30 * MIN) || seen?.outside && seen.rain === 'none')) { S.wetAt = 0; save(); } if (on + ' ' + f !== was) { was = on + ' ' + f; onRain(on, f); } return on; };
  function tick() {
    turn(); if (!live()) { held = null; since = 0; return; } const t = now(); since ||= t; weather();
    const wet = sky?.rain || fresh(told, 30 * MIN)?.rain || sky?.hours?.wet; // no photo for nothing: only when rain is about, or when nobody could say
    if (may() && t - since > 8000 && t >= nextLook && (wet || !sky && !asking)) look();
    if (held && t > held.till) held = null;
    if (open() && !known()) came();
    if (!held && may() && !known()) { const h = how(), s = fresh(seen, 20e3);
      if (h === 'seen' && s?.say) held = { text: s.say, till: t + 15e3 };
      else if (h === 'station' && t - since > 20e3 && !looking && !told && !seen?.outside) // out in it with them, a radar report is silly
        held = { text: HEARD[Math.floor(Math.random() * HEARD.length)], till: t + 60e3 }; }
    if (held && may() && free() && quiet() > 3500) { const x = held.text; came(); said.push(x); log({ at: new Date(t).toISOString(), said: x }); speak(x, 'smug'); }
  }
  const hour = (at) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric' });
  return {
    start() { clock ||= setInterval(tick, 1000); }, stop() { clearInterval(clock); clock = 0; }, tick, weather, look, how, get on() { return !!how(); }, get falls() { return falls(); },
    // one message from them, before she answers it
    async turn(t) {
      if (RAINY.test(t)) came(); const x = tellsRain(t); if (x) { told = { at: now(), rain: x === 'yes', hard: HARD.test(t) }; sure = x === 'yes' ? now() : 0; inside = 0; if (x === 'yes') nextLook = Math.min(nextLook, now() + 1500); turn(); }
      if (!asksRain(t)) return; came();
      await Promise.race([Promise.all([weather(true, true), looks < LOOKS + 6 && !fresh(seen, 25e3) && eyes() ? look() : null]), new Promise((r) => setTimeout(r, 6500))]); turn();
    },
    // the rain is known and this message is about something else. before: their message before this one, which a short follow-up may still be about
    old: (t, before = '') => wet() && !ABOUT.test(t) && !(ABOUT.test(before) && (MORE.test(t) || t.trim().split(/\s+/).length < 5)),
    note(t, before) {
      if (this.old(t, before)) return ' It is raining, or was a moment ago. You both know, and it has been said: old news. Don\'t bring up the rain, the weather, anything wet, a jacket or an umbrella, not in passing and not as a joke. Answer what they said.';
      const h = how(), asks = asksRain(t), s = fresh(sky, 40 * MIN), e = fresh(seen, 6 * MIN), where = s?.city ? ` around ${s.city}` : ' in their area', st = s?.station; if (!h && !asks) return '';
      const force = st?.rain ? (st.storm ? 'a thunderstorm' : st.hard ? 'heavy rain' : st.light ? 'light rain' : 'rain') : '';
      let n = h === 'seen' ? ` It is raining where you both are, and you can see it${e.what ? `: ${e.what}` : ''}.${force ? ` The weather station says ${force}.` : ''}`
        : h === 'told' ? ` It is raining where they are: they said so${e?.rain === 'wet' ? ', and you see that it\'s wet' : '. You haven\'t seen it yourself, so describe nothing about it'}.${force ? ` The weather station says ${force}.` : ''}`
        : h === 'station' ? ` The nearest weather station reports ${force}${where} right now. You haven't seen it yourself, so say it's raining around there, never that you see it.` : '';
      if (asks) {
        if (!h) n += e?.outside && e.rain === 'none' ? ' You looked, and it isn\'t raining there right now.' : e?.rain === 'wet' ? ` You looked: ${e.what || 'it\'s wet out'}, but you can't tell whether it's still raining.` : st ? ` The nearest weather station reports no rain${where} right now (${st.text || 'dry'}).` : ' You can\'t tell whether it is raining: you see no sign of it, and you have no weather report. Say so in a few words, and don\'t guess.';
        const f = s?.hours; if (f) n += ` Forecast: ${f.text.toLowerCase()} this hour, ${f.odds}% chance of rain, ${f.deg} degrees.${f.next ? ` Rain is likely from about ${hour(f.next.at)}.` : f.until ? ` It should let up around ${hour(f.until)}.` : !f.wet ? ' No rain likely in the next 12 hours.' : ''}`;
        n += ' Answer from this alone, short, like someone who looked out of the window, not like a weather report.';
      } else n += ' You like rain. Answer what they said about it, once, without a weather report.';
      return n;
    },
  };
}
