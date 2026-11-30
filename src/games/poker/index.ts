import type { GameModule } from '../../engine/types';
import { botMove } from './rules/bot';
import { actors, addSeat, apply, project, reconfigure, results, setup, STATE_VERSION, tick, wakeAt } from './rules/engine';
import { BLINDS, BUY_INS, DEFAULT_CONFIG, TIMER_CHOICES, type PAction, type PConfig, type PState, type PView } from './rules/types';

/** No-Limit Hold'em as a continuous table: settings change between hands and seats open mid-game (docs/POKER.md). */
export const poker: GameModule<PConfig, PState, PAction, PView> = {
  meta: {
    id: 'poker', name: 'Hold’em', minPlayers: 2, maxPlayers: 8, stateVersion: STATE_VERSION,
    // Moves carry the turn they were meant for, so the room needn't refuse them for a version that moved on (PK-NET1).
    simultaneous: true, graceMs: 30_000, liveConfig: true, lateJoin: true,
  },
  options: [{ key: 'rebuy', label: 'Rebuys', description: 'A player may top up to the buy-in between hands.', playerCounts: [2, 3, 4, 5, 6, 7, 8] }],
  defaultConfig: () => ({ ...DEFAULT_CONFIG }),
  validateConfig: (c) => (c.big < 2 * c.small || c.buyIn < 10 * c.big ? 'Choose blinds that fit the buy-in.' : null),
  sanitizeConfig(raw) {
    const out: Partial<PConfig> = {};
    if (raw.buyIn !== undefined) {
      if (!BUY_INS.includes(raw.buyIn as number)) return { error: 'That buy-in is not one of the choices.' };
      out.buyIn = raw.buyIn as number;
    }
    if (raw.small !== undefined || raw.big !== undefined) {
      if (!BLINDS.some(([s, b]) => s === raw.small && b === raw.big)) return { error: 'Those blinds are not one of the choices.' };
      out.small = raw.small as number;
      out.big = raw.big as number;
    }
    if (raw.timer !== undefined) {
      if (!TIMER_CHOICES.includes(raw.timer as number)) return { error: 'That timer is not one of the choices.' };
      out.timer = raw.timer as number;
    }
    return { config: out };
  },
  setup: ({ playerCount, seed, config, now }) => setup(playerCount, seed, config, now),
  apply,
  // Bets and chat are public, but a history row needn't hold them: it keeps the kind of move only.
  historyAction: (a) => ({ type: (a as PAction).type }),
  actors,
  project,
  isOver: (s) => s.phase === 'over',
  results,
  bot: botMove,
  tick: (s, now) => tick(s, now),
  wakeAt,
  reconfigure,
  addSeat,
};
