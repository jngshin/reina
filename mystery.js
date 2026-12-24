// Murder mystery, played by voice.
//
// The rule everything here follows: Reina is never told who did it. A case is written up front, checked, and locked in
// the app. Each turn the app works out what the player is doing, looks up what that person or place may give away, and
// hands Reina only those lines to perform. The killer's name reaches her prompt only once the case is over.
//
// How a case stays fair. Every case is built on the same three questions:
//   mark    something the killer left behind that only fits some of the suspects
//   access  a key, a code or a skill the murder needed, which one suspect didn't have
//   alibi   the killer's story about where they were, which something in one of the rooms disproves
// Only one suspect fits all three. One innocent (the "herring") fits the first two and also lied about where they were,
// but the truth clears them. Before a case is used, a second call that isn't told the answer has to solve it.

export const SUSPECT_ROLES=['killer','herring','nomark','noaccess'];
const PLACE_KEYS=['scene','b','c','d'];
const FIND_KEYS=['mark','access','lie','suspicion','proof','motive'];
const FIND_AT={mark:'scene',access:'scene',lie:'b',suspicion:'c',proof:'d',motive:'d'};
const SAY_ORDER=['notice','alibi','victim','saw']; // the order a suspect opens up in
const MOODS=['neutral','smug','annoyed','flustered','happy','thinking'];
const MIN=60e3,HOUR=3600e3,DAY=24*HOUR;

