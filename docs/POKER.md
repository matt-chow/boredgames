# Hold'em

No-Limit Texas Hold'em for 2 to 8 players, played as a continuous cash-style table with play chips. Nothing is bought,
paid or redeemable. The table, cards, chips and art are original to this project.

This file gives every rule an ID and records how each unclear case was decided. Tests in `tests/poker` are named with
these IDs. The rules live in `src/games/poker/rules` (pure TypeScript), the module in `src/games/poker/index.ts` and the
screens in `src/games/poker/ui`.

## Settings (PK-CFG1)

| Setting | Choices | Default |
|---|---|---|
| Blinds | 1/2, 5/10, 10/20, 25/50, 50/100, 100/200 | 5/10 |
| Buy-in | 500, 1,000, 2,000, 5,000, 10,000 | 1,000 |
| Rebuys | on / off | on |
| Turn timer | off, 15, 20, 30, 45, 60 seconds | off |

- **PK-CFG1.** The host sets these in the lobby and may change them during play from the table's Stakes dialog. Values
  are checked at the trust boundary against the lists above, and a buy-in must be at least ten big blinds. A change
  made during a hand is queued and taken up when the next hand is dealt. A table that is waiting for players takes it
  at once. Changing the buy-in never changes a stack already at the table.

## Hand rankings (PK-RANK\*)

- **PK-RANK1.** Straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high
  card. Within a category, ranks are compared in order of importance (the trips before the pair, then kickers). Suits
  never break a tie.
- **PK-RANK2.** A-2-3-4-5 is a straight, the lowest one. Straights don't wrap (Q-K-A-2-3 is not one).
- **PK-RANK3.** A hand is the best five of the seven cards: two hole cards and five on the board. It may use both,
  one or neither hole card ("playing the board").

## The button and the deal (PK-BTN\*, PK-DEAL1)

- **PK-BTN1.** The first button is drawn at random. It moves one seat to the left each hand, skipping seats that are
  not dealt in. With three or more players, the small blind is left of the button and the big blind left of that.
- **PK-BTN2.** Heads-up, the button posts the small blind and acts first before the flop and last after it.
- **PK-DEAL1.** Hole cards are dealt one at a time, starting left of the button. Only seats with chips that aren't
  sitting out are dealt in.
- *Interpretation:* there are no missed-blind or dead-button rules. A player who returns from sitting out or joins
  mid-game is dealt in at the next hand without posting extra. Simpler for a friendly table; recorded here so it isn't
  mistaken for a bug.

## Betting (PK-BET\*)

- **PK-BET1.** Before the flop the bet to match is the full big blind, even when the big blind is short-stacked and
  all in for less. If everyone just calls, the big blind still has the option to raise.
- **PK-BET2.** After the flop the first live seat left of the button acts first.
- **PK-BET3.** The opening bet on a street is at least the big blind. A raise must raise by at least the size of the
  last full bet or raise on that street. A player may always go all in for less.
- **PK-BET4.** An all-in that raises by less than a full raise doesn't reopen betting for players who have already
  acted: they may only call or fold.
- **PK-BET5.** Short all-ins that together add up to a full raise do reopen betting for a player who acted before
  them. Each seat remembers the bet it last acted facing to decide this.
- **PK-BET6.** A seat must act if it faces a bet, or if it hasn't acted on this street while someone else can still
  bet. A player who has matched everything and faces only all-ins is not asked again.
- Amounts are always "raise to": the seat's total bet on this street afterwards. The controls show the total and,
  separately, the chips it adds.

## Pots (PK-POT\*)

- **PK-POT1.** The part of the top bet that nobody matched goes back to its owner before pots are made. When everyone
  folds to the big blind, the blinds go to the big blind.
- **PK-POT2.** Side pots are built from each seat's total contribution to the hand. A pot is won by the best hand
  among the seats that contributed to it and are still in. Folded chips stay in the pots, and a level that only a
  folded seat reached is merged into the pot before it.
- **PK-POT3.** Tied hands split a pot equally.
- **PK-POT4.** Odd chips from a split go one at a time to the winners nearest the button's left.

## Showdown and the flow of hands (PK-SHOW1, PK-FLOW\*)

- **PK-SHOW1.** At a showdown every hand still in is turned face up, in order from left of the button, with its best
  five. *Interpretation:* there is no mucking. Every live hand is shown, because a client can't be trusted to offer
  the choice and the table is for play. A hand won by everyone else folding shows nothing.
- **PK-FLOW1.** A hand is dealt when at least two seats have chips and aren't sitting out. Otherwise the table waits.
- **PK-FLOW2.** A finished hand stays on the table for a pause (3.5 seconds, plus 3.5 more after a showdown and 0.9
  per card run out), then the server's clock deals the next one.
- **PK-FLOW3.** When nobody, or only one player, can still bet, the rest of the board is run out without betting.

## Seats, chips and the end (PK-SIT\*, PK-BUY\*, PK-END\*)

- **PK-SIT1.** "Sit out" takes effect from the next deal. A hand in progress is played out as usual. "Deal me in"
  returns at the next deal.
- **PK-SIT2.** Someone may take a free seat mid-game (up to 8). They buy in for the current buy-in and are dealt in
  from the next hand.
- **PK-BUY1.** A player with no chips is not dealt in. Without rebuys, they wait out the table.
- **PK-BUY2.** With rebuys on, a player below the buy-in may ask to top up to it. The top-up is applied only between
  hands, and every chip bought counts against their net result.
- **PK-END1.** Without rebuys, a table where only one player has chips is over.
- **PK-END2.** Standings are by net chips: stack minus everything bought. The host can always end the game from the
  menu. A rematch opens a fresh table.

## Fairness, privacy and the network (PK-PRIV1, PK-NET\*, PK-TIME1)

- **PK-PRIV1.** A view (`project`) holds the viewer's own hole cards only. Others' hole cards appear only once turned
  up at a showdown. The deck, its order and the generator never leave the server: not in views, logs, history rows,
  acks or errors. A history row keeps only the kind of move.
- **PK-NET1.** Every betting move names the turn it was meant for. A late, repeated or out-of-turn click is refused
  and never lands on a later decision. The client shows only confirmed state.
- **PK-NET3.** Someone who disconnects has 30 seconds to come back. After that they are sat out and their hand is
  checked or folded for them, never bet with. They return with "Deal me in". As at every table, any seated player may use host controls while the host is offline.
- **PK-TIME1.** With the timer on, a seat that runs out of time checks if it can, else folds, and is sat out. The
  deadline is kept on the server's clock. Clients count down from when they received the view, so their clocks
  needn't agree.

## Bots and simulation (PK-BOT1, PK-SIM1)

- **PK-BOT1.** Practice bots see only their own view. They play a simple strength-based game and buy back in when
  rebuys are on.
- **PK-SIM1.** Random tables of 2 to 8 seats play many hands. Chips are conserved after every move, every hand ends,
  and no view at any moment holds a hole card it shouldn't.
