import type { RngState } from '../../../engine/rng';
import type { Card } from './cards';

export interface PConfig {
  /** Chips a seat starts with, and what a rebuy tops a stack up to. */
  buyIn: number;
  small: number;
  big: number;
  rebuy: boolean;
  /** Seconds to act; 0 = no timer. */
  timer: number;
}

export const BUY_INS = [500, 1000, 2000, 5000, 10000];
export const BLINDS: [number, number][] = [[1, 2], [5, 10], [10, 20], [25, 50], [50, 100], [100, 200]];
export const TIMER_CHOICES = [0, 15, 20, 30, 45, 60];
export const DEFAULT_CONFIG: PConfig = { buyIn: 1000, small: 5, big: 10, rebuy: true, timer: 0 };

export type Street = 'preflop' | 'flop' | 'turn' | 'river';
/** 'hand': cards are out. 'between': a hand just ended and its result is on show. 'waiting': fewer than two can play. */
export type Phase = 'hand' | 'between' | 'waiting' | 'over';
export type Move = 'fold' | 'check' | 'call' | 'bet' | 'raise';

export interface PSeat {
  stack: number;
  /** Every chip this seat has bought: the first buy-in plus rebuys. Net result = stack - bought. */
  bought: number;
  /** Hole cards; empty when not dealt in. */
  hole: Card[];
  /** Dealt into the current hand. */
  dealt: boolean;
  /** Dealt in and not folded. */
  live: boolean;
  allIn: boolean;
  /** Chips put in on this street. */
  street: number;
  /** Chips put in this hand. */
  total: number;
  /** Has acted on this street (posting a blind is not acting). */
  acted: boolean;
  /** The bet this seat last acted facing, for the reopening rule (PK-BET5). */
  level: number;
  /** Sits out from the next hand on. */
  sitOut: boolean;
  /** Top up to the buy-in before the next hand (PK-BUY2). */
  rebuy: boolean;
  /** What this seat last did this hand, for the table. */
  last: Move | 'allin' | 'sb' | 'bb' | null;
}

export interface Pot {
  amount: number;
  eligible: number[];
  winners: number[];
  /** Chips each winner took, in `winners` order. */
  shares: number[];
}

export interface Shown {
  seat: number;
  cards: Card[];
  hand: string;
  category: number;
  /** The five cards that play. */
  best: Card[];
}

export interface HandResult {
  hand: number;
  board: Card[];
  /** Hands turned face up at the showdown. Empty when the hand was won without one. */
  shown: Shown[];
  pots: Pot[];
  /** An uncalled bet handed back (PK-POT1). */
  returned: { seat: number; amount: number } | null;
  /** Board cards dealt after betting closed with players all in, for the table to pace the reveal. */
  runout: number;
}

export type LogLine =
  | { t: 'hand'; hand: number; button: number }
  | { t: 'blind'; seat: number; amount: number; big: boolean }
  | { t: 'act'; seat: number; move: Move; to: number; allIn: boolean }
  | { t: 'street'; street: Street; cards: Card[] }
  | { t: 'return'; seat: number; amount: number }
  | { t: 'show'; seat: number; cards: Card[]; hand: string }
  | { t: 'win'; seat: number; amount: number; pot: number; hand?: string }
  | { t: 'timeout'; seat: number }
  | { t: 'rebuy'; seat: number; amount: number }
  | { t: 'sit'; seat: number; out: boolean }
  | { t: 'join'; seat: number }
  | { t: 'config'; small: number; big: number; buyIn: number };

export type LogEntry = LogLine & { id: number };

export interface PChat {
  id: number;
  seat: number;
  text?: string;
  react?: string;
  at: number;
}

export interface PState {
  config: PConfig;
  /** New settings from the host, taken up when the next hand is dealt (PK-CFG1). */
  pending: PConfig | null;
  rng: RngState;
  n: number;
  hand: number;
  phase: Phase;
  street: Street;
  button: number;
  sb: number;
  bb: number;
  board: Card[];
  deck: Card[];
  /** The seat to act, or -1. */
  current: number;
  /** The street's highest bet. */
  bet: number;
  /** The size of the last full raise: a raise must be at least this much more (PK-BET3). */
  minRaise: number;
  /** An uncalled bet handed back this hand, for the result. */
  uncalled: HandResult['returned'];
  /** Chips gathered from earlier streets. */
  pot: number;
  /** Bumped by every betting move; a move names the turn it was meant for (PK-NET1). */
  turn: number;
  /** When the current wait began. */
  since: number;
  /** The server's clock at the last change, so a client can count down without comparing clocks. */
  at: number;
  /** When the next hand is dealt, in 'between'. */
  nextAt: number;
  seats: PSeat[];
  result: HandResult | null;
  log: LogEntry[];
  chat: PChat[];
  nextId: number;
}

export type PAction =
  | { type: 'fold' | 'check' | 'call'; turn: number }
  /** Bet or raise to `to`: the seat's whole bet on this street afterwards, not the chips added. */
  | { type: 'raise'; turn: number; to: number }
  | { type: 'sitout'; on: boolean }
  | { type: 'rebuy'; on: boolean }
  | { type: 'chat'; text: string }
  | { type: 'react'; key: string };

export const REACTIONS = ['nh', 'gg', 'wow', 'ouch', 'think', 'ty'] as const;

export interface PlayerView {
  seat: number;
  stack: number;
  bought: number;
  dealt: boolean;
  live: boolean;
  allIn: boolean;
  street: number;
  total: number;
  sitOut: boolean;
  rebuy: boolean;
  last: PSeat['last'];
  /** Face-up cards: only at a showdown. */
  shown: Card[] | null;
}

export interface Options {
  toCall: number;
  canCheck: boolean;
  canCall: boolean;
  canRaise: boolean;
  /** Smallest legal raise-to (or the all-in when that is less). */
  minTo: number;
  /** All in. */
  maxTo: number;
}

export interface PView {
  config: PConfig;
  pending: PConfig | null;
  n: number;
  hand: number;
  phase: Phase;
  street: Street;
  button: number;
  sb: number;
  bb: number;
  board: Card[];
  current: number;
  bet: number;
  minRaise: number;
  pot: number;
  turn: number;
  since: number;
  at: number;
  nextAt: number;
  players: PlayerView[];
  result: HandResult | null;
  log: LogEntry[];
  chat: PChat[];
  me: { seat: number; hole: Card[]; options: Options | null } | null;
}
