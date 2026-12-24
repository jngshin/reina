// Jokes that land when said out loud. Left to herself she makes up jokes with no punchline, so the app hands her one.
const JOKES=[
['animals dog dogs corgi','I asked my dog what two minus two is. He said nothing.'],
['animals dog dogs corgi','My neighbor\'s dog chases everyone on a bike. They finally had to take his bike away.'],
['animals cat cats','What do you call a pile of cats? A meow-tain. I\'m not proud of it.'],
['animals bear','What do you call a bear with no teeth? A gummy bear.'],
['animals cow cows','What do you call a cow with no legs? Ground beef.'],
['animals','Why don\'t you ever see elephants hiding in trees? Because they\'re really good at it.'],
['cars traffic driving car','I had a dream last night that I was a muffler. I woke up exhausted.'],
['cars traffic driving car','I got hit by a rental car once. It Hertz.'],
['cars traffic driving car','What kind of car does an egg drive? A Yolkswagen.'],
['cars traffic driving parking','My driving instructor told me to pull over somewhere safe. So I went home.'],
['work job office boss','My boss told me to have a good day. So I went home.'],
['work job office boss','I used to work at a calendar factory. They fired me for taking a day off.'],
['work job money','I used to be a banker, but I lost interest.'],
['food kitchen cooking','I ordered a chicken and an egg online. I\'ll let you know.'],
['food kitchen cooking pasta','What do you call a fake noodle? An impasta.'],
['food cheese','What cheese isn\'t yours? Nacho cheese.'],
['history rome roman ancient','A Roman walks into a bar, holds up two fingers and says, five beers, please.'],
['history england king','Where was the Magna Carta signed? At the bottom.'],
['history egypt','Why was the Egyptian boy confused? His daddy was a mummy.'],
['books library reading','I\'m reading a book about anti-gravity. It\'s impossible to put down.'],
['books library reading','I asked the librarian for books on paranoia. She whispered, they\'re right behind you.'],
['family parents mom dad kids','I told my mom she was drawing her eyebrows too high. She looked surprised.'],
['doctor health gym','My doctor told me to watch my drinking. So now I drink in front of a mirror.'],
['doctor health gym sport','I was going to join the gym, but it didn\'t work out.'],
['music band guitar','What do you call a drummer whose girlfriend just left him? Homeless.'],
['school math teacher','Why was the math book sad? It had too many problems.'],
['school science','I\'d tell you a chemistry joke, but I know I wouldn\'t get a reaction.'],
['space astronaut moon','How do astronauts throw a party? They planet.'],
['space moon restaurant','I tried the restaurant on the moon. Great food, no atmosphere.'],
['home house','I have a joke about construction, but I\'m still working on it.'],
['sleep night bed','I\'m so good at sleeping, I can do it with my eyes closed.'],
['time clock','I ate a clock once. It was very time consuming.'],
['skeleton halloween ghost','Why didn\'t the skeleton go to the party? He had no body to go with.'],
['boomerang','I couldn\'t remember how to throw a boomerang. Then it came back to me.']];
const ASK=/\b(tell|give|got|know|have|do|say|make|try|hear|want|need|hit)\b[^.?!]{0,30}\b(jokes?|puns?)\b(?! about (me|you|him|her|us|that|this|my|your)\b)|\bmake me laugh\b|^\W*(another |one more )?(joke|pun)s?( please)?\W*$/i;
const NOT=/\b(don'?t|stop|no more|enough)\b[^.?!]{0,20}\bjok/i,MINE=/\bmy turn\b|\b(i('| ha)ve got|i got|i have|here'?s|let me tell|i'?ll tell|wanna hear|want to hear)\b[^.?!]{0,20}\b(a|one|my|this)\b/i;
const MORE=/\b(another|one more|next one|try again|do (one|better|another)|a (better|new|different|good|real) one|something new|again|just do one|(one|something) about|(make it|give me|do|want|try) (a |an )?[a-z]+ one)\b/i,REPEAT=/\b(say|tell|do|throw|run) (it|that|that one)( to me)? (again|slower)\b|\brepeat\b|\bslower\b|\bsay again\b/i;
// returns the note for this turn; S.joke counts the messages since the last one
export function jokeNote(t,S){
 const on=S.joke&&Date.now()-S.joke.at<6*60e3&&++S.joke.n<=3;
 if(on&&REPEAT.test(t)&&S.joke.text){S.joke.n=0;S.joke.say=S.joke.text;return ' They want to hear your last joke again. It is read out right after your words. Say at most three words and don\'t tell or explain it yourself.'}
 if(NOT.test(t)||MINE.test(t)||!(ASK.test(t)||on&&MORE.test(t))){if(!on)S.joke=null;return on?' You told them a joke a moment ago. Don\'t make up another one unless they ask.':''}
 const used=S.jokesTold||[],w=t.toLowerCase().match(/[a-z]+/g)||[],about=t.match(/\babout (?:a |an |the |something |my )*([a-z]+)/i);
 let pool=JOKES.map((x,i)=>[i,...x]).filter(x=>!used.includes(x[0]));if(!pool.length){S.jokesTold=[];pool=JOKES.map((x,i)=>[i,...x])}
 const fit=pool.filter(x=>x[1].split(' ').some(y=>w.includes(y)&&!['time','home','night'].includes(y)));
 if(about&&!fit.length&&!/^(anything|whatever|something|normal|new|else)$/i.test(about[1]))return ` They want a joke about ${about[1]}. Tell one short one with a real punchline, a play on words, that makes sense the first time you hear it.`;
 const p=fit.length?fit:pool,j=p[Math.floor(Math.random()*p.length)];S.jokesTold=[...(S.jokesTold||[]),j[0]].slice(-30);S.joke={at:Date.now(),n:0,text:j[2],say:j[2]};S.again=S.mini=null;
 return ` They want a joke. One is read out right after your words, so tell none yourself, and don't say what it's about. Your part is one tiny lead-in, under 8 words, such as "Fine. Brace yourself."`}
