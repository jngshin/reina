// Following up: when they say they're about to do something that matters (an exam, a race, a party), the app keeps it on a
// short list with the time it should be over and what to ask. Reina is told what is on the list and when to ask; she never
// has to keep track of it herself. Each thing is asked about once, only after it's over, and dropped if they already told
// her, called it off or don't want to talk about it.
const MIN=60e3,HOUR=3600e3,DAY=24*HOUR;
const MAYBE=/\b(about to|going to|gonna|head(ed|ing)|off to|on my way|leaving|i have|i'?ve got|i got|got an?|taking|trying out|tomorrow|tonight|later|today|this (morning|afternoon|evening|weekend)|next week|(mon|tues|wednes|thurs|fri|satur|sun)day|in (an?|one|two|three|\d+|a few|half an?) (hours?|hrs?|min\w*|days?)|wish me luck|starts? (at|in)|appointment|interview|exam|midterm|finals?|test|quiz|race|run|game|match|party|wedding|date|audition|surgery|flight|presentation|recital|concert)\b/i;
// something bad is happening to them right now: how the exam went can wait
export const HEAVY=/\b(hospital|emergency|ambulance|\bER\b|at the vet|got hit|hit by|accident|crash(ed)?|passed away|died|funeral|cancer|dumped me|broke up|(she|he|they) left me|fired|laid off|panic(king)?|crying|can'?t stop crying|scared|terrified|hurt (myself|bad)|bleeding|don'?t (want to|wanna) talk about it|kill myself|awful day|worst day)\b/i;
const pad=n=>String(n).padStart(2,'0');
const stamp=t=>{const d=new Date(t);return`${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]} ${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const when=s=>{const m=String(s||'').match(/(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/);return m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).getTime():NaN};
const span=ms=>{const m=Math.max(1,Math.round(ms/MIN));return m<90?`${m} minute${m===1?'':'s'}`:m<36*60?`${Math.round(m/60)} hours`:`${Math.round(m/1440)} days`};
const str={type:'string'},obj=(properties,extra={})=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false,...extra});
const SHAPE=obj({
 add:{type:'array',items:obj({what:str,start:str,end:str,ask:str,gentle:{type:'boolean'}})},
 update:{type:'array',items:obj({id:{type:'integer'},state:{type:'string',enum:['open','asked','told','off']},start:str,end:str})}});

export function createFollowups({S,save,ask,plain,err=()=>{}}){
 let cued=null,last=null,line=Promise.resolve();
 const list=()=>S.plans=(S.plans||[]).filter(p=>p.state==='open'?Date.now()<p.end+4*DAY:Date.now()<(p.doneAt||0)+2*DAY);
 const open=()=>list().filter(p=>p.state==='open');
 const sitting=()=>{const u=S.msgs.filter(m=>m.role==='user'),i=u.findLastIndex(m=>m.gap);return u.slice(Math.max(0,i))}; // what they've said since they came back
 const isDue=p=>p.state==='open'&&Date.now()>=p.end&&!(p.at>(S.planArr||0)); // only once they've been away since they told her

 // called when they speak, with the hours since the last thing either of them said
 function arrive(gapH){last=null; // she did ask, last turn: only this turn's question can be taken back
  if(gapH>=1/6){S.planFresh=S.userCount||0;S.planArr=Date.now()}}

 // the part of the turn note about the list
 function note(){
  cued=last=null;const L=list();if(!L.length)return'';
  const now=Date.now(),fresh=S.planFresh!=null&&(S.userCount||0)-S.planFresh<=12,calm=!sitting().slice(-3).some(m=>HEAVY.test(m.content)),spaced=S.planAsked==null||(S.userCount||0)-S.planAsked>=4;
  const due=L.filter(isDue).sort((a,b)=>b.end-a.end);let o='';
  if(due.length&&fresh&&spaced&&calm){const p=cued=due[0];
   o+=` You've been wondering about something they told you earlier: ${p.what}. It should have ended about ${span(now-p.end)} ago. Ask them in this reply: ${p.ask} Make it one short, specific question in your own words, the way a roommate who remembered would, after a quick reaction to what they just said, and ask nothing else. It takes the place of "how was your day". Don't guess how it went, and don't announce that you remembered. If what they just said already tells you how it went, react to that instead of asking. If they say it didn't happen or they didn't go, don't ask how it went. If they're upset about something else or need something urgent, leave it for another time.${p.gentle?' Be gentle about it, with no jokes.':''}`}
  const rest=L.filter(p=>p.state==='open'&&p!==cued);
  if(rest.length)o+=' Things they told you about: '+rest.map(p=>`${p.what} (${now<p.start-5*MIN?`starts in about ${span(p.start-now)}`:now<p.end?'probably going on now':'probably over'})`).join('; ')+'. Don\'t bring these up yourself, and never ask how one went before it has happened. If they say one is done but not how it went, react and ask the specific thing you\'d want to know: '+rest.map(p=>`for ${p.what}: ${p.ask}`).join(' ')+(cued?' Only one of them per reply.':'');
  const asked=L.filter(p=>p.state==='asked');
  if(asked.length)o+=` You already asked about ${asked.map(p=>p.what).join(' and ')}: never ask again, just go along with whatever they say about it. If they say it hasn't happened yet, take that for what it is (plans move, or you asked too early) and say so in a few words, but don't give up the date or time your clock shows.`;
  return o}

 // they kept talking, so the reply that asked was never spoken: she still gets to ask
 function undo(){if(!last)return;last.void=true;const p=last.p;p.asks=Math.max(0,(p.asks||1)-1);if(p.state==='asked'){p.state='open';delete p.doneAt}S.planAsked=last.before;last=null}

 // after her reply, one small call keeps the list up to date
 function after(){
  const used=cued;cued=null;
  last=used?{p:used,before:S.planAsked,void:false}:null;const mine=last;
  if(used){used.asks=(used.asks||0)+1;S.planAsked=S.userCount||0;save()}
  const u=[...S.msgs].reverse().find(m=>m.role==='user');
  if(!u||!(open().length||list().some(p=>p.state==='asked')||MAYBE.test(u.content)))return line;
  const talk=S.msgs.slice(-6).map(m=>(m.role==='user'?'Them: ':'Reina: ')+plain(m.content)).join('\n'),now=Date.now();
  return line=line.then(()=>track(talk,now,used,mine)).catch(err)}

 async function track(talk,now,used,mine){
  const L=list();
  const j=await ask(`You keep a short list of things a person told their friend Reina they are about to do, so that Reina can ask how it went afterwards. The time now is ${stamp(now)}. The coming days: ${[1,2,3,4,5,6,7].map(n=>stamp(now+n*DAY).slice(0,14)).join(', ')}.

The list so far: ${L.length?L.map(p=>`\n${p.id}. ${p.what} (starts ${stamp(p.start)}, over by ${stamp(p.end)}; ${p.state==='asked'?'Reina has asked':p.state==='told'?'done, they already said how it went':p.state==='off'?'dropped':'not asked yet'})`).join(''):'empty'}

The latest talk:
${talk}

add: new things THEY said they are really going to do, are doing now or are just leaving for, that a friend would want to ask about afterwards: an exam, an interview, a race or a run for time, a game, a party, a date, a trip, a performance, a doctor's appointment, a hard talk. Not everyday things (food, chores, showers, sleep, an ordinary drive, an ordinary work day, games played with Reina), not wishes, maybes or things already finished, nothing of Reina's own, and nothing that is already on the list in other words, finished ones included, unless they make clear it hasn't happened yet after all. Usually this is empty.
 what: a few words, as a friend would say it, with their goal if they gave one ("their one mile run, going for a personal best").
 start and end: like 2026-05-01T14:30, your best guess of when it starts and when it will really be over. A mile run takes 15 minutes with the warm-up, an exam 2 hours, an evening party ends around midnight. If they gave no time, use a sensible one for that day. A weekday by its name ("Tuesday at three") means the next one that is still ahead, never today, unless they say it is today.
 ask: the one short question a friend would ask afterwards, about the thing that matters most, using only what THEY said and never one of Reina's jokes ("What time did you get?", "How did the chemistry exam go?").
 gentle: true if it may be painful or frightening (surgery, a funeral, test results, a breakup talk).
update: one entry for each thing on the list whose state changed or whose time moved, with the new start and end (empty if they stay the same). state: "told" if they have said how it went; "off" if it was called off, they skipped it, or they don't want to talk about it; "asked" if Reina has now asked how it went and they haven't said yet; "open" if it is still to be asked about, also when Reina asked too early and they say it hasn't happened yet (then give the new start and end). Leave out everything that didn't change.`,SHAPE);
  for(const x of j.update||[]){const p=S.plans.find(q=>q.id===x.id);if(!p)continue;
   const s=when(x.start),e=when(x.end);if(s)p.start=s;if(e&&e>p.start)p.end=e;
   if(p.state==='asked'&&x.state==='open'&&!(p.end>now)||x.state==='asked'&&mine&&mine.void)continue;
   if(x.state!==p.state){p.state=x.state;if(x.state!=='open')p.doneAt=Date.now();else{delete p.doneAt;p.asks=0}}}
  // she was told to ask and may have held back (they were upset, say): one more chance, then let it go
  if(used&&!mine.void&&used.state==='open'&&used.asks>=2){used.state='asked';used.doneAt=Date.now()}
  for(const x of (j.add||[]).slice(0,4)){const what=String(x.what||'').trim().slice(0,120),q=String(x.ask||'').trim().slice(0,140);if(!what||!q)continue;
   let s=when(x.start),e=when(x.end);if(!s)s=now;if(!e||e<=s)e=s+2*HOUR;if(e<=now||s>now+60*DAY)continue;
   S.planId=(S.planId||0)+1;S.plans.push({id:S.planId,what,start:s,end:e,ask:/\?$/.test(q)?q:q+'?',gentle:!!x.gentle,state:'open',at:now})}
  if(S.plans.length>14)S.plans=S.plans.slice(-14);
  save()}

 return{arrive,note,after,undo,list,open,get cued(){return cued}}}
