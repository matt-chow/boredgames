/** No-Limit Texas Hold'em as a continuous table (docs/POKER.md). Pure: every function clones before it changes state. */
import { seedRng, randInt, shuffle } from '../../../engine/rng';
import type { ApplyResult, PlayerResult } from '../../../engine/types';
import { normalizeText } from '../../../shared/protocol';
import { best, fullDeck } from './cards';
import type { LogLine, Move, Options, PAction, PConfig, PSeat, PState, Pot, PView, Shown, Street } from './types';
import { REACTIONS } from './types';

export const STATE_VERSION = 1;
export const CHAT_MAX = 300;
export const CHAT_KEEP = 200;
export const LOG_KEEP = 300;
/** How long a finished hand stays on the table before the next deal (PK-FLOW2). */
export const PAUSE_MS = 3500;
export const SHOWDOWN_MS = 3500;
export const RUNOUT_CARD_MS = 900;

const refuse = (code: string, error: string): ApplyResult<PState> => ({ ok: false, code, error });

const emptySeat = (stack: number): PSeat => ({
  stack, bought: stack, hole: [], dealt: false, live: false, allIn: false, street: 0, total: 0, acted: false, level: 0, sitOut: false, rebuy: false, last: null,
});

export function setup(n: number, seed: string, config: PConfig, now = 0): PState {
  const rng = seedRng(seed);
  const s: PState = {
    config: { ...config }, pending: null, rng, n, hand: 0, phase: 'waiting', street: 'preflop',
    // PK-BTN1: the first button is drawn at random; the first hand moves it on to the next seat in play.
    button: randInt(rng, n), sb: -1, bb: -1, board: [], deck: [], current: -1, bet: 0, minRaise: config.big, pot: 0,
    uncalled: null, turn: 0, since: now, at: now, nextAt: 0, seats: Array.from({ length: n }, () => emptySeat(config.buyIn)), result: null, log: [], chat: [], nextId: 1,
  };
  s.button = (s.button + n - 1) % n;
  startHand(s, now);
  return s;
}

function log(s: PState, line: LogLine) {
  s.log.push({ ...line, id: s.nextId++ } as PState['log'][number]);
  if (s.log.length > LOG_KEEP) s.log.splice(0, s.log.length - LOG_KEEP);
}

/** May be dealt into the next hand. */
const eligible = (p: PSeat) => !p.sitOut && p.stack > 0;
/** Still has decisions to make this hand. */
const active = (p: PSeat) => p.live && !p.allIn;

/** The next seat after `from`, clockwise, that passes `ok`; -1 if none. */
function nextSeat(s: PState, from: number, ok: (p: PSeat, i: number) => boolean): number {
  for (let k = 1; k <= s.n; k++) {
    const i = (from + k) % s.n;
    if (ok(s.seats[i], i)) return i;
  }
  return -1;
}

/** PK-BET6: a seat must act if it faces a bet, or hasn't acted yet while someone else can still bet. */
function mustAct(s: PState, p: PSeat): boolean {
  if (!active(p)) return false;
  if (p.street < s.bet) return true;
  return !p.acted && s.seats.filter(active).length > 1;
}

function post(s: PState, i: number, amount: number) {
  const p = s.seats[i];
  const x = Math.min(amount, p.stack);
  p.stack -= x;
  p.street += x;
  p.total += x;
  if (p.stack === 0) p.allIn = true;
  return x;
}

