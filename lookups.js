// When Reina should check something online without being asked, and what she must not say about it.
// The app runs the search itself (newsLookup in index.html); this decides when, and tidies her words afterwards.

// Things that sound recent: a release, a port, a leak, an announcement...
const RECENT=/\b(released?|release date|came out|comes? out|coming out|dropped|launch(ed|es|ing)?|announced?|ported|port|leak(ed|s)?|update[ds]?|patch(ed)?|trailer|remake|remaster(ed)?|sequel|new season|cancel+ed|bankrupt|acquired|banned|the (new|latest|newest))\b/i;
// "did you hear...", "you know that people already...", "do you know the game..."
const TELLS=/\b(did you (hear|see|know)|have you (heard|seen)|(do|don'?t|did) (you|ya) know (the|this|that|about|if)|you know (that|about|how|people)|you heard|i (just )?(heard|read|saw) (that|about|they|people|on|some))\b/i;
// "Halo 7", "iPhone 18", "PS5": a name with a number, or a name in capitals
// "tell me about the Hollywood Bowl", "what do you know about...": a named place, shop or person
const ABOUT=/\b(?:[Tt]ell me (?:more )?about|(?:do|what do|have) you (?:ever )?(?:know|heard) (?:about|of)|[Ww]hat'?s|[Ww]hat is|[Ww]here'?s|[Ww]here is) (?:the |a )?[A-Z][a-z]+/;
const TITLE=/\b(?!(?:I|OK|TV|LA|US|USA|UK|AC|AM|PM|AI|DJ|ID|NYC|LOL|OMG|WTF)\b)[A-Z]{2,}[0-9]*\b|\b[A-Z][A-Za-z]+ (?:\d{1,4}|[IVX]{2,})\b|\b[a-z]Phone\b/;
// "should I buy a Tesla?", "is the Dyson any good?": something people buy, judged on today's reviews and prices
const BUY=/\b[Ss]hould (I|i|we) (buy|get|order|switch to|upgrade|try|subscribe)\b|\b(any good|worth (it|buying|getting|the (money|price|hype|upgrade)))\b|\b(is|are) (the |a |an |my |these |those )?[A-Z][\w'’&-]+[^.?!]*\b(good|legit|bullshit|overrated|better|scam)\b|\b(think|thoughts|opinion|feel) (of|about|on) (the |a |an |my )?[A-Z][\w'’&-]+/;
// she asked for proof, or said she doesn't buy it
const DOUBT=/\b(proof|prove it|sources?|believe (a word|that|it|you)|don'?t (buy|trust|believe)|need to see (that|it|this)|need (the )?(evidence|receipts)|show me|i('ll| will) believe it when)\b/i;
// one of their own days, not the world's
const OWN=/^\W*(i|we|my|our)\b(?![^.?!]*\b(heard|read|saw)\b)/i;
const TRAIL=/(\.\.\.|…|\b(like|um+|uh+)[.,]?)\s*$/i;

// A real question gets a real answer, whatever it is about and however it is put. So this lists what does NOT count: hellos, checks that she
// is there, her day, the clock, asking her to do something, a "what?". Everything else that asks, or puts an opinion to her, does.
const ASKS=/\?|^\W*(?:(?:oh|um|uh|so|well|okay|ok|hey|reina|and|but|wait)\W+)*(is|are|do|does|did|was|were|would|could|has|have)\b(?! (a|an|the|you) (good|great|nice))|(?:^|[.!,;]\s+)(?:(?:oh|um|uh|so|well|okay|ok|hey|reina|and|but|no|wait|like|actually|yeah)\W+)*(?:what|why|how|who|which|when|where|should i)\b|\b(i don'?t (understand|get|know) (why|how|what)|explain|tell me|(your|any) (thoughts?|opinion|take)|convince me|i wonder|wondering|curious|settle (a|this))\b/i;
const OPINES=/\b(i (really |honestly |don'?t |do )?(think|believe|bet)|in my opinion|if you ask me|(is|are) (so |way |totally |actually )?(overrated|underrated|better than|worse than|bullshit|a scam))\b/i;
const CHAT=new RegExp('^\\W*(?:(?:oh|um|uh|so|well|okay|ok|hey|hi|hello|yo|reina|and|but|wait|no|yeah|like)\\W+)*(?:'+[
 "(?:how|hows|how'?s)\\b[^?]{0,12}\\b(?:you|u|ya|it going|life|things|everything|your (?:day|night|morning|week))\\b[^?]{0,12}(?:doing|been|feeling|holding up|today|tonight)?",
 "what'?s (?:up|good|new|happening|going on)(?: with you)?", "what are you (?:doing|up to|wearing|saying)[^?]*", "(?:what(?:'?re| are)?|wh?at?)\\W*(?:cha|chu|u|you|ya) (?:doing|up to)[^?]*",
 "(?:are|r|were) (?:you|u) (?:there|awake|ok|okay|listening|mad|ready|busy|sure|serious|kidding|done|hungry|tired)\\b[^?]*", "(?:can|could|do|did) you (?:hear|see) me\\b[^?]*", "did you (?:eat|sleep|miss me)\\b[^?]*", "do you miss me",
 "what (?:time|day|date) is it[^?]*", "what'?s (?:the time|today'?s date|the date|your name)", "(?:can|could|will|would) you (?:please )?(?:sing|play|stop|wait|be quiet|call|text|send|open|turn|set|repeat|say)\\b[^?]*",
 "(?:what|huh|really|why|who|seriously|you know(?: what)?|right|yeah|excuse me|what did you say|say (?:that )?again|what happened|guess what|what'?s wrong(?: with you)?|what the (?:fuck|hell|heck))"].join('|')+')\\W*$','i');
export function wantsInsight(t){
 t=(t||'').trim();const n=t.split(/\s+/).filter(Boolean).length;
 return n>=2&&!trailedOff(t)&&!CHAT.test(t)&&(ASKS.test(t)&&n>=3||OPINES.test(t)&&n>=4);
}
// the camera is on, and this asks or wants something: it may be about a thing in front of them, however they put it
export function mayNeedLook(t){
 return / /.test(t)&&!trailedOff(t)&&!CHAT.test(t)&&(ASKS.test(t)||/\b(look|see|check|show|read|guess)\b/i.test(t));
}
export const insightNote=` If this is a real question or an opinion worth answering, whatever the subject, give real insight, not a quip. First words: your actual answer (yes, no, this one, don't). Then the reason that decides it: how it really works, what people get wrong about it, the trade-off, the cause, the detail most people don't know. Then what you'd do, or the one exception, if there is one. Say something they couldn't have guessed before asking. A joke or a mood may dress it but never replaces it; "it depends", "half and half" and turning the question back on them are not answers. A plain fact gets the fact plus the one thing that makes it interesting. Four or five short sentences, about 55 words, in your own voice. Only what you are sure of: no invented studies, numbers or names, and if you don't know, say which part you don't know. Stay with a verdict you already gave in this chat unless they give you a good reason, and add something new each time. If it is only banter, grumbling, thinking out loud, small talk or about your day, forget all this and stay short; if they are hurting, be on their side first.`;

export const trailedOff=t=>TRAIL.test((t||'').trim());
export const doubted=t=>DOUBT.test(t||'');

// worth asking the small model whether this needs a check? (plain rules, no cost)
export function mayNeedCheck(t,lastReply){
 t=(t||'').trim();const n=t.split(/\s+/).filter(Boolean).length;
 if(n<2||/^\W*(uh,? |um,? )*(hey|hi|hello|bye|thanks|thank you|good (morning|night|evening))\b[^?]*$/i.test(t)&&n<7)return false;
 if(doubted(lastReply)&&n>=3&&!trailedOff(t))return true;
 if(trailedOff(t)&&!TITLE.test(t))return false;
 if(TITLE.test(t)||ABOUT.test(t)||BUY.test(t))return true;
 return n>=4&&(TELLS.test(t)||RECENT.test(t)&&!OWN.test(t));
}

const SCHEMA={type:'object',properties:{why:{type:'string'},need:{type:'string',enum:['look','search','place','product','have','ask','none']},query:{type:'string'}},required:['why','need','query'],additionalProperties:false};
// camera: she can see through their camera, if she takes a look
// -> {need:'look'|'search'|'place'|'product'|'have'|'ask'|'none', query}
export async function needsCheck({text,talk,had,today,ask,camera}){
 const j=await ask(`Today is ${today}. Reina, a companion character, is talking with someone. Her own knowledge is months out of date. Decide whether she must check something online before she answers their last message.
Recent talk:
${talk}
Their last message (speech recognition, words may be misheard): "${text}"
Facts she already looked up in this talk: ${had||'none'}
why: under 15 words.
need:
${camera?`- "look": before all others. Their camera is on and she can look through it. They ask about a thing, animal, room or place likely right there with them (my air cleaner, my desk, this outfit), she would have to see it to answer (which brand, what color), or they tell her to look. Not for things elsewhere, plans, feelings or herself.
`:''}- "search": they mention or claim something about the real world that is recent, may have changed, or that she would otherwise doubt or guess about (a release, a port, a leak, a new product, game, film or person in the news), and a web search could settle it. Also when she doubted them and they insist, and when they ask about a particular event or person she would otherwise describe vaguely.
- "place": they ask about, or want her opinion of, one particular restaurant, shop, mall, landmark, park or neighborhood that people visit. She must not make up what it is like.
- "product": they ask about, or want her opinion of, or whether to get, one particular thing with a brand or model name that people buy, drive, use or subscribe to. Not a whole kind of thing (eye cream, electric cars): that is "none". Not a film, book, song or game.
- "have": the same, but the facts above already cover it.
- "ask": a word was clearly garbled, so it is impossible to tell what they mean. If the main subject is still clear, don't use this.
- "none": everything else: chat, feelings, their own life, jokes, opinions, history and general knowledge that doesn't change.
query: for "search", the web search to run, in under 12 words, about the subject itself; for "place", only its name, with the city if they said it; for "product", only its brand and name; otherwise empty.`,SCHEMA);
 const need=j?.need==='look'?(camera?'look':'none'):['search','place','product','have','ask'].includes(j?.need)?j.need:'none';
 return (need==='search'||need==='place'||need==='product')&&!j.query?{need:'none',query:''}:{need,query:String(j?.query||'').slice(0,120)};
}

/* ---------- her words ---------- */
const sents=t=>(t.match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)\s*/g)||[]);
// "I can't browse", "I only know what I already have": not true, the app looks things up for her
const NOBROWSE=/\b(i (can'?t|cannot|can not|don'?t|am not able to|'?m not able to|'?m unable to)|i'?m (not able|unable) to|no way to) (really |actually )?(browse|google|search (the|for|online|anything)|go online|look (it|that|this|things?|stuff|anything|something) up|look up(?! to\b)|check (online|the (web|internet|news)))\b|\bnot looking (it|that|this|anything) up\b|\bi (can )?only know what i\b|\b(no|don'?t have|without) (internet|web|online) access\b/i;
// a favorite nobody gave her: only the kinds she really has one of may be called that
const FAKEFAV=/\bmy (own |personal |absolute |all[- ]time |new |second |total )*favou?rite (video ?|board ?|mobile |online )?(games?|consoles?|sports?|teams?|apps?|cit(y|ies)|countr(y|ies)|schools?|jobs?|players?)\b/i;
// a demand for proof, not a mention of it ("the evidence says you're right" stays)
const ASKPROOF=/\b(show|give|send|bring|get|find) me\b[^.?!]*\b(proof|sources?|evidence|receipts|link|it|that)\b|\b(need|want|waiting for|like|you have|you'?ve got|you got) (to see )?(some |any |the |a |an |actual |real |hard )*(proof|sources?|evidence|receipts)\b(?! (that|for|of) (i|we)\b)|\bneed to see (that|it|this)\b|\b(where'?s|where is|what'?s|what is) (the|your) (proof|source|evidence)\b|^\W*(proof|sources?|evidence|receipts)\W*$|\bprove it\b/i;

// "I'm looking at the car", "let me take another look": only true when a photo was taken for this reply
const CLAIMLOOK=/\b(i'?m|i am) (still |just |already )?(looking|taking (a|another)( \w+)? look)\b(?! (for(?!ward)|forward|after|into|up|out)\b)|\blet me (take|have|get) (a|another)( \w+)? look\b|\blooking (again|now|at it now)\b/i;

// drops the sentences that break one of these; if nothing is left, a plain line takes their place
export function tidy(t,{askedProof=false,live=false,drop=null,noLook=false}={}){
 // "roommate" is what they are to each other, not a name for them
 t=t.replace(/,\s*(?:roommate|room ?mate|roomie|roomy)(?=\s*(?:[.,!?…—"”]|$))/gi,'').replace(/(^|[.!?…]\s+)(?:roommate|roomie),\s+(\S)/gi,(m,a,b)=>a+b.toUpperCase());
 const bad=x=>NOBROWSE.test(x)||FAKEFAV.test(x)||askedProof&&ASKPROOF.test(x)||noLook&&CLAIMLOOK.test(x)||!!drop&&drop(x);
 const all=sents(t);if(!all.some(bad))return t;
 const kept=all.filter(x=>!bad(x)).join('').trim();
 if(kept)return kept;
 if(live)return '';
 return noLook&&all.some(x=>CLAIMLOOK.test(x))?'Show me again?':all.some(x=>FAKEFAV.test(x)||drop&&drop(x))?'Not one of mine, but go on.':all.some(x=>NOBROWSE.test(x))?'I’m not sure about that one.':'Alright, I’ll take your word for it.';
}
