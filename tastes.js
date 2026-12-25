// Reina's own tastes, kept by the app. Left to herself she names whatever was just mentioned as her favorite,
// so when someone asks for a favorite or a ranking, her answer is picked by a call that never sees the chat,
// saved for good, and handed to her. She also can't call something her favorite just because they brought it up.

const ASKS=/\b(favou?rites?|faves?|rank(ing|ed)?|top (\d+|one|two|three|four|five|six|ten|pick)s?|your (go-?to|picks?|number one|best)|you (like|love|prefer|enjoy) (the )?(best|most|more)|(best|which|what)\b[^.?!]*\b(do|would|did) you (like|love|prefer|pick|choose|say)|in your opinion|the (best|greatest|worst) [^.?!]*\b(ever|of all time|you|out there)|what'?s the (best|greatest|worst)|the best\b[^.?!]*\bis\s*\?)/i;
const THEIRS=/\bmy (own |all[- ]time |absolute )?(favou?rite|fave|top|go-?to)\b/i;
const MORE=/^\W*(and|what about|how about|okay,? (and|what about))\b/i;
const FRESH_MS=3*60e3;

// worth asking the small model? (plain rules, no cost)
export function asksTaste(t,lastAt=0,now=Date.now()){
 t=t||'';if(THEIRS.test(t)&&!/\byours?\b/i.test(t))return false;
 return ASKS.test(t)||now-lastAt<FRESH_MS&&MORE.test(t)&&t.length<80;
}

const TOPIC={type:'object',properties:{asks:{type:'boolean'},topic:{type:'string'},count:{type:'integer'},saved:{type:'string'}},required:['asks','topic','count','saved'],additionalProperties:false};
const PICKS={type:'object',properties:{has:{type:'boolean'},ranked:{type:'array',items:{type:'object',properties:{name:{type:'string'},why:{type:'string'}},required:['name','why'],additionalProperties:false}}},required:['has','ranked'],additionalProperties:false};
const norm=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const has=(text,item)=>!!norm(item)&&(' '+norm(text)+' ').includes(' '+norm(item)+' ');

// Her written favorites stay on top. The rest is shuffled, so she isn't stuck with the most famous choice,
// and anything that came up in the chat goes to the end: it is never her number one because they mentioned it.
export function settle(ranked,recent,known,rnd=Math.random){
 const seen=new Set(),all=[];
 for(const x of ranked||[]){const name=String(x?.name||'').trim().slice(0,80),k=norm(name);if(k&&!seen.has(k)){seen.add(k);all.push({name,why:String(x.why||'').slice(0,120)})}}
 const hers=all.filter(x=>has(known,x.name)),rest=all.filter(x=>!has(known,x.name));
 for(let i=rest.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
 return [...hers,...rest.filter(x=>!has(recent,x.name)),...rest.filter(x=>has(recent,x.name))].slice(0,8);
}

// -> {topic,count,has,ranked} or null when they aren't asking for her taste. `store` is S.tastes and is added to.
export async function tasteFor({text,talk,recent,known,store,ask,look,onNew}){
 const topics=Object.keys(store);
 const q=await ask(`Someone is talking with Reina, a companion character.
Recent talk:
${talk}
Their last message (speech recognition): "${text}"
asks: true if they ask Reina for her favorite, pick or ranking of something, or for the best or worst of something that is a matter of taste (a film, a song, a food). False if they talk about their own taste, ask for a fact, want advice for their own situation, choose between options they name themselves, or want things ranked by something measurable.
topic: what kind of thing, in two to five words that make sense without the chat, such as "NewJeans songs" or "pizza toppings". Work out words like "their" or "those" from the talk. Never put one of the answers in it. For the worst of something, start it with "worst".
count: how many she should name (1 if they don't say).
saved: if one of these saved topics is the same thing, copy it exactly, otherwise empty: ${topics.join(' | ')||'(none)'}`,TOPIC);
 if(!q?.asks||!q.topic)return null;
 const topic=store[q.saved]?q.saved:q.topic.trim().slice(0,60),count=Math.max(1,Math.min(6,q.count||1));
 if(!store[topic]){
  // a subject she has never been asked about: find out what's out there and what people rate, then choose
  onNew?.();let found='';try{found=look?await look(topic):''}catch(e){}
  const p=await ask(`Reina is a companion character: 23, proud, sharp, well read, traditional taste, a historian at heart. What her profile says about her tastes:
${known}
Topic: ${topic}
${found?`What a web search just found people discussing for this topic:\n<<<${found.slice(0,2500)}>>>\n`:''}Decide her own taste in this, from her character alone.
has: false if someone like her plainly wouldn't have a favorite here (she doesn't play video games or follow sports teams), otherwise true.
ranked: if has, eight real, existing ones that fit the topic exactly and that she could honestly call a favorite (fewer if there aren't eight). If the profile names a favorite for this topic, it comes first. Not only the most famous ones.${found?' Take them from the search results where they fit.':''} Never make one up: if you don't know the topic well enough, has is false.
name: the name only. why: under 10 words on what she likes about it, with no invented facts.`,PICKS);
  if(!p)return null;
  const ranked=p.has?settle(p.ranked,recent,known):[];
  store[topic]={has:!!ranked.length,ranked,at:Date.now()};
 }
 return{topic,count,...store[topic]};
}

export function tasteLine(t){
 if(!t)return'';
 if(!t.has)return` They asked for your favorite or ranking of ${t.topic}. You don't have one: say so plainly, in your own way. Don't name something they mentioned as yours.`;
 return` They asked for your own taste in ${t.topic}. It was settled long before this chat: ${t.ranked.map((x,i)=>i+1+'. '+x.name+(i<3&&x.why?' ('+x.why+')':'')).join(', ')}. Name ${t.count===1?'the first':'the first '+t.count+', in this order'}, whatever was just mentioned. If you said something different earlier, own that in a few words. Don't apologize for having a favorite and don't mention a list.`;
}

// a few minutes later she still means it: no swapping because they pushed or named another one
export function holdLine(t){
 if(!t||!t.has)return'';
 return` A moment ago you gave your own taste in ${t.topic}: ${t.ranked.slice(0,3).map((x,i)=>i+1+'. '+x.name).join(', ')}. If it comes up, stick to it: when they disagree or name another, defend yours or say theirs is fine but not yours. Never switch.`;
}

/* ---------- her words ---------- */
const CLAIM=/\b(my|a) (own |personal |absolute |all[- ]time |new |total |secret )*(favou?rites?|fave|top pick|number one|go-?to)\b|\b(has(n'?t| not)|never) left my (head|mind)\b|\b(stuck in|living in) my head\b|\bi'?(ve| have) (always|long) (loved|adored)\b|\bi'?(m|ve been) (so |completely |totally )?obsessed\b|\b(can'?t stop|on repeat)\b/i;
const NOT=/\b(not|isn'?t|never|hardly|wasn'?t|aren'?t) (really |exactly |quite )?(my|a) \b/i;
const PLAIN=new Set('about actually again because been best came come could does doing done down even ever favorite favourite film food from game games gonna good great have here into just know least like listen love maybe mean more most movie much music name never okay only other play pretty rank really said same says show shows some song songs still team than that their them then there they thing things think this three time today very want watch well were what when where which while will with would yeah your'.split(' '));
const START=new Set('listening watching playing have reading eating does were they that heard finally tell guess'.split(' ')); // capitals that only open a sentence
const PRON=/\b(it|it'?s|that|that'?s|this|one|they|they'?re)\b/i;
const words=t=>norm(t).split(' ').filter(w=>w.length>3&&!PLAIN.has(w));
// she claims a thing as hers that they only just brought up, and nothing says it was hers before
export function borrowed(sentence,{said='',last='',known=''}={}){
 if(!CLAIM.test(sentence)||NOT.test(sentence))return false;
 const k=' '+norm(known)+' ',mine=w=>k.includes(' '+w+' ');
 // a name they just used that nothing says she liked before, even next to one she does like
 const named=t=>[...t.matchAll(/\b\p{Lu}[\p{L}\p{N}]{3,}/gu)].map(m=>norm(m[0])).filter(w=>!PLAIN.has(w)&&!mine(w));
 const fresh=named(said+' '+last).filter(w=>!START.has(w)),low=norm(sentence).split(' ');
 if(low.some(w=>fresh.includes(w)))return true;
 if(PRON.test(sentence)&&named(last).some(w=>!START.has(w)))return true;
 const hers=words(sentence);if(hers.some(mine))return false;
 if(hers.some(w=>words(said).includes(w)))return true;
 const l=words(last);return PRON.test(sentence)&&l.length>0&&!l.some(mine);
}