/** Deal the next hand, or wait for players (PK-FLOW1). Settings and rebuys queued between hands land here. */
function startHand(s: PState, now: number) {
  if (s.pending) {
    s.config = s.pending;
    s.pending = null;
    log(s, { t: 'config', small: s.config.small, big: s.config.big, buyIn: s.config.buyIn });
  }
  for (const [i, p] of s.seats.entries()) {
    // PK-BUY2: a rebuy tops the stack up to the buy-in, and only between hands.
    if (p.rebuy && s.config.rebuy && p.stack < s.config.buyIn) {
      const add = s.config.buyIn - p.stack;
      p.stack += add;
      p.bought += add;
      log(s, { t: 'rebuy', seat: i, amount: add });
    }
    p.rebuy = false;
    Object.assign(p, { hole: [], dealt: false, live: false, allIn: false, street: 0, total: 0, acted: false, level: 0, last: null });
  }
  s.board = [];
  s.deck = [];
  s.pot = 0;
  s.uncalled = null;
  s.bet = 0;
  s.current = -1;
  s.sb = s.bb = -1;
  s.since = s.at = now;
  s.turn++;
  const playing = s.seats.filter(eligible).length;
  if (playing < 2) {
    // PK-END1: without rebuys, a table down to one stack is finished.
    s.phase = !s.config.rebuy && s.seats.filter((p) => p.stack > 0).length <= 1 ? 'over' : 'waiting';
    return;
  }
  s.hand++;
  s.phase = 'hand';
  s.result = null;
  s.street = 'preflop';
  for (const p of s.seats) if (eligible(p)) Object.assign(p, { dealt: true, live: true });
  const inHand = (p: PSeat) => p.dealt;
  s.button = nextSeat(s, s.button, inHand);
  // PK-BTN2: heads-up, the button posts the small blind and acts first before the flop.
  s.sb = playing === 2 ? s.button : nextSeat(s, s.button, inHand);
  s.bb = nextSeat(s, s.sb, inHand);
  log(s, { t: 'hand', hand: s.hand, button: s.button });
  s.deck = fullDeck();
  shuffle(s.rng, s.deck);
  // PK-DEAL1: one card at a time, starting left of the button.
  for (let round = 0; round < 2; round++) {
    for (let k = 1; k <= s.n; k++) {
      const p = s.seats[(s.button + k) % s.n];
      if (p.dealt) p.hole.push(s.deck.pop()!);
    }
  }
  const sb = post(s, s.sb, s.config.small);
  s.seats[s.sb].last = 'sb';
  log(s, { t: 'blind', seat: s.sb, amount: sb, big: false });
  const bb = post(s, s.bb, s.config.big);
  s.seats[s.bb].last = 'bb';
  log(s, { t: 'blind', seat: s.bb, amount: bb, big: true });
  // PK-BET1: the amount to call is the full big blind even when the big blind is short.
  s.bet = s.config.big;
  s.minRaise = s.config.big;
  s.current = nextSeat(s, s.bb, (p) => mustAct(s, p));
  if (s.current < 0) endStreet(s, now);
}

/** What `seat` may do now, or null when it isn't their turn. */
export function options(s: PState, seat: number): Options | null {
  if (s.phase !== 'hand' || s.current !== seat) return null;
  const p = s.seats[seat];
  const toCall = Math.max(0, s.bet - p.street);
  const maxTo = p.street + p.stack;
  // PK-BET5: a raise needs chips beyond the call, someone left to call it, and a full raise since this seat last acted.
  const reopened = !p.acted || s.bet - p.level >= s.minRaise;
  const others = s.seats.some((q, i) => i !== seat && active(q));
  const canRaise = p.stack > toCall && reopened && others;
  return {
    toCall: Math.min(toCall, p.stack),
    canCheck: toCall === 0,
    canCall: toCall > 0,
    canRaise,
    minTo: canRaise ? Math.min(s.bet + s.minRaise, maxTo) : 0,
    maxTo: canRaise ? maxTo : 0,
  };
}

