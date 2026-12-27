// Her books on the glasses: two at hand, the whole list (books.bin) fetched when she needs a new one.
import { late } from './late.js';
export const BOOKS = [
  ['The Name of the Rose (again)','the part where they finally get into the library labyrinth'],
  ['Mary Beard\'s SPQR','the chapter on how Rome went from kings to a republic'],
];
export const moreBooks = () => late('books.bin').then((m) => { BOOKS.splice(0, BOOKS.length, ...m.BOOKS); }).catch(() => {});
