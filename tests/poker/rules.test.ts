/** Hold'em rules (docs/POKER.md): rankings, betting, pots, the showdown, settings and seats. */
import { describe, expect, it } from 'vitest';
import { best, evaluate5 } from '../../src/games/poker/rules/cards';
import { actors, addSeat, apply, buildPots, options, project, reconfigure, results, tick, wakeAt } from '../../src/games/poker/rules/engine';
import { act, chips, refused, table } from './helpers';

const h = (s: string) => evaluate5(s.split(' '));

describe('PK-RANK', () => {
  it('PK-RANK1: categories order, and kickers break ties within one', () => {
    const order = ['As Ks Qs Js Ts', '9h 9d 9s 9c 2d', '8h 8d 8s 3c 3d', 'Ah 9h 7h 4h 2h', '9c 8d 7h 6s 5c', 'Qh Qd Qs 4c 2d', 'Jh Jd 4s 4c Ad', 'Th Td As 8c 2d', 'Ah Qd 9s 7c 3d'];
    const scores = order.map((x) => h(x).score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    expect(h('As Ks Qs Js Ts').name).toBe('Royal flush');
    expect(h('8h 8d 8s 3c 3d').name).toBe('Eights full of Threes');
    // Kickers: the same pair with a better side card wins; the same five ranks tie whatever the suits.
    expect(h('Th Td As 8c 2d').score).toBeGreaterThan(h('Th Td Ks Qc Jd').score);
    expect(h('Jh Jd 4s 4c Ad').score).toBeGreaterThan(h('Jh Jd 4s 4c Kd').score);
    expect(h('Ah Qd 9s 7c 3d').score).toBe(h('Ad Qc 9h 7s 3s').score);
    expect(h('Ah Qd 9s 7c 3d').score).toBeGreaterThan(h('Ah Qd 9s 7c 2d').score);
  });

  it('PK-RANK2: A-2-3-4-5 is the lowest straight, and Q-K-A-2-3 is not one', () => {
    const wheel = h('Ah 2d 3s 4c 5d');
    expect(wheel.category).toBe(4);
    expect(wheel.name).toBe('Straight, Five high');
    expect(wheel.cards.at(-1)).toBe('Ah');
    expect(h('2h 3d 4s 5c 6d').score).toBeGreaterThan(wheel.score);
    expect(h('Qh Kd As 2c 3d').category).toBe(0);
    expect(h('Ah 2h 3h 4h 5h').name).toBe('Straight flush, Five high');
  });

  it('PK-RANK3: the best five of seven, which may use one, two or no hole cards', () => {
    const b = best(['Ah', 'Kh', 'Qh', 'Jh', '2c', 'Th', '3d']);
    expect(b.name).toBe('Royal flush');
    expect(b.cards.sort()).toEqual(['Ah', 'Jh', 'Kh', 'Qh', 'Th'].sort());
    // The board plays: two pair on board with an ace kicker beats nothing in hand.
    const board = ['Kc', 'Kd', '7s', '7h', 'Ac'];
    expect(best(['2c', '3d', ...board]).score).toBe(best(['4c', '5d', ...board]).score);
    // Three pair: the best two count, with the best remaining card as kicker.
    expect(best(['Qc', 'Qd', ...board]).name).toBe('Two pair, Kings and Queens');
  });
});

describe('PK-BTN / PK-BET', () => {
  it('PK-BTN2: heads-up, the button posts the small blind, acts first before the flop and last after it', () => {
    let s = table([1000, 1000], 1);
    expect([s.sb, s.bb]).toEqual([1, 0]);
    expect(s.current).toBe(1);
    s = act(s, 1, { type: 'call' });
    expect(s.current).toBe(0);
    s = act(s, 0, { type: 'check' });
    expect(s.street).toBe('flop');
    expect(s.current).toBe(0);
  });

  it('PK-BTN1: with three or more, the blinds sit left of the button, which moves one seat a hand and skips empty stacks', () => {
    let s = table([1000, 1000, 0, 1000], 3);
    expect([s.sb, s.bb, s.current]).toEqual([0, 1, 3]);
    s = act(s, 3, { type: 'fold' });
    s = act(s, 0, { type: 'fold' });
    expect(s.phase).toBe('between');
    s = tick(s, s.nextAt)!;
    expect([s.button, s.sb, s.bb]).toEqual([0, 1, 3]);
  });

  it('PK-BET1: the big blind keeps its option when everyone limps; a short big blind still makes the full call', () => {
    let s = table([1000, 1000, 1000], 0);
    s = act(s, 0, { type: 'call' });
    s = act(s, 1, { type: 'call' });
    expect(s.current).toBe(2);
    expect(options(s, 2)).toMatchObject({ canCheck: true, canRaise: true, minTo: 20 });
    s = act(s, 2, { type: 'check' });
    expect(s.street).toBe('flop');

    let t = table([1000, 1000, 4], 0);
    expect(t.seats[2]).toMatchObject({ street: 4, allIn: true });
    expect(options(t, 0)!.toCall).toBe(10);
  });

  it('PK-BET2: after the flop the first live seat left of the button acts first', () => {
    let s = table([1000, 1000, 1000, 1000], 0);
    s = act(s, 3, { type: 'call' });
    s = act(s, 0, { type: 'call' });
    s = act(s, 1, { type: 'fold' });
    s = act(s, 2, { type: 'check' });
    expect(s.street).toBe('flop');
    expect(s.current).toBe(2);
  });

  it('PK-BET3: a raise must be at least the last full raise; the opening bet at least the big blind', () => {
    let s = table([1000, 1000, 1000], 0);
    expect(options(s, 0)).toMatchObject({ minTo: 20, maxTo: 1000 });
    expect(refused(s, 0, { type: 'raise', to: 19 })).toBe('illegal');
    s = act(s, 0, { type: 'raise', to: 50 });
    expect(options(s, 1)!.minTo).toBe(90);
    expect(refused(s, 1, { type: 'raise', to: 89 })).toBe('illegal');
    s = act(s, 1, { type: 'raise', to: 90 });
    s = act(s, 2, { type: 'fold' });
    s = act(s, 0, { type: 'call' });
    expect(s.street).toBe('flop');
    expect(options(s, 1)).toMatchObject({ canCheck: true, minTo: 10 });
    expect(refused(s, 1, { type: 'raise', to: 9 })).toBe('illegal');
    s = act(s, 1, { type: 'raise', to: 10 });
    expect(s.log.at(-1)).toMatchObject({ t: 'act', move: 'bet', to: 10 });
  });

  it('PK-BET4: an all-in for less than a full raise does not reopen betting for those who already acted', () => {
    let s = table([1000, 1000, 130], 0);
    s = act(s, 0, { type: 'raise', to: 100 });
    s = act(s, 1, { type: 'call' });
    // Seat 2 (big blind) shoves 130: a raise of 30, short of the 90 needed.
    expect(options(s, 2)).toMatchObject({ minTo: 130, maxTo: 130 });
    s = act(s, 2, { type: 'raise', to: 130 });
    expect(s.minRaise).toBe(90);
    expect(options(s, 0)).toMatchObject({ canCall: true, canRaise: false, toCall: 30 });
    expect(refused(s, 0, { type: 'raise', to: 230 })).toBe('illegal');
  });

  it('PK-BET5: short all-ins that add up to a full raise reopen betting; ones that don’t, don’t', () => {
    for (const [shove, reopens] of [[230, true], [180, false]] as const) {
      let s = table([shove, 1000, 1000, 1000, 150], 0);
      s = act(s, 3, { type: 'raise', to: 100 }); // a full raise of 90
      s = act(s, 4, { type: 'raise', to: 150 }); // all in: 50 more
      s = act(s, 0, { type: 'raise', to: shove }); // all in again
      s = act(s, 1, { type: 'call' }); // someone is left to call a raise
      s = act(s, 2, { type: 'fold' });
      expect(s.minRaise).toBe(90);
      expect(options(s, 3)!.canRaise).toBe(reopens);
      if (reopens) expect(options(s, 3)!.minTo).toBe(shove + 90);
    }
  });

  it('PK-BET6: a player facing only all-ins after matching them is not asked again', () => {
    let s = table([1000, 300, 1000], 0);
    s = act(s, 0, { type: 'raise', to: 300 });
    s = act(s, 1, { type: 'call' }); // all in for 300
    s = act(s, 2, { type: 'fold' });
    // Only one seat can still bet, so the board runs out with no more decisions.
    expect(s.phase).toBe('between');
    expect(s.result!.runout).toBe(5);
  });

  it('PK-NET1: a move for a turn gone by is refused, as is a move out of turn or with a bad amount', () => {
    const s = table([1000, 1000, 1000], 0);
    expect(apply(s, 0, { type: 'call', turn: s.turn - 1 }, 0)).toMatchObject({ ok: false, code: 'stale' });
    expect(refused(s, 1, { type: 'call' })).toBe('not-your-turn');
    expect(refused(s, 0, { type: 'check' })).toBe('illegal');
    for (const to of [20.5, NaN, -1, 1001, '50'] as unknown[]) expect(refused(s, 0, { type: 'raise', to })).toBe('illegal');
    expect(refused(s, 0, { type: 'nonsense' })).toBe('bad-action');
    expect(apply(s, 9, { type: 'fold', turn: s.turn }, 0)).toMatchObject({ ok: false, code: 'bad-seat' });
  });
});

describe('PK-POT / PK-SHOW', () => {
  it('PK-POT1: an uncalled bet goes back; the blinds alone go to the big blind when all fold', () => {
    let s = table([1000, 1000, 1000], 0);
    s = act(s, 0, { type: 'fold' });
    s = act(s, 1, { type: 'fold' });
    expect(s.result).toMatchObject({ returned: { seat: 2, amount: 5 }, shown: [], pots: [{ amount: 10, winners: [2] }] });
    expect(s.seats.map((p) => p.stack)).toEqual([1000, 995, 1005]);

    let t = table([1000, 1000], 0, { holes: { 0: ['As', 'Ad'], 1: ['2c', '7d'] }, board: ['Kc', '9h', '4s', '3d', 'Jc'] });
    t = act(t, 0, { type: 'call' });
    t = act(t, 1, { type: 'check' });
    t = act(t, 1, { type: 'raise', to: 200 });
    t = act(t, 0, { type: 'fold' });
    expect(t.result!.returned).toEqual({ seat: 1, amount: 200 });
    expect(t.seats.map((p) => p.stack)).toEqual([990, 1010]);
  });

  it('PK-POT2: side pots are built from each contribution, and each goes to the best hand eligible for it', () => {
    // Seat 1 is all in for 100, seat 2 for 300; seat 3 and seat 0 have more.
    const holes = { 0: ['Kc', 'Kd'], 1: ['Ac', 'Ad'], 2: ['Qc', 'Qd'], 3: ['2c', '7d'] };
    let s = table([1000, 100, 300, 1000], 0, { holes, board: ['3h', '8s', '9h', 'Js', '4d'] });
    const before = chips(s);
    s = act(s, 3, { type: 'raise', to: 300 });
    s = act(s, 0, { type: 'call' });
    s = act(s, 1, { type: 'call' });
    s = act(s, 2, { type: 'call' });
    expect(s.street).toBe('flop');
    s = act(s, 3, { type: 'check' });
    s = act(s, 0, { type: 'raise', to: 200 });
    s = act(s, 3, { type: 'fold' });
    expect(s.phase).toBe('between');
    const pots = s.result!.pots;
    expect(pots.map((p) => [p.amount, p.eligible, p.winners])).toEqual([
      [400, [0, 1, 2], [1]],
      [600, [0, 2], [0]],
    ]);
    expect(s.result!.returned).toEqual({ seat: 0, amount: 200 });
    expect(s.seats.map((p) => p.stack)).toEqual([1300, 400, 0, 700]);
    expect(chips(s)).toBe(before);
  });

  it('PK-POT2: a folded player’s chips stay in the pot, and a level only they reached joins the pot before it', () => {
    const pots = buildPots({
      seats: [
        { total: 50, live: false },
        { total: 30, live: true },
        { total: 80, live: true },
        { total: 80, live: true },
      ] as never,
    });
    expect(pots).toEqual([
      { amount: 120, eligible: [1, 2, 3] },
      { amount: 120, eligible: [2, 3] },
    ]);
  });

  it('PK-POT3: tied hands split the pot', () => {
    let s = table([1000, 1000, 1000], 0, { holes: { 0: ['Ac', '2d'], 1: ['Ad', '3c'], 2: ['7c', '7d'] }, board: ['Kh', 'Qs', 'Jd', 'Th', '4c'] });
    s = act(s, 0, { type: 'call' });
    s = act(s, 1, { type: 'call' });
    s = act(s, 2, { type: 'check' });
    for (let street = 0; street < 3; street++) for (const seat of [1, 2, 0]) s = act(s, seat, { type: 'check' });
    expect(s.result!.pots).toEqual([{ amount: 30, eligible: [0, 1, 2], winners: [1, 0], shares: [15, 15] }]);
  });

  it('PK-POT4: an odd chip goes to the first winner left of the button', () => {
    let s = table([1000, 1000, 1000], 2, { holes: { 0: ['Ac', '2d'], 1: ['Ad', '3c'], 2: ['7c', '7d'] }, board: ['Kh', 'Qs', 'Jd', 'Th', '4c'] }, { small: 5, big: 10 });
    // Seat 2 has the button, so seat 0 is first left of it.
    s = act(s, 2, { type: 'raise', to: 25 });
    s = act(s, 0, { type: 'call' });
    s = act(s, 1, { type: 'call' });
    s = act(s, 0, { type: 'raise', to: 13 });
    s = act(s, 1, { type: 'call' });
    s = act(s, 2, { type: 'fold' });
    for (let street = 0; street < 2; street++) for (const seat of [0, 1]) s = act(s, seat, { type: 'check' });
    const pot = s.result!.pots[0];
    expect(pot.amount).toBe(101);
    expect(pot.winners).toEqual([0, 1]);
    expect(pot.shares).toEqual([51, 50]);
  });

  it('PK-SHOW1: at a showdown every live hand is shown with its best five; a hand won by folds shows nothing', () => {
    let s = table([1000, 1000], 0, { holes: { 0: ['Ac', 'Ad'], 1: ['Kc', 'Kd'] }, board: ['Ah', '9s', '2d', '5c', 'Ks'] });
    s = act(s, 0, { type: 'raise', to: 1000 });
    s = act(s, 1, { type: 'call' });
    expect(s.result!.shown.map((x) => [x.seat, x.hand])).toEqual([
      [1, 'Three Kings'],
      [0, 'Three Aces'],
    ]);
    expect(s.result!.shown[1].best.slice(0, 3).sort()).toEqual(['Ac', 'Ad', 'Ah']);
    expect(s.seats.map((p) => p.stack)).toEqual([2000, 0]);
    expect(s.nextAt).toBeGreaterThan(s.since);
  });
});

describe('PK-FLOW / PK-SIT / PK-BUY / PK-CFG', () => {
  it('PK-FLOW2: the next hand is dealt by the clock once the pause is over', () => {
    let s = table([1000, 1000], 0);
    const hand = s.hand;
    s = act(s, 0, { type: 'fold' });
    expect(wakeAt(s)).toBe(s.nextAt);
    expect(tick(s, s.nextAt - 1)).toBeNull();
    s = tick(s, s.nextAt)!;
    expect(s.phase).toBe('hand');
    expect(s.hand).toBe(hand + 1);
  });

  it('PK-SIT1: sitting out takes effect at the next deal; with one player left the table waits, and comes back', () => {
    let s = table([1000, 1000], 0);
    const sat = apply(s, 1, { type: 'sitout', on: true }, 0);
    expect(sat.ok).toBe(true);
    s = (sat as { state: typeof s }).state;
    expect(s.seats[1].dealt).toBe(true);
    s = act(s, 0, { type: 'fold' });
    s = tick(s, s.nextAt)!;
    expect(s.phase).toBe('waiting');
    expect(wakeAt(s)).toBeNull();
    const back = apply(s, 1, { type: 'sitout', on: false }, 5);
    expect(back.ok && back.state.phase).toBe('hand');
  });

  it('PK-BUY1: a busted player waits; with rebuys off and one stack left the table is over', () => {
    let s = table([1000, 1000], 0, { holes: { 0: ['Ac', 'Ad'], 1: ['2c', '7d'] }, board: ['Ah', '9s', '2d', '5c', 'Ks'] }, { rebuy: false });
    s = act(s, 0, { type: 'raise', to: 1000 });
    s = act(s, 1, { type: 'call' });
    s = tick(s, s.nextAt)!;
    expect(s.phase).toBe('over');
    expect(results(s).map((r) => [r.seat, r.score, r.winner])).toEqual([
      [0, 1000, true],
      [1, -1000, false],
    ]);
  });

  it('PK-BUY2: a rebuy is queued, tops up to the buy-in at the next deal, and counts against the net result', () => {
    let s = table([1000, 1000, 1000], 0, { holes: { 0: ['Ac', 'Ad'], 1: ['2c', '7d'], 2: ['3c', '8d'] }, board: ['Ah', '9s', '2d', '5c', 'Ks'] });
    s = act(s, 0, { type: 'raise', to: 1000 });
    s = act(s, 1, { type: 'call' });
    s = act(s, 2, { type: 'fold' });
    expect(s.seats[1].stack).toBe(0);
    expect(actors(s)).toEqual([1]);
    expect(refused(s, 0, { type: 'rebuy', on: true })).toBe('no-rebuy');
    const r = apply(s, 1, { type: 'rebuy', on: true }, 0);
    expect(r.ok).toBe(true);
    s = (r as { state: typeof s }).state;
    expect(s.seats[1].stack).toBe(0);
    s = tick(s, s.nextAt)!;
    expect(s.seats[1]).toMatchObject({ bought: 2000, dealt: true });
    expect(s.seats[1].stack + s.seats[1].street).toBe(1000);
    expect(results(s).find((x) => x.seat === 1)!.score).toBe(-1000);
  });

  it('PK-CFG1: new blinds wait for the next deal; a new seat is dealt in from the next hand', () => {
    let s = table([1000, 1000], 0);
    s = reconfigure(s, { ...s.config, small: 25, big: 50 });
    expect(s.config.big).toBe(10);
    s = addSeat(s, 0);
    expect(s.n).toBe(3);
    expect(s.seats[2]).toMatchObject({ stack: 1000, dealt: false });
    expect(s.current).toBe(0);
    s = act(s, 0, { type: 'fold' });
    s = tick(s, s.nextAt)!;
    expect(s.config.big).toBe(50);
    expect(s.pending).toBeNull();
    expect(s.seats[2].dealt).toBe(true);
    expect(s.seats.reduce((n, p) => n + p.street, 0)).toBe(75);
  });

  it('PK-TIME1: with a timer, a seat out of time checks or folds and sits out', () => {
    let s = table([1000, 1000, 1000], 0, undefined, { timer: 15 });
    expect(wakeAt(s)).toBe(15_000);
    expect(tick(s, 14_999)).toBeNull();
    s = tick(s, 15_000)!;
    expect(s.seats[0]).toMatchObject({ live: false, sitOut: true });
    expect(s.current).toBe(1);
  });
});

describe('PK-PRIV', () => {
  it('PK-PRIV1: a view holds its own hole cards only, never the deck or the generator, until the showdown', () => {
    let s = table([1000, 1000, 1000], 0, { holes: { 0: ['Ac', 'Ad'], 1: ['Kc', 'Kd'], 2: ['2c', '7d'] }, board: ['Ah', '9s', '2d', '5c', 'Ks'] });
    const seen = (v: unknown) => JSON.stringify(v);
    const v1 = project(s, 1);
    expect(v1.me!.hole).toEqual(['Kc', 'Kd']);
    for (const c of ['Ac', 'Ad', '2c', '7d']) expect(seen(v1)).not.toContain(`"${c}"`);
    expect(seen(project(s, null))).not.toMatch(/"(Ac|Kc|2c)"/);
    expect(Object.keys(v1)).not.toContain('deck');
    expect(Object.keys(v1)).not.toContain('rng');
    s = act(s, 0, { type: 'raise', to: 1000 });
    s = act(s, 1, { type: 'call' });
    s = act(s, 2, { type: 'fold' });
    const after = project(s, 2);
    expect(after.players[0].shown).toEqual(['Ac', 'Ad']);
    // The folded hand stays hidden even after the showdown.
    expect(seen(after.players)).not.toContain('"7d"');
    expect(seen(project(s, 0))).not.toContain('"7d"');
  });
});
