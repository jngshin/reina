// node tests/modes.mjs : what each sentence does to her mode, by the plain rules alone. '?' means the small model call decides.
import { readSwitch, restOf, MODE_LIST, playDone, OFFERED, tourEnd } from '../modes.js';
import { NO_MORE } from '../minigames.js';
import { asksAround, asksToLook } from '../tour.js';
const show = (r) => !r ? '-' : r.maybe ? '?' : r.ask || (r.to || 'off');
const C = [ // sentence, mode that is on, what should happen
  ['get into tour guide mode', '', 'tour'], ['become my tour guide', '', 'tour'], ['Hey Reina, can you be my tour guide?', '', 'tour'], ['Tour guide mode.', '', 'tour'], ['tour guy mode', '', 'tour'], ['go into tour mode please', '', 'tour'],
  ['game mode', '', 'game'], ['Switch to game mode', 'tour', 'game'], ['turn game mode on', '', 'game'], ['gaming mode', '', 'game'], ["Let's go into game mode and play trivia", '', 'game'],
  ['exit game mode', 'game', 'off'], ['turn off tour guide mode', 'tour', 'off'], ['turn tour mode off', 'tour', 'off'], ['back to normal', 'game', 'off'], ['okay go back to normal mode', 'tour', 'off'], ['end the tour', 'tour', 'off'], ['stop being my tour guide', 'tour', 'off'], ['no more games', 'game', 'off'],
  ['stop the game', 'game', '-'], ["let's play 20 questions", '', '-'], ['back to normal', '', '-'], ['things are finally back to normal at work', '', '-'], ['I put the car in sport mode', '', '-'], ['turn on dark mode', '', '-'], ['turn on the camera', 'tour', 'tour'], ['turn on the camera', '', '-'],
  ['what mode are you in?', 'game', 'which'], ['are you still in tour guide mode?', 'tour', 'which'], ['what modes do you have?', '', 'list'],
  ["don't go into game mode", '', '?'], ['get out of tour guide mode and into game mode', 'tour', '?'], ["when I'm in Rome you'll be my tour guide", '', '?'], ['give me a tour of the city', '', '?'], ['go into study mode', '', '?'], ['is there a guided tour?', 'tour', '-'], ["how's it going", '', '-'], ['who built the Colosseum', 'tour', '-'],
];
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
for (const [t, now, want] of C) { const got = show(readSwitch(t, now)); ok(got === want, `"${t}" (${now || 'normal'}): ${got}, wanted ${want}`); }
ok(restOf("game mode, and let's do trivia") === ", and let's do trivia", 'rest: ' + restOf("game mode, and let's do trivia"));
for (const t of ["what's around here?", 'where should we go next?', 'anything worth seeing nearby?', 'show me around']) ok(asksAround(t), 'around: ' + t);
for (const t of ['any good restaurants nearby?', "what's that building?", 'when was it built']) ok(!asksAround(t), 'not around: ' + t);
ok(asksToLook("what's that building?"), 'still looks'); ok(/tour guide mode, game mode, listening mode, umbrella mode and cooking mode/.test(MODE_LIST), MODE_LIST);
// done playing? after "Another round?"
const after = (t, her = 'You got it. It was Coconut, on question fourteen. Another round?') => playDone(t, { offered: OFFERED.test(her), noMore: NO_MORE });
for (const t of ['No.', 'Nah, I\'m good.', 'no thanks', 'maybe later', "I'm done", 'not right now', "I don't want to play anymore", "I'm not doing another round", "okay that's enough for tonight", "no, let's just talk", 'I gotta go']) ok(after(t), 'done: ' + t);
for (const t of ['yes', 'no, something else', 'no, a different game', 'nah, you pick', 'no way, that was not fair', 'wait, that was only twelve', 'what else have you got', 'not that one', 'no problem', 'sure, why not', 'I had pasta today']) ok(!after(t), 'not done: ' + t);
ok(!after('No.', 'Coconuts are technically drupes, did you know that?'), 'a no to another question'); ok(after('No.', "There are more if you want. What'll it be?"), 'a no to the list');
for (const t of ["I'm done, thanks", "okay, I'm heading home", "we're going back to the hotel now", "I'm home", "let's call it a day", 'thanks for the tour', "that's enough for today", 'okay thanks Reina, we\'re done for today']) ok(tourEnd(t) === 'sure', 'tour over: ' + t + ' ' + tourEnd(t));
for (const t of ["I'm done with this one, what's next?", "we're done here", 'how do I get back to the hotel?', "I'm tired, let's sit down", 'when we go home I want ramen']) ok(tourEnd(t) !== 'sure', 'tour not surely over: ' + t);
for (const t of ['nice weather today', 'my sister called me earlier', 'hold on a second', 'was this his home?', 'who built it', 'thanks', 'no', 'let me grab a coffee']) ok(!tourEnd(t), 'tour goes on: ' + t);
console.log(bad ? bad + ' FAILED' : 'PASS ' + C.length); process.exit(bad ? 1 : 0);
