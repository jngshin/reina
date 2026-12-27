// node tests/swear.mjs : she never swears, and ordinary words are left alone.
import { unswear } from '../swear.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
for (const [a, b] of [['Fucking finally. What was it?', 'Finally. What was it?'], ['What the hell happened?', 'What on earth happened?'], ['That is a fucking idiot move.', 'That is an idiot move.'], ['Holy shit, really?', 'Good lord, really?'], ["I don't give a shit about gyms.", "I don't care about gyms."], ['Mostly bullshit, yeah.', 'Mostly nonsense, yeah.'], ['He fucked up the pasta.', 'He messed up the pasta.'], ['Damn, that hurts.', 'Ugh, that hurts.'], ['Hell yeah.', 'Yeah.'], ['Shit happens.', 'Mess happens.'], ['Oh, damn it.', 'Oh.']]) { const g = unswear(a); ok(g === b, `"${a}" -> "${g}", wanted "${b}"`); }
for (const t of ['Dante walks through hell with a guide.', 'A classic, assassins included.', 'Hello. She passed the class.', 'So... that was the shell of it.', 'Scunthorpe, Shiitake, Shih Tzu.']) ok(unswear(t) === t, 'left alone: ' + t + ' -> ' + unswear(t));
ok(unswear('Mostly bullshit, yeah.') === 'Mostly nonsense, yeah.', 'the slip from the practice run');
console.log(bad ? bad + ' FAILED' : 'PASS ' + n); process.exit(bad ? 1 : 0);
