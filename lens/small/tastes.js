// Her tastes on the glasses: choosing and checking a favorite (tastes.bin) is fetched the first time she is asked for one.
// What every message needs stays here.
import { late } from './late.js';
export { asksTaste, tasteLine, holdLine, borrowed, strayed, toldBefore } from '../../tastes.js';
export const tasteFor = async (o) => (await late('tastes.bin')).tasteFor(o);
export const recheck = async (o) => (await late('tastes.bin')).recheck(o);