export function apply(state: PState, seat: number, action: PAction, now = 0): ApplyResult<PState> {
  if (!Number.isInteger(seat) || seat < 0 || seat >= state.n) return refuse('bad-seat', 'Unknown seat.');
  if (!action || typeof action !== 'object') return refuse('bad-action', 'Unknown action.');
  if (state.phase === 'over') return refuse('over', 'This table has closed.');
  const s = structuredClone(state);
  s.at = now;
  const ok = (): ApplyResult<PState> => ({ ok: true, state: s, undoable: false });
  const p = s.seats[seat];
  switch (action.type) {
    case 'chat': {
      const text = normalizeText(action.text, CHAT_MAX);
      if (!text) return refuse('bad-chat', 'Say something first.');
      s.chat.push({ id: s.nextId++, seat, text, at: now });
      if (s.chat.length > CHAT_KEEP) s.chat.splice(0, s.chat.length - CHAT_KEEP);
      return ok();
    }
    case 'react': {
      if (!REACTIONS.includes(action.key as (typeof REACTIONS)[number])) return refuse('bad-react', 'Unknown reaction.');
      s.chat.push({ id: s.nextId++, seat, react: action.key, at: now });
      if (s.chat.length > CHAT_KEEP) s.chat.splice(0, s.chat.length - CHAT_KEEP);
      return ok();
    }
    case 'sitout': {
      // PK-SIT1: sitting out takes effect from the next deal; a hand in progress is played out (or folded) as usual.
      if (typeof action.on !== 'boolean') return refuse('bad-action', 'Unknown action.');
      if (p.sitOut === action.on) return refuse('stale', action.on ? 'You are already sitting out.' : 'You are already in.');
      p.sitOut = action.on;
      log(s, { t: 'sit', seat, out: action.on });
      if (s.phase === 'waiting') startHand(s, now);
      return ok();
    }
    case 'rebuy': {
      if (typeof action.on !== 'boolean') return refuse('bad-action', 'Unknown action.');
      if (action.on && !s.config.rebuy) return refuse('no-rebuy', 'The host has turned rebuys off.');
      if (action.on && p.stack >= s.config.buyIn) return refuse('no-rebuy', `A rebuy tops you up to ${s.config.buyIn}; your stack is already there.`);
      if (p.rebuy === action.on) return refuse('stale', 'Already done.');
      p.rebuy = action.on;
      if (s.phase === 'waiting' && action.on) startHand(s, now);
      return ok();
    }
    case 'fold':
    case 'check':
    case 'call':
    case 'raise':
      return bet(s, seat, action, now) ?? ok();
    default:
      return refuse('bad-action', 'Unknown action.');
  }
}

/** A betting move (PK-BET*). Returns a refusal, or null after changing `s`. */
function bet(s: PState, seat: number, a: Extract<PAction, { turn: number }>, now: number): ApplyResult<PState> | null {
  // PK-NET1: a move names the turn it was meant for, so a late or repeated click never lands on a later decision.
  if (a.turn !== s.turn) return refuse('stale', 'The table moved on before your action arrived.');
  const o = options(s, seat);
  if (!o) return refuse('not-your-turn', 'It is not your turn.');
  const p = s.seats[seat];
  let move: Move = a.type as Move;
  if (a.type === 'fold') {
    p.live = false;
  } else if (a.type === 'check') {
    if (!o.canCheck) return refuse('illegal', `You can't check: it's ${o.toCall} to call.`);
  } else if (a.type === 'call') {
    if (!o.canCall) return refuse('illegal', 'There is nothing to call.');
    post(s, seat, o.toCall);
  } else {
    const to = (a as { to: number }).to;
    if (!o.canRaise) return refuse('illegal', s.bet ? 'You may not raise now.' : 'You may not bet now.');
    if (!Number.isInteger(to) || to < o.minTo || to > o.maxTo)
      return refuse('illegal', `${s.bet ? 'Raise' : 'Bet'} to between ${o.minTo} and ${o.maxTo}.`);
    move = s.bet === 0 ? 'bet' : 'raise';
    post(s, seat, to - p.street);
    // PK-BET3/4: a full raise sets the new minimum; a short all-in raises the bet without reopening it.
    if (to - s.bet >= s.minRaise) s.minRaise = to - s.bet;
    s.bet = to;
  }
  p.acted = true;
  p.level = s.bet;
  p.last = p.allIn && a.type !== 'fold' ? 'allin' : move;
  log(s, { t: 'act', seat, move, to: p.street, allIn: p.allIn });
  return advance(s, seat, now);
}

/** After a move: pass the turn, close the street, or end the hand. */
function advance(s: PState, from: number, now: number): null {
  s.turn++;
  s.since = now;
  if (s.seats.filter((p) => p.live).length === 1) {
    finish(s, now, false);
    return null;
  }
  s.current = nextSeat(s, from, (p) => mustAct(s, p));
  if (s.current < 0) endStreet(s, now);
  return null;
}

/** PK-POT1: the part of the top bet nobody else matched goes straight back. */
function returnUncalled(s: PState) {
  let top = -1;
  for (const [i, p] of s.seats.entries()) if (p.street > 0 && (top < 0 || p.street > s.seats[top].street)) top = i;
  if (top < 0) return null;
  const second = Math.max(0, ...s.seats.filter((_, i) => i !== top).map((p) => p.street));
  const back = s.seats[top].street - second;
  if (back <= 0) return null;
  const p = s.seats[top];
  p.street -= back;
  p.total -= back;
  p.stack += back;
  if (p.allIn && p.stack > 0) p.allIn = false;
  log(s, { t: 'return', seat: top, amount: back });
  return { seat: top, amount: back };
}

