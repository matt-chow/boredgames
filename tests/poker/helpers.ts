import { expect } from 'vitest';
import { apply, setup, tick } from '../../src/games/poker/rules/engine';
import { DEFAULT_CONFIG, type PAction, type PConfig, type PState } from '../../src/games/poker/rules/types';

/**
 * A fresh hand with the button on `button` and the given stacks (0 = not dealt in). `holes` and `board` rig the cards:
 * holes by seat, board as the five cards in the order they will be turned.
 */
export function table(stacks: number[], button = 0, rig?: { holes?: Record<number, string[]>; board?: string[] }, config: Partial<PConfig> = {}): PState {
  let s = setup(stacks.length, 'test-seed', { ...DEFAULT_CONFIG, ...config }, 0);
  s.phase = 'between';
  s.nextAt = 0;
  s.seats.forEach((p, i) => Object.assign(p, { stack: stacks[i], bought: stacks[i] }));
  // The deal moves the button on to the next seat in play, so start just before the one wanted.
  s.button = (button + stacks.length - 1) % stacks.length;
  while (!stacks[s.button] && s.button !== button) s.button = (s.button + stacks.length - 1) % stacks.length;
  s = tick(s, 0)!;
  expect(s.button).toBe(button);
  for (const [seat, cards] of Object.entries(rig?.holes ?? {})) s.seats[+seat].hole = cards;
  if (rig?.board) {
    const [f1, f2, f3, t, r] = rig.board;
    s.deck = ['b1', f1, f2, f3, 'b2', t, 'b3', r].reverse();
  }
  return s;
}

/** Apply a move for whoever must act, asserting it's legal. */
export function act(s: PState, seat: number, a: Omit<Extract<PAction, { turn: number }>, 'turn'> & { to?: number }, now = 0): PState {
  expect(s.current, `seat ${seat} should be to act`).toBe(seat);
  const r = apply(s, seat, { ...a, turn: s.turn } as PAction, now);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.state;
}

export function refused(s: PState, seat: number, a: Record<string, unknown>) {
  const r = apply(s, seat, { turn: s.turn, ...a } as PAction, 0);
  expect(r.ok).toBe(false);
  return r.ok ? '' : r.code;
}

/** Every chip on the table: stacks, chips on this street, and gathered pots. */
export const chips = (s: PState) => s.seats.reduce((n, p) => n + p.stack + p.street, 0) + s.pot;
