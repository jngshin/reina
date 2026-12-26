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
// she asked for proof, or said she doesn't buy it
const DOUBT=/\b(proof|prove it|sources?|believe (a word|that|it|you)|don'?t (buy|trust|believe)|need to see (that|it|this)|need (the )?(evidence|receipts)|show me|i('ll| will) believe it when)\b/i;
// one of their own days, not the world's
const OWN=/^\W*(i|we|my|our)\b(?![^.?!]*\b(heard|read|saw)\b)/i;
const TRAIL=/(\.\.\.|…|\b(like|um+|uh+)[.,]?)\s*$/i;

// "is eye cream bullshit?", "does collagen actually work?": a yes or no about an idea. "Is this legit?" is about something in view, and a person is never judged this way
const JUDGED='(?:total |complete |just |all |kind of |actually |really |basically |even |a |an )*(?:bull ?shit|b\\.?s\\.?|scams?|legit|snake oil|gimmicks?|myths?|hoax|placebo|overrated|overhyped|pseudoscience|nonsense|worth (?:it|the money|the hype)|waste of (?:money|time)|marketing|hype|good for you|bad for you)';
const IDEA="(?!(?:this|that|it|these|those|he|she|they|you|i|we|there|my|your|his|her|our|their)\\b)[a-z][\\w'’ -]{1,60}?";
const VERDICT=new RegExp(`\\b(?:is|are) ${IDEA} ${JUDGED}(?![\\w])|\\b(?:do|does|did) ${IDEA} (?:(?:actually|really|even) )?(?:works?|do anything|help)\\b(?! (?:at|for|on|with|in|out|me|you)\\b)|\\b(?:do you think|you think|think) ${IDEA} (?:is|are) ${JUDGED}(?![\\w])|\\b(?:do you think|you think) ${IDEA} (?:(?:actually|really|even) )?works?\\b(?! (?:at|for|on|with|in)\\b)`,'i');
export const asksVerdict=t=>VERDICT.test(t||'');
export const verdictNote=` They want a verdict on an idea, with the reason. Open with the answer itself ("Yes.", "No.", "Mostly, yes."): never half and half, never "it depends". Then explain why with real insight: how it works or fails to, and the well-established fact that decides it. Then the one part that is true, or what to do instead. Three or four short sentences, about 50 words. A joke never takes the place of the reason, and don't end by asking them what they think. Use only things that are widely known, and make up no study, number or brand. If you already gave a verdict on it in this conversation, keep it and add a new reason.`;

export const trailedOff=t=>TRAIL.test((t||'').trim());
export const doubted=t=>DOUBT.test(t||'');

// worth asking the small model whether this needs a check? (plain rules, no cost)
export function mayNeedCheck(t,lastReply){
 t=(t||'').trim();const n=t.split(/\s+/).filter(Boolean).length;
 if(n<2||/^\W*(uh,? |um,? )*(hey|hi|hello|bye|thanks|thank you|good (morning|night|evening))\b[^?]*$/i.test(t)&&n<7)return false;
 if(doubted(lastReply)&&n>=3&&!trailedOff(t))return true;
 if(trailedOff(t)&&!TITLE.test(t))return false;
 if(TITLE.test(t)||ABOUT.test(t))return true;
 return n>=4&&(TELLS.test(t)||RECENT.test(t)&&!OWN.test(t));
}

const SCHEMA={type:'object',properties:{why:{type:'string'},need:{type:'string',enum:['search','place','have','ask','none']},query:{type:'string'}},required:['why','need','query'],additionalProperties:false};
// -> {need:'search'|'have'|'ask'|'none', query}
export async function needsCheck({text,talk,had,today,ask}){
 const j=await ask(`Today is ${today}. Reina, a companion character, is talking with someone. Her own knowledge is months out of date. Decide whether she must check something online before she answers their last message.
Recent talk:
${talk}
Their last message (speech recognition, words may be misheard): "${text}"
Facts she already looked up in this talk: ${had||'none'}
why: under 15 words.
need:
- "search": they mention or claim something about the real world that is recent, may have changed, or that she would otherwise doubt or guess about (a release, a port, a leak, a new product, game, film or person in the news), and a web search could settle it. Also when she doubted them and they insist, and when they ask about a particular event or person she would otherwise describe vaguely.
- "place": they ask about, or want her opinion of, one particular restaurant, shop, mall, landmark, park or neighborhood that people visit. She must not make up what it is like.
- "have": the same, but the facts above already cover it.
- "ask": a word was clearly garbled, so it is impossible to tell what they mean. If the main subject is still clear, don't use this.
- "none": everything else: chat, feelings, their own life, jokes, opinions, history and general knowledge that doesn't change.
query: for "search", the web search to run, in under 12 words, about the subject itself; for "place", only its name, with the city if they said it; otherwise empty.`,SCHEMA);
 const need=['search','place','have','ask'].includes(j?.need)?j.need:'none';
 return (need==='search'||need==='place')&&!j.query?{need:'none',query:''}:{need,query:String(j?.query||'').slice(0,120)};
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
