// Dates, spelling and arithmetic, worked out in code: she is quick with words, not with numbers.
const DAY=864e5,DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MON=['january','february','march','april','may','june','july','august','september','october','november','december'];
const nth=(y,m,wd,n)=>{const d=new Date(y,m,1);d.setDate(1+(wd-d.getDay()+7)%7+(n-1)*7);return d};
const easter=y=>{const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,g=Math.floor((8*b+13)/25),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;return new Date(y,Math.floor(n/31)-1,n%31+1)};
const HOL=[[/new year'?s eve/i,'New Year\'s Eve',y=>new Date(y,11,31)],[/new year(?!'?s eve)/i,'New Year\'s Day',y=>new Date(y,0,1)],[/valentine/i,'Valentine\'s Day',y=>new Date(y,1,14)],[/st\.? patrick|saint patrick/i,'St. Patrick\'s Day',y=>new Date(y,2,17)],[/easter/i,'Easter',easter],[/mother'?s day/i,'Mother\'s Day',y=>nth(y,4,0,2)],[/father'?s day/i,'Father\'s Day',y=>nth(y,5,0,3)],[/(fourth|4th) of july|independence day/i,'the Fourth of July',y=>new Date(y,6,4)],[/labor day/i,'Labor Day',y=>nth(y,8,1,1)],[/halloween/i,'Halloween',y=>new Date(y,9,31)],[/thanksgiving/i,'Thanksgiving',y=>nth(y,10,4,4)],[/christmas eve/i,'Christmas Eve',y=>new Date(y,11,24)],[/christmas(?! eve)|xmas/i,'Christmas Day',y=>new Date(y,11,25)]];
const ASK=/\b(how (many|long|far)\b[^.?!]*\b(days?|weeks?|months?|till|until|til|to|away|before)|days? (left|until|till|til)|(what|which) (day|date)|day of the week|when('?s| is))\b/i;
let lastDay=null;
export function dateNote(t,now){
 const h=t.match(/\bhow (?:many (?:hours|minutes)|long|much time)\b[^.?!]*\b(?:till|until|til|to|before)\s+(noon|midnight|(\d{1,2})(?::(\d\d))?\s*([ap])\.?m)\b/i);
 if(h){const w=h[1].toLowerCase(),H=w==='noon'?12:w==='midnight'?24:+h[2]%12+(h[4].toLowerCase()==='p'?12:0),d=new Date(now.getFullYear(),now.getMonth(),now.getDate(),H,+h[3]||0);if(d<=now)d.setDate(d.getDate()+1);const n=Math.round((d-now)/6e4),a=Math.floor(n/60),b=n%60;
  return` Already worked out, so count nothing yourself: the next ${h[1]} is ${w==='midnight'?'tonight':d.getDate()===now.getDate()?'today':'tomorrow'}, in ${a} hour${a===1?'':'s'}${b?` and ${b} minute${b===1?'':'s'}`:''}.`}
 if(!ASK.test(t))return'';
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),next=f=>{const d=f(today.getFullYear());return d<today?f(today.getFullYear()+1):d};
 const out=[],add=(name,d)=>{const n=Math.round((d-today)/DAY);lastDay=[name,d];out.push(`${name} is ${DAYS[d.getDay()]}, ${MON[d.getMonth()][0].toUpperCase()+MON[d.getMonth()].slice(1)} ${d.getDate()}, ${n?`${n} day${n===1?'':'s'} from today`:'today'}`)};
 for(const[re,name,f]of HOL)if(re.test(t))add(name,next(f));
 if(/\btomorrow\b/i.test(t)){const d=new Date(today);d.setDate(d.getDate()+1);const h=HOL.find(([,,f])=>+f(d.getFullYear())===+d);add('Tomorrow'+(h?` (${h[1]})`:''),d)}
 const m=t.match(new RegExp('\\b('+MON.join('|')+')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b','i'));
 if(m&&+m[2]>0&&+m[2]<32)add(m[0],next(y=>new Date(y,MON.indexOf(m[1].toLowerCase()),+m[2])));
 if(!out.length&&lastDay&&/\b(that|it)\b/i.test(t))add(...lastDay);
 if(!out.length&&/\bwhen('?s| is| was| do i| am i)\b/i.test(t))return' If they told you a day or a time for it, say it just as they said it, and don\'t work out how long until then.';
 return out.length?` Exact dates, already worked out, so use these, count nothing yourself and don't list the days in between: today is ${DAYS[today.getDay()]}; ${out.join('; ')}.`:''}

// letters are read off the word itself: she says "two Ts" and then talks herself out of it
let lastSpell=null;const COUNTS=['no','one','two','three','four','five','six'];
export function spellNote(t){
 const m=t.match(/\bspell(?:ing of|ing for|ed)?\s+(?:the word\s+)?["'“‘]?([a-z][a-z'’-]*(?: [a-z][a-z'’-]*){0,3})["'”’]?\s*(?=[?.!,]|$)/i),w=m&&m[1].trim();
 if(w&&!/^(it|that|this|them|things?|words?|well|right|your|my|her|his|their|check(er)?|out|is|on|like)\b/i.test(w))lastSpell={w,n:0};
 else if(w){lastSpell=null;return''}
 else if(!lastSpell||++lastSpell.n>4||!/\b(spell\w*|letters?|double|how many|just (the )?one|(one|two|three) [a-z]'?s?)\b/i.test(t))return'';
 const x=lastSpell.w.toLowerCase(),c={};for(const l of x.replace(/[^a-z]/g,''))c[l]=(c[l]||0)+1;
 const many=Object.entries(c).filter(([,n])=>n>1).map(([l,n])=>`${COUNTS[n]||n} ${l.toUpperCase()}'s`);
 return ` The letters of "${lastSpell.w}", read off the word itself: ${x.split(/\s+/).map(p=>p.toUpperCase().split('').join('-')).join(', then ')}${many.length?` (${many.join(', ')}, every other letter once)`:' (no letter twice)'}. If that is how the word is spelled, go by this, and don't give in if they count wrong.`}

const NUM=/\d|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundred|thousand|grand|half|dozen)\b/i;
const SUM=/\b(split|percent|tips?|divided?|times|plus|minus|multipl\w+|add(ed)? up|per (person|month|week|year|hour)|each|average|total|how much (is|more|less|would|will|do|does|each)|how many|square root|what'?s|difference|left over|interest|convert|more bucks|dollars more)\b|%|\d\s*[x*+/]\s*\d/i;
// only plain arithmetic gets through, so nothing a model writes is ever run as code
export function calc(x){const k=String(x).replace(/,/g,'').match(/\d+\.?\d*|\.\d+|[-+*/()]/g)||[];if(k.join('')!==String(x).replace(/[,\s]/g,''))return NaN;let i=0;
 const atom=()=>{const a=k[i++];if(a==='('){const v=sum();if(k[i++]!==')')return NaN;return v}if(a==='-')return-atom();return a===undefined?NaN:+a};
 const prod=()=>{let v=atom();while(k[i]==='*'||k[i]==='/')v=k[i++]==='*'?v*atom():v/atom();return v};
 const sum=()=>{let v=prod();while(k[i]==='+'||k[i]==='-')v=k[i++]==='+'?v+prod():v-prod();return v};
 const v=sum();return i===k.length?v:NaN}
export async function sumNote(said,ask){
 const t=said[said.length-1]||'';if(!SUM.test(t)||!NUM.test(said.slice(-4).join(' '))||!NUM.test(t)&&!/\b(each|total|more|less|difference|people)\b/i.test(t))return'';
 const j=await ask(`The end of a conversation:\n${said.join('\n')}\n\nDoes answering their last message need arithmetic? If so, list every sum that is needed, using numbers from the conversation. what: what the result is, in a few words ("each person's share with tip"). expr: plain arithmetic with digits, + - * / and brackets only, for example 184.50*1.2/4. Never write the result yourself. If no arithmetic is needed, or a number is missing, sums is empty.`,
  {type:'object',properties:{sums:{type:'array',items:{type:'object',properties:{what:{type:'string'},expr:{type:'string'}},required:['what','expr'],additionalProperties:false}}},required:['sums'],additionalProperties:false});
 const r=(j.sums||[]).slice(0,5).map(s=>[s.what,calc(s.expr)]).filter(x=>isFinite(x[1])).map(([w,v])=>`${w}: ${Math.abs(v)>=1000?Math.round(v*100)/100:+v.toFixed(2)}`);
 return r.length?` The sums, already worked out exactly, so use these numbers and calculate nothing yourself: ${r.join('; ')}.`:''}
