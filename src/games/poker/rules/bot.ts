import type { BotMove } from '../../../engine/types';
import { best, rankOf } from './cards';
import type { PAction, PView } from './types';

/**
 * A plain practice opponent. It sees only its own seat's view. Standing in for someone away, it sits them out and
 * checks or folds, so it never spends an absent person's chips (PK-NET3).
 */
export function botMove(v: PView, standIn = false): BotMove<PAction> | null {
  const me = v.me;
  if (!me) return null;
  const p = v.players[me.seat];
  if (v.phase !== 'hand') {
    // Between hands a busted practice bot buys back in.
    return !standIn && p.stack === 0 && v.config.rebuy && !p.rebuy ? { actions: [{ type: 'rebuy', on: true }], delayMs: 900 } : null;
  }
  const o = me.options;
  if (!o) return null;
  const turn = v.turn;
  const passive: PAction[] = [o.canCheck ? { type: 'check', turn } : { type: 'fold', turn }];
  if (standIn) return { actions: [...(p.sitOut ? [] : [{ type: 'sitout', on: true } as PAction]), ...passive], delayMs: 400 };
  const strength = rate(me.hole, v.board);
  const pot = v.pot + v.players.reduce((s, x) => s + x.street, 0);
  const actions: PAction[] = [];
  if (o.canRaise && strength >= 3) actions.push({ type: 'raise', turn, to: Math.min(o.maxTo, Math.max(o.minTo, v.bet + Math.round(pot * 0.6))) });
  // Calls with a fair hand, or a cheap price.
  if (o.canCall && (strength >= 2 || (strength >= 1 && o.toCall * 4 <= pot) || o.toCall <= v.config.big / 2)) actions.push({ type: 'call', turn });
  actions.push(...passive);
  return { actions, delayMs: 900 + ((v.turn * 337) % 900) };
}

/** 0 = nothing … 4 = very strong. */
function rate(hole: string[], board: string[]): number {
  if (hole.length < 2) return 0;
  const [a, b] = hole.map(rankOf).sort((x, y) => y - x);
  if (!board.length) {
    if (a === b) return a >= 10 ? 4 : 3;
    if (a === 14 || a + b >= 23) return 2;
    return hole[0][1] === hole[1][1] || a - b === 1 ? 1 : 0;
  }
  const h = best([...hole, ...board]);
  return h.category >= 3 ? 4 : h.category === 2 ? 3 : h.category === 1 ? 2 : 0;
}
