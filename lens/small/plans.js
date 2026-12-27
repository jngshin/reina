// Keeping the list of plans on the glasses: what to ask the model is fetched (plans.bin) the first time a plan comes up.
import { late } from './late.js';
export const planAsk = async (...a) => (await late('plans.bin')).planAsk(...a);
