// The murder mystery on the glasses: its 32 KB (mystery.bin) are fetched the first time she's asked for one, or when a case is
// still open. Until then this stands in for ../../mystery.js and gives the answers it gives when no game is on.
import { wantsMystery } from '../../mystery.js';
import { late } from './late.js';
export { wantsMystery };
export function createMystery(D) {
  const idle = { turn: false, cap: 95, tail: '', tailStop: null, after() {}, memoryNote: () => '', expects: () => false, reset() {} }; let real = null, coming = null;
  const load = () => (coming ||= late('mystery.bin').then((m) => { real = m.createMystery({ ...D, backups: m.BACKUP_CASES }); }).catch((e) => { coming = null; D.err(e); }));
  idle.prep = async (t) => { if (!D.S.mystery && !wantsMystery(t) && !/\b(myster|murder|the case|detective)/i.test(t)) return null; await load(); return real ? real.prep(t) : null; };
  if (D.S.mystery) load();
  return new Proxy(idle, { get: (_, k) => (real || idle)[k], set(_, k, v) { (real || idle)[k] = v; return true; } });
}
