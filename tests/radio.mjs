// the car radio (radio.js): what counts as you, when you have stopped, and which words are yours
import assert from 'node:assert'; import { makeRadio, picked, whoFor, guess } from '../radio.js';
let t = 0; const fill = (r, level, n = 200) => { for (let i = 0; i < n; i++) r.feed(level * (0.7 + 0.3 * ((i % 5) / 4)), 43); }, you = 0.36;
const quiet = makeRadio({ now: () => t }); fill(quiet, 0.008);
assert(quiet.strong(0.3, you) && !quiet.strong(0.12, you), 'your full voice, and not a murmur');
assert(quiet.sure('What about lunch?', 0.3, you, 1500), 'a quiet car: nothing to ask, no wait'); assert(!quiet.sure('What about lunch?', 0.1, you, 1500), 'said softly: ask'); assert(quiet.sure('Hey, Reina.', 0.05, 0), 'her name is enough');
assert(!quiet.sure('Reina and all my friends are here tonight', 0.1, you, 1500), 'a name inside a lyric is not'); assert(!quiet.sure('and now the news', 0.3, you, 12000), 'nobody talks that long without a breath');
assert(quiet.under(0.36) === 0.09 && !quiet.over(0.36), 'a quiet car ends a line as before');
const song = makeRadio({ now: () => t }); fill(song, 0.2); assert(song.bed > 0.15 && !song.strong(0.2, you) && song.strong(0.36, you), 'a song at half your voice does not stop her, you do');
assert(song.under(0.36) > 0.18 && song.under(0.36) < 0.22 && song.over(0.36), 'the song going on does not count as you');
song.drop('love me like you do', 0.3, 'radio'); assert(song.playing && song.lines.length === 1 && !song.strong(0.32, you), 'it learns how loud the singer gets'); assert(!song.sure('What about lunch?', 0.36, you, 1500), 'with a song on, it asks');
t += 121e3; assert(!song.playing && !song.lines.length, 'two minutes later it is forgotten');
const w = 'love me tender what do you think'.split(' ').map((x, i) => ({ type: 'word', text: x, start: i * 0.3, end: i * 0.3 + 0.28 })), lv = []; for (let s = 0.04; s < 2.2; s += 0.04) lv.push([s, s < 0.94 ? 0.12 : 0.34]); const half = makeRadio(); fill(half, 0.13);
assert.equal(guess(true, half.trim(w, 'all', lv)).words, 'what do you think', 'without the model, quiet words at the ends go'); assert.equal(quiet.trim(w, 'all', lv), 'all', 'and none in a quiet car'); assert.equal(half.trim([], 'all', []), 'all');
assert.equal(picked('What do you think?', 'love me tender What do you think?'), 'What do you think?'); assert.equal(picked('Something she made up', 'love me tender what do you think'), 'love me tender what do you think', 'words that were never said are not taken'); assert.equal(picked('', 'Costco'), 'Costco');
assert(/Costco/.test(whoFor({ text: 'Costco', peak: 0.3, you, talk: 'Reina: Where are we going?', lines: [] })));
console.log('radio: all good');