function gather(s: PState) {
  s.uncalled = returnUncalled(s) ?? s.uncalled;
  for (const p of s.seats) {
    s.pot += p.street;
    p.street = 0;
    p.acted = false;
    p.level = 0;
    if (active(p)) p.last = null;
  }
  s.bet = 0;
  s.minRaise = s.config.big;
}

const NEXT: Record<Street, Street> = { preflop: 'flop', flop: 'turn', turn: 'river', river: 'river' };

function dealStreet(s: PState) {
  s.street = NEXT[s.street];
  s.deck.pop(); // burn
  const cards = s.street === 'flop' ? [s.deck.pop()!, s.deck.pop()!, s.deck.pop()!] : [s.deck.pop()!];
  s.board.push(...cards);
  log(s, { t: 'street', street: s.street, cards });
}

/** Betting on this street is closed: deal on, run the board out, or go to the showdown. */
function endStreet(s: PState, now: number) {
  gather(s);
  let runout = 0;
  while (s.street !== 'river') {
    const deciders = s.seats.filter(active).length;
    dealStreet(s);
    if (deciders > 1) {
      // PK-BET2: after the flop the first live seat left of the button acts first.
      s.current = nextSeat(s, s.button, (p) => mustAct(s, p));
      s.turn++;
      s.since = now;
      return;
    }
    // PK-FLOW3: nobody (or one player) can bet, so the board is run out.
    runout += s.street === 'flop' ? 3 : 1;
  }
  finish(s, now, true, runout);
}

/** PK-POT2: side pots from each seat's total contribution. Folded chips stay in; folded seats can't win. */
export function buildPots(s: Pick<PState, 'seats'>): { amount: number; eligible: number[] }[] {
  const levels = [...new Set(s.seats.filter((p) => p.total > 0).map((p) => p.total))].sort((a, b) => a - b);
  const pots: { amount: number; eligible: number[] }[] = [];
  let prev = 0;
  for (const level of levels) {
    const amount = s.seats.reduce((sum, p) => sum + Math.max(0, Math.min(p.total, level) - prev), 0);
    const eligible = s.seats.flatMap((p, i) => (p.live && p.total >= level ? [i] : []));
    prev = level;
    const last = pots.at(-1);
    // A level that only a folded seat reached, or one with the same contenders, joins the pot before it.
    if (last && (!eligible.length || last.eligible.join() === eligible.join())) last.amount += amount;
    else pots.push({ amount, eligible });
  }
  return pots;
}

function finish(s: PState, now: number, showdown: boolean, runout = 0) {
  if (!showdown) gather(s);
  const live = s.seats.flatMap((p, i) => (p.live ? [i] : []));
  const hands = new Map(live.map((i) => [i, best([...s.seats[i].hole, ...s.board])]));
  const shown: Shown[] = [];
  if (showdown) {
    // PK-SHOW1: every hand still in is turned face up, in order from left of the button.
    for (let k = 1; k <= s.n; k++) {
      const i = (s.button + k) % s.n;
      const h = hands.get(i);
      if (!h) continue;
      shown.push({ seat: i, cards: s.seats[i].hole, hand: h.name, category: h.category, best: h.cards });
      log(s, { t: 'show', seat: i, cards: s.seats[i].hole, hand: h.name });
    }
  }
  const pots: Pot[] = buildPots(s).map((pot, index) => {
    const top = Math.max(...pot.eligible.map((i) => (showdown ? hands.get(i)!.score : 0)));
    const winners = pot.eligible.filter((i) => !showdown || hands.get(i)!.score === top);
    // PK-POT4: odd chips go one at a time to the winners nearest the button's left.
    winners.sort((a, b) => ((a - s.button + s.n - 1) % s.n) - ((b - s.button + s.n - 1) % s.n));
    const base = Math.floor(pot.amount / winners.length);
    const odd = pot.amount - base * winners.length;
    const shares = winners.map((_, k) => base + (k < odd ? 1 : 0));
    winners.forEach((w, k) => {
      s.seats[w].stack += shares[k];
      log(s, { t: 'win', seat: w, amount: shares[k], pot: index, ...(showdown ? { hand: hands.get(w)!.name } : {}) });
    });
    return { amount: pot.amount, eligible: pot.eligible, winners, shares };
  });
  for (const p of s.seats) p.total = 0;
  s.pot = 0;
  s.result = { hand: s.hand, board: [...s.board], shown, pots, returned: s.uncalled, runout };
  s.uncalled = null;
  s.phase = 'between';
  s.current = -1;
  s.turn++;
  s.since = now;
  s.nextAt = now + PAUSE_MS + (showdown ? SHOWDOWN_MS : 0) + runout * RUNOUT_CARD_MS;
  s.deck = [];
}

