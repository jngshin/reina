// Jokes on the glasses: they come with the arithmetic (sums.bin), the first time a joke comes up.
import { late } from './late.js';
let real = null;
export const jokeNote = async (t, S) => { if (!S.joke && !/\b(jokes?|puns?|laugh)\b/i.test(t)) return ''; try { return (real ||= await late('sums.bin')).jokeNote(t, S); } catch (e) { return ''; } };