/* ---------- what the player says ---------- */
const GAME='(?:murder[- ]mystery|murder mysteries|murder (?:game|case)|mystery game|detective game|who ?(?:dun+|done) ?its?|mystery to solve|case to solve|murder to solve)';
const NOT_PLAY=/\b(watch|watched|watching|read|reading|saw|seen|movies?|films?|books?|novels?|shows?|podcasts?|episodes?|series|netflix)\b/i;
const START=new RegExp('^\\W*(?:(?:hey|ok(?:ay)?|reina|um|uh|so)\\W+)*(?:a |the |another |new )*'+GAME+'(?: please| time| now| game)?\\W*$|\\b(?:play|start|begin|do|run|try|give me|let\'?s|want|wanna|another|new|solve|got|have|make|set up|up for|down for|ready for|in the mood for)\\b[^.?!]{0,40}'+GAME+'|'+GAME+'[^.?!]{0,30}\\b(?:play|start|begin|go|again)\\b|\\b(?:solve|start) (?:a |an |another |the )?(?:new )?murder\\b|\\b(?:solve|give me|got|start|another)\\b[^.?!]{0,15}\\bmystery\\b','i');
export const wantsMystery=t=>START.test(t)&&!NOT_PLAY.test(t);
const RESUME=/\b(back to|continue|resume|pick up|finish|return to|keep going with|carry on with|where were we)\b[^.?!]{0,30}\b(case|mystery|murder|investigation)\b|\b(the|our|that) (case|murder|mystery|investigation)\b/i;
const YES=/^\W*(?:(?:uh|um|oh|well|okay|ok)\W+)*(yes|yeah|yep|yup|sure|ok(ay)?|go|go ahead|let'?s (go|do it|start|begin|hear it)|ready|i'?m ready|do it|start|begin|hit me|absolutely|definitely|positive|certain|final|lock it in|i'?m sure|please|why not|fine)\b/i;
const NO=/^\W*(?:(?:uh|um|oh|well|okay|ok|actually)\W+)*(no|nah|nope|not (now|yet|really|today|tonight|sure)|wait|hold on|never ?mind|later|maybe later|i'?m good|pass)\b/i;
const HEAVY=/\b(died|dead|death|funeral|passed away|suicid\w*|kill (myself|me)|hurt(ing)?|hospital|cancer|sick|depress\w*|anxious|panic|cry(ing)?|broke up|break ?up|divorce|fired|laid off|lost my|scared|lonely|sad|tired|exhausted|stressed|awful|terrible|rough|murdered|shooting|attack)\b/i;

const norm=t=>' '+String(t||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ')+' ';
const wordsOf=t=>String(t||'').split(/\s+/).filter(Boolean).length;
const first=n=>n.split(' ')[0];
const pick=(a,rnd=Math.random)=>a[Math.floor(rnd()*a.length)];
function shuffle(a,rnd=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// how much of a fact made it into what she actually said (0 to 1), by its longer words and numbers
const LITTLE=new Set('about after again their there these those which while would could should where whose other every never always because before being this that with from have were been they them then than when what just only into over very some said says like tonight'.split(' '));
const stems=t=>new Set(norm(t).split(' ').filter(w=>(w.length>3&&!LITTLE.has(w))||/^\d+$/.test(w)).map(w=>w.slice(0,5)));
export function carried(fact,reply){const f=stems(fact),r=stems(reply);if(!f.size)return 1;let n=0;f.forEach(w=>{if(r.has(w))n++});return n/f.size}

/* ---------- ingredients the app picks, so cases don't drift toward the same story ---------- */
const SETTINGS=['a snowed-in mountain lodge, present day','a night train crossing Europe, 1930s','a vineyard during the harvest party, present day','a remote lighthouse supply station, 1920s','a film set on the last night of shooting, 1950s','a grand hotel in the off season, present day','a research station in Antarctica, present day','a travelling circus on its winter grounds, 1920s','a private island wedding weekend, present day','an auction house on the eve of a big sale, present day','a small-town radio station during a storm, 1960s','a houseboat community, present day','a chess tournament in an old spa town, 1970s','a cooking competition behind the scenes, present day','an opera house on opening night, 1890s','a ghost town turned tourist attraction, present day','a luxury airship, 1930s','a desert observatory during a meteor shower, present day','a perfume house in the south of France, 1950s','a video game studio on launch night, present day','a boarding house by the sea in winter, 1910s','a ski patrol cabin during a whiteout, present day','a river cruise in high summer, present day','a clockmaker\'s workshop and the shops around it, 1880s','a jazz club on a Sunday night, 1940s','a tea plantation guest house in monsoon season, 1930s','a car rally\'s overnight stop, 1960s','a cheese factory on inspection day, present day','a costume ball in a country house, 1920s','a deep-sea salvage ship, 1980s','a botanical illustrator\'s retreat, present day','a karaoke bar after closing, present day','a gold rush saloon and hotel, 1890s','a space museum on the night of a gala, present day','a puppet theater in an old town, 1950s','a fishing village on festival night, present day','a spa resort during a power failure, present day','a horse racing stable the night before a race, 1970s','an escape room business after hours, present day','a bookbinder\'s guild dinner, 1900s'];
const VICTIMS=['the owner of the place','a wealthy guest nobody quite trusted','a famous performer past their peak','a much-loved boss with a hidden side','a visiting critic','an inspector who had just arrived','an inventor about to announce something','the family lawyer','a collector of rare things','the person who held everyone\'s debts'];
const HOW=['struck from behind with a heavy object found in the room','pushed from a height','poisoned with something slipped into a drink','shut in a cold store and left there','hit with a tool that belongs somewhere else','given a deadly dose of their own medicine','caught by a piece of equipment that someone tampered with','struck down in the dark'];
const MARKS=['something wet, sticky or staining that got on the killer at the scene and won\'t wash off quickly (say what, and what color)','a height or reach the killer must have had, shown by where something was put or taken','the kind of shoe the killer wore, from a clear print','the hand the killer uses, shown by how something was tied, cut, poured or written','something torn, lost or broken off what the killer was wearing','a strong smell the killer carried in and left behind','a plant, powder or dust that clings to clothes','a small fresh cut or scratch the killer must have, shown by something broken at the scene'];
const ACCESSES=['a particular key','a door or alarm code','knowing a private habit of the victim that hardly anyone knew','knowing how to work one unusual machine or device on the premises','knowing about a hidden or forgotten way in','being able to read a language or a code that was used','knowing exactly where one dangerous item was kept','being able to handle an animal that would have raised the alarm'];
const LIES=['the place they say they were was closed, locked or out of use at that time','the weather or water where they say they were would have left traces they don\'t have','the thing they say they were doing was broken or impossible at that time','a dated or timed record made by a machine contradicts them','they describe something at that time and place that had already been moved, cancelled or changed','someone else\'s paperwork, delivery or booking shows the place was occupied without them'];
const MOTIVES=['money','an old betrayal','a secret about to come out','stolen credit for someone\'s work','an inheritance','revenge for someone they loved','fear of being exposed as a fraud','a debt that couldn\'t be paid'];
// names chosen to sound different from each other through speech recognition; every name in a case starts with a different letter
const NAMES='Ada Agnes Albert Amos Beatrix Boris Bruno Cecily Clement Cora Cyrus Dahlia Desmond Dora Duncan Edith Edgar Elias Esther Felix Fergus Flora Freya Gideon Greta Gloria Gustav Hazel Hector Hugo Harriet Ingrid Irving Isadora Ivy Jasper Joanna Judith Julian Kira Klaus Kenneth Leona Lionel Lucinda Luther Mabel Magnus Miriam Moses Nadia Nigel Nora Nathan Olga Oscar Octavia Otto Pearl Percy Phoebe Philip Quentin Sabine Silas Stella Sylvester Tabitha Thelma Theo Tobias Ursula Victor Viola Vera Walter Wendy Wilfred Winona Yusuf Yvette Zelda Zachary'.split(' ');
const SURNAMES='Ashdown Bellamy Birch Calloway Crane Darrow Delgado Drummond Eastman Falk Farrow Finch Garrick Goodwin Hale Hargrove Holloway Ibarra Jessop Kaminski Kessler Lachance Larkin Lund Marchetti Marsh Moreau Nakamura Novak Okafor Osborne Pemberton Pryce Quill Rosen Sandoval Sato Sorensen Thorne Tremblay Underwood Vasquez Volkov Whitlock Winter Yardley Zimmer'.split(' ');
export function drawNames(n,avoid,rnd=Math.random){
 const a=norm(avoid),out=[],used=new Set();
 for(const f of shuffle(NAMES,rnd)){if(out.length===n)break;if(used.has(f[0])||a.includes(' '+f.toLowerCase()+' '))continue;used.add(f[0]);out.push(f)}
 const s=shuffle(SURNAMES,rnd).filter(x=>!a.includes(' '+x.toLowerCase()+' ')&&!used.has(x[0]));
 return out.map((f,i)=>f+' '+s[i]);
}
// a random pick that avoids the last few used
function fresh(S,key,list){const g=S.mysterySeen||(S.mysterySeen={}),seen=g[key]||[];const left=list.filter(x=>!seen.includes(x));const x=pick(left.length?left:list);g[key]=[...seen,x].slice(-Math.max(1,Math.floor(list.length*0.6)));return x}

/* ---------- writing a case ---------- */
const str={type:'string'};
const obj=p=>({type:'object',properties:p,required:Object.keys(p),additionalProperties:false});
const lines=keys=>obj(Object.fromEntries(keys.map(k=>[k,str])));
function writerSchema(four){
 const base={who:str,voice:str,mood:{type:'string',enum:MOODS},notice:str,about:str,alibi:str,victim:str,saw:str,deflect:str};
 return obj({title:str,when:str,victim_who:str,markName:str,accessName:str,opening:str,places:lines(PLACE_KEYS),
  suspects:obj({killer:obj({...base,crack:str}),herring:obj({...base,crack:str,clear:str}),nomark:obj({...base,clear:str}),...(four?{noaccess:obj({...base,clear:str})}:{})}),
  finds:obj(Object.fromEntries(FIND_KEYS.map(k=>[k,obj({label:str,text:str})]))),solution:str});
}
export function writerPrompt(p){
 const N=p.names,four=!!N.noaccess;
 return `Write one murder mystery for a game that is played entirely by voice, with a friend narrating and acting out the suspects. The player only hears it, so every line must be short, concrete and easy to follow by ear. It must be fair: a careful listener can work out the killer from what they are told, with no guessing.

Ingredients (use these exactly):
- Setting: ${p.setting}
- Victim: ${N.victim}, ${p.victim}
- How it was done: ${p.how}
- Killer: ${N.killer}. Motive: ${p.motive}
- The herring, who looks guilty and is innocent: ${N.herring}
- Innocent who doesn't fit the mark: ${N.nomark}${four?`\n- Innocent who didn't have the access: ${N.noaccess}`:''}
- The mark (what the killer left behind, or what the scene shows about them): ${p.mark}
- The access (what the murder needed): ${p.access}
- How the killer's alibi falls apart: ${p.lie}

The logic, which must hold exactly:
1. MARK. The scene proves something physical about the killer. It fits ${N.killer} and ${N.herring}${four?` and ${N.noaccess}`:''}. It clearly does not fit ${N.nomark}.
2. ACCESS. The murder needed something. ${N.killer}, ${N.herring} and ${N.nomark} had it or could have had it. ${four?`${N.noaccess} clearly did not.`:''}
3. ALIBI. ${N.killer} lies about where they were, and a find in place b proves the story false. ${N.herring} also lies at first: a find in place c shows it. Their real whereabouts were innocent but embarrassing, and a find in place d confirms them for the whole time of the murder. ${N.nomark}${four?` and ${N.noaccess} tell`:' tells'} the truth, but nobody can confirm where they were.
So only ${N.killer} fits all three. Nobody else may fit all three, and nothing may contradict this.

What to write:
- title: two to five words, no names.
- when: the time of the murder as a short spoken phrase with clock times, a window of about fifteen minutes.
- victim_who: who the victim was, under eight words.
- markName, accessName: each a short phrase that finishes "the killer ..." (for example "was left-handed", "had a key to the cellar").
- opening: under 50 words. The setting, who died, where they were found, how, and when. No suspects.
- places: four places to search, each a short name with "the" (or a person's room). scene is where the body was found. b is where the killer says they were. c is where the herring says they were. d is where the herring really was.
- For each suspect:
  - who: their job or link to the victim, under eight words.
  - voice: how they talk, three or four words.
  - mood: the face that suits them most.
  - notice: one sentence, spoken by the narrator, on what you see when you meet them. It must make plain whether the mark fits them, as something seen and not explained. Do this for all of them, in the same matter-of-fact tone.
  - about: what they answer when asked about the very thing you noticed ("where did you get that?"), in their own words. An everyday explanation that nobody can check and that proves nothing either way. No times, and no hint of guilt.
  - alibi: what they say about where they were, in their own words, with a place and time.
  - victim: how they got on with the victim, in their own words. Every one of them has some reason to be glad.
  - saw: what they tell you about someone else, in their own words, naming the person.
    ${N.killer}: throws suspicion on ${N.herring}, without a checkable lie.
    ${N.herring}: ${four?`shows that ${N.noaccess} did not have the access.`:`reports a quarrel between ${N.killer} and the victim.`}
    ${N.nomark}: saw or heard something that shows ${N.killer} had the access.${four?`\n    ${N.noaccess}: overheard a quarrel between ${N.killer} and the victim.`:''}
  - deflect: what they say when accused or pushed without proof. No facts in it. Everyone's is equally touchy, so it gives nothing away.
  - crack (killer and herring only): what they say when shown the find that breaks their story. ${N.killer} admits lying, gives a feeble new story that nobody can confirm, and denies the murder. ${N.herring} admits the lie, says where they really were and why they hid it.
  - clear (innocents only): one sentence saying why it can't have been them.
- finds: what the player discovers. label is under six words. text is one to three sentences the narrator says.
  - mark, at the scene: say what is there, then say plainly what it proves about the killer. Name no suspect.
  - access, at the scene: say what is there, then say plainly what the killer must have had. Name no suspect.
  - lie, in place b: the physical fact, with its time, that makes the killer's story impossible. Do not say whose story it breaks.
  - suspicion, in place c: the fact that shows the herring wasn't there.
  - proof, in place d: a record or object that puts ${N.herring} there for the whole time of the murder. Say plainly whose it is: a signature, a coat or a voice has their name with it.
  - motive, in place d: something of the victim's that points to the reason for the murder, without naming the killer.
- solution: under 70 words, spoken. Who did it, why, and how the three things point to them.

Style: natural spoken American English, plain words, contractions. Clock times in words ("ten past nine"). Each line under 40 words. No lists, no brackets, no asterisks, no stage directions, no dashes. Use full names the first time in each line and first names otherwise, and invent no other named people. Nothing gory, nothing sexual, no children hurt, no suicide, no real people. Don't write that anyone "is the killer" or "did it" anywhere except in solution.
Before you finish, go through the timeline and the three tests for each suspect, and fix anything that doesn't hold.${p.fix?`\n\nAn earlier attempt was rejected for this reason, so avoid it: ${p.fix}`:''}`;
}
// the shape of the answer, written out as an example object
export function shapeOf(x){return x.type==='object'?'{'+Object.entries(x.properties).map(([k,v])=>JSON.stringify(k)+':'+shapeOf(v)).join(',')+'}':x.type==='array'?'['+shapeOf(x.items)+', ...]':x.enum?'"one of: '+x.enum.join(' | ')+'"':x.type==='boolean'?'true or false':'"..."'}
export function readJSON(t){const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('no JSON in the answer');return JSON.parse(t.slice(a,b+1))}
// words that break the game if they turn up outside the solution
export function caseProblems(c){
 const bad=[],roles=SUSPECT_ROLES.filter(r=>c.suspects&&c.suspects[r]);
 const need=(v,what,max)=>{if(typeof v!=='string'||!v.trim())bad.push(what+' is empty');else if(max&&wordsOf(v)>max)bad.push(what+' is too long ('+wordsOf(v)+' words)')};
 if(roles.length<3||!c.suspects.killer||!c.suspects.herring||!c.suspects.nomark)return['suspects are missing'];
 need(c.title,'title',9);need(c.when,'when',25);need(c.opening,'opening',75);need(c.solution,'solution',100);need(c.markName,'markName',16);need(c.accessName,'accessName',16);
 for(const k of PLACE_KEYS)need(c.places&&c.places[k],'place '+k,9);
 if(new Set(PLACE_KEYS.map(k=>norm(c.places&&c.places[k]))).size<4)bad.push('two places have the same name');
 for(const k of FIND_KEYS){need(c.finds&&c.finds[k]&&c.finds[k].text,'find '+k,60);need(c.finds&&c.finds[k]&&c.finds[k].label,'label of find '+k,10)}
 for(const r of roles){const s=c.suspects[r];for(const k of ['who','voice','about',...SAY_ORDER,'deflect'])need(s[k],r+'.'+k,55);if(r==='killer'||r==='herring')need(s.crack,r+'.crack',60);if(r!=='killer')need(s.clear,r+'.clear',50)}
 if(bad.length)return bad;
 const names=roles.map(r=>first(c.suspects[r].name));
 const names1=t=>names.filter(n=>norm(t).includes(' '+n.toLowerCase()+' '));
 for(const k of ['mark','access'])if(names1(c.finds[k].text+' '+c.finds[k].label).length)bad.push('the '+k+' find names a suspect');
 const K=first(c.suspects.killer.name);
 for(const k of ['lie','motive'])if(names1(c.finds[k].text+' '+c.finds[k].label).includes(K))bad.push('the '+k+' find names the killer');
 if(names1(c.opening).length)bad.push('the opening names a suspect');
 const all=[c.opening,...FIND_KEYS.map(k=>c.finds[k].text),...roles.flatMap(r=>['about',...SAY_ORDER,'deflect','crack','clear'].map(k=>c.suspects[r][k]||''))].join(' \n ');
 for(const n of names)if(new RegExp('\\b'+n+'\\b(?: \\w+)? (?:is the (?:killer|murderer)|did it|is guilty|(?:killed|murdered) (?:him|her|them))\\b','i').test(all))bad.push('a line says outright that '+n+' did it');
 if(/[*\[\]{}<>_]/.test(all+c.solution))bad.push('a line has symbols that can\'t be spoken');
 return bad;
}
// the locked form the game runs on: neutral ids, suspects and places in a random order
export function lockCase(c,rnd=Math.random){
 const roles=shuffle(SUSPECT_ROLES.filter(r=>c.suspects[r]),rnd);
 const sus=roles.map((r,i)=>{const s=c.suspects[r];return{id:'s'+(i+1),name:s.name,who:s.who,voice:s.voice,mood:MOODS.includes(s.mood)?s.mood:'neutral',say:Object.fromEntries([...SAY_ORDER,'about'].map(k=>[k,s[k]||''])),deflect:s.deflect,crack:s.crack||'',crackBy:r==='killer'?'lie':r==='herring'?'suspicion':'',clear:s.clear||''}});
 const id=r=>'s'+(roles.indexOf(r)+1);
 const places=['scene',...shuffle(['b','c','d'],rnd)].map((k,i)=>({id:'p'+(i+1),name:c.places[k],finds:FIND_KEYS.filter(f=>FIND_AT[f]===k)}));
 return{id:c.id||'',title:c.title,setting:c.setting,when:c.when,victim:c.victim,opening:c.opening,markName:c.markName,accessName:c.accessName,sus,places,finds:c.finds,solution:c.solution,
  key:{killer:id('killer'),herring:id('herring'),nomark:id('nomark'),noaccess:c.suspects.noaccess?id('noaccess'):''}};
}
/* the fairness check: a separate call gets everything a player could find, without the answer, and has to solve it */
export function checkPrompt(L){
 return `Here is everything a player can learn in a murder mystery. Work out who did it from these facts alone. You are testing whether the puzzle is fair, so be strict: don't rely on hunches, tone or who seems suspicious, only on what is stated.

Rules of the game: things found in a place are true. What the narrator notices about a person is true. Innocent people may lie about themselves but never about somebody else. The killer may lie about anything.

${L.victim.name}, ${L.victim.who}, was killed ${L.when}. ${L.opening}

Found at the scene and elsewhere:
${L.places.map(p=>p.finds.map(f=>`- ${p.name}: ${L.finds[f].text}`).join('\n')).join('\n')}

The suspects:
${L.sus.map(s=>`${s.id}. ${s.name}, ${s.who}
  Noticed: ${s.say.notice}
  Says about that, if asked: "${s.say.about}"
  Says about where they were: "${s.say.alibi}"
  Says about the victim: "${s.say.victim}"
  Says about others: "${s.say.saw}"${s.crack?`\n  Admits when shown proof: "${s.crack}"`:''}`).join('\n')}

For each suspect decide:
- mark: does the physical trace of the killer ("the killer ${L.markName}") fit them? yes, no, or unknown.
- access: did they have what the murder needed ("the killer ${L.accessName}")? yes, no, or unknown.
- alibi: broken (a found fact proves their latest story about the time of the murder, or their only story, false, with nothing confirming where they were), confirmed (a found fact shows they were elsewhere for the whole time), or unproven.
Then name the killer. Set only_one to true only if the facts rule out every other suspect. In problem, name any contradiction in times, places or facts that would mislead a careful player, or leave it empty.`;
}
const checkSchema=L=>obj({suspects:{type:'array',items:obj({id:{type:'string',enum:L.sus.map(s=>s.id)},mark:{type:'string',enum:['yes','no','unknown']},access:{type:'string',enum:['yes','no','unknown']},alibi:{type:'string',enum:['broken','confirmed','unproven']}})},killer:{type:'string',enum:L.sus.map(s=>s.id)},only_one:{type:'boolean'},problem:str});
// compares the blind solver's reading with the design; returns the reasons it isn't fair yet
export function checkResult(L,r){
 const by=Object.fromEntries((r.suspects||[]).map(x=>[x.id,x])),K=L.key,out=[],nm=id=>L.sus.find(s=>s.id===id).name;
 for(const s of L.sus)if(!by[s.id])return['the solver skipped '+s.name];
 if(by[K.killer].mark!=='yes')out.push('it isn\'t clear that the mark fits '+nm(K.killer));
 if(by[K.killer].access!=='yes')out.push('it isn\'t clear that '+nm(K.killer)+' had the access');
 if(by[K.killer].alibi!=='broken')out.push('the find in place b doesn\'t clearly break '+nm(K.killer)+'\'s alibi');
 if(by[K.herring].alibi!=='confirmed')out.push('the find in place d doesn\'t clearly confirm where '+nm(K.herring)+' was for the whole time of the murder');
 if(by[K.nomark].mark!=='no')out.push('it isn\'t clear that the mark rules out '+nm(K.nomark));
 if(K.noaccess&&by[K.noaccess].access!=='no')out.push('it isn\'t clear that '+nm(K.noaccess)+' lacked the access');
 if(r.killer!==K.killer)out.push('a careful solver picked '+nm(r.killer)+' instead of '+nm(K.killer));
 else if(!r.only_one)out.push('a careful solver couldn\'t rule everyone else out'+(r.problem?': '+r.problem:''));
 return out;
}

/* ---------- the game ---------- */
export function createMystery(D){
 const S=()=>D.S,doc=typeof document==='undefined'?null:document;
 const G=()=>S().mystery||null;
 const api={turn:false,cap:95,tail:'',tailStop:null};
 let seq=0,snap=null,making=null,out=null; // out: this turn's cue and length
 const log=o=>{try{D.log({at:new Date().toISOString(),...o})}catch(e){}};

 // The API refuses a schema that is too large ("compiled grammar is too large"), and a whole case is. For those (o.loose),
 // and if any other schema is ever refused, the shape goes in the prompt instead and the answer is checked in code.
 async function ask(prompt,schema,o={}){
  const loose=o.loose,text=loose?prompt+`\n\nReply with one JSON object and nothing else, in exactly this shape, with every key filled in:\n${shapeOf(schema)}`:prompt;
  let r;
  try{r=await D.client().messages.create({model:D.model,max_tokens:o.max||400,...(o.think?{}:{thinking:{type:'disabled'}}),output_config:{effort:o.effort||'low',...(loose?{}:{format:{type:'json_schema',schema}})},messages:[{role:'user',content:text}]},o.timeout?{timeout:o.timeout}:undefined)}
  catch(e){if(!loose&&e?.status===400&&/grammar|schema/i.test(e.message||'')){log({what:'schema refused',why:String(e.message).slice(0,160)});return ask(prompt,schema,{...o,loose:true})}throw e}
  D.bill(D.model,r.usage);
  if(r.stop_reason==='refusal'||r.stop_reason==='max_tokens')throw new Error('stopped: '+r.stop_reason);
  return readJSON(r.content.filter(b=>b.type==='text').map(b=>b.text).join(''));
 }

 // "A bartender who rents a room." goes in the middle of a sentence
 const tidy=x=>String(x||'').trim().replace(/[.\s]+$/,'').replace(/^[A-Z][a-z]+(?=[ -][a-z])/,w=>w.toLowerCase());
 /* ----- making cases ahead of time ----- */
 async function writeCase(){
  const s=S(),four=Math.random()<0.75;let fix='';
  const p={setting:fresh(s,'setting',SETTINGS),victim:fresh(s,'victim',VICTIMS),how:fresh(s,'how',HOW),mark:fresh(s,'mark',MARKS),access:fresh(s,'access',ACCESSES),lie:fresh(s,'lie',LIES),motive:fresh(s,'motive',MOTIVES)};
  const life=JSON.stringify(s.profile||{})+' '+(s.notes||'')+' '+(s.pbdayWho||'')+' Reina';
  const roles=['victim','killer','herring','nomark',...(four?['noaccess']:[])];
  for(let i=1;i<=3;i++){
   const t0=Date.now();
   const names=Object.fromEntries(drawNames(roles.length,life).map((n,j)=>[roles[j],n]));
   let why;
   try{
    const c=await ask(writerPrompt({...p,names,fix}),writerSchema(four),{max:32000,think:true,effort:'medium',timeout:300e3,loose:true});
    c.setting=p.setting;c.victim={name:names.victim,who:tidy(c.victim_who)};
    for(const r of roles.slice(1)){c.suspects[r].name=names[r];c.suspects[r].who=tidy(c.suspects[r].who)}
    why=caseProblems(c);
    if(!why.length){const L=lockCase(c);L.id='c'+Date.now().toString(36);why=checkResult(L,await ask(checkPrompt(L),checkSchema(L),{max:12000,think:true,effort:'medium',timeout:180e3}));
     if(!why.length){log({what:'case written',tries:i,sec:Math.round((Date.now()-t0)/1000),setting:p.setting});return L}}
   }catch(e){if(e?.status===401||e?.status===400||e?.status===403)throw e;why=['error: '+String(e?.message||e).slice(0,120)]}
   log({what:'case rejected',tries:i,why:why.slice(0,4)});
   // names change every try, so the advice is about roles, not people
   fix=why.map(w=>roles.slice(1).reduce((x,r)=>x.split(names[r]).join('the '+r).split(first(names[r])).join('the '+r),w)).slice(0,4).join('; ');
  }
  throw new Error('no fair case after 3 tries');
 }
 // keeps one finished case in stock; at most two failed rounds a day, so a bad day can't run up a bill
 function stock(force){
  if(S().mysteryNext)return Promise.resolve(true);
  if(making)return making;
  if(!D.client())return Promise.resolve(false);
  const day=new Date().toDateString(),f=S().mysteryMisses;if(!force&&f&&f.day===day&&f.n>=2)return Promise.resolve(false);
  making=writeCase().then(L=>{S().mysteryNext=L;D.save();return true},e=>{const n=f&&f.day===day?f.n+1:1;S().mysteryMisses={day,n};D.save();log({what:'case writing failed',why:String(e?.message||e).slice(0,200)});return false}).finally(()=>{making=null});
  return making;
 }
 function backup(){
  const used=S().mysteryBackups||[];const c=D.backups.find(x=>!used.includes(x.id));if(!c)return null;
  S().mysteryBackups=[...used,c.id];const L=lockCase(c);log({what:'backup case used',id:c.id});return L;
 }
 function begin(L){
  S().mystery={c:L,stage:'play',cur:'',got:[],wrong:[],hints:0,turns:0,off:0,last:[],at:Date.now(),started:Date.now()};
  const st=S().mysteryStats||(S().mysteryStats={played:0,solved:0});st.played++;
 }

 /* ----- facts: every piece of the case has an id, and the player's notebook is the list of ids they've heard ----- */
 const sus=(g,id)=>g.c.sus.find(s=>s.id===id);
 const place=(g,id)=>g.c.places.find(p=>p.id===id);
 function factText(g,f){const [k,a,b]=f.split(':');
  if(k==='find')return g.c.finds[a].text;
  const s=sus(g,a);if(k==='crack')return s.crack;if(k==='clear')return s.clear;return s.say[b]}
 function factLine(g,f){const [k,a,b]=f.split(':');if(k==='find')return g.c.finds[a].text;const s=sus(g,a);
  return k==='clear'?s.clear:k==='crack'?`${s.name} admits: "${s.crack}"`:b==='notice'?`${s.name}: ${s.say.notice}`:`${s.name} says: "${s.say[b]}"`}
 const has=(g,f)=>g.got.includes(f);
 const add=(g,f)=>{if(!has(g,f))g.got.push(f)};
 const finds=g=>g.got.filter(f=>f.startsWith('find:'));
 // what a player needs to hear to be able to solve it, in the order a hint should point to them
 function needed(g){const K=g.c.key,h=sus(g,K.herring);
  return['find:mark','find:access',...g.c.sus.map(s=>'say:'+s.id+':notice'),...g.c.sus.map(s=>'say:'+s.id+':alibi'),'say:'+K.nomark+':saw',...(K.noaccess?['say:'+K.herring+':saw']:[]),'find:lie','find:suspicion',...(h.crack?['crack:'+K.herring]:[]),'find:proof']}
 const missing=g=>needed(g).filter(f=>!has(g,f));
 // somewhere they haven't finished with, or someone they haven't met
 function hintPlace(g){const p=g.c.places.find(x=>x.finds.some(f=>!has(g,'find:'+f))),s=g.c.sus.find(x=>!has(g,'say:'+x.id+':notice'));return s?`talking to ${s.name}`:p?`trying ${p.name}`:'putting what they have together'}
 function hintFor(g){const m=missing(g)[0];
  if(!m)return'They have heard everything they need. Tell them to line the suspects up against three questions: who fits what the killer left behind, who had what the murder needed, and whose story about where they were falls apart.';
  const [k,a,b]=m.split(':');
  if(k==='find'){const p=g.c.places.find(x=>x.finds.includes(a));return`Point them to ${p.name}: ${finds(g).some(f=>p.finds.includes(f.slice(5)))?'there is still something there they missed':'they haven\'t searched it yet'}.`}
  const s=sus(g,a);
  if(k==='crack')return`Something they found doesn't sit with what ${s.name} told them about where they were. Tell them to put it to ${first(s.name)}.`;
  return b==='notice'?`They haven't met ${s.name} yet. Tell them to go and talk to them.`:b==='alibi'?`They never asked ${s.name} where they were.`:`Tell them to ask ${s.name} about the other people here: who they saw, what they heard.`}

 // the same hint in words she can say as they are
 function hintSay(g){const m=missing(g)[0];
  if(!m)return'You have all you need. Ask yourself who fits what the killer left behind, who had what the murder needed, and whose story about where they were falls apart.';
  const [k,a,b]=m.split(':');
  if(k==='find'){const p=g.c.places.find(x=>x.finds.includes(a));return finds(g).some(f=>p.finds.includes(f.slice(5)))?`There's still something in ${p.name} you haven't found. Search it again.`:`You haven't searched ${p.name} yet.`}
  const s=sus(g,a),f=first(s.name);
  return k==='crack'?`Something you found doesn't fit what ${f} told you about where they were. Put it to ${f}.`:b==='notice'?`You haven't met ${s.name} yet. Go and talk to them.`:b==='alibi'?`You never asked ${f} where they were.`:`Ask ${f} about the others: who they saw, what they heard.`}

 /* ----- what is the player doing? ----- */
 // a plain reading by names and keywords, used if the call below fails
 function guess(g,t){const n=norm(t),x={intent:'chat',suspect:'',place:'',topic:'other',clues:[]};
  const S1=g.c.sus.find(s=>s.name.split(' ').some(w=>n.includes(' '+w.toLowerCase()+' ')||n.includes(' '+w.toLowerCase()+' s ')));
  const P1=g.c.places.find(p=>{const k=norm(p.name.replace(/^the /i,'')).trim();return n.includes(' '+k+' ')||n.includes(' '+k.split(' ').pop()+' ')});
  if(S1)x.suspect=S1.id;if(P1)x.place=P1.id;
  if(/\b(who (are|is|s) the suspects?|who can i (talk|speak))\b/.test(n))x.intent='suspects';
  else if(/\b(what s going on|what is going on|confused|what do i do)\b/.test(n))x.intent='lost';
  else if(/\b(hint|clue me|stuck|help me)\b/.test(n))x.intent='hint';
  else if(/\b(recap|sum up|summary|so far|what do we (have|know))\b/.test(n))x.intent='recap';
  else if(/\b(give up|just tell me)\b/.test(n))x.intent='give_up';
  else if(/\b(accuse|(it was|it s|did it|the killer|murderer|guilty))\b/.test(n)&&S1)x.intent='accuse';
  else if(/\b(search|look|check|examine|inspect|go to|investigate)\b/.test(n)&&(P1||!S1))x.intent='search';
  else if(S1||(g.cur&&/\b(you|your|him|her|them|he|she|they)\b/.test(n))){x.intent='ask';x.suspect=x.suspect||g.cur;
   x.topic=/\b(where|alibi|doing)\b/.test(n)?'alibi':/\b(know (him|her|them)|victim|like (him|her|them)|motive|relationship)\b/.test(n)?'victim':/\b(see|saw|hear|heard|others?|suspect|anyone|who else)\b/.test(n)?'saw':'next'}
  else if(P1)x.intent='search';
  return x}
 async function read(g,t){
  const c=g.c,cur=g.cur?sus(g,g.cur):null,fs=g.got.filter(f=>/^(find|crack):|:saw$/.test(f));
  const lastR=[...S().msgs].reverse().find(m=>m.role==='assistant');
  const stage=g.stage==='confirm'?`The narrator just asked the player to confirm that they accuse ${sus(g,g.acc).name}. yes = they confirm, no = they take it back or hesitate.`:g.stage==='quit'?'The narrator just asked if they really want to give up and hear the answer. yes = tell them, no = keep playing.':'No question is waiting for a yes or no.';
  const prompt=`A player is solving a murder mystery out loud. Sort what they just said. It came through speech recognition, so names and words may be misheard: match to the closest sensible name.

Suspects: ${c.sus.map(s=>`${s.id} = ${s.name} (${s.who})`).join('; ')}
Places to search: ${c.places.map(p=>`${p.id} = ${p.name}`).join('; ')}
Victim: ${c.victim.name}, found in ${c.places[0].name}
Person they are talking to right now: ${cur?cur.id+' '+cur.name:'nobody'}
Place they are looking around right now: ${g.spot?g.spot+' '+place(g,g.spot).name:'none'}
What they have found so far: ${fs.length?fs.map((f,i)=>`c${i+1} = ${/^find/.test(f)?c.finds[f.slice(5)].label:factLine(g,f).slice(0,130)}`).join('; '):'nothing'}
What each suspect can say when asked (the player doesn't know this yet): ${c.sus.map(s=>`${s.id}: notice = ${s.say.notice} | alibi = ${s.say.alibi} | victim = ${s.say.victim} | saw = ${s.say.saw}`).join('; ')}
${stage}
The narrator's last words: "${D.plain(lastR?.content||'').slice(-300)}"
The player: "${t.slice(0,600)}"

intent:
- ask: question, talk to, look for or go and see a suspect (also "check his jacket" or "check her cabin", if that cabin isn't one of the places to search), including "you" said to the person they are talking to, or "anything else?" to them
- confront: put a finding or someone else's words to a suspect, or tell them they are lying
- search: look around a place, look at the body, or look for clues
- accuse: name the person they think is the killer as their answer. Wondering out loud ("could it be...", "I suspect...") is not accusing; that is think
- think: they reason out loud, share a theory, or ask what the narrator thinks
- if they ask to look at a thing, or whether something is there ("look at the lamp", "is there paint in that room?", "check the door"), that is search, with the place it belongs to
- detail: any other question to the narrator, not to a suspect, about the scene, the body, a finding, the victim or how something fits ("what was he wearing?", "how long was he dead?", "what does the paint mean?")
- suspects (who are the suspects, who can I talk to), lost (confused: "wait, what's going on?", "what do I do?")
- hint, recap (what do we know so far), places (where can I look), repeat (say that again), rules (how does this work, do you know who did it), give_up, pause (stop playing for now, do this later), yes, no
- chat: not about the game at all, or about their real life
suspect: the id of who the action is about (for "you", the person they are talking to), or empty.
place: the id for a search. If they name a thing in a room (a shelf, a desk, a window, the floor), use the place they are looking around right now. Empty if they named none or it isn't on the list.
topic, for ask: pick the one whose line below best answers what they asked. notice (just meeting them, how they look, looking for them or their cabin), alibi (where they were, what they were doing, whether they went near a place), victim (how they got on with the victim, motive), saw (what they saw or heard, what they think of anyone else, who else had or could get something), about (a question about something seen ON them, given in their notice line: a stain, a mark, an injury, their height, their clothes; "where did that come from?"), next (anything else, go on, general "tell me"), other (none of the lines touches it at all). If a line answers even part of the question, pick that line, not other.
clues: ids of the findings they mention, for confront, accuse, yes and think. Empty otherwise.`;
  const r=await ask(prompt,obj({intent:{type:'string',enum:['ask','confront','search','accuse','think','detail','suspects','lost','hint','recap','places','repeat','rules','give_up','pause','yes','no','chat']},suspect:{type:'string',enum:['',...c.sus.map(s=>s.id)]},place:{type:'string',enum:['',...c.places.map(p=>p.id)]},topic:{type:'string',enum:['notice','about','alibi','victim','saw','next','other']},clues:{type:'array',items:str}}),{timeout:9e3});
  r.clues=(r.clues||[]).map(x=>fs[+String(x).replace(/\D/g,'')-1]).filter(Boolean);
  return r;
 }

 /* ----- what Reina gets to say ----- */
 const listOf=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
 const SHARED='If two people share the same mark (a missing button, a cut hand), the mark can\'t settle it, and comparing it closer won\'t help: say so, and point them at who could get in and whose story about where they were falls apart.';
 const people=g=>{const a=g.c.sus.map(s=>`${s.name}, ${String(s.who).replace(/\s*;\s*/g,' and ')}`);return a.slice(0,-1).join('; ')+'; and '+a[a.length-1]}; // semicolons, so a job never sticks to the next name
 const where=g=>listOf(g.c.places.map(p=>p.name));
 const RULE=' Stay inside the story: never say that the game, the case or the note does or doesn\'t have an answer for something. You do NOT know who did it: the answer is in a sealed envelope and you haven\'t opened it (say so only if they ask who did it). Use only what this note gives you: never add a clue, time, object, piece of furniture, room, direction, stain, name or alibi, even as decoration, and never say or hint who is guilty. If you suggest something to look at or someone to talk to, it must be named in this note. No pet names for the player. Any other murder story earlier in this chat was made up on the spot and isn\'t this case: ignore it. Keep every detail in <<< >>> (names, places, times, objects), in natural spoken words, and never say "note" or "notes", or write < or >.';
 const frame=(g,body,words)=>` Murder mystery game "${g.c.title}" (make-believe). You tell the story and act out the suspects, enjoying it.${RULE}${body} Say it in under ${words||60} words, spoken words only, no stage directions.`;
 // a suspect's words are read out by the app right after hers, so they are always exactly what the case says
 let tail='',tailStop=null;
 const startOf=x=>x.split(/\s+/).slice(0,4).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
 // evidence is read out by the app word for word: retold, it grows details that aren't in the case
 const exact=(x,lead)=>{tail=x;tailStop=new RegExp(startOf(x));return ` This is read out right after your words, exactly: <<<${x}>>> So do NOT say, sum up or hint at any of it. Your own part is ${lead}, under 12 words, with no facts in it.`};
 // the narrator's own few words come from here, never twice in a row: left to improvise, she adds clues that aren't in the case
 const said=(g,k,a)=>{const u=(g.beats=g.beats||{})[k]||[],l=a.filter(x=>!u.includes(x)),x=pick(l.length?l:a);g.beats[k]=[...u,x].slice(-Math.max(1,a.length-2));api.mute=true;return x};
 const GO=['Right, let\'s hear this one.','Over we go.','Okay, brace yourself.','This should be good.','Fine, next chair.'];
 const FOUND=['Good place to look.','Let\'s see.','Hm. Look at this.','Careful, don\'t touch anything.','All right, eyes open.','Now we\'re getting somewhere.','Here\'s something.'];
 const beat=(g,s)=>{const f=first(s.name);return said(g,'beat',[`${f} takes a second.`,`${f} looks you right in the eye.`,`${f} sighs.`,`${f} glances at the door.`,`${f} doesn't like that question.`,`${f} thinks about it.`,`${f} lowers their voice.`,`${f} folds their arms.`,`${f} answers a little too fast.`,`A pause from ${f}.`,'',''])};
 const act=(g,s,line)=>{const b=beat(g,s);api.mute=true;tail=(b?b+' ':'')+`${first(s.name)}: "${line.replace(/"/g,"'")}"`;tailStop=new RegExp('["“]|\\b'+first(s.name)+'(?: '+s.name.split(' ').slice(1).join(' ')+')?(?:,? speaking)?\\s*:|'+line.split(/\s+/).slice(0,4).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+'));
  return` Then ${first(s.name)} answers. Their words are read out right after yours: <<<${line}>>> So do NOT say, quote, sum up or hint at them, and don't speak as ${first(s.name)}. Apart from what you were told to describe, your own part is ONE short sentence, under 15 words, on how ${first(s.name)} takes the question: a look, a pause, a tone of voice. Nothing about where they are standing, what they are holding, what they saw, did or said. Use the mood tag [mood:${s.mood}].`};
 const tell=x=>{api.mute=true;api.one=false;tail=x.replace(/\s+/g,' ').trim();tailStop=null},q1=x=>`"${x.replace(/"/g,"'")}"`,Cap=x=>x[0].toUpperCase()+x.slice(1);
 const tip=g=>{const h=hintPlace(g);return pick([`You could try ${h}.`,`I'd go for ${h}.`,`Maybe ${h} next.`]).replace(/try trying/,'try')};
 function say(g,cue,facts=[],words){facts.forEach(f=>add(g,f));g.last=facts;out={cue:frame(g,cue,words),cap:Math.min(95,(words||60)+12)}}

 function open(g){
  g.last=['opening'];
  out={cue:frame(g,` The case begins now. ${exact(said(g,'open',['Right. Picture this.','Okay, listen closely.','Here we go.'])+' '+g.c.opening,'nothing')}`,30),cap:30};tail+=` The suspects: ${people(g)}. ${(S().mysteryRules||0)<2?'You question the suspects and search the rooms, ask me for a hint if you get stuck, and when you\'re sure, name the killer. You get two tries. ':''}Do you want to talk to one of them, or look around ${g.c.places[0].name} first?`;S().mysteryRules=(S().mysteryRules||0)+1;
 }
 // finds that prove this suspect's first story false
 const breaks=s=>!s.crack?[]:s.crackBy==='suspicion'?['find:suspicion','find:proof']:['find:'+s.crackBy];
 async function reply1(g,s,t,must=''){
  const l=[...S().msgs].reverse().find(m=>m.role==='assistant');
  try{const j=await ask(`A spoken murder mystery. You voice the suspect ${s.name} (${s.who}), who is being questioned. The victim: ${g.c.victim.name}. Everyone knows: ${g.c.opening} The suspects: ${people(g)}.\nAll that ${first(s.name)} will ever say: "${s.say.alibi}" "${s.say.victim}" "${s.say.saw}"${s.say.about?` "${s.say.about}"`:''}${has(g,'crack:'+s.id)?` They have since admitted: "${s.crack}"`:''} What anyone can see: ${s.say.notice}\nThe narrator's last words: "${D.plain(l?.content||'').slice(-300)}"\nThe player asks: "${t.slice(0,250)}"\ncovered: in under 15 words, what those lines say about each thing they asked.\nreply: what ${first(s.name)} answers, in the first person, ${must?'two or three short spoken sentences, under 55 words':'one or two short spoken sentences, under 30 words'}, in this manner: ${s.voice||'natural'}.${must?` After the answer, ${first(s.name)} also says this, with every name, place, time and object in it kept: "${must}"`:''} Never repeat a line from the narrator's last words. If they ask about something ${first(s.name)} doesn't mention in those lines, the answer is that they don't know or would rather not say. Answer every part they asked, directly. If the lines cover it, say that in fresh words without changing any fact. If they don't, ${first(s.name)} plainly doesn't know or didn't see ("I couldn't tell you who locked up."), naming what was asked. Never add a fact, object, time, place, name, witness or excuse that isn't in the lines, never admit a lie or a crime, and never say nobody knows something the lines do say.`,obj({covered:str,reply:str}),{timeout:8e3});return String(j.reply||'').trim().replace(/^["“]|["”]$/g,'')}catch(e){D.err(e);return ''}}
 async function doAsk(g,r,t){
  const s=sus(g,r.suspect||g.cur);
  if(!s&&/\?/.test(t)&&!/\b(talk|speak|question|interview)\b/i.test(t)){await doDetail(g,t);return}
  if(!s){say(g,` They want to question someone but it isn't clear who. Ask who, naming them: ${listOf(g.c.sus.map(x=>x.name))}.`,[],30);if(t.split(/\s+/).length>8&&/\?/.test(t)&&await doThink(g,t))return;tell(`Who do you want to talk to? There's ${listOf(g.c.sus.map(x=>x.name))}.`);return}
  g.cur=s.id;g.spot='';const id=k=>'say:'+s.id+':'+k;
  if(!has(g,id('notice'))){ // first meeting: what you see, plus what they asked (or where they were)
   const k=['alibi','victim','saw','about'].includes(r.topic)&&s.say[r.topic]?r.topic:'alibi';
      say(g,` First time they meet ${s.name}.`+exact(`${said(g,'go',GO)} Here's ${s.name}. ${s.say.notice} ${first(s.name)}: "${s.say[k].replace(/"/g,"'")}"`,`two to six words that send them over, with no name and no place, such as "Right, let's hear this one."`)+` Don't speak as ${first(s.name)}. Use the mood tag [mood:${s.mood}].`,[id('notice'),id(k)],30);return}
  {const b=breaks(s).find(f=>has(g,f));if(r.topic==='alibi'&&b&&!has(g,'crack:'+s.id)){await doConfront(g,{...r,suspect:s.id,clues:[b]},t);return}}
  let k=r.topic;if(k==='about'&&!s.say.about)k='other';
  // a question their lines don't cover, or one more about something they've already said: answered in their own voice, from those lines only
  if(k!=='next'&&k!=='other'&&!has(g,id(k))&&s.say[k]&&/\?/.test(t)&&t.split(/\s+/).length>9){const a=await reply1(g,s,t,s.say[k]);if(a){say(g,` They asked ${s.name} something, and the answer is read out.`,[id(k)],55);tell(`${first(s.name)}: ${q1(a)}`);return}}
  if(k==='other'||k!=='next'&&has(g,id(k))){const a=await reply1(g,s,t);if(a){const nx=['victim','saw','alibi'].find(x=>!has(g,id(x))),ask={victim:`how they got on with ${g.c.victim.name}`,saw:'what they saw',alibi:'where they were'}[nx];say(g,` They asked ${s.name} something, and the answer is read out.`,[],35);tell(`${first(s.name)}: ${q1(a)}${nx&&Math.random()<.5?` You haven't asked ${first(s.name)} ${ask} yet.`:''}`);return}}
  // a question nothing in the case covers: they brush it off and say the next thing they have to say, if there is one
  let dodge='';if(k==='other'){const nx=['victim','saw','alibi'].find(x=>!has(g,id(x)));if(nx){k=nx;dodge=said(g,'dodge',[`${first(s.name)} won't answer that one.`,`${first(s.name)} says they don't know, and changes the subject.`,`No answer to that. ${first(s.name)} would rather talk about something else.`])}}
  if(k==='next')k=SAY_ORDER.find(x=>!has(g,id(x)))||'done';
  if(k==='done'){say(g,` ${s.name} has told them everything they'll volunteer. Say so in your own words, and that they'd need to put something they've found to ${first(s.name)} to get more.`,[],35);tell(`That's all ${first(s.name)} will volunteer. To get more, you'd have to put something you've found to them. ${tip(g)}`);return}
  if(k==='notice'){say(g,` They take another look at ${s.name}.`+exact(s.say.notice,`one short sentence as the narrator, not as ${first(s.name)}`),[id('notice')],25);return}
  // nothing in the case answers this: a suspect who improvises here invents clues, so she says they can't help and points somewhere real
  if(k==='other'){
   say(g,` They asked ${s.name}: "${t.slice(0,160)}". ${first(s.name)} doesn't know. As the narrator, in one short sentence, say so (a shrug, a blank look). Don't speak as ${first(s.name)} and don't explain. If they're after someone or somewhere that isn't one of the suspects or places, say that leads nowhere. Then suggest, in a few words, ${hintPlace(g)}.`,[],35);tell(`${first(s.name)} has no idea. ${tip(g)}`);return}
  if(has(g,id(k))&&!(k==='alibi'&&!(g.rep||{})[id(k)])){const nx=['alibi','victim','saw'].find(x=>!has(g,id(x)));if(nx){k=nx;dodge=said(g,'moved',[`${first(s.name)} has said all there is to say on that, but goes on.`,`Nothing new on that. ${first(s.name)} does have something else, though.`])}}
  const old=has(g,id(k)),rep=g.rep=g.rep||{};
  if(old&&k==='alibi'&&!rep[id(k)]){rep[id(k)]=1;say(g,` ${s.name} was asked that before and gives the same answer.`+exact(`${said(g,'same',['Same story as before.','Word for word, again.','No change there.'])} ${first(s.name)}: "${s.say[k].replace(/"/g,"'")}"`,`nothing`),[id(k)],25);tailStop=new RegExp('["“]|\\b'+first(s.name)+'\\s*:');return}
  if(old){say(g,` ${s.name} already told them: <<<${s.say[k]}>>> Remind them of that in one short sentence of your own, without quoting it, as the narrator. Don't speak as ${first(s.name)} and add nothing new.`,[id(k)],35);tell(`${first(s.name)} already told you: ${q1(s.say[k])} And won't add to it.`);return}
  {const cue=act(g,s,s.say[k]);if(dodge)tail=`${dodge} ${first(s.name)}: "${s.say[k].replace(/"/g,"'")}"`;say(g,cue,[id(k)],60)}
 }
 // a sentence the model broke off ("Her hands are clean and.") goes, as long as something is left to say
 const whole=x=>{const p=x.match(/[^.!?]+[.!?]+["”’)]*\s*/g)||[x],k=p.filter(y=>!/(?:\b(?:and|but|so|or|the|a|with|because|of)|[;,:])\s*\.\s*$/i.test(y));return k.length&&k.length<p.length?k.join('').trim():x};
 const dotted=x=>whole(x.replace(/[{}\[\]<>|]+/g,'').trim()).replace(/[\s,;:]+(?:(?:and|but|so|or)\b)?[\s,;:.]*$/i,'').replace(/([^.!?"”])$/,'$1.');
 const mid=x=>tidy(x).replace(/^(A|An|The|Between|Around|At|On|Just|Shortly|Some|Before|After)\b/,w=>w.toLowerCase());
 // their theory, or "what do you think?": a reaction that can't add a fact
 // extra: what this turn needs on top, such as a recap; long: room for it
 async function doThink(g,t,extra='',long=false){
  const lastR=[...S().msgs].reverse().find(m=>m.role==='assistant');let a='';
  try{const j=await ask(`A spoken murder mystery. Reina tells the story and is the player's sharp, dry rival detective. She doesn't know who did it. Everything found out so far: ${g.c.opening} The victim: ${g.c.victim.name}, ${g.c.victim.who}, killed ${g.c.when}. The suspects: ${people(g)}. ${notes(g)} ${unseen(g)} ${SHARED}\nReina's last words: "${D.plain(lastR?.content||'').slice(-300)}"\nThe player says: "${t.slice(0,300)}"\ncheck: in under 20 words, which of the facts above bear on what they said, and whether they have a person or fact mixed up.\nreply: what Reina says back, ${long?'up to four short spoken sentences, under 70 words':'one or two short spoken sentences, under 40 words'}.${extra} React to their reasoning itself: agree, poke a hole, set a mix-up straight or answer their question, using only the facts above and naming who or what. If they ask about something nobody has found out, say so. If they ask a plain question about the game or the facts (what time, who is who, what an alibi is, what to say to someone, whether something proves anything), answer it first, simply and completely; if they ask several, answer each. How it works: they talk to suspects, search rooms, and name the killer, two tries. If they ask what to do or ask next, suggest ${hintPlace(g)}. Only ever send them to these people and these places: ${where(g)}. If they want to know who did it or whether it's a certain person, say she doesn't know and that it's theirs to name, and give the best reason for or against that person. If what they noticed looks odd, such as someone seen where they said they weren't, say so. Things people said can be lies; what was found is true. Speak as Reina, in the first person: never "Reina says". Don't repeat her last words or go over a clue they've just told you: add something to it. If they ask about something she said that isn't in the facts, say she put it badly and what she meant. If they ask about something that plays no part in the case (who found the body, what the doctor's name is), say it doesn't matter here ("Someone found him, and it isn't one of the four you need to worry about" is too much; "That one won't help you" is right). Finish every sentence. Never sound like a report: no "on record", "in the game" or "not recorded". Never add a fact, person or object, never say they're right about the killer, close or nearly there, never call them dear.`,obj({check:str,reply:str}),{timeout:8e3});a=String(j.reply||'').trim()}catch(e){D.err(e)}
  if(!a)return false;api.mute=true;say(g,' They are thinking out loud about the case.'+exact(dotted(a),'nothing'),[],long?80:45);return true;
 }
 async function doDetail(g,t){
  let a='',near='';
  try{const j=await ask(`A murder mystery game. Everything the player has found out so far: ${g.c.opening} The suspects: ${people(g)}. ${notes(g)}\nThe player asks: "${t.slice(0,200)}"\nknown: true only if the facts above plainly answer that question. Something merely likely, or true in most stories, is not known. ${SHARED}\nanswer: if known, the answer in one spoken sentence, using only those facts and naming who said it if a suspect said it. Otherwise empty.\nIf they have two people or facts mixed up, the answer sets that straight. Answer every part that is known. If they ask what an ordinary word or kind of room is, or how something works in real life, known is true and the answer explains it in plain words.
Talk like a person: never "on record", "recorded", "established", "the file", "so far says" or "the facts".
closest: if it isn't known but one of the facts is about that same object or person, what that fact does say, in one spoken sentence that fits after "Nobody's found that out yet.". Otherwise empty.`,obj({known:{type:'boolean'},answer:str,closest:str}),{timeout:8e3});if(j.known)a=String(j.answer||'').trim();else near=String(j.closest||'').trim()}catch(e){D.err(e)}
  if(!a&&await doThink(g,t,' Nobody has found out the answer to what they ask, so say that once, in passing, and give them what is known that comes nearest.'))return;
  const next=tip(g);api.mute=true;
  if(a){say(g,' They asked you something about the case, and the answer is known.'+exact(dotted(a),'nothing'),[],25);return}
  say(g,' They asked about something nobody has found out yet.'+exact(said(g,'dunno',['Nobody\'s found that out yet.','I don\'t know that part yet.','That\'s still a blank.','No idea yet.'])+' '+(near?dotted(near)+' ':'')+next,'nothing'),[],25);
 }
 async function doConfront(g,r,t=''){
  const s=sus(g,r.suspect||g.cur);
  if(!s){say(g,' They want to confront someone but it isn\'t clear who. Ask who they mean.',[],25);tell(`Put it to whom? There's ${listOf(g.c.sus.map(x=>x.name))}.`);return}
  g.cur=s.id;
  if(!has(g,'say:'+s.id+':notice')){await doAsk(g,{...r,topic:'alibi',suspect:s.id},'');return}
  // the find that breaks their story works whether the player names it or just calls the story a lie once they've found it
  const by=breaks(s).filter(f=>has(g,f));
  if(by.length&&has(g,'crack:'+s.id)&&/\?/.test(t)){const a=await reply1(g,s,t);if(a){say(g,` They're asking ${s.name} more, and the answer is read out.`,[],35);tell(`${first(s.name)}: ${q1(a)}`);return}}
  if(by.length&&has(g,'crack:'+s.id)){say(g,` ${s.name} already admitted it: <<<${s.crack}>>> Remind them in one sentence that ${first(s.name)} is sticking to that.`,['crack:'+s.id],45);tell(`${first(s.name)} already owned up to that, and is sticking to it: ${q1(s.crack)}`);return}
  if(by.length&&(!r.clues.length||r.clues.some(c=>by.includes(c)))){
   const a='say:'+s.id+':alibi',newA=!has(g,a);
   say(g,` They've caught ${s.name} in a lie about where they were.${newA?` ${first(s.name)}'s story had been: <<<${s.say.alibi}>>> Mention that first.`:''} The composure slips.`+act(g,s,s.crack),newA?[a,'crack:'+s.id]:['crack:'+s.id],newA?85:65);if(newA)tail=`${first(s.name)}'s story so far: "${s.say.alibi.replace(/"/g,"'")}" And now, caught out. `+tail;return}
  const n=((g.defl=g.defl||{})[s.id]=(g.defl[s.id]||0)+1);
  // "you were there, weren't you?" is a question too: it gets a real answer before the shrug
  if(/\?/.test(t)){const a=await reply1(g,s,t);if(a){say(g,` They're pushing ${s.name}, who answers.`,[],35);tell(`${first(s.name)}: ${q1(a)}`);return}}
  if(n>1){say(g,` They're pushing ${s.name} again with nothing new. In one sentence, say ${first(s.name)} won't budge, then suggest ${hintPlace(g)}.`,[],35);tell(`${first(s.name)} won't budge, and you've nothing that proves otherwise yet. ${tip(g)}`);return}
  say(g,` They're pushing ${s.name}, but what they have doesn't break ${first(s.name)}.`+act(g,s,s.deflect),[],40);
 }
 async function doSearch(g,r,t){
  let p=place(g,r.place);
  if(!p&&(/\b(body|victim|corpse|scene)\b/i.test(t)||!g.c.places[0].finds.some(f=>has(g,'find:'+f))&&(/\b(clues?|around)\b/i.test(t)||wordsOf(t)<4)))p=g.c.places[0];
  if(!p){say(g,` They want to search, but that place isn't part of this case, or they didn't say where. Don't describe it, and don't say it's locked or that anyone is there: just say there's nothing for them there. Tell them where they can look: <<<${where(g)}>>>`,[],40);tell(`There's nothing for you there. You can look around ${where(g)}.`);g.told=1;return}
  g.spot=p.id;g.cur='';
  const f=p.finds.find(x=>!has(g,'find:'+x));
  if(!f&&/\?|\bwhere|\bwhat/i.test(t)&&!/\b(can|could) (i|we)\b/i.test(t)){await doDetail(g,t);return}
  if(!f){say(g,` They've already found everything in ${p.name}. Tell them there's nothing more in here, plainly and in one sentence, then suggest ${hintPlace(g)}. If they asked about something that was found, it is one of these: ${p.finds.map(x=>g.c.finds[x].text).join(' ')}`,[],45);tell(`You've found everything there is in ${p.name}. ${tip(g)}`);return}
  const more=p.finds.some(x=>x!==f&&!has(g,'find:'+x));
  say(g,` They search ${p.name}.`+exact(said(g,'found',FOUND)+' '+g.c.finds[f].text+(more?' '+pick(['There\'s more to look at in here.','And that isn\'t everything in here.','Keep looking, there\'s more in here.']):''),'one short lead-in'),['find:'+f],25);
 }
 function rating(g){
  const m=missing(g).length,n=needed(g).length,mins=Math.max(1,Math.round((Date.now()-g.started)/MIN));
  const key=['find:lie','find:mark','find:access','crack:'+g.c.key.killer];const cited=(g.cited||[]).filter(f=>key.includes(f)||f==='say:'+g.c.key.nomark+':saw').length;
  const how=g.wrong.length?'on their second try':m>n*0.4?'on very little evidence, so call it a lucky guess':cited>=2&&!g.hints?'with real evidence and no hints: first-rate work, and it stings to admit it':cited?'and they could say why':'though they couldn\'t quite say why';
  return` They solved it ${how}. Turns taken: ${g.turns}${g.hints?', hints used: '+g.hints:''}.`+(mins>90?'':` About ${mins} minutes.`)}
 let asked='';
 function finish(g,won,why){
  g.stage='done';g.at=Date.now();g.after=0;g.won=won;
  const st=S().mysteryStats||(S().mysteryStats={played:1,solved:0});if(won)st.solved++;
  st.streak=won?(st.streak||0)+1:0;
  const K=sus(g,g.c.key.killer);
  log({what:'case over',title:g.c.title,won,why,turns:g.turns,hints:g.hints,wrong:g.wrong.length,missed:missing(g).length,min:Math.round((Date.now()-g.started)/MIN)});
  g.last=['solution'];
  const parts=(g.c.solution.match(/[^.!?]+[.!?]+["”’)]*\s*/g)||[g.c.solution]).map(x=>x.trim()),short=why==='gave up'&&!/\b(how|why|explain)\b/i.test(asked)?parts.slice(0,3).join(' '):g.c.solution;
  const name=norm(parts[0]).includes(' '+first(K.name).toLowerCase()+' ')?'':`It was ${K.name}. `;
  if(why==='gave up'){tail=pick(['Sure, case closed.','Okay, we\'ll stop there.','Fair enough. Envelope open.'])+' '+name+short;tailStop=null;api.mute=true}
  else{api.mute=true;tail=(won?pick(['You got it. ','That\'s it. Well done, detective. ','Ugh, you\'re right. ']):`Wrong again, and that was your second try. `)+name+g.c.solution+' '+pick(['Another case some time?','Want another one some day?']);tailStop=new RegExp(startOf(g.c.solution))}
  out={cue:` Murder mystery game "${g.c.title}" (make-believe). The case is over. ${won?`They accused ${K.name}, and they are RIGHT.${rating(g)} Tell them they got it, in your own way, in one or two short sentences.`:why==='gave up'?'They stopped, and the app says who did it. Say nothing.':'That was their second wrong name, so they lose. One short, kind-of-smug sentence.'} How it fits together is read out right after your words, so explain nothing and add no facts.`,keep:1};
  setTimeout(()=>stock(),20e3);
 }
 function verdict(g){
  const s=sus(g,g.acc);g.acc='';
  if(s.id===g.c.key.killer){finish(g,true,'solved');return}
  g.wrong.push(s.id);
  if(g.wrong.length>=2){finish(g,false,'two wrong names');return}
  g.stage='play';
  say(g,` They accused ${s.name}, and that is WRONG. ${first(s.name)} is innocent: <<<${s.clear}>>> Tell them, with some satisfaction, that they have exactly one more try, and that the real killer is still in the room.`,['clear:'+s.id],60);tell(`Wrong. ${s.clear} You have one more try, and the real killer is still in the room.`);
 }

 // runs before each of her replies. true = this turn belongs to the mystery, and api.cue / api.turn are set
 async function step(t,tk){
  const s=S();let g=G();
  if(wantsMystery(t)){
   if(g&&g.stage!=='done'&&g.stage!=='writing'&&!/\b(new|another|different|fresh)\b/i.test(t)){
    if(g.stage==='ready'){begin(g.c);open(G());return true}
    g.off=0;g.paused=0;g.at=Date.now();back(g);return true}
   if(g&&g.stage==='writing'){waiting(true);return true}
   return await start(tk);
  }
  // her invitation, if she made one last turn
  const inv=s.mysteryInvite;
  if(inv&&inv.open){inv.open=0;
   if(YES.test(t)&&!/\b(but|no)\b/i.test(t))return await start(tk);
   if(NO.test(t)){inv.next=Date.now()+14*DAY;out={cue:' They turned down the murder mystery. Drop it right away, lightly, and don\'t bring it up again. Carry on with whatever they said.',plain:1};return true}
   inv.next=Date.now()+10*DAY}
  // she was talking about a mystery with no case open, and they went along with it: open a real one
  if(!g||g.stage==='done'){const lastR=[...s.msgs].reverse().find(m=>m.role==='assistant'),l=D.plain(lastR?.content||'');
   if(!g&&/\b(murder mystery|detective|suspects?|the body|the case|the victim)\b/i.test(l)&&!/\b(What sounds good|Which one)\?/.test(l)&&!/\b(riddles?|hangman|rock|scissors|word chain|animal|two truths|trivia|who am i|questions)\b/i.test(t)&&!NOT_PLAY.test(t)&&((YES.test(t)&&/\?/.test(l)&&wordsOf(t)<8)||/\b(set (up )?the scene|describe the scene|the (scene|body|case|victim|suspects?)|let'?s (start|begin|play))\b/i.test(t)))return await start(tk)}
  if(!g){return invite(t)}
  if(g.stage==='writing'){out={cue:' The murder mystery you promised is still being put together, and you know nothing about it yet. It is a game: you write a made-up murder, and they question the suspects and name the killer. They asked for it, so never say they didn\'t, that you misheard or that you aren\'t writing one; if they\'re confused, explain that in one short sentence. Never ask what kind of case they want and never agree to a victim, place or setting they suggest: it\'s already being written, and it\'s a surprise. Otherwise answer them normally. Don\'t start it, set a scene, or describe any case, body, clue or suspect. If they ask, it needs a little longer and you\'ll say when it\'s ready.',plain:1};return true}
  if(g.stage==='ready'){
   const curious=/\b(who|whose|the basics|what happened|what'?s (it|the case|going on)|body|victim|dead|suspects?|case|mystery|murder\w*|start|begin|ready|hear it|hit me|tell me|go on|set the scene|let'?s (go|do|hear|start|begin|play|see))\b/i.test(t),no=NO.test(t)&&!/^\W*(?:\w+\W+){0,2}(wait|hold on)\b/i.test(t)&&!/\?/.test(t),lost=/\?|\b(wait|hold on|what|how)\b/i.test(t),quit=D.leaving&&D.leaving(t)||/\b(later|not (now|tonight|today|yet)|never ?mind|gotta go|no thanks)\b/i.test(t);
   if(!quit&&(YES.test(t)||curious||lost&&/\b(do|supposed|play|work|game|you|this|it)\b/i.test(t)&&!HEAVY.test(t)&&g.off||lost&&/\b(supposed|how does (this|it)|what do i do|what now)\b/i.test(t)||wordsOf(t)<=5&&!no&&!HEAVY.test(t))){begin(g.c);open(G());return true}
   if(quit||no){
    if(/\b(later|tonight|today|yet|gotta go)\b/i.test(t)&&!/\bwho\b/i.test(t)){s.mysteryNext=g.c;s.mystery=null;out={cue:' They don\'t want to start the murder mystery now. Fine: say it\'ll keep, and move on.',plain:1};return true}
    begin(g.c);{const h=G();h.stage='done';h.after=0;h.won=false;h.at=Date.now();const K=sus(h,h.c.key.killer);api.mute=true;tail=`${pick(['Okay, no case then.','Sure, we\'ll skip it.','Fair enough, case closed.'])} In the case I'd written for you, ${h.c.victim.name} was the one who died, and ${K.name} did it.`;out={cue:' They don\'t want to play the murder mystery after all, and the app says who did it. Say nothing.',plain:1}}return true}
   if(!g.off){g.off=1;out={cue:' Your murder mystery is written and ready, it just hasn\'t been opened yet. Answer what they said. The case is real: never say there isn\'t one, that nobody is dead or that you were bluffing. You haven\'t opened it, so describe no body, victim, scene or suspect. In a few words, say it\'s waiting whenever they say go.',plain:1};return true}
   if(RESUME.test(t)){begin(g.c);open(G());return true}
   return false}
  if(g.stage==='done')return afterwards(g,t,tk);
  if(Date.now()-g.at>45*MIN)g.paused=1;
  if(g.paused){
   const named=g.c.sus.some(x=>norm(t).includes(' '+first(x.name).toLowerCase()+' '));
   if(RESUME.test(t)||named){g.paused=0;g.off=0;g.at=Date.now();if(!named){back(g);return true}}
   else{if(!g.nudged&&Date.now()-g.at>HOUR&&wordsOf(t)<8&&!/\?/.test(t)&&!HEAVY.test(t)){g.nudged=1;out={cue:` You two left a murder mystery unfinished ("${g.c.title}"). After you've answered them, you can mention once, in a few words, that it's still open. Don't push it.`,plain:1};return true}
    return false}
  }
  // "something else", "that's enough", "I give up": the case ends and the answer comes out, no hint-or-answer question
  if(D.leaving&&D.leaving(t)&&!/\bhint\b/i.test(t)){g.off=0;finish(g,false,'gave up');return true}
  let r;const early=g.stage==='confirm'||g.stage==='quit';
  try{r=await read(g,t)}catch(e){D.err(e);r=early?{intent:YES.test(t)?'yes':NO.test(t)?'no':'chat',suspect:'',place:'',topic:'other',clues:[]}:guess(g,t)}
  if(tk!==seq)return true; // a newer message took over while this one was being read
  g=G();
  if(r.intent==='chat'){
   api.brief=!HEAVY.test(t);
   g.off=(g.off||0)+1;if(g.off>=4)g.paused=1;
   out={cue:` You are in the middle of a murder mystery game, but this message isn't about it. Answer them in one or two short sentences as yourself. Say nothing about the case, its rooms or its people: no clue, no object, no suggestion of where to look. If it's something serious in their real life, forget the game.`,plain:1};return true}
  g.off=0;g.at=Date.now();g.turns++;
  if(g.stage==='confirm'){
   g.stage='play';
   if(r.intent==='yes'||(r.intent==='accuse'&&(!r.suspect||r.suspect===g.acc))){g.cited=[...new Set([...(g.cited||[]),...r.clues])];verdict(g);return true}
   if(r.intent==='no'){const n=first(sus(g,g.acc).name);g.acc='';say(g,` They took back the accusation of ${n}. Fine, the case stays open. Ask what they want to do next.`,[],30);tell(`Okay, no accusation yet, so that didn't cost you a try. What do you want to check first?`);return true}
   if(r.intent!=='accuse')g.acc=''}
  if(g.stage==='quit'){g.stage='play';if(r.intent==='yes'||r.intent==='give_up'){finish(g,false,'gave up');return true}
   if(r.intent==='no'){say(g,' They decided not to give up. Approve, briefly, and ask what\'s next.',[],25);tell(`Good. What next? ${tip(g)}`);return true}}
  if(r.intent==='ask'&&!/\b(you|your)\b/i.test(t)){const n=norm(t),x=g.c.sus.filter(q=>q.name.split(' ').some(w=>n.includes(' '+w.toLowerCase()+' ')||n.includes(' '+w.toLowerCase()+' s ')));if(x.length===1)r.suspect=x[0].id}
  // "Ivy, where were you?", "ask Ivy about the key", "can I just say Desmond?": the name they say is the person they mean
  {const n=norm(t),named=g.c.sus.filter(q=>q.name.split(' ').some(w=>n.includes(' '+w.toLowerCase()+' ')||n.includes(' '+w.toLowerCase()+' s '))),W=q=>q.name.toLowerCase().split(' ').join('|');
   const whoIs=t.match(/\bwho(?:'s| is| was)\b/i)&&named.length===1&&new RegExp(' who(?: s| is| was) (?:'+W(named[0])+') ').test(n)?named[0]:null;
   if(whoIs){const p=['search'].includes(r.intent)&&place(g,r.place);if(p){await doSearch(g,r,t);tail=`That's ${whoIs.name}, ${whoIs.who}. ${tail}`}else{say(g,' They asked who someone is, and it is read out.',[],30);tell(`That's ${whoIs.name}, ${whoIs.who}. ${tip(g)}`)}return true}
   if(named.length===1&&['ask','chat','think','yes','detail','confront'].includes(r.intent)&&!/\b(ask|talk|question|speak|where)\b/i.test(t)&&/\b(can i (just )?(say|pick|name|accuse)|i('ll| will|'d)? (just )?(say|pick|choose|accuse|name)|i('ll| will|'d) guess|i guess (it'?s|it was)|(my|final) (answer|guess|pick)|i'?m (saying|going with|picking|accusing|naming)|go(ing)? with|lock in)\b/i.test(t)){r.intent='accuse';r.suspect=named[0].id}
   else if(r.intent==='accuse'&&named.length===1)r.suspect=named[0].id;
   else if(['ask','confront','search'].includes(r.intent)){const x=g.c.sus.find(q=>new RegExp('^ (?:hey |okay |ok |so |and |alright |well )*(?:'+W(q)+') (?!was|is|did|has|had|said|says)').test(n)&&/^[^,]{0,25},/.test(t)||new RegExp(' (?:ask|talk to|speak to|speak with|talk with|question|see|find) (?:'+W(q)+') ').test(n));if(x&&r.intent!=='search')r.suspect=x.id}}
  if(['ask','confront'].includes(r.intent)&&/\byou(r|'re)?\b/i.test(t)){let at=-1;for(const q of g.c.sus)for(const w of q.name.split(' ')){const m=[...t.matchAll(new RegExp('(?:^|[.!?,]\\s*|\\b(?:and|so|okay|now|hey|but|um|uh),? )'+w.replace(/[^\w ]/g,'.')+'(?:,|\\?)','gi'))].pop();if(m&&m.index>at&&/\byou/i.test(t.slice(m.index))){at=m.index;r.suspect=q.id}}}
  // "Yvette says he was shouting. Um, Hugo, what was that about?": the last one spoken to answers
  if(['ask','confront'].includes(r.intent)){let at=-1;for(const q of g.c.sus)for(const w of q.name.split(' ')){const m=[...t.matchAll(new RegExp('(?:^|[.!?,]\\s*|\\b(?:and|so|okay|now|hey|but|um|uh),? )'+w.replace(/[^\w ]/g,'.')+',\\s*(?:what|where|who|why|how|when|did|do|does|was|were|is|are|can|tell)\\b','gi'))].pop();if(m&&m.index>at){at=m.index;r.suspect=q.id}}}
  {const m=norm(t).match(/ where(?: s| is| was| did)? ([a-z]+) /),x=m&&g.c.sus.find(q=>q.name.toLowerCase().split(' ').includes(m[1]));if(x&&r.intent==='ask')r.suspect=x.id}
  // "let's check her cabin": a place that can be searched wins over a question about its owner
  if((r.intent==='ask'||r.intent==='think'||r.intent==='detail')&&/\b(check|search|look (in|at|around|inside|through)|go (to|in|into|inside|back)|get in|inside|open|first)\b/i.test(t)||(r.intent==='detail'||r.intent==='think')&&g.c.places.some(p=>norm(t).replace(/^( (okay|ok|alright|um|uh|so|right|fine|yeah|then|the))+ /,' ').startsWith(' '+norm(p.name.replace(/^the /i,'')).trim()+' '))){
   const n=norm(t),last=p=>{const w=norm(p.name).trim().split(' ').pop();return /^(back|front|street|room|house|side|end|out|.{1,3})$/.test(w)?'-':w},p=g.c.places.find(p=>n.includes(' '+norm(p.name.replace(/^the /i,'')).trim()+' ')||(g.c.places.filter(q=>last(q)===last(p)).length===1&&last(p)!=='-'&&n.includes(' '+last(p)+' ')));
   const who=r.suspect||g.cur;if(p&&p.finds.some(f=>!has(g,'find:'+f))&&(!who||has(g,'say:'+who+':notice'))){r.intent='search';r.place=p.id}}
  if(r.intent==='pause'&&/\bback to\b|\bresume\b|\bcontinue\b/i.test(t)){back(g);return true}
  if(r.intent==='accuse'&&!g.c.sus.some(q=>q.name.split(' ').some(w=>norm(t).includes(' '+w.toLowerCase())))&&!/\b(he|she|him|her)\b/i.test(t))r.suspect='';
  if(r.intent==='accuse'&&(/\b(are you saying|yes or no|tell me (if|whether)|straight answer)\b/i.test(t)||/\b(then|before) i('?m| am|'?ll)? (gonna |going to )?accus/i.test(t)||/\?/.test(t)&&/\bor\b/i.test(t)&&g.c.sus.filter(q=>norm(t).includes(' '+first(q.name).toLowerCase()+' ')).length>1))r.intent='think'; // fishing for the answer, not naming anyone
  switch(r.intent){
   case'ask':await doAsk(g,r,t);break;
   case'confront':await doConfront(g,r,t);break;
   case'search':await doSearch(g,r,t);break;
   case'accuse':{const x=sus(g,r.suspect||'');
    if(!x){say(g,` They want to accuse someone but it isn't clear who. Ask for the name: ${listOf(g.c.sus.map(y=>y.name))}.`,[],30);api.mute=true;tail=`Which one? There's ${listOf(g.c.sus.map(y=>first(y.name)))}.`;break}
    if(g.wrong.includes(x.id)){say(g,` They accused ${x.name} again, who has already been cleared: <<<${x.clear}>>> It doesn't cost them a try.`,[],35);tell(`You tried ${first(x.name)} already. ${x.clear} That one doesn't cost you a try.`);break}
    g.acc=x.id;g.stage='confirm';g.cited=r.clues;
    api.mute=true;tail=`${x.name}. ${g.wrong.length?'This is your last try':'You get two tries, and this would be the first'}. Is that your final answer?`;say(g,` They're accusing ${x.name}. Don't react to whether it's right: you don't know. Say the name back clearly, warn them ${g.wrong.length?'this is their last try':'they only get two tries'}, and ask if that's final and what gave ${first(x.name)} away.`,[],40);break}
   case'think':if(await doThink(g,t))break;api.brief=true;say(g,` They're thinking out loud${/\byou\b/i.test(t)?' or asking what you think':''}. Be a sharp rival detective: react to their reasoning, or give your own hunch if they ask, and call it a hunch. Base it only on this: ${notes(g)} If they ask to check something or someone they haven't seen yet (clothes, hands, pockets, a room), don't describe it: tell them who or where to go to find out. Don't declare anything solved. ${SHARED} ${unseen(g)}`,[],40);break;
   case'detail':await doDetail(g,t);break;
   case'suspects':say(g,` They asked who the suspects are. They are read out right after your words (<<<${people(g)}>>>), so don't name them yourself: give a short lead-in only, under 12 words.`,[],25);api.one=true;tell(`${people(g)}.`);break;
   case'lost':if((g.told0||/\?/.test(t))&&await doThink(g,t))break;g.told0=1;say(g,` They're lost, so make it simple and don't tease. They're the detective. ${g.c.victim.name}, ${g.c.victim.who}, was killed ${g.c.when}. The suspects: <<<${people(g)}>>> They can talk to any of them or search ${g.c.places[0].name}. Suggest one thing to do next: ${hintFor(g)}`,[],85);tell(`You're the detective, and it's simple. ${g.c.victim.name}, ${mid(g.c.victim.who)}, was killed ${mid(g.c.when)}. The suspects: ${people(g)}. Talk to them, search the rooms, and tell me who did it when you're sure. ${tip(g)}`);break;
   case'hint':g.hints++;if(t.split(/\s+/).length>8&&await doThink(g,t,` They want a hint, so work this one in, plainly: ${hintSay(g)}`))break;say(g,` They want a hint. ${hintFor(g)} Tease them a little for asking.`,[],40);tell(pick(['Fine, a hint.','Okay, one hint.','All right, listen.'])+' '+hintSay(g));break;
   case'recap':if(g.got.length>2&&await doThink(g,t,' They want a recap. If they ask for something in particular (who has a mark, who said what), go through that person by person and leave nobody out who has it. Otherwise: who died and when, what the killer left behind, and the strongest thing against each person so far.',true))break;say(g,` They want a recap. The dead person: ${g.c.victim.name}, ${g.c.victim.who}, ${g.c.when}. Suspects: ${people(g)}. What they know so far: ${notes(g)} Give them the four points that matter most in four short sentences, without concluding anything, and finish every sentence. Then say the case file on the screen has the rest.`,[],70);{const f=['crack','clear','find','say'].flatMap(k=>g.got.filter(x=>x.startsWith(k+':')&&!x.endsWith(':notice')).reverse()).slice(0,4);tell(`${g.c.victim.name}, ${mid(g.c.victim.who)}, was killed ${mid(g.c.when)}. ${f.length?f.map(x=>dotted(factLine(g,x))).join(' ')+' The rest is in the case file on your screen.':'You haven\'t found anything yet. '+tip(g)}`)}break;
   case'places':g.told=1;if(t.split(/\s+/).length>9&&!/\b(where|which (rooms?|places?)|what (rooms?|places?)|search|look around)\b/i.test(t)&&await doThink(g,t))break;say(g,` They want to know where they can look: <<<${g.c.places.map(p=>p.name+(p.finds.every(f=>has(g,'find:'+f))?' (done)':'')).join(', ')}>>>`,[],40);{const l=g.c.places.filter(p=>!p.finds.every(f=>has(g,'find:'+f)));tell(l.length?`You can still look around ${listOf(l.map(p=>p.name))}.`:'You\'ve searched everywhere there is.')}break;
   case'repeat':if(t.split(/\s+/).length>8&&/\b(who|what|where|which|why|how)\b[^.!?]*\?/i.test(t.replace(/\bwhat\?/gi,''))&&await doThink(g,t))break;{const f=g.last.filter(x=>x!=='opening');if(!f.length){if(g.last.includes('opening')){open(g);break}const l=[...S().msgs].reverse().find(m=>m.role==='assistant'),was=D.plain(l?.content||'');say(g,' They want to hear the last thing again. It is read out right after your words, so say only two or three words.',[],25);api.one=true;tail=was;tailStop=null;break}say(g,` They want to hear that again: <<<${f.map(x=>factLine(g,x)).join(' ')}>>>`,f,70);tell(f.map(x=>dotted(factLine(g,x))).join(' '));break}
   case'rules':if((g.ruled||t.split(/\s+/).length>14)&&await doThink(g,t))break;g.ruled=1;say(g,` They asked how this works. <<<Talk to anyone, search anywhere, and put what you find to people. What you find is always true. Innocent people may hide something about themselves, but they don't lie about anyone else. The killer lies about whatever they like. Two tries to name the killer, and hints if you ask.>>>`,[],75);tell('Talk to anyone, search anywhere, and put what you find to people. The clues are always true. Innocent people may hide something about themselves, but only the killer lies about the rest. You get two tries to name the killer, and hints if you ask. The answer was fixed before you started.');break;
   case'give_up':if(/\bhint\b/i.test(t)){g.stage='quit';say(g,' They sound ready to give up. Ask, once, if they want the answer or a hint.',[],30)}else finish(g,false,'gave up');break;
   case'pause':g.paused=1;g.nudged=1;say(g,' They want to stop for now. Say the case will keep, and that they can say "back to the case" whenever they like.',[],30);tell('The case will keep. Say "back to the case" when you want it.');break;
   default:if(/\?|\b(confused|lost|wait)\b/i.test(t)&&await doThink(g,t))break;say(g,` It isn't clear what they want to do in the case. Ask, in a few words: question someone, search somewhere, or name the killer?`,[],30);tell('Do you want to question someone, search somewhere, or name the killer?');
  }
  if(g.stage==='play'&&!g.told&&g.turns>=1&&r.intent==='ask'){g.told=1;if(tail)tail+=` You can also look around: ${where(g)}.`;else out.cue+=` At the very end, mention in passing the places they can search: ${where(g)}.`}
  if(g.stage==='play'&&!missing(g).length&&!g.ripe){g.ripe=1;if(tail&&api.mute)tail+=' I think you\'ve seen everything you need to name someone.';else out.cue+=' Also let them know, in a few words, that you think they\'ve seen everything they need to name someone.'}
  return true;
 }
 // what she must not fill in for herself
 const unseen=g=>{const x=g.c.sus.filter(q=>!has(g,'say:'+q.id+':notice')).map(q=>q.name);return x.length?`Nobody has met these people yet: ${listOf(x)}. Say nothing about how they look, act or feel, or where they were.`:''};
 const notes=g=>g.got.length?g.got.map(f=>factLine(g,f)).join(' '):'nothing yet.';
 function back(g){say(g,` They're back on the case. Remind them where they were in two sentences: ${g.c.victim.name}, ${g.c.victim.who}, killed ${g.c.when}. Suspects: ${people(g)}. ${g.got.length?'Lately they learned: '+g.got.slice(-3).map(f=>factLine(g,f)).join(' '):'They have only just started.'} Then ask what they want to do.`,[],75);const l=g.got.filter(f=>!f.endsWith(':notice')).slice(-2);tell(`Where were we. ${g.c.victim.name}, ${mid(g.c.victim.who)}, was killed ${mid(g.c.when)}. ${l.length?'Last you heard: '+l.map(f=>dotted(factLine(g,f))).join(' '):`The suspects: ${people(g)}.`} What next?`)}
 async function start(tk){
  const s=S();s.game=null;
  let L=s.mysteryNext;s.mysteryNext=null;
  if(L){begin(L);open(G());return true}
  s.mystery={stage:'writing',at:Date.now()};waiting();
  const mine=tk;let done=false;
  const ready=()=>{if(done)return;done=true;const g=G();if(!g||g.stage!=='writing')return;
   const c=S().mysteryNext||backup();S().mysteryNext=null;
   if(!c){S().mystery=null;D.save();D.announce('I can\'t come up with a murder I\'m happy with. Give me a while and ask me again.','annoyed');return}
   S().mystery={stage:'ready',c,at:Date.now()};D.save();ui();
   D.announce(pick(['All right, it\'s ready. Someone\'s dead, and it\'s your problem now. Shall we?','Okay. I have a body and a room full of liars. Ready when you are.','Done. It\'s a good one, too. Want to begin?']),'smug')};
  stock(true).then(ready,ready);setTimeout(ready,D.waitMs||170e3); // a backup case steps in if writing takes too long
  return true;
 }
 function waiting(again){out={cue:' They want to play a murder mystery, and you\'re putting a brand new case together. How long it takes is read out right after your words. Say a few words with some relish, under 8. Don\'t make up any part of the case.',plain:1};tail=again?'It\'s still coming together. Another minute or so, and I\'ll tell you when.':'A good murder takes me about two minutes. Keep talking to me, and I\'ll say when it\'s ready.'}
 async function afterwards(g,t,tk){
  g.after++;
  const about=g.after<=2&&/\?|\bwait\b/i.test(t)||/\b(you (said|told|made)|made (it|that|this) up|random|solution|answer|fair|case|mystery|killer|murder\w*|clues?|alibi|how|why|what about|solution|envelope|suspects?)\b/i.test(t)||g.c.sus.some(x=>norm(t).includes(' '+first(x.name).toLowerCase()+' '));
  if(Date.now()-g.at>15*MIN||g.after>12){S().mystery=null;return false}
  if(g.after===1&&YES.test(t)&&wordsOf(t)<=6&&!/\?/.test(t)||/\b(another|new|next) (one|case)\b|\bplay again\b/i.test(t)){S().mystery=null;return await start(tk)}
  if(g.after===1&&NO.test(t)&&!/\?|\b(wait|hold on)\b/i.test(t)){S().mystery=null;return false}
  if(!about&&!/\b(he|she|him|her|they|them)\b/i.test(t))return false;
  {const c=g.c,l=[...S().msgs].reverse().find(m=>m.role==='assistant'),K=sus(g,c.key.killer);
   try{const j=await ask(`A spoken murder mystery game that Reina wrote and told has just ended. The solution, fixed from the start: ${c.solution} The killer: ${K.name}. The victim: ${c.victim.name}, ${c.victim.who}. The suspects: ${people(g)}. The facts: ${c.opening} ${c.places.map(p=>p.finds.map(f=>c.finds[f].text).join(' ')).join(' ')} ${c.sus.map(x=>`${x.name}: ${x.say.notice} "${x.say.alibi}" "${x.say.saw}"${x.crack?` Later: "${x.crack}"`:''}${x.clear?' '+x.clear:''}`).join(' ')}\nWhat the player had found out: ${notes(g)}\nHow it ended: ${g.won?'they solved it':g.wrong.length>1?'two wrong names':'they stopped, so she told them the answer'}.\nReina's last words: "${D.plain(l?.content||'').slice(-300)}"\nThe player says: "${t.slice(0,300)}"\nabout: true only if that is about the case or the game.\nreply: if about, what Reina says, one or two spoken sentences, under 40 words, dry and warm. Answer exactly what they asked, from these facts. The solution never changes: never doubt it, never point at anyone else, never say it was random or made up on the spot. If they feel robbed because they saw no clues, say they stopped before looking, and name one clue that points to ${first(K.name)}, unless you already did. If they want out or are done with it, just let it go in a few words, with no clue. If Reina promised something else before it started, own up to that. If they don't know who someone is, say it was the mystery you were playing and who that person was in it. If the facts don't say, say the case never told. Nobody can be questioned any more. Empty if not about.`,obj({about:{type:'boolean'},reply:str}),{timeout:9e3});
    if(!j.about)return false;
    if(j.reply){out={cue:` The murder mystery "${c.title}" is over, and the app answers what they asked about it. Say nothing.`,cap:70};tell(dotted(String(j.reply)));return true}}catch(e){D.err(e)}}
  const c=g.c;
  out={cue:` The murder mystery "${c.title}" is over, and they're still talking about it. You've read the envelope now, so you can answer anything about it. The answer: ${c.solution} The facts: ${c.places.map(p=>p.finds.map(f=>c.finds[f].text).join(' ')).join(' ')} ${c.sus.map(x=>`${x.name}: ${x.say.notice} "${x.say.alibi}" "${x.say.saw}"${x.crack?` Later: "${x.crack}"`:''}${x.clear?' '+x.clear:''}`).join(' ')} Stick to these facts; if the answer isn't in them, say the case never told us. The investigation is closed: nobody can be questioned and nothing can be searched any more, so if they want to, say it's too late for that and offer a new case. If they ask who the suspects were, name all of them: ${people(g)}. If their message isn't about the case at all, just answer it normally. Under 45 words. Say plainly what the facts say, and never that something was made up or added.`};
  return true;
 }

 /* ----- Reina brings it up herself: off until the user turns it on in Settings ----- */
 function invite(t){
  const s=S(),v=s.mysteryInvite||(s.mysteryInvite={on:false,next:0,open:0});
  if(!v.on||Date.now()<(v.next||0)||!s.mysteryNext||s.game||s.pad||s.userCount<20)return false;
  const last=s.msgs[s.msgs.length-1];
  const fits=wordsOf(t)<14&&!HEAVY.test(t)&&(/\b(bored|boring|nothing (to do|much)|what should we do|entertain me|kill(ing)? time)\b/i.test(t)||(last&&last.gap&&last.gap>=3&&!/\?/.test(t)));
  if(!fits)return false;
  v.next=Date.now()+5*DAY;v.trying=1;
  out={cue:' Respond to them first. Then, in one short line of your own, invite them to a murder mystery you\'ve prepared: something like having a body in the library and nobody competent to solve it, in fresh words. Ask once and leave it at that. If they opened with something that needs a real answer, skip the invitation.',plain:1};
  return true;
 }

 // public: called once per user message, before her reply is written
 api.cue='';
 api.prep=async t=>{
  api.turn=false;api.brief=api.one=api.mute=false;api.ban=null;api.cue='';api.tail='';api.tailStop=null;tail='';tailStop=null;out=null;const s=S(),tk=++seq;
  // the same message coming round again (she was interrupted before answering, or they kept talking): undo and redo it whole
  const idx=s.msgs.length-1,pack=()=>JSON.stringify([s.mystery||null,s.mysteryNext||null,s.mysteryInvite||null,s.mysteryStats||null,s.game||null]);
  if(snap&&snap.idx===idx){const st=s.mystery?.stage;
   // a case being written, or that has just become ready, isn't undone
   if(!(st==='writing'||(st==='ready'&&snap.writing)))[s.mystery,s.mysteryNext,s.mysteryInvite,s.mysteryStats,s.game]=JSON.parse(snap.was);
   t=(s.msgs[idx]||{}).content||t}
  else snap={idx,was:pack()};
  const g=G();
  if((s.game||D.otherGame(t))&&!wantsMystery(t)){if(g&&g.stage==='play')g.paused=1;return false} // another game is on
  if(g&&g.stage==='play'){ // did last turn's clue actually get said? if she was cut off or skipped it, it comes first now
   const lastR=[...s.msgs].reverse().find(m=>m.role==='assistant'),said=D.plain(lastR?.content||'');
   g.redo=(g.last||[]).filter(f=>/^(find|say|crack|clear):/.test(f)&&carried(factText(g,f),said)<0.34&&!(g.redone||[]).includes(f));
  }
  asked=t;let mine=false;try{mine=await step(t,tk)}finally{if(tk===seq){snap.writing=s.mystery?.stage==='writing';D.save()}}
  if(tk!==seq)return true;
  if(!mine||!out)return false;
  const h=G();
  if(h&&h.stage==='play'&&h.redo&&h.redo.length&&!out.plain){const f=h.redo.filter(x=>!(h.last||[]).includes(x));h.redone=[...(h.redone||[]),...h.redo];if(f.length)out.cue+=` They may not have heard this from last turn, so fit it in first, briefly: <<<${f.map(x=>factLine(h,x)).join(' ')}>>>`}
  api.cue=out.cue;api.tail=tail;api.tailStop=tailStop;api.cap=tail&&!out.keep?Math.min(out.cap||95,55):out.cap||95;api.turn=!out.plain;D.save();return true;
 };
 // public: called once her reply is complete
 api.after=text=>{const v=S().mysteryInvite;if(v&&v.trying){v.trying=0;v.open=/\b(murder|mystery|body|corpse|case|killer|detective|dead)\b/i.test(text)&&!/\b(20 questions|trivia duel|Who Am I)\b/i.test(text)?1:0;D.save()}ui()};
 // public: a line for the note-taker, so nothing from a case is remembered as the user's real life
 api.memoryNote=()=>{const g=G();return g&&g.c?`\nThey have been playing a made-up murder mystery game. Ignore everything from it: ${[g.c.victim.name,...g.c.sus.map(s=>s.name)].join(', ')} are invented characters, and accusations, alibis and crimes in it are not real. At most note that they enjoy these games.`:''};
 // public: short answers like a suspect's name, right after she said that name, are the player and not her echo
 api.expects=t=>{const g=G();if(!g||g.paused)return false;const n=norm(t);
  if(['confirm','quit','ready','done'].includes(g.stage)&&(YES.test(t)||NO.test(t)))return true;
  if(g.stage!=='play'&&g.stage!=='confirm')return false;
  return[...g.c.sus.flatMap(s=>s.name.split(' ')),...g.c.places.map(p=>p.name.replace(/^the /i,''))].some(w=>n.includes(' '+norm(w).trim()+' '))};
 api.reset=()=>{S().mystery=null;if(S().mysteryInvite)S().mysteryInvite.open=0;snap=null;ui()};
 api.stock=stock;

 /* ---------- the case file on screen: only what the player has already heard ---------- */
 let box=null,isOpen=false;
 function el(tag,cls,text){const e=doc.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
 function ui(){
  if(!doc)return;const g=G(),on=g&&g.c&&(g.stage==='play'||g.stage==='confirm'||g.stage==='quit'||g.stage==='done')&&!(g.paused&&Date.now()-g.at>DAY);
  if(!box){const at=doc.getElementById('log');if(!at||!on)return;
   const st=el('style');st.textContent=`.cf{border-bottom:1px solid var(--line);background:var(--deep);flex:none}
.cf>button{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:0 14px;background:none;border:0;cursor:pointer;text-align:left;font-size:14px}
.cf>button:focus-visible{outline:2px solid var(--gold);outline-offset:-2px}
.cf .n{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--gold)}.cf .k{color:var(--mute);font-size:13px;white-space:nowrap}
.cf.open{flex:0 1 auto;min-height:0;display:flex;flex-direction:column}.cf.open>button{flex:none}.cf.open+#log{flex:1 0 110px}
.cfb{min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:2px 14px 14px;font-size:14px;line-height:1.45}
.cfb h3{margin:12px 0 2px;font:600 18px/1.25 "Cormorant Garamond",Georgia,serif}.cfb h3 small{font:400 13px Inter,system-ui,sans-serif;color:var(--mute);margin-left:6px}
.cfb p{margin:2px 0;color:var(--ink)}.cfb p.q{color:var(--mute)}.cfb h3.x{text-decoration:line-through;text-decoration-color:var(--mute);color:var(--mute)}`;
   doc.head.append(st);box=el('div','cf');box.id='caseFile';at.before(box)}
  box.hidden=!on;if(!on)return;
  box.className='cf'+(isOpen?' open':'');const top=box.querySelector('.cfb')?.scrollTop||0;box.textContent='';const c=g.c,fs=finds(g).length,tot=FIND_KEYS.length;
  const b=el('button');b.type='button';b.setAttribute('aria-expanded',isOpen);b.append(el('span','n',c.title),el('span','k',g.stage==='done'?(g.won?'Solved':'Closed'):fs+' of '+tot+' clues'),el('span','k',isOpen?'Hide':'Case file'));
  b.addEventListener('click',()=>{isOpen=!isOpen;ui()});box.append(b);
  if(!isOpen)return;
  const d=el('div','cfb');
  d.append(el('p','q',`${c.victim.name}, ${c.victim.who}. Killed ${c.when}.`));
  if(g.stage==='done')d.append(el('h3','','What happened'),el('p','',c.solution));
  for(const s of c.sus){const h=el('h3',g.wrong.includes(s.id)?'x':'',s.name);h.append(el('small','',s.who));d.append(h);
   const fs=g.got.filter(f=>f.split(':')[1]===s.id&&!f.startsWith('find:'));
   if(!fs.length)d.append(el('p','q','Not questioned yet.'));
   for(const f of fs){const [k,,w]=f.split(':');d.append(el('p',k==='say'&&w!=='notice'?'q':'',k==='clear'||w==='notice'?factText(g,f):'“'+factText(g,f)+'”'))}}
  for(const p of c.places){const h=el('h3','',p.name[0].toUpperCase()+p.name.slice(1));d.append(h);const f=p.finds.filter(x=>has(g,'find:'+x));
   if(!f.length)d.append(el('p','q','Not searched yet.'));f.forEach(x=>d.append(el('p','',c.finds[x].text)))}
  box.append(d);d.scrollTop=top;
 }
 function settings(){const at=doc&&doc.getElementById('mwt')?.closest('label');if(!at)return;
  const v=S().mysteryInvite||(S().mysteryInvite={on:false,next:0,open:0});
  const l=el('label','chk'),i=el('input');i.type='checkbox';i.id='mysteryInvite';i.checked=!!v.on;
  i.addEventListener('change',()=>{const x=S().mysteryInvite;x.on=i.checked;x.next=0;D.save();if(i.checked)stock()});
  l.append(i,doc.createTextNode(' Let Reina suggest a murder mystery now and then. You can always ask her for one yourself.'));at.after(l)}
 try{const g=G();if(g&&g.stage==='writing'){S().mystery=null}settings();ui()}catch(e){D.err(e)}
 if(doc)setTimeout(()=>stock(),45e3);
 return api;
}
