/** Many random tables, 2 to 8 seats: chips are conserved, every hand ends, and no view leaks a hidden card (PK-SIM1). */
import { describe, expect, it } from 'vitest';
import { botMove } from '../../src/games/poker/rules/bot';
import { apply, options, project, setup, tick } from '../../src/games/poker/rules/engine';
import { DEFAULT_CONFIG, type PAction, type PState } from '../../src/games/poker/rules/types';

/** A small seeded generator for the test's own choices. */
function chooser(seed: number) {
  let x = seed >>> 0 || 1;
  return (n: number) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) % n;
  };
}

function randomMove(s: PState, pick: (n: number) => number): PAction {
  const o = options(s, s.current)!;
  const turn = s.turn;
  const all: PAction[] = [{ type: 'fold', turn }, o.canCheck ? { type: 'check', turn } : { type: 'call', turn }];
  if (o.canRaise) all.push({ type: 'raise', turn, to: o.minTo }, { type: 'raise', turn, to: o.maxTo }, { type: 'raise', turn, to: o.minTo + pick(o.maxTo - o.minTo + 1) });
  return all[pick(all.length)];
}

function checkView(s: PState) {
  const bought = s.seats.reduce((n, p) => n + p.bought, 0);
  expect(s.seats.reduce((n, p) => n + p.stack + p.street, 0) + s.pot).toBe(bought);
  for (const p of s.seats) expect(p.stack).toBeGreaterThanOrEqual(0);
  for (let viewer = -1; viewer < s.n; viewer++) {
    const v = project(s, viewer < 0 ? null : viewer);
    // Cards shown at earlier showdowns are public; only this hand's lines and result can leak this hand's cards.
    const from = v.log.findLastIndex((l) => l.t === 'hand');
    const text = JSON.stringify({ ...v, log: v.log.slice(Math.max(0, from)), result: s.phase === 'between' ? v.result : null });
    expect(text).not.toMatch(/"(deck|rng)"/);
    const shown = new Set(v.players.flatMap((p) => p.shown ?? []));
    for (const [i, p] of s.seats.entries()) {
      if (i === viewer) continue;
      for (const c of p.hole) if (!shown.has(c) && !s.board.includes(c)) expect(text, `seat ${viewer} sees ${c}`).not.toContain(`"${c}"`);
    }
  }
}

describe('PK-SIM1', () => {
  it('random play on 2–8 seats keeps every chip and every secret', () => {
    for (let seed = 1; seed <= 28; seed++) {
      const pick = chooser(seed * 7919);
      const n = 2 + (seed % 7);
      let s = setup(n, `sim-${seed}`, { ...DEFAULT_CONFIG, rebuy: seed % 3 !== 0 }, 0);
      let now = 0;
      for (let step = 0; step < 400 && s.phase !== 'over'; step++) {
        checkView(s);
        now += 1000;
        if (s.phase === 'hand') {
          // Some seats are played by the bot, the rest at random.
          const v = project(s, s.current);
          const bot = s.current % 2 ? botMove(v) : null;
          const tries = bot ? bot.actions : [randomMove(s, pick)];
          const r = tries.map((a) => apply(s, s.current, a, now)).find((x) => x.ok);
          expect(r, `seed ${seed}: no legal move`).toBeTruthy();
          s = (r as { state: PState }).state;
        } else if (s.phase === 'between') {
          for (const [i, p] of s.seats.entries()) {
            if (p.stack === 0 && s.config.rebuy && pick(2)) s = (apply(s, i, { type: 'rebuy', on: true }, now) as { state: PState }).state;
          }
          s = tick(s, s.nextAt)!;
        } else {
          // Waiting: someone buys back in so play goes on.
          const broke = s.seats.findIndex((p) => p.stack === 0 && !p.rebuy);
          expect(broke, `seed ${seed}: waiting with nobody to rebuy`).toBeGreaterThanOrEqual(0);
          const r = apply(s, broke, { type: 'rebuy', on: true }, now);
          expect(r.ok).toBe(true);
          s = (r as { state: PState }).state;
        }
      }
      checkView(s);
      if (s.phase !== 'over') expect(s.hand).toBeGreaterThan(5);
    }
  }, 60_000);
});
