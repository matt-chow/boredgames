/** Hold'em in a real room (PK-ROOM*, PK-NET*): live settings, late seats, retries, absent players and bots. */
import { describe, expect, it } from 'vitest';
import type { PState, PView } from '../../src/games/poker/rules/types';
import { MemoryStore, RoomCore } from '../../src/server/core';

let clock = 1_000_000;
const opts = { now: () => clock, seed: () => 'room-seed' };
let ids = 0;
const everyone = (n: number) => new Set(Array.from({ length: n }, (_, i) => i));

function playing(n = 3, bots = 0) {
  const store = new MemoryStore();
  const core = RoomCore.create(store, opts, { code: 'POKERS', gameId: 'poker', name: 'P0', th: 't0', bots });
  for (let i = 1; i < n; i++) core.join(`P${i}`, `t${i}`);
  const all = everyone(n + bots);
  expect(send(core, 0, { t: 'start' }, all).ack!.ok).toBe(true);
  return { store, core, all };
}

const send = (core: RoomCore, seat: number, msg: Record<string, unknown>, connected: Set<number>) => core.handle(seat, { id: `m${++ids}`, v: core.version, ...msg }, connected);
const state = (core: RoomCore) => (core as unknown as { getState(): PState }).getState();
const view = (core: RoomCore, seat: number, all: Set<number>) => core.view(seat, all).game as PView;
const act = (core: RoomCore, seat: number, a: Record<string, unknown>, all: Set<number>, id = `m${++ids}`) => core.handle(seat, { id, t: 'act', v: 0, a }, all).ack!;

describe('PK-ROOM', () => {
  it('PK-CFG1: the host may change settings during play, checked like the lobby, taking effect at the next deal', () => {
    const { core, all } = playing();
    expect(core.view(0, all).canConfigure).toBe(true);
    expect(core.view(1, all).canConfigure).toBe(false);
    expect(send(core, 1, { t: 'config', config: { small: 25, big: 50 } }, all).ack).toMatchObject({ ok: false, code: 'not-host' });
    expect(send(core, 0, { t: 'config', config: { small: 25, big: 60 } }, all).ack!.ok).toBe(false);
    expect(send(core, 0, { t: 'config', config: { buyIn: 1234 } }, all).ack!.ok).toBe(false);
    expect(send(core, 0, { t: 'config', config: { small: 25, big: 50, timer: 30, rebuy: false } }, all).ack!.ok).toBe(true);
    const s = state(core);
    expect(s.config.big).toBe(10);
    expect(s.pending).toMatchObject({ small: 25, big: 50, timer: 30, rebuy: false });
    expect(view(core, 2, all).pending!.big).toBe(50);
  });

  it('PK-SIT2: someone may take a free seat mid-game and is dealt in from the next hand; nine is too many', () => {
    const { core, all } = playing(2);
    expect(core.summary(null).joinable).toBe(true);
    const seat = core.join('Late', 't-late');
    expect(seat).toBe(2);
    const s = state(core);
    expect(s.n).toBe(3);
    expect(s.seats[2]).toMatchObject({ dealt: false, stack: 1000 });
    expect(view(core, 2, everyone(3)).me!.hole).toEqual([]);
    for (let i = 3; i < 8; i++) core.join(`P${i}`, `t${i}`);
    expect(core.summary(null).joinable).toBe(false);
    expect(() => core.join('Ninth', 't9')).toThrow(/full/);
    expect(all.size).toBe(2);
  });

  it('PK-NET1: a retried move counts once; a move for a turn gone by is refused even at the current room version', () => {
    const { core, all } = playing();
    const s = state(core);
    const seat = s.current;
    expect(act(core, seat, { type: 'call', turn: s.turn }, all, 'same').ok).toBe(true);
    expect(act(core, seat, { type: 'call', turn: s.turn }, all, 'same').ok).toBe(true);
    expect(state(core).seats[seat].street).toBe(10);
    expect(state(core).turn).toBe(s.turn + 1);
    const next = state(core).current;
    expect(act(core, next, { type: 'call', turn: s.turn }, all)).toMatchObject({ ok: false, code: 'stale' });
    // Nothing about a bet or a hand goes into the room's history.
    const store = (core as unknown as { store: MemoryStore }).store;
    expect(JSON.stringify([store.history, [...store.actions.values()]])).not.toMatch(/"turn":|"hole"|"[2-9TJQKA][cdhs]"/);
  });

  it('PK-NET3: a player who stays away is sat out and checked or folded for, never bet for', () => {
    const { core, all } = playing();
    const away = state(core).current;
    const here = new Set([...all].filter((i) => i !== away));
    core.presence(here);
    clock += 31_000;
    core.presence(here);
    expect(core.isBotSeat(away)).toBe(true);
    expect(core.playBot()).toBe(true);
    expect(core.playBot()).toBe(true);
    const s = state(core);
    expect(s.seats[away]).toMatchObject({ sitOut: true, live: false });
    expect(s.seats[away].stack).toBe(1000 - (s.sb === away ? 5 : s.bb === away ? 10 : 0));
  });

  it('PK-BOT1: a table of practice bots plays hands on its own and keeps every chip', () => {
    const { core } = playing(1, 3);
    for (let i = 0; i < 3000 && state(core).hand < 6; i++) {
      const s = state(core);
      if (s.phase === 'between') {
        clock = s.nextAt;
        core.presence(everyone(4));
      } else if (s.current === 0) {
        act(core, 0, { type: view(core, 0, everyone(4)).me!.options!.canCheck ? 'check' : 'fold', turn: s.turn }, everyone(4));
      } else if (!core.playBot()) break;
    }
    const s = state(core);
    expect(s.hand).toBeGreaterThanOrEqual(6);
    expect(s.seats.reduce((n, p) => n + p.stack + p.street, 0) + s.pot).toBe(s.seats.reduce((n, p) => n + p.bought, 0));
  });
});
