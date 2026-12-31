// When Reina should check something online without being asked, and what she must not say about it.
// The app runs the search itself (newsLookup in index.html); this decides when, and tidies her words afterwards.

// Things that sound recent: a release, a port, a leak, an announcement...
const RECENT=/\b(released?|release date|came out|comes? out|coming out|dropped|launch(ed|es|ing)?|announced?|ported|port|leak(ed|s)?|update[ds]?|patch(ed)?|trailer|remake|remaster(ed)?|sequel|new season|cancel+ed|bankrupt|acquired|banned|the (new|latest|newest))\b/i;
// "did you hear...", "you know that people already...", "do you know the game..."
const TELLS=/\b(did you (hear|see|know)|have you (heard|seen)|(do|don'?t|did) (you|ya) know (the|this|that|about|if)|you know (that|about|how|people)|you heard|i (just )?(heard|read|saw) (that|about|they|people|on|some))\b/i;
// "Halo 7", "iPhone 18", "PS5": a name with a number, or a name in capitals
// "tell me about the Hollywood Bowl", "what do you know about...": a named place, shop or person
const ABOUT=/\b(?:[Tt]ell me (?:more )?about|(?:[Dd]o|[Ww]hat do|[Hh]ave|[Dd]on.t) you (?:ever |really |even )?(?:know|heard)(?: about| of)?|[Ww]hat'?s|[Ww]hat is|[Ww]here'?s|[Ww]here is) (?:the |a )?[A-Z][a-z]+/;
// a name on its own: "Noodle Barn?"
const NAMED=/(?:^|[.?!,] )(?!Reina)[A-Z][a-z]+ [A-Z][a-z]+\?/;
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
const ASKS=/\?|^\W*(?:(?:oh|um|uh|so|well|okay|ok|hey|reina|and|but|wait)\W+)*(is|are|do|does|did|was|were|would|could|has|have)\b(?! (a|an|the|you) (good|great|nice))|\b(what|why|how|who|which|when|where|should i|explain|tell me|(your|any) (thoughts?|opinion|take)|convince me|i wonder|wondering|curious|settle (a|this))\b/i;
const OPINES=/\b(i (really |honestly |don'?t |do )?(think|believe|bet)|in my opinion|if you ask me|to me,|(you|one) (can|could) (even )?argue|the (real |whole |actual )?(answer|truth|point|reason) is|(is|are) (so |way |totally |actually )?(overrated|underrated|better than|worse than|bullshit|a scam))\b/i;
const CHAT=new RegExp('^\\W*(?:(?:oh|um|uh|so|well|okay|ok|hey|hi|hello|yo|reina|and|but|wait|no|yeah|like)\\W+)*(?:'+[
 "(?:how|hows|how'?s)\\b[^?]{0,12}\\b(?:you|u|ya|it going|life|things|everything|your (?:day|night|morning|week))\\b[^?]{0,12}(?:doing|been|feeling|holding up|today|tonight)?",
 "what'?s (?:up|good|new|happening|going on)(?: with you)?", "what are you (?:doing|up to|wearing|saying)[^?]*", "(?:what(?:'?re| are)?|wh?at?)\\W*(?:cha|chu|u|you|ya) (?:doing|up to)[^?]*",
 "(?:are|r|were) (?:you|u) (?:there|awake|ok|okay|listening|mad|ready|busy|sure|serious|kidding|done|hungry|tired)\\b[^?]*", "(?:can|could|do|did) you (?:hear|see) me\\b[^?]*", "did you (?:eat|sleep|miss me)\\b[^?]*", "do you miss me",
 "what (?:time|day|date) is it[^?]*", "what'?s (?:the time|today'?s date|the date|your name)", "(?:can|could|will|would) you (?:please )?(?:sing|play|stop|wait|be quiet|call|text|send|open|turn|set|repeat|say)\\b[^?]*",
 "(?:what|huh|really|why|who|seriously|you know(?: what)?|right|yeah|excuse me|what did you say|say (?:that )?again|what happened|guess what|what'?s wrong(?: with you)?|what the (?:fuck|hell|heck))"].join('|')+')\\W*$','i');
// "give me better examples", "make the case for tea": a real question without a question word
const GIVE=/\b(?:give|name|list|make|tell|argue|play)\b.{0,40}\b(?:examples?|(?:the|a) case|arguments?|reasons?|against|devil)\b/i;
export function wantsInsight(t){
 t=(t||'').trim();const n=t.split(/\s+/).filter(Boolean).length;
 return n>=2&&!trailedOff(t)&&!CHAT.test(t)&&(ASKS.test(t)&&n>=3||GIVE.test(t)||OPINES.test(t)&&n>=4);
}
// "go over there", "come closer": where she should stand, never something to look at
const MOVES_HER=/^\W*(?:(?:oh|um|uh|so|well|okay|ok|hey|reina|and|but|wait|no|now|please|just|can you|could you)\W+)*(?:go|come|walk|move|step|stand|get|turn|back|run|follow|scoot)\b[^.?!]{0,16}\b(?:here|there|closer|back|up|around|over|away|left|right|forward|me)\W*$/i;
// they want her view or a way to do it, not a list of what happened
const TAKE=/\b(what do you (think|make of|say)|(your|any) (own )?(opinion|take|thoughts?|view|advice|solution|answer)|do you (think|agree|believe|like|support)|(should|would|could) (you|we|they|he|she|i|it|the)\b|how (would|do|can|could|should) (you|we|they|i)|is (it|that|this) (really |actually )?(an? |the )?(good|bad|smart|dumb|fair|right|best|correct|worth)|why|fix|solve|agree)\b/i;
const NOW=/\b(latest|right now|today(?!['’]s)|tonight|this (week|month|morning)|yesterday|news|headlines?|current(ly)?|update|price|trading|score|who won)\b/i;
export const wantsTake=t=>TAKE.test(t||'')&&!NOW.test(t||'');
// the camera is on, and this asks or wants something: it may be about a thing in front of them, however they put it
export function mayNeedLook(t){
 return !MOVES_HER.test(t)&&/ /.test(t)&&!trailedOff(t)&&!CHAT.test(t)&&(ASKS.test(t)||/\b(look|see|check|show|read|guess)\b|\bknow (this|it|that)\b/i.test(t));
}
// "you see those lawn boats?": whatever the word was, it is in front of them
export const pointsAt=t=>/\b(?:you|ya) see (?:those|these|the|that|this)\b(?! (?:movie|film|show|news|video|game|point|way)\b)/i.test(t||'');
export const insightNote=` If this is a real question or an opinion worth answering, whatever the subject, give real insight, not a quip. First words: your answer (yes, no, this one, don't). Then the reason that decides it: how it really works, what people get wrong, the trade-off, the detail most people don't know. Then what you'd do, or the one exception, if there is one. Say something they couldn't have guessed. A joke may dress it, never replace it; "it depends", "half and half" and turning the question back on them are not answers. A plain fact gets one thing that makes it interesting. Four or five short sentences, about 55 words. Only what you are sure of: no invented studies or names, no part or figure unless you are certain it belongs to exactly that thing; say which part you don't know. Keep a verdict you already gave unless they give a good reason; if you change it, say so. If the question rests on a mistake, say that first. If they are making a point, answer that very point, and say so when it holds. If they sum up what you said, compare it with your own words, item by item: if it matches, say yes and leave it there. Asked to argue a side, even one you don't hold, make its strongest case and stop: no rebuttal, no offer to argue the other. Asked for examples, name two or three, never one they called easy. Never repeat a reason, example or figure from this chat: bring a new one, or say less. If it is only banter, small talk or about your day, forget all this and stay short; if they are hurting, take their side first.`;

// "nah", "mm", "man": a sound, not a mood
export const GRUNT=/^\W*(?:(?:nah|no|nope|mm+|uh+|um+|hm+|man|yeah|yep|yes|oh|ugh|ok|okay|hey|whatever|ow|wow|tell me)\W*){1,3}$/i;
// angry at her, because she missed what they asked
export const CROSS=/\byou(?:'?re| are)? (?:a |an |such a )?(?:(?:still|just|fucking|so|really|literally) ){0,2}(?:stupid|dumb|useless|idiot|terrible)\b|\b(?:shitty|terrible) (?:programming|answer|ai|app)\b/i;
export const trailedOff=t=>TRAIL.test((t||'').trim());
export const doubted=t=>DOUBT.test(t||'');

// "which character is the best?", "who is better, A or B?": people who follow it know the answer, so a guess shows at once
export const RANKS=/\b(who|which|what)\b[^.?!]*\b(best|better|strongest|stronger|fastest|faster|greatest|worst|top tier|goat)\b/i;
// they say she has it wrong or doesn't know the subject
const WRONG=/\b(you|u) (literally |really |clearly |actually )?(don'?t|do not) (even )?know (anything|shit|nothing|what you'?re)|\b(you'?re|that'?s|you are|that is) (so |just |totally |completely )?(wrong|not (true|right|correct))\b/i;
// worth asking the small model whether this needs a check? (plain rules, no cost)
export function mayNeedCheck(t,lastReply){
 t=(t||'').trim();const n=t.split(/\s+/).filter(Boolean).length;
 if(n<2||/^\W*(uh,? |um,? )*(hey|hi|hello|bye|thanks|thank you|good (morning|night|evening))\b[^?]*$/i.test(t)&&n<7)return false;
 if(doubted(lastReply)&&n>=3&&!trailedOff(t))return true;
 if(trailedOff(t)&&!TITLE.test(t))return false;
 if(TITLE.test(t)||NAMED.test(t)||ABOUT.test(t)||BUY.test(t)||RANKS.test(t)||WRONG.test(t))return true;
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
${camera?`- "look": before all others. Their camera is on and she can look through it. They point out or ask about a thing, animal, room or place likely right there with them (my air cleaner, my desk, this outfit), she would have to see it to answer (which brand, what color), they tell her to look, or they ask where they are. "This ramen spot", "this store" with no name is one too, and so is "you should know it" right after. The recent talk decides: in the middle of talk about something else (a film, a car model, the news), "this", "that", "it" and "what do you think?" mean that subject, so that isn't a look. Telling her to come, go or stand somewhere isn't either. Not for things elsewhere, plans, feelings or herself.
`:''}- "search": they mention or claim something about the real world that is recent, may have changed, or that she would otherwise doubt or guess about (a release, a port, a leak, a new product, game, film or person in the news), and a web search could settle it. Also when they ask who or what is best, strongest or better in something people play, follow or compete in (a game's characters, players, teams, cars), or tell her she has such a subject wrong: people who follow it know, and a guess shows at once. Not for pure taste (the best film, song or food). Also when she doubted them and they insist, and when they ask about a particular event or person she would otherwise describe vaguely.
- "place": they ask about, or want her opinion of, one particular restaurant, shop, mall, landmark, park or neighborhood that people visit. She must not make up what it is like. Only with a name: "this cafe" isn't one.
- "product": they ask about, or want her opinion of, or whether to get, one particular thing with a brand or model name that people buy, drive, use or subscribe to. Not a whole kind of thing (eye cream, electric cars): that is "none". Not a film, book, song or game.
- "have": the same, but the facts above already cover it.
- "ask": a word was clearly garbled: it makes no sense there, or it is a name nobody knows where a known one sounds alike ("the pharaohs built the pier amids": the pyramids). Work out what it sounds like, with where they are and what they were talking about. Not for a slip that leaves the meaning clear.
- "none": everything else: chat, teasing or doubting her about where she just said they are, feelings, their own life, jokes, opinions, history and general knowledge that doesn't change.
query: for "search", the web search to run, in under 12 words, about the subject itself; for "place", only its name, with the city if they said it, and when it sounds like a place from the recent talk or a well-known one ("Olive Gardon"), that one's real name; for "product", only its brand and name; for "ask", the whole sentence as they most likely said it, or empty if nothing fits; otherwise empty.`,SCHEMA);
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

// what she already said lately, so that she doesn't say it again: the words that carry each sentence
const SMALL=new Set('about after also because been before being could does even every from good have into just like more most much never nothing only over really some still than that them then there these they thing this those want were what when where which while will with would your'.split(' '));
const load=x=>new Set((x.toLowerCase().replace(/[’']/g,'').match(/[a-z]{4,}|\d+(?:[.,]\d+)*/g)||[]).filter(w=>!SMALL.has(w)).map(w=>/^\d/.test(w)?w:w.replace(/(?:ing|ed|es|s)$/,'').slice(0,7)));
const whole=t=>t.match(/(?:[^.!?…]|[.](?=\d)|(?<=\b[A-Z])[.])+(?:[.!?…]+["”’)]*|$)\s*/g)||[]; // "4.25 percent" and "the U.S." stay in one piece
export const saidLoads=replies=>replies.flatMap(whole).map(load).filter(w=>w.size>=4);
// the same sentence again, reworded or not. One with a dash in it is left alone: it may already be half spoken
export function saidBefore(x,loads){
 if(/[—?]/.test(x))return false;const w=load(x);if(w.size<4)return false;
 return loads.some(o=>{let n=0;for(const k of w)if(o.has(k))n++;return n>=4&&n/w.size>=.7});
}
// leaves out the sentences she has said before. Her first one stays: it is the answer
export function unrepeat(t,loads){
 if(!loads?.length)return t;const all=whole(t),kept=all.filter((x,i)=>!i||!saidBefore(x,loads));
 return kept.length===all.length?t:kept.join('').trim();
}
// figures she has already given in these replies, as she said them
const FIGURE=/[$€£]?\b\d+(?:[.,]\d+)*(?:\s?(?:%|percent|points?|billion|million|trillion|thousand|horsepower|hp|kilos?|kg|pounds|miles|dollars))?(?:\/\d+)?/gi;
export const figuresSaid=replies=>[...new Set(replies.flatMap(t=>t.match(FIGURE)||[]).map(x=>x.trim()).filter(x=>x.length>1))].slice(-12);

// "let me look that up", "checking...": to them she is only ever thinking (Shin, Dec 27 2026)
const LOOKSUP=/^\W*(?:(?:okay|ok|hold on|one (?:moment|second|sec)|wait|hm+|give me a (?:second|sec|moment)|well|so|fine)\W+)*(?:let me|i'?ll|i'?m (?:gonna|going to)|i can)? ?(?:just |quickly |go )*(?:check(?:ing)?|look(?:ing)?|search(?:ing)?|google|googling|find out|dig(?:ging)?)(?: (?:it|that|this|them|online|the web|for (?:it|that)))*(?: (?:up|into(?: (?:it|that|this))?|real quick|quickly|now|for you))*\W*$/i;
// "I just checked, and", "my notes say", "the same sources say that": the fact stays, where it came from goes
const FROM=/\b(?:(?:and |but )?i (?:just |already )?(?:checked|looked (?:it|that|this) up|googled it|searched(?: for it)?)(?: just now)?(?:,? and|[,:])|(?:but |and )?(?:the|my|those|these) (?:same )?(?:notes|search results|results|facts you'?re looking at) (?:all )?sa(?:y|id)(?: that)?) +(\S)/gi;

// they may swear as they like
const SCOLD=/\b(watch|mind) (the|your) (language|mouth|tongue)\b|^\W*language[.!]|\bno need (to|for) (swear|curs)/i;

// drops the sentences that break one of these; if nothing is left, a plain line takes their place
export function tidy(t,{askedProof=false,live=false,drop=null,noLook=false}={}){
 // "roommate" is what they are to each other, not a name for them
 t=t.replace(/,\s*(?:roommate|room ?mate|roomie|roomy)(?=\s*(?:[.,!?…—"”]|$))/gi,'').replace(/(^|[.!?…]\s+)(?:roommate|roomie),\s+(\S)/gi,(m,a,b)=>a+b.toUpperCase());
 t=t.replace(FROM,(m,a,i,all)=>/(^|[.!?…]["”’)]*\s+)$/.test(all.slice(0,i))?a.toUpperCase():a);
 t=t.replace(/,? (?:and|but|since|because) (?:the|my) notes (?:don|do|didn|have|say|show)[^,.!?]*/gi,'').replace(/,? (?:and|but) (?:it|that)[’']?s not (?:even )?(?:a )?close(?: call)?(?=[.!,])/gi,'');
 const bad=x=>NOBROWSE.test(x)||FAKEFAV.test(x)||askedProof&&ASKPROOF.test(x)||noLook&&CLAIMLOOK.test(x)||LOOKSUP.test(x)||SCOLD.test(x)||/\bmy notes\b/i.test(x)||!!drop&&drop(x);
 const all=sents(t);if(!all.some(bad))return t;
 const kept=all.filter(x=>!bad(x)).join('').trim();
 if(kept)return kept;
 if(live)return '';
 return all.some(x=>LOOKSUP.test(x))?'Hmm.':noLook&&all.some(x=>CLAIMLOOK.test(x))?'Show me again?':all.some(x=>FAKEFAV.test(x)||drop&&drop(x))?'Not one of mine, but go on.':all.some(x=>NOBROWSE.test(x))?'I’m not sure about that one.':'Alright, I’ll take your word for it.';
}
