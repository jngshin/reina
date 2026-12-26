// What kind of moment is this? Plain rules, no call and no wait. They only catch what is easy to hear (a rant put as a question, "oh yeah...",
// "finally!"), so that a rant isn't answered with an explanation. That is about one line in forty: everything subtler is hers to read: see "Reading the moment" in the persona
// and the private [read: ...] tag she writes before each reply. The notes are hints, never lines to say.

const HEAT=/\b(fuck\w*|shit\w*|bullshit|damn|goddamn|hell|wtf|jesus|christ|ugh+|argh+|for real|ridiculous|insane|stupid|dumb|annoy\w*|pissed|sick of|hate)\b|!{2,}|\?!|!\?/i;
const HERE=/\b(right now|today|tonight|this (morning|afternoon|evening|place|guy|line|traffic|week)|again|always|every time|on christmas|here)\b/i;
// a complaint in the shape of a question
const GRIPE=/\bwhy\b[^.?!]*\b(so|such|always|never|keeps?|every ?(one|body|thing|time)|no ?(one|body)|people|again|right now|today)\b|\bwhy (me|now|today)\b|\b(what|how|who) (the|in the) (fuck|hell|heck)\b[^.?!]*\b(going on|wrong with|happen(ed|ing|s)|was that|is this|is that|are (they|these|you) (doing|thinking)|does that|do that|puts?|parks?|possible|legal|so|this (hard|long|bad|slow|expensive))\b/i;
const PEOPLE=/\bwhat(?:'s| is) wrong with (people|everyone|everybody)\b/i;
const RHET=/\bare you (fucking |freaking )?(kidding|joking|serious|for real)\b(?! about)|\bwho (even )?does that\b|\byou('ve| have) got to be (kidding|joking)\b/i;
// they really want to know, however hot they sound
const ASKING=/\b(explain|tell me|should (i|we)|how (do|can|would) (i|you|we)|what (do|can|should) (i|we)|any idea|do you know|help me|fix|actually curious|seriously though|what do you think|your (take|opinion|thoughts?))\b/i;
const AT_HER=/\bwhy (are|do|did|can'?t|won'?t|aren'?t|don'?t) (you|u)\b|\byou(?:'re| are) (not (listening|making sense|helping)|glitching|wrong|useless|annoying)\b|\b(that'?s|that is) (wrong|not what i (said|asked|meant))\b|\bstop (doing|saying) that\b/i;
const CLICK=/^\W*(?:(?:oh+|ah+|wait|no way)\W+)+(?:(?:yeah|right|okay|ok|wait)\W+)*(?:yeah|right|of course|duh|that'?s (?:why|right|true)|i (?:forgot|get it|see|know why)|now i (?:get|see)|makes sense)\b/i;
const WIN=/\bfinally\b[^.?!]*\b(\w+ed|got|did|won|made|found|beat|works?|working|done|over|home|paid|in|out)\b|\b(i|we) (just |actually |fucking )*(passed|won|nailed|got (the (job|part|offer|apartment)|in|accepted|promoted|it (working|to work))|did it|made it|beat|aced|crushed)\b|\b(it|that) (finally |actually |fucking )*works\b/i;
const NOTWIN=/\b(never|didn'?t|don'?t|not|almost|nearly|can'?t|won'?t|if|when|hope|until)\b/i;
const ASIDE=/^\W*(?:(?:oh|well|okay|ok|yeah|haha\w*)\W+)*(?:interesting|huh|hm+|nice|very nice|cool|wow|whoa|damn|holy (?:shit|crap|fuck)|no way|that'?s (?:funny|crazy|wild|insane|cool|nice|hilarious|good|fair|true)|fair(?: enough)?|i see|makes sense|crazy|wild|lol|lmao|haha\w*|true|very (?:nice|good|funny))\W*(?:very (?:nice|good|funny)\W*)?$/i;
const COOL=/^\W*(?:(?:okay|ok|yeah|no|well|fine)\W+)*(?:whatever|i don'?t care|never ?mind|forget (?:it|about it)|so what|who cares|drop it|it'?s fine|i'?m fine|doesn'?t matter)\W*$/i;

const words=t=>(t||'').trim().split(/\s+/).filter(Boolean).length;

const NOTES={
 rant:' This may be letting off steam more than asking. If it is: one line, on their side or dry about it, with the obvious reason folded in if there is one. No explaining, no advice, no "calm down". If they really want to know, they will ask again.',
 rantBig:' There is some steam in this question. Give the actual reason in one or two lines, as a friend who finds it annoying too.',
 atHer:' They may be annoyed with you, or at something you did. If so, own it in a few words and do better: no excuses, no blaming the connection.',
 click:' Something may have just clicked for them. Pick it up from there in a few words, or add a twist to it. Do not explain back to them what they just worked out.',
 win:' This may be a small victory. Be glad fast, in a few words, about this exact thing. A question is fine if you really want to know.',
 aside:' That was only a reaction. A few words back are plenty, or one new thought about the same thing. Do not ask what they mean by it.',
 cool:' They are waving it off, and may still be annoyed or let down. Leave it there: no coaxing, no pep talk, a few words at most, or something else entirely.'};

// text: their message -> null, or {kind, max: most words she gets, note}
export function readMoment(text){
 const t=(text||'').trim(),n=words(t);if(!n||/(\.\.\.|…)\s*$/.test(t)&&!CLICK.test(t))return null;
 const mk=(kind,max,note)=>({kind,max,note:NOTES[note||kind]});
 if(COOL.test(t))return mk('cool',20);
 if(ASIDE.test(t))return mk('aside',25);
 if(!ASKING.test(t)){
  if(n<=16&&AT_HER.test(t)&&(HEAT.test(t)||/\bglitch|\bnot (listening|making sense|what i)|\bwrong\b/i.test(t)))return mk('atHer',25);
  if(n<=25&&(RHET.test(t)||PEOPLE.test(t)||GRIPE.test(t)&&HEAT.test(t)))return HERE.test(t)||!/\bwhy\b/i.test(t)?mk('rant',25):mk('rant',45,'rantBig');
 }
 if(n<=10&&!/\?/.test(t)&&CLICK.test(t))return mk('click',25);
 if(n<=20&&!/\?/.test(t)&&WIN.test(t)&&!NOTWIN.test(t))return mk('win',30);
 return null;
}

/* ---------- she never swears ---------- */
const up=(m,x)=>/^[A-Z]/.test(m)?x[0].toUpperCase()+x.slice(1):x;
const SWEARS=[
 [/\b(what|who|where|why|how|when) (?:in )?the (?:fuck|hell)\b/gi,'$1 on earth'],[/\b(?:holy|oh) (?:shit|fuck)\b/gi,'good lord'],[/\b(give|gave|giving) (?:a|two) (?:fucking |flying )?(?:shits?|fucks?|damn)\b/gi,(m,v)=>({give:'care',gave:'cared',giving:'caring'})[v.toLowerCase()]],
 [/\bfuck(ed|s|ing)? up\b/gi,'mess$1 up'],[/\bfuck (?:it|that|this)\b/gi,'forget it'],[/\bas (?:hell|fuck|shit)\b/gi,'as anything'],[/\b(?:hell|fuck) (yeah|yes|no)\b/gi,'$1'],[/\bpain in the ass\b/gi,'pain in the neck'],[/\bbad-?ass\b/gi,'formidable'],[/\b(?:(?:smart|dumb|jack)-?ass|asshole|bitch)\b/gi,'menace'],
 [/\bbullshit\b/gi,'nonsense'],[/\bshitty\b/gi,'awful'],[/\bshit\b/gi,'mess'],[/,? (?:goddamn|dammit|damn it)\b(?! \w)/gi,''],
 [/\b(a) (?:fucking|goddamn|damn) (?=[aeiou])/gi,'$1n '],[/\b(?:mother)?(?:fucking|goddamn|damn) (?=\w)/gi,''],[/(^|[.!?…]\s+)(?:damn|fuck)(?=\s*[,.!?…])/gi,'$1Ugh'],[/\b(?:goddamn|dammit|(?:mother)?fuck(?:er|ers|ing|ed)?)\b/gi,'']];
const ANY=/fuck|shit|damn|\bhell\b|bitch|\w*ass(hole)?\b/i;
export function unswear(t){
 if(!t||!ANY.test(t))return t;let o=t;
 for(const [re,to] of SWEARS)o=o.replace(re,(m,...a)=>up(m,typeof to==='function'?to(m,...a):to.replace(/\$1/g,typeof a[0]==='string'?a[0]:'')||' ').replace(/^ $/,''));
 return o===t?t:o.replace(/ {2,}/g,' ').replace(/ +([.,!?…])/g,'$1').trim().replace(/(^|[.!?…]\s+)([a-z])/g,(m,a,b,i)=>/\.\.\.\s*$|…\s*$/.test(a)?m:a+b.toUpperCase());
}
