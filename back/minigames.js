// Small spoken games the app runs: riddles, rock paper scissors, the animal chain, hangman, and two truths and a lie the other way round.
// Same rule as the big ones: the app holds the answer, the throw and the score, and reads the exact lines out after her words.
const norm=t=>' '+String(t||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim()+' ';
const pick=a=>a[Math.floor(Math.random()*a.length)];
const N=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
const RIDDLES=[
['The more you take, the more you leave behind. What are they?','footsteps',['footstep','steps','footprints','footprint'],'You make them without thinking, and sand keeps them best'],
['What has hands but can\'t clap?','a clock',['clock','watch'],'It hangs on a wall and never stops nagging you'],
['What gets wetter the more it dries?','a towel',['towel'],'You reach for it right after a shower'],
['I speak without a mouth and hear without ears. I have no body, but I come alive in a canyon. What am I?','an echo',['echo'],'Shout, and I answer'],
['What has a neck but no head?','a bottle',['bottle'],'It holds wine rather well'],
['What can travel around the world while staying in a corner?','a stamp',['stamp','postage stamp'],'It needs a letter to get anywhere'],
['What has cities but no houses, forests but no trees, and rivers but no water?','a map',['map','atlas'],'You fold it badly and unfold it again when you\'re lost'],
['What goes up but never comes down?','your age',['age','my age'],'You get one more every birthday'],
['What has teeth but can\'t bite?','a comb',['comb'],'It spends its mornings in your hair'],
['What can you catch but not throw?','a cold',['cold','the flu','flu'],'Winter is the season for it'],
['What has one eye but can\'t see?','a needle',['needle','sewing needle'],'You\'d pass a thread through it'],
['What is full of holes but still holds water?','a sponge',['sponge'],'It lives by the kitchen sink'],
['What breaks the moment you say its name?','silence',['silence','the silence','quiet'],'Libraries are proud of theirs'],
['What belongs to you, but other people use it more than you do?','your name',['name','my name'],'You were given it before you could object'],
['What building has the most stories?','a library',['library'],'My favorite kind of building, which should tell you everything'],
['What runs but never walks, and has a mouth but never talks?','a river',['river','stream'],'Follow it long enough and you reach the sea'],
['What gets bigger the more you take away from it?','a hole',['hole'],'A shovel is how you start one'],
['What can fill a room but takes up no space?','light',['light'],'You flip a switch for it'],
['What has a thumb and four fingers but isn\'t alive?','a glove',['glove','mitten'],'You lose one of them every winter'],
['What has words but never speaks?','a book',['book'],'You turn it one page at a time'],
['What kind of band never plays music?','a rubber band',['rubber band','elastic band'],'There\'s one at the back of every office drawer'],
['The more of this there is, the less you see. What is it?','darkness',['darkness','dark','fog','the dark'],'It arrives every evening'],
['What can you keep after giving it to someone?','your word',['word','your word','a promise','promise'],'Decent people don\'t break it'],
['What has legs but doesn\'t walk?','a table',['table','chair','desk'],'You probably eat dinner at it'],
['What goes through towns and over hills but never moves?','a road',['road','street','highway','path'],'Your car would be useless without it'],
['I\'m tall when I\'m young and short when I\'m old. What am I?','a candle',['candle'],'Birthdays need several of me'],
['What month has twenty-eight days?','all of them',['all of them','all','every month','all twelve','every one'],'Count the days in July, slowly'],
['What comes once in a minute, twice in a moment, but never in a thousand years?','the letter M',['letter m','the letter m',' m '],'Look at how the words are spelled'],
['What two things can you never eat for breakfast?','lunch and dinner',['lunch and dinner','dinner and lunch'],'Think about what the other meals are called'],
['What can\'t be used until it\'s broken?','an egg',['egg','eggs'],'It comes twelve to a box']];
const ANIMALS='aardvark albatross alligator alpaca ant anteater antelope armadillo baboon badger bat bear beaver bee bison boar buffalo butterfly camel cat cheetah chicken chimpanzee chipmunk cobra cougar cow coyote crab crane crocodile crow deer dingo dog dolphin donkey dove dragonfly duck eagle earthworm eel egret elephant elk emu falcon ferret finch flamingo fox frog gazelle gecko gerbil gibbon giraffe gnu goat goose gorilla grasshopper hamster hare hawk hedgehog heron hippo horse hyena ibex ibis iguana impala jackal jaguar jellyfish kangaroo kingfisher kiwi koala lemur leopard lion lizard llama lobster lynx macaw magpie manatee meerkat mole mongoose moose mosquito mouse narwhal newt nightingale numbat ocelot octopus opossum orangutan ostrich otter owl oyster panda panther parrot peacock pelican penguin pig pigeon platypus porcupine python quail quokka rabbit raccoon rat raven reindeer rhino salamander salmon scorpion seahorse seal shark sheep skunk sloth snail snake sparrow spider squid squirrel starfish stork swan tapir tarantula termite tiger toad tortoise toucan trout turkey turtle urchin vole vulture wallaby walrus warthog wasp weasel whale wolf wombat woodpecker xerus yak zebra'.split(' ');
const WINS={rock:'scissors',scissors:'paper',paper:'rock'},DOES={rock:'Rock breaks scissors',scissors:'Scissors cut paper',paper:'Paper covers rock'};
// hangman words, each with a hint
const WORDS=[['planet','You\'re standing on one'],['garden','Things grow there, if you remember to water them'],['castle','Thick walls, a gate and terrible heating'],['lantern','You carry it into the dark'],['pepper','It sits on the table next to the salt'],['window','You look through it'],['blanket','You steal it from whoever sleeps next to you'],['kitchen','A room with a stove'],['violin','It has four strings and a bow'],['monkey','It climbs, and it steals your lunch'],['bridge','It gets you over the water'],['rocket','It leaves the planet in a hurry'],['library','Quiet, please'],['pirate','He has a ship and no manners'],['candle','It gets shorter the longer it works'],['jacket','You grab it when it\'s cold'],['dragon','It guards gold and breathes fire'],['cookie','It goes well with milk'],['island','Water on every side'],['compass','It always knows north'],['umbrella','You forget it on the only day you need it'],['pumpkin','It gets a face in October'],['sandwich','Lunch between two slices'],['treasure','X marks the spot'],['penguin','A bird dressed for dinner'],['thunder','You hear it after the flash'],['butter','It goes on toast'],['museum','Old things behind glass'],['winter','The cold one'],['pillow','You put your head on it'],['camera','It keeps a moment for you'],['volcano','A mountain with a temper'],['guitar','Six strings, usually'],['mirror','It shows you yourself'],['wizard','Pointy hat, long beard'],['turtle','It carries its house around']];
const HANG_BAN=/\b(letters?|blanks?|wrong|left|one|two|three|four|five|six|seven|yes|yep|no|nope|right|correct|word|spots?|guess(es)?|there'?s|there is|hint)\b|\b[B-HJ-Z]\b/;
const HANG_LIVES=6,NTH=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
// what she may not add around the lines the app reads out
const RPS_BAN=/\b(rock|paper|scissors?|shoot|scores?|lead|ahead|draw|tie[ds]?|zero|one|two|three|won|win|mine|yours|round|threw|had)\b/i;
// a lead-in to a riddle can't sound like part of it
const RIDDLE_BAN=/\?|\b(think|guess|what|who|hints?|clues?|the (more|less)|i (have|am|speak|run)|it (has|is|can)|has|belongs?)\b/i;
const chainBan=said=>new RegExp('\\b('+ANIMALS.filter(x=>x!==said).join('|')+')s?\\b|\\b(starts?|ends?) (with|in|on)\\b|\\bletter\\b|\\byour turn\\b|\\b(gives you|you (need|owe|want)|your next)\\b|\\b(an?|on|with) ["“]?[B-Z]["”]?(?![a-z\'])','i');
const str={type:'string'},bool={type:'boolean'},obj=p=>({type:'object',properties:p,required:Object.keys(p),additionalProperties:false});
const NAMES={riddle:'riddle',rps:'rock paper scissors match',chain:'animal game',hang:'hangman round',mine:'round of two truths and a lie, where they tell and you guess,',trivia:'trivia duel'};
const START={
 riddle:/\b(give|tell|hit|ask|got|have|know|do|try|another|want|play|let'?s|how about)\b[^.?!]{0,20}\briddles?\b|\briddle me\b|^\W*(a )?riddle\W*$/i,
 rps:/\brock,? ?paper,? ?(and |or )?scissors?\b/i,
 chain:/\b(animal|word) (game|chain)\b[^?]*|\blast letter\b[^.?!]*\b(first|next|starts?|becomes?)\b/i,
 hang:/\bhang ?man\b/i,
 mine:/\btwo truths( and| &)? a lie\b/i};
const MINE=/\b(you guess|you have to guess|guess mine|i('| wi)ll (do|go|tell|give|say)|i('| ha)ve got|my turn|i go first)\b/i;
const AGAIN=/\brematch\b|\banother (one|round)\b|^\W*(?:(?:um|uh|ha|okay|ok|well)\W+)*(yes|yeah|yep|sure|again|another|one more|next|go again|rematch|let'?s go|play again)\b/i;
// "ha, sure. Okay, hit me with another one, a good one": a clear ask, however long the sentence around it
const MORE=/\brematch\b|\banother (one|round|riddle|game|word)\b|\bone more\b(?! (thing|question|time i|day|week|minute|sec))|\b(play|go) again\b|\b(harder|easier|tougher|better|new|next) (one|riddle|round|word)\b|\b(next|new) (riddle|round|game|word)\b/i;
const MORE_NOT=/\b(no|not|don'?t|do not|never|nah|maybe) [^.!?,]{0,18}\b(rematch|another|one more|again|harder|easier|next)\b|\b(rematch|another one|another round|one more|again)\b[^.!?]{0,20}\b(later|tomorrow|next time|another (day|time)|some ?time)\b/i;
// clause by clause: "one more, but harder, I'm not gonna get that again" is a yes
export const wantsMore=t=>String(t||'').split(/[.!?,;]+/).some(c=>MORE.test(c)&&!MORE_NOT.test(c));
// riddles that take some thought, for "a hard one"
const HARD=['silence','your word','the letter M','a stamp','a candle','darkness','your name','a hole','your age'];
// "I'm not doing another round" is a no, although it has "another round" in it
// a game's name in talk about the last one ("who picks a vacuum for twenty questions?", "did we do a riddle?") doesn't start it
export const ABOUT_LAST=/\bwho (?:even |the hell )?(?:picks|chooses|does|would (?:even )?(?:pick|choose))\b|\bdid (?:we|you|i)(?: just| even)? (?:do|play|have|finish|answer)\b|\b(?:didn'?t|never) (?:even )?(?:answer|finish) (?:the|that)\b/i;
export const NO_MORE=/\b(?:i'?m not|i am not|not (?:doing|playing|up for|in the mood for)|don'?t (?:want|wanna|need|feel like)|do not want|no more|won'?t (?:do|play)|never (?:doing|playing)|done with)\b(?![^.!?,;]*\b(?:los\w+|fall\w*|get\w*)\b)[^.!?,;]{0,18}\b(?:another|rematch|rounds?|one more|games?|again)\b/i;
const NO=/\b(no|nah|nope|not now|i'?m (good|done)|enough|later)\b/i;

export function createMini({S,save,ask,err=()=>{},keep=()=>{}}){
 const s=()=>S,put=g=>{S.game={at:Date.now(),...g};save()};
 const over=(kind,fin='')=>{keep(S.game);S.game=null;S.mini={kind,at:Date.now(),fin,turns:0};save()};
 const OPEN=' Your part is one short lead-in, under 12 words.';
 const line=(cue,tail,len='short',ban=null)=>({cue,tail,len,ban});
 // a result she'd only muddle by reacting to it: the app says all of it
 const flat=(tail)=>({cue:' The game goes on, and the app says this turn\'s line for you. Say nothing.',tail,len:'short',ban:null,mute:true});
 let after=''; // what she has to know in the few messages after a game ended
 // they got talking about something else: the game waits with its score, and she doesn't play it on her own
 function paused(g){if(g.idle>9)S.game=null;else after=` The ${NAMES[g.kind]} is on hold while you talk, and it goes on as soon as they make a move. Don't play it yourself: no throw, riddle, letter, animal, score or winner of your own.`;save();return null}
 // hangman: the app holds the word, checks the letters, counts the misses and reads out how the word looks
 const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1],cap=x=>x[0].toUpperCase()+x.slice(1);
 const shown=g=>[...g.word].map(c=>g.hit.includes(c)?c.toUpperCase():'blank').join(', ')+'.',lives=g=>`${cap(N[g.miss])} wrong, ${N[HANG_LIVES-g.miss]} left.`;
 async function newHang(t='',more=false){const used=S.hangUsed||[];let pool=WORDS.filter(w=>!used.includes(w[0]));if(!pool.length){S.hangUsed=[];pool=WORDS}
  const w=pick(pool);S.hangUsed=[...(S.hangUsed||[]),w[0]].slice(-30);put({kind:'hang',word:w[0],hint:w[1],hit:[],bad:[],miss:0,idle:0});
 const m=more&&t.match(/(?:^|[\s,.])([a-z])[\s.?!]*$/i);if(m&&!/^[ai]$/.test(m[1])){const r=await hang(S.game,m[1]+'.');r.tail=`${cap(N[w[0].length])} letters. ${cap(N[HANG_LIVES])} wrong guesses and you lose. ${r.tail}`;return r}
  return line(` Game started: hangman. You have a word in mind, but you don't know it: the app keeps it. Its length and the rules are read out right after your words, so mention neither.${OPEN}`,`${cap(N[w[0].length])} letters. ${cap(N[HANG_LIVES])} wrong guesses and you lose.${/\bhint\b/i.test(t)?` Your hint: ${w[1]}.`:''} First letter?`,'short',HANG_BAN)}
 async function hang(g,t){
  let j={kind:'other',letter:'',word:''};
  try{j=await ask(`Hangman, spoken out loud. The player guesses letters or the whole word. They said (speech recognition, may mishear): "${t}"\nkind: "letter" if they guess a letter ("is there an R", "is it S", "how about e", a second or another E), "word" if they guess a whole word, "hint" if they ask for a hint, "repeat" if they ask how the word looks now, how many tries are left or which letters they tried, "give_up" if they want to be told the word, "other" for anything else.\nletter: the one letter they settled on (if they changed their mind, the last one). word: a whole word they asked about or guessed ("is it letter?"), even if they went on to guess a letter, or empty.`,obj({kind:{type:'string',enum:['letter','word','hint','repeat','give_up','other']},letter:str,word:str}))}catch(e){err(e)}
  const c=(j.letter||'').toLowerCase().replace(/[^a-z]/g,'').slice(0,1),w=norm(j.word).trim(),won=()=>{over('hang');return flat(`${pick(['Ugh, fine.','Lucky.','Okay, you win.','Show-off.'])} It's ${g.word}. Another round?`)},
   no=j.kind==='letter'&&w&&w.length>2&&w!==g.word?`It's not ${w}. `:'',missed=o=>{g.miss++;if(g.miss>=HANG_LIVES){over('hang');return flat(`${o} That's ${N[HANG_LIVES]} wrong. It was ${g.word}. Another round?`,'short',HANG_BAN)}
    save();return flat(`${g.miss%2?'':pick(['Ha. ','Oh dear. ','Hm. '])}${o} ${lives(g)}`)};
  if(w===g.word)return won();if(j.kind==='letter'&&c){g.idle=0;const C=c.toUpperCase();
   if(g.hit.includes(c)||g.bad.includes(c))return flat(`You already tried ${C}, so that one's free. ${g.hit.includes(c)?`Every ${C} is up there: `:''}${shown(g)}`);
   if(g.word.includes(c)){g.hit.push(c);if([...g.word].every(x=>g.hit.includes(x)))return won();save();
    const at=[...g.word].map((x,i)=>x===c?NTH[i]:'').filter(Boolean);return flat(`${no}${pick(['Yes','Hm, yes','Fine, yes','Yes, annoyingly','Yes, sadly','Right'])}. ${C}, ${list(at)} letter. So: ${shown(g)}`)}
   g.bad.push(c);return missed(`${no}No ${C}.`)}
  if(j.kind==='word'&&w){g.idle=0;return w===g.word||w===g.word+'s'?won():missed(`Not ${w}.`)}
  if(j.kind==='hint')return line(' Hangman: they want a hint. Sigh about it in under 6 words. The hint is read out right after your words, so give none yourself.',g.hint+'.','short',HANG_BAN);
  if(j.kind==='give_up'){over('hang');return flat(`${pick(['Fair enough.','All right.','Okay.'])} It was ${g.word}.`)}
  if(j.kind==='repeat')return flat(`${shown(g)} ${lives(g)}${g.bad.length?` You tried ${list(g.bad.map(x=>x.toUpperCase()))}.`:''}`);
  if(++g.idle>2)return paused(g);save();
  return line(' Hangman is on, and they said something that isn\'t a guess. Answer it in a sentence. You don\'t know the word, so say nothing about its letters or how many tries are left.','')}
 function newRiddle(first,t=''){
  const used=S.riddles||[];let pool=RIDDLES.filter(r=>!used.includes(r[1]));if(!pool.length){S.riddles=[];pool=RIDDLES}
  const hard=/\b(hard\w*|tough\w*|tricky|trickier|difficult)\b/i.test(t)&&!/\b(too|less|not) (hard|tough)/i.test(t)?pool.filter(r=>HARD.includes(r[1])):[];
  const r=pick(hard.length?hard:pool);S.riddles=[...(S.riddles||[]),r[1]].slice(-28);put({kind:'riddle',q:r[0],a:r[1],ok:r[2],hint:r[3],tries:0,idle:0});
  return line(` ${first?'They want a riddle':'They want another riddle'}. The riddle is read out right after your words, so give none of your own and don't hint at what it's about.${OPEN}`,r[0],'short',RIDDLE_BAN)}
 async function riddle(g,t){
  const n=norm(t);let hit=g.ok.some(a=>n.includes(' '+norm(a).trim()+' ')),j={kind:hit?'guess':'other',correct:hit};
  if(!hit||/\b(not|no)\b/i.test(t))try{j=await ask(`A riddle: "${g.q}" The answer: ${g.a}. The player said (speech recognition, may mishear): "${t}"\nkind: "guess" if they offer an answer, "hint" if they ask for help or a hint, "give_up" if they want to be told, "repeat" if they want to hear it again, "other" for anything else.\ncorrect: true if their final guess means the same as the answer, or is an answer that fits every part of the riddle just as well.`,obj({kind:{type:'string',enum:['guess','hint','give_up','repeat','other']},correct:bool}))}catch(e){err(e)}
  // "a road? wait, no, that's dumb. Give me a hint": they had it, so it counts
  const had=hit&&!(j.kind==='guess'&&j.correct)&&!g.ok.some(a=>new RegExp('\\b(not|isn\'?t|no) (a |an |the |my |your )?'+norm(a).trim()+'\\b','i').test(t));
  if(had){over('riddle');return flat(`${pick(['Ha. You had it, and then you talked yourself out of it.','You had it the first time.'])} It's ${g.a}, so that one's yours. Want another?`)}
  if(j.kind==='guess'&&j.correct){over('riddle');return flat(`${pick(['Yes','Ugh, yes','Fine, yes','Correct'])}, it's ${g.a}. ${pick(['Another one?','Want another?','One more?'])}`)}
  if(j.kind==='give_up'){over('riddle');return flat(`${pick(['Okay.','All right.','Fair enough.'])} It's ${g.a}.`)}
  if(j.kind==='hint'||j.kind==='guess'&&g.tries===1){g.tries++;save();return line(j.kind==='hint'?' They want a hint for your riddle. Sigh about it in a few words. The hint is read out right after your words, so give none yourself.':' Their guess at your riddle is WRONG. Say so in a few words, and never say how close it is. A hint is read out right after your words, so give none yourself.',g.hint+'.','short',/\b(think|answer|consider|imagine|picture)\b|\?/i)}
  if(j.kind==='repeat')return flat(`${pick(['Once more.','Listen closely.','Again, then.'])} ${g.q}`);
  if(j.kind==='guess'){g.tries++;save();if(g.tries>=5){over('riddle');return line(' Wrong again, and that was their fifth guess. Say so in a few words. The answer is read out right after your words, so don\'t say it.',`It's ${g.a}. Another one?`)}
   return line(` Their guess at your riddle ("${g.q}") is WRONG. Say no in a few words with some attitude and let them try again. Don't explain, don't hint, don't say how close it is, and never say what the answer is.`,'')}
  if(++g.idle>2)return paused(g);save();
  return line(` You gave them a riddle ("${g.q}") and they haven't guessed yet. Answer what they just said in a sentence. If they're still thinking, leave them time. Don't hint and don't give the answer away.`,'')}
 const score=g=>g.you===g.me?`${N[g.you][0].toUpperCase()+N[g.you].slice(1)} all.`:`${g.you>g.me?'You':'I'} lead ${N[Math.max(g.you,g.me)]} to ${N[Math.min(g.you,g.me)]}.`;
 const recount=g=>(g.hist||[]).map((x,i)=>`Round ${N[i+1]}: ${x}.`).join(' ');
 function rps(g,t,fresh){
  // "I threw scissors and you threw paper, so that's two zero" goes over the last round: it isn't a throw
  const rest=t.replace(new RegExp(START.rps.source,'gi'),'. ').split(/[.!?,;]+|\band\b|\bso\b/i).filter(x=>!/\b(threw|thrown|had|did|said|you|your|covers?|cuts?|beats?|breaks?|breaking|wins?|loses?|was|were|last)\b/i.test(x)).join(' . '),chant=START.rps.test(t),mineT=(chant||g.wait||!g.last)&&!/\byou (threw|had|did|picked|said)\b/i.test(t)?t.replace(new RegExp(START.rps.source,'gi'),'. ').match(/\bi (?:just |already )?(?:threw|had|said|did|picked|pick|throw|go(?: with)?|went(?: with)?|choose|chose) (rock|paper|scissors?)\b/i):null,m=[...rest.matchAll(/\b(rock|paper|scissors?)\b/gi)].pop()||mineT;
  if(!m){if(fresh)return line(` Game started: rock paper scissors, best of ${N[g.best]}. You make your throw at the same moment they say theirs, and it is read out for you, so never say what you throw. Tell them to go ahead and say theirs, in under 15 words.`,'');
   // "you only said it after me" and "what did you throw?": her throw is fixed before they speak, so say that instead of arguing
   const fair=/\b(cheat\w*|fair|rigged|after (i|me)|(didn'?t|did not|never) (even )?(throw|say|show)|redo|do (it|that) (again|over)|doesn'?t count|same time|what did you (throw|have|pick)|what'?d you (throw|have|pick))\b/i.test(t);
   if(fair&&(g.fair=(g.fair||0)+1)<4){g.idle=0;save();return line(' Rock paper scissors: they want to know about your throw or say it wasn\'t fair. How it works is read out right after your words. React in under 8 words, with no throw, no score and no giving in.',`${g.last?`I pick mine before you speak, I just say it second. ${g.last} ${score(g)}`:'I\'ve got mine ready. You say yours, then I tell you what I had.'} Rock, paper or scissors?`,'short',RPS_BAN)}
   // "rock, paper, scissors, shoot!" with no throw after it: she has thrown, they haven't said theirs
   if(chant||/\b(shoot|i threw|ready|go)\b\W*$/i.test(t)){g.wait=true;g.idle=0;save();return line(' Rock paper scissors: they counted down but never said what they threw. Asking for it is read out right after your words. React in under 6 words, with no throw, no round and no score.',pick(['Mine\'s ready. Which one did you throw?','I\'ve thrown. What did you have?','And? Say yours out loud.']),'short',RPS_BAN)}
   const score0=g.last&&/\b(scores?|who'?s (winning|ahead)|what'?s it|last (one|round)|count|draw|up|down|confused|lost track|won|win|lost|zero|one|two|three|repeat)\b/i.test(t);
   if(++g.idle>2)return paused(g);save();return line(` Rock paper scissors is on: them ${N[g.you]}, you ${N[g.me]}, best of ${N[g.best]}. They haven't thrown yet. ${score0?'The last round and the score are':'A prompt to throw is'} read out right after your words, so mention no throw, no score and no winner. React to what they said in under 8 words. You never got the score wrong.`,`${score0?(/\b(how|wait|confused|lost track|count|repeat|thought|again)\b/i.test(t)&&g.hist?recount(g):g.last)+(!/\b(how|wait|confused|lost track|count|repeat|thought|again)\b/i.test(t)&&/(\w+), I had \1\./.test(g.last)?' A draw, so nobody got a point.':'')+' '+score(g)+' ':''}${pick(['Rock, paper or scissors?','Say yours.','Your throw.'])}`,'short',RPS_BAN)}
  g.idle=0;g.wait=false;const y=m[1].toLowerCase().replace(/^scissor$/,'scissors'),r=pick(['rock','paper','scissors']);let o=`I had ${r}. `;
  if(r===y)o+='A draw, so that one doesn\'t count. ';else if(WINS[y]===r){g.you++;o+=`${DOES[y]}, so that's yours. `}else{g.me++;o+=`${DOES[r]}, so that's mine. `}
  g.last=`You had ${y}, I had ${r}.`;g.hist=[...(g.hist||[]),`your ${y}, my ${r}, ${r===y?'a draw':WINS[y]===r?'yours':'mine'}`].slice(-9);
  if(/\b(after you|before you|you go first|simultaneous|same time|do i (say|go)|after (me|i))\b/i.test(t))o='I pick mine before you speak, so just say yours. '+o;
  const need=Math.ceil(g.best/2),end=g.you>=need||g.me>=need;
  if(end){const w=g.you>g.me;const f=`That's the match, ${N[Math.max(g.you,g.me)]} to ${N[Math.min(g.you,g.me)]} to ${w?'you':'me'}.`;over('rps',`${recount(g)} ${f}`);
   return line(` Rock paper scissors: they threw ${y}. ${w?'They just WON the whole match: be a sore loser':'You just WON the whole match: gloat'} in under 10 words. Your throw and the result are read out right after your words, so don't mention throws or the score.`,o+f,'short',RPS_BAN)}
  save();return flat(o+score(g)+' '+pick(['Next.','Again.','Go.','Your throw.']))}
 const last=w=>w.replace(/[^a-z]/g,'').slice(-1),first=w=>w.replace(/[^a-z]/g,'')[0];
 async function chain(g,t,fresh){
  let j={animal:'',ok:false,quit:false};const need=g.need;
  try{j=await ask(`The animal game: players take turns naming an animal, and each must start with the last letter of the one before. ${need?`The player must now name an animal starting with "${need.toUpperCase()}".`:'The player may start with any animal.'} The player said (speech recognition, may mishear): "${t}"\nanimal: the animal they settled on, in lower case, singular, or empty if they named none. If they changed their mind, the last one counts.\nok: is it a real animal (a bird, fish, insect or breed counts)?\nquit: true if they give up or want to stop.`,obj({animal:str,ok:bool,quit:bool}))}catch(e){err(e)}
  const a=(j.animal||'').toLowerCase().trim();
  if(j.quit&&!a){const n=g.used.length;over('chain');return line(` The animal game: they're stuck and give up, so you win, after ${n} animals. Gloat briefly. Name no animals.`,'')}
  if(!a){if(fresh)return line(' Game started: the animal game, where each animal starts with the last letter of the one before. Tell them to name the first animal, in under 15 words. Name none yourself.','');
   if(++g.idle>2)return paused(g);save();return line(` The animal game is on, and they need one starting with ${need?need.toUpperCase():'any letter'}. They didn't name one. Answer what they said in a sentence, and name no animals.`,'')}
  g.idle=0;
  if(!j.ok||need&&first(a)!==need||g.used.includes(a))return line(` The animal game: they said "${a}", which doesn't count, because ${!j.ok?'it isn\'t an animal':g.used.includes(a)?'it was already used':`it has to start with ${need.toUpperCase()}`}. Tell them that in one short sentence with some relish and let them try again. Name no other animal.`,'');
  g.used.push(a);const l=last(a),mine=pick(ANIMALS.filter(x=>x[0]===l&&!g.used.includes(x))||[]);
  if(!mine){over('chain');return line(` The animal game: they said "${a}", and you can't think of an animal starting with ${l.toUpperCase()}. You LOSE. Admit it, grudgingly, in one or two short sentences.`,'')}
  g.used.push(mine);g.need=last(mine);save();
  return line(` The animal game: they said "${a}", which counts. Your own animal is read out right after your words. React in under 8 words, and name no other animal and no letter.`,`${mine[0].toUpperCase()+mine.slice(1)}. ${pick(['So you need','That gives you','Now you want'])} ${/^[aefhilmnorsx]$/.test(g.need)?'an':'a'} ${g.need.toUpperCase()}.`,'short',chainBan(a))}
 // their round: the app keeps their three statements, her guess and how it came out, and says all of it for her
 async function mine(g,t){
  const last=()=>[...S.msgs].reverse().find(m=>m.role==='assistant')?.content||'',ends=x=>/[.!?]$/.test(x)?x:x+'.';
  if(g.stage==='wait'){const fresh=!(g.said||[]).length;let j={three:false,list:[],lie:0,why:'',reply:''};const said=(g.said=[...(g.said||[]),t].slice(-6)).join(' / ');
   try{j=await ask(`Two truths and a lie, spoken. The player tells three things about themselves, two true and one a lie, and Reina, their proud, dry, playful roommate, guesses the lie. Everything they've said since it became their turn (speech recognition): "${said}"\nthree: true once three separate statements about themselves are there.\nlist: the statements so far, each short, as they'd be said back to them ("you broke your arm twice"), in their order.\nlie: if three is true, the number (1 to 3) of the one Reina bets is the lie. Judge like a sharp friend would, and pick one.\nwhy: her one quick reason for that bet, about that statement only, under 14 words, playful, about how likely it sounds and nothing else: never about their body, hands, looks or past, never something they supposedly said or did before, and never a second guess at another one. Empty if three is false.\nreply: if three is false, what she says now, one short spoken line under 14 words. Answer what they just said, or tell them to go on. If they're asking about the round before, answer that properly from this and don't ask for statements: ${S.last20?S.last20.what:'nothing before'} If some statements are in, say how many are still missing. Don't react to whether a statement sounds true yet, and don't say again what she said last: "${last().slice(-160)}"`,obj({three:bool,list:{type:'array',items:str},lie:{type:'integer'},why:str,reply:str}))}catch(e){err(e)}
   if(j.three&&j.list.length>=3){g.stage='guess';g.idle=0;g.list=j.list.slice(0,3);g.pick=j.lie>=1&&j.lie<=3?j.lie:1+Math.floor(Math.random()*3);g.why=j.why;save();
    return flat(`${pick(['Hm. ','Okay. ','Let me see. '])}I say the lie is number ${N[g.pick]}, that ${g.list[g.pick-1].replace(/[.!?]+$/,'').replace(/^that /i,'')}. ${j.why?ends(j.why)+' ':''}Am I right?`)}
   if(++g.idle>5)return paused(g);save();
   return flat(fresh&&!j.list.length?'':j.reply?ends(j.reply):pick(['Go on, I\'m listening.','And the next one?','No rush.']))}
  // they answer her guess
  let j={result:'unclear',lie:0,reply:''};const L=g.list.map((x,i)=>`${i+1}) ${x}`).join(' ');
  try{j=await ask(`Two truths and a lie, spoken. The player's three statements: ${L}. Reina guessed that number ${g.pick} is the lie${g.why?` (her reason: "${g.why}")`:''}. Her last words: "${last().slice(-200)}"\nThe player now says (speech recognition): "${t}"\nresult: "right" if they say her guess was right or that number ${g.pick} is the lie; "wrong" if they say it was wrong, that number ${g.pick} is true, or that another one is the lie; "unclear" if they haven't said yet (teasing, asking why she guessed that, something else).\nlie: the number of the statement that is the lie, if they said it or it follows. Otherwise 0.\nreply: one short spoken sentence from Reina, under 18 words, proud, dry and warm: if they asked something, the answer to it; otherwise a reaction to the statements themselves. It must fit the result, never claim she was right when she was wrong, not bring up her reason again, make plain sense on its own, never make up anything about them, and never say the result, a number or a score, because that is said for her.`,obj({result:{type:'string',enum:['right','wrong','unclear']},lie:{type:'integer'},reply:str}))}catch(e){err(e)}
  const r=j.reply?ends(j.reply)+' ':'';
  if(j.result==='unclear'){if(++g.idle>3)return paused(g);save();return flat(`${r}${pick(['So, was I right?','Well? Did I get it?','Come on, was that the lie?'])}`)}
  g.lie=j.result==='right'?g.pick:j.lie>=1&&j.lie<=3&&j.lie!==g.pick?j.lie:0;g.won=j.result==='right';over('mine');
  return flat(`${g.won?pick(['Knew it. That\'s my point.','Ha. Got you.','Got it. That one\'s mine.']):`${pick(['Ugh, you got me.','Damn. You fooled me.','Fine, you win that one.'])}${g.lie?` So number ${N[g.lie]} was the lie.`:''}`} ${r}${pick(['Want one from me, or tell me three more?','Your turn again, or mine?'])}`)}

 // returns {cue,tail,len} when it handled the message
 async function prep(t){
  after='';let g=S.game;const kinds=['riddle','rps','chain','mine','hang'];
  if(g&&!kinds.includes(g.kind)){if(g.kind==='2t'&&!g.awaiting&&MINE.test(t)&&!/\byou go first\b|\bmy turn to (pick|guess|choose|answer)\b/i.test(t)&&(!wantsMore(t)||/\b(you guess|guess mine|tell you)\b/i.test(t))){put({kind:'mine',stage:'wait',idle:0});return mine(S.game,t)}return null}
  const m=S.mini;if(m&&!g){
   const n=m.turns=(m.turns||0)+1,fresh=Date.now()-m.at<5*60e3&&n<=6,about=/\b(told you|i'?d win|i won|you won|i win|(zero|one|two|three) (to|-) ?(zero|one|two|three))\b/i.test(t),more=fresh&&!NO_MORE.test(t)&&(wantsMore(t)||n===1&&!about&&AGAIN.test(t)&&!NO.test(t)&&t.split(/\s+/).length<10);
   if(!fresh)S.mini=null;
   else if(m.kind==='mine'&&!NO.test(t)&&(/\b(my turn|mine|i'?ll (go|tell|give|do)|you guess|three more|i('| ha)ve got|i got (another|one|some|three|two truths))\b/i.test(t)||/^\W*(okay|ok|um|uh)?\W*one,/i.test(t))&&!/\?|\b(wait|you (said|guessed)|so you)\b/i.test(t)&&!/\byour turn\b|\bfrom you\b/i.test(t)){S.mini=null;put({kind:'mine',stage:'wait',idle:0});return mine(S.game,t)}
   else if(m.kind==='mine'&&!NO_MORE.test(t)&&(more||fresh&&n<4&&!NO.test(t)&&!/\b(you (said|guessed)|so you|did you)\b/i.test(t)&&/\b(your turn|from you|one from you|you go|do one|give me (one|another|three)|yours)\b/i.test(t))){S.mini=null;save();return{start:'two truths and a lie'}}
   else if(more){S.mini=null;save();
    if(m.kind==='trivia'){S.again={kind:'trivia',at:Date.now(),turns:0,end:''};return null}
    return m.kind==='riddle'?newRiddle(false,t):m.kind==='hang'?newHang(t,true):m.kind==='rps'?(put({kind:'rps',best:3,you:0,me:0,idle:0}),rps(S.game,t,true)):m.kind==='chain'?(put({kind:'chain',used:[],need:'',idle:0}),chain(S.game,t,true)):null}
   else if(m.fin&&n<4&&(/\b(scores?|points?|who won|(did|do) (i|we|you) (actually |really )?win|i won|i win|you won|not (right|fair)|miscounted|supposed to be)\b/i.test(t)||m.kind==='rps'&&n===1&&/\b(wait|wrong|what\?|don'?t (even )?know|should be)/i.test(t)||m.kind==='rps'&&about)){save();
    return m.kind==='trivia'?line(' The trivia duel was stopped early and it stays that way: nobody won it. Where it stopped is read out right after your words. React in under 10 words, with no score, and don\'t say anyone won.',m.fin,'short',/\b(won|win|winner|zero|one|two|three|four|five|scores?)\b/i)
     :line(' The match is over and the result stands, whatever they say: never say it isn\'t over or that it went another way. You never miscounted. The result is read out right after your words. React in under 10 words, with no throws and no score.',m.fin+' Rematch?','short',RPS_BAN)}
   else{save();after=` The ${NAMES[m.kind]} is over${m.fin?' and the result stands':''}. No game is running: don't start one, and give no new riddle, throw, word, question or score of your own. If they want another they only have to say so.`}}
  if(START.riddle.test(t)&&!ABOUT_LAST.test(t)&&g?.kind!=='riddle'&&!/\b(i have|i'?ve got|i got|here'?s|my)\b[^.?!]*\briddle/i.test(t))return newRiddle(true,t);
  if(START.rps.test(t)&&g?.kind!=='rps'){const b=norm(t).match(/ (?:best|first) (?:of|out of|to) (three|five|seven|3|5|7) /),n=b?({three:3,five:5,seven:7})[b[1]]||+b[1]:3;put({kind:'rps',best:n,you:0,me:0,idle:0});return rps(S.game,t,true)}
  if(START.hang.test(t)&&g?.kind!=='hang'&&/\b(play|let'?s|do|try|start|want|game|up for|how about)\b|^\W*hang ?man\W*$/i.test(t)&&!MINE.test(t)&&!/\b(played|yesterday|last (night|time|week)|don'?t|not)\b/i.test(t))return newHang(t);
  if(START.chain.test(t)&&g?.kind!=='chain'&&/\b(play|let'?s|do|try|start|want|game)\b/i.test(t)&&/\banimals?\b/i.test(t)){put({kind:'chain',used:[],need:'',idle:0});return chain(S.game,t,true)}
  if(START.mine.test(t)&&MINE.test(t)&&g?.kind!=='mine'){put({kind:'mine',stage:'wait',idle:0});return mine(S.game,t)}
  g=S.game;if(!g)return null;g.at=Date.now();
  return g.kind==='riddle'?(START.riddle.test(t)?newRiddle(false,t):riddle(g,t)):g.kind==='rps'?rps(g,t):g.kind==='chain'?chain(g,t):g.kind==='hang'?hang(g,t):mine(g,t)}
 return{prep,stopTail:g=>g.kind==='riddle'?`It's ${g.a}.`:g.kind==='hang'?`It was ${g.word}.`:'',
  ended:(kind,fin)=>{S.mini={kind,at:Date.now(),fin,turns:0};save()},get after(){return after}}}
