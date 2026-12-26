// Her jokes on the glasses: 2 KB (jokes.bin) fetched the first time one comes up.
import { late } from './late.js';
let real = null;
export async function jokeNote(t, S) {
  if (!S.joke && !/\b(jokes?|puns?|laugh)\b/i.test(t)) return '';
  try { real ||= await late('jokes.bin'); } catch (e) { return ''; }
  return real.jokeNote(t, S);
}