/** The server clock: deal the next hand when its pause ends, and act for a seat whose time ran out (PK-TIME1). */
export function tick(state: PState, now: number): PState | null {
  if (state.phase === 'between' && now >= state.nextAt) {
    const s = structuredClone(state);
    startHand(s, now);
    return s;
  }
  if (state.phase === 'hand' && state.config.timer > 0 && now >= state.since + state.config.timer * 1000) {
    const s = structuredClone(state);
    const seat = s.current;
    const o = options(s, seat)!;
    log(s, { t: 'timeout', seat });
    // A seat that runs out of time checks if it can, folds if it can't, and sits out from the next hand.
    s.seats[seat].sitOut = true;
    bet(s, seat, { type: o.canCheck ? 'check' : 'fold', turn: s.turn }, now);
    s.at = now;
    return s;
  }
  return null;
}

export function wakeAt(s: PState): number | null {
  if (s.phase === 'between') return s.nextAt;
  if (s.phase === 'hand' && s.config.timer > 0) return s.since + s.config.timer * 1000;
  return null;
}

/** PK-CFG1: the host's new settings wait for the next deal; a table that's waiting takes them at once. */
export function reconfigure(state: PState, config: PConfig): PState {
  const s = structuredClone(state);
  s.pending = { ...config };
  if (s.phase === 'waiting') startHand(s, s.at);
  return s;
}

/** PK-SIT2: someone joining mid-game buys in and is dealt in from the next hand. */
export function addSeat(state: PState, now: number): PState {
  const s = structuredClone(state);
  s.seats.push(emptySeat((s.pending ?? s.config).buyIn));
  s.n++;
  log(s, { t: 'join', seat: s.n - 1 });
  s.at = now;
  if (s.phase === 'waiting') startHand(s, now);
  return s;
}

/** Whose move it is; between hands, a busted seat may still rebuy. */
export function actors(s: PState): number[] {
  if (s.phase === 'hand') return [s.current];
  if (s.phase === 'over' || !s.config.rebuy) return [];
  return s.seats.flatMap((p, i) => (p.stack === 0 && !p.rebuy && !p.sitOut ? [i] : []));
}

/** PK-PRIV1: a seat sees its own hole cards, and others' only when turned up at a showdown. Never the deck. */
export function project(s: PState, viewer: number | null): PView {
  const shown = new Map((s.phase === 'between' ? (s.result?.shown ?? []) : []).map((x) => [x.seat, x.cards]));
  return {
    config: s.config, pending: s.pending, n: s.n, hand: s.hand, phase: s.phase, street: s.street, button: s.button, sb: s.sb, bb: s.bb,
    board: s.board, current: s.current, bet: s.bet, minRaise: s.minRaise, pot: s.pot, turn: s.turn, since: s.since, at: s.at, nextAt: s.nextAt,
    players: s.seats.map((p, i) => ({
      seat: i, stack: p.stack, bought: p.bought, dealt: p.dealt, live: p.live, allIn: p.allIn, street: p.street, total: p.total,
      sitOut: p.sitOut, rebuy: p.rebuy, last: p.last, shown: shown.get(i) ?? null,
    })),
    result: s.result, log: s.log, chat: s.chat,
    me: viewer !== null && viewer >= 0 && viewer < s.n ? { seat: viewer, hole: s.seats[viewer].hole, options: options(s, viewer) } : null,
  };
}

/** PK-END2: standings by net chips won (stack minus everything bought). */
export function results(s: PState): PlayerResult[] {
  const net = s.seats.map((p) => p.stack - p.bought);
  const order = [...net.keys()].sort((a, b) => net[b] - net[a] || a - b);
  return order.map((seat) => ({
    seat, score: net[seat], rank: 1 + net.filter((x) => x > net[seat]).length, winner: net[seat] === net[order[0]], detail: `${s.seats[seat].stack} chips`,
  }));
}
