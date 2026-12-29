// Dates, spelling, arithmetic and what to ask on a drive, on the glasses: fetched (sums.bin) the first time a message could need them.
import { late } from './late.js';
let real = null;
const MAY = /\d|%|\b(how (many|much|long|far)|when|what'?s|day|days|date|weeks?|months?|spell\w*|letters?|split|percent|tips?|divided?|times|plus|minus|multipl\w+|add(ed)? up|per|each|average|total|square root|difference|left over|interest|convert|bucks|dollars|driv\w+|car|truck|van|suv|jeep|tesla|bmw|benz|uber|lyft|road|seat|freeway|highway|traffic|wheel|shotgun)\b/i;
const get = async (t) => { if (!real && !MAY.test(t)) return null; try { return real ||= await late('sums.bin'); } catch (e) { return null; } };
export const dateNote = async (t, now) => (await get(t))?.dateNote(t, now) || '';
export const spellNote = async (t) => (await get(t))?.spellNote(t) || '';
export const sumNote = async (said, ask) => (await get(said[said.length - 1] || ''))?.sumNote(said, ask) || '';
export const whereNote = async (msgs) => (await get(msgs[msgs.length - 1]?.content || ''))?.whereNote(msgs) || '';
