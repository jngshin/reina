// node tests/moment.mjs : which moments the app hears by itself, that real questions still get real answers, and that she never swears.
import { readMoment, unswear } from '../moment.js';
import { wantsInsight } from '../lookups.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const is = (t, want) => { const got = readMoment(t)?.kind || ''; ok(got === want, `"${t}": ${got || 'nothing'}, wanted ${want || 'nothing'}`); };
// said to her in real chats (Dec 22 to 26), or close to it
for (const t of ['Why the fuck is the gym so crowded right now?', "It's Christmas. Everything is closed. Everybody should be home with their families. What the hell is going on?", 'why does this shit always happen to me', 'who the fuck parks like that', 'are you kidding me right now?', "what's wrong with people", 'why the fuck is rent so high?', 'Why is everyone driving so fucking slow today']) is(t, 'rant');
for (const t of ['Oh yeah, the fucking New Year\'s.', 'Oh right, it\'s a holiday.', 'ohhh, that\'s why.', 'wait, I forgot my keys']) is(t, 'click');
for (const t of ['I finally fixed that stupid bug.', 'I got the job!', 'I passed!', 'holy shit it finally works', 'we won']) is(t, 'win');
for (const t of ['Interesting.', "That's funny.", 'Holy shit.', 'Very nice. Very nice.', 'wow', 'I see.']) is(t, 'aside');
for (const t of ["I don't care.", 'So what?', 'whatever', 'never mind', "okay whatever it's fine".replace("okay whatever ", '')]) is(t, 'cool');
for (const t of ['Reina, why are you glitching out?', "that's wrong", "you're not listening"]) is(t, 'atHer');
for (const t of ['Oh, that sounds good. Okay.', 'Yeah, yeah, of course.', "Yeah. It's Tuesday.", 'One of these days.', 'Reina.']) is(t, '');
// real questions, even with swearing in them, keep their real answer
for (const t of ['Do you think eye cream is bullshit?', 'who the hell is Santa Claus?', 'How bullshit or not bullshit is the North Star?', 'Is it true that turbo in the engine is really bad for the car and will fuck it up?', 'what the fuck is Kahana Feld?', 'why did Rome fall?', 'why is the sky blue', 'should I quit my fucking job?', 'why do people like camping?', 'how the hell do planes stay up?', 'Are the two options kind of bullshit?', 'why are eye creams so expensive?']) { is(t, ''); ok(wantsInsight(t), 'still insight: ' + t); }
for (const t of ['Hey, Reina.', 'how are you?', 'I got nothing to eat.', 'my dog died', 'I never won anything', "I don't think I got the job", 'So I was like...', "It's just...", 'I just wanna dance.', "Let's go for a walk."]) is(t, '');
ok(readMoment('Why the fuck is the gym so crowded right now?').max < 30 && readMoment('why the fuck is rent so high?').max > 35, 'a here-and-now rant is shorter than a big one');
// her words
for (const [a, b] of [['Fucking finally. What was it?', 'Finally. What was it?'], ['What the hell happened?', 'What on earth happened?'], ['That is a fucking idiot move.', 'That is an idiot move.'], ['Holy shit, really?', 'Good lord, really?'], ["I don't give a shit about gyms.", "I don't care about gyms."], ['Mostly bullshit, yeah.', 'Mostly nonsense, yeah.'], ['He fucked up the pasta.', 'He messed up the pasta.'], ['Damn, that hurts.', 'Ugh, that hurts.'], ['Hell yeah.', 'Yeah.'], ['Shit happens.', 'Mess happens.'], ['Oh, damn it.', 'Oh.']]) { const g = unswear(a); ok(g === b, `"${a}" -> "${g}", wanted "${b}"`); }
for (const t of ['Dante walks through hell with a guide.', 'A classic, assassins included.', 'Hello. She passed the class.', 'So... that was the shell of it.', 'Scunthorpe, Shiitake, Shih Tzu.']) ok(unswear(t) === t, 'left alone: ' + t + ' -> ' + unswear(t));
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
