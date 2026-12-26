// The small games (riddles, rock paper scissors, hangman, the animal game, her guessing your lie) on the glasses: 12 KB
// (minigames.bin) fetched when one is asked for or still open. The few checks the chat needs all the time stay here.
import { wantsMore, NO_MORE, ABOUT_LAST } from '../../minigames.js';
import { late } from './late.js';
export { wantsMore, NO_MORE, ABOUT_LAST };
export function createMini(D) {
  let real = null, coming = null; const { S } = D, mine = () => ['riddle', 'rps', 'chain', 'mine', 'hang'].includes(S.game?.kind);
  const load = () => (coming ||= late('minigames.bin').then((m) => { real = m.createMini(D); }).catch((e) => { coming = null; D.err?.(e); }));
  if (mine() || S.mini) load();
  return {
    async prep(t) { if (!real && (mine() || S.mini || /riddle|rock|scissors|hang ?man|animal|word (game|chain)|last letter|two truths|\blie\b/i.test(t))) await load(); return real ? real.prep(t) : null; },
    stopTail: (g) => (real ? real.stopTail(g) : g.kind === 'riddle' ? `It's ${g.a}.` : g.kind === 'hang' ? `It was ${g.word}.` : ''),
    ended(kind, fin) { if (real) return real.ended(kind, fin); S.mini = { kind, at: Date.now(), fin, turns: 0 }; D.save(); load(); },
    get after() { return real ? real.after : ''; },
  };
}
