# Decisions

Each decision lists what we chose, why, and the alternative we rejected.

### D1. Server-authoritative, no optimistic updates

The client sends intents and renders only confirmed state. Acks return in about 55–75 ms against the live deployment
(see TESTING.md), so optimistic prediction would buy little and would risk animating moves the server then refuses.
Animations always follow the confirmed state.

### D2. Strict version check on every mutating message

A message whose `v` is not the current room version is rejected as `stale`, and the UI says the table changed first.
This lets players act only on what they have actually seen, which matters in a trading game. It also makes
concurrent accept / withdraw and double-tab races resolve to exactly one winner. The cost is the occasional retry when
two players act in the same instant. *Alternative rejected:* per-action merging, which is more complex and harder to
reason about for hidden information.

### D3. Idempotent action IDs

A repeated `seat:id` replays the original outcome and does not run again. The last 256 per room are kept. Retries
after a reconnect therefore cannot double-apply.

### D4. Cookie sessions bound to seats

Each seat gets a random 32-byte token in an HttpOnly, Secure, SameSite=Strict cookie scoped to the room, and the
server stores only its SHA-256 hash. JavaScript never sees the credential, a name or code alone grants nothing, and
same-origin checks block CSRF and cross-site WebSocket use. *Alternative rejected:* tokens in localStorage, which
script injection can read.

### D5. Offers are public; hand cards in them are shown by type

Physical Bohnanza negotiation happens out loud, so everyone sees open offers. Hand cards in an offer are shown as
bean types with masked IDs, so offers reveal no more than saying them aloud would. Turned-over cards are public and
keep their IDs.

### D6. Unsupported variant combinations are refused, not improvised

- **Field Bean + Three New Bean Types:** the two variants define different decks.
- **Bean Coin + V1/V2:** the coin's thresholds and draw counts assume the base draw rule.
- **Bean Coin + Magpie:** a resisted claim could make the claimant plant a Magpie, which can never be planted, and
  the rulebook is silent.
- **The Duel:** a 2-player variant.

The lobby switches off conflicting options automatically and explains why. See VARIANTS.md.

### D7. Bean Coin draw rule

When the active player both holds the coin and has fields worth under 1 coin, they draw 4. The holder rule is listed
first and is the more specific rule. "Worth" means what the fields would pay if harvested now.

### D8. Magpie handling

A Magpie counts as one of the two phase-1 cards. It steals the **top** bean of a field, since that is the only one
physically reachable. A Magpie gained in trading goes to the back of the hand, which keeps hand order intact.

### D9. Wax / Brandy beanometer from the anniversary rules

The base rulebook lacks this card, so its values come from AMIGO's anniversary rules. The data lives in one table
(`rules/cards.ts`). See RULES.md, "Known source discrepancies".

### D10. Original placeholder art, swappable

No publisher artwork is included, since we have no licence to redistribute it. Every card is an original "crate label"
in SVG and CSS, and `ASSET_OVERRIDES` lets licensed images replace it without touching rules or networking. See
ASSETS.md.

### D11. Self-hosted font, no third-party requests in production

Labels use Big Shoulders Stencil (SIL OFL, licence in `public/fonts/OFL.txt`), served from our own origin. Body text
uses the system UI stack. The CSP allows only `'self'`, so nothing is hotlinked.

### D12. Lazy-loaded game UI

The hub, lobby and connection code form the initial bundle (about 41 KB gzipped JS). Each game's table is a separate
chunk that loads when a game starts. Adding games does not slow the hub.

### D13. Spatial layout keeps the trading dock visible

Showing and hiding the dock re-fitted the camera and made the table jump. On wide screens the dock is always present;
on phones (compact layout) it is a collapsible bottom sheet that opens itself when an offer arrives.

### D14. Fast reconnect detection

The client pings every 20 s and treats 8 s without a pong as a dead socket. It also reacts at once to the browser's
`offline` event. Pings are answered by the Durable Object's hibernation auto-response, so idle rooms stay asleep and
cost nothing.

### D15. Lobby changes are serialised

While a lobby change is in flight, the switches are briefly locked, though not visually dimmed. Each toggle is then
computed from confirmed config. Without this, fast toggles on a real network sent a second change built on the old
version, which D2 then rejected. The live smoke test found this; local tests had not.

### D16. Host leaving never ends the game

Seats belong to players. If the host goes offline, any seated player may use host controls such as starting and
configuring. In the lobby, leaving passes the host role to the next seat.

### D17. Retention

Lobbies are deleted after 24 h idle, games in progress after 30 days, and finished games after 7 days, by Durable
Object alarm. Long enough to pause a game over a holiday; short enough that the free storage quota never fills.

### D18. Bots decide from their own projection

A bot gets exactly what a human in its seat would see and nothing else, and the server applies its moves like any
other action. This keeps the hidden-information guarantee intact by construction. When several bots could act
(during trading), the one with the soonest move goes first. Otherwise the active bot would end trading before its
partner could answer an offer. The Bohnanza bot is deliberately simple: it is there to let one person try the game
and to exercise the server, not to play well.

### D19. Quitting: a bot takes over if people remain, otherwise the game ends

A player may quit a game in progress from Settings, after a confirmation. What happens depends on who is left:

- **Other people are still seated** (and the game has computer players): a bot takes the seat as it stands (hand,
  fields, coins), named after the player with "(bot)", so everyone else can finish. Seat numbers are part of the game
  state, so the seat is kept, not removed. The others get a toast; the host role passes to the next person; undo is
  cleared. The quitter's token loses the seat, so a refresh or another tab cannot reclaim it.
- **Only bots would be left**, such as a practice game (or the game has no computer players): the game ends. Everyone
  still connected is told who quit, every socket closes, and the Durable Object deletes the room at once instead of
  waiting out its retention window (D17), so no bot plays on for nobody and nothing stays stored.

Either way quitting does not depend on the table, so it is never rejected as stale. A lobby leave still only frees the
seat, and leaving a finished game is still refused; the results screen has its own way back to the hub.

### D20. A generic deck-building engine, not yet a game
`src/engine/deckbuilder` is a card-agnostic engine: card behaviour is typed JSON data run by an interpreter, and all
pending work is a JSON stack, so a game can stop at any decision and resume after a reload. It uses the existing
`GameModule` contract, so the server doesn't change. It is not registered in the hub and contains no game content;
only a test fixture exercises it. Code from `paulbatum/Dominion` (MIT) was not reused, because its object graph doesn't
persist. Scope and licensing questions are in DECKBUILDER_LICENSING.md, and the design is in DECKBUILDER.md.

### D21. The deck table is built on a dev-only bench, before any card set exists
No authorised card set exists yet, and inventing a catalog needs the owner's approval. The UI and infrastructure can
still be built and tested, so they run on the fixture ruleset as a `deckbench` game. It exists only under
`npm run dev:bench`, so D20's "not registered" still holds for production.

- **Staying out of builds:** a literal `__DECK_BENCH__` guard at each site, an alias that stubs the module in builds,
  and `scripts/no-bench.mjs`, which fails the build if anything is left. All three are needed: the first version used
  a module-level constant, and the production bundles contained the fixture cards.
- **Market config:** `GameModule` gains an optional `sanitizeConfig`, so a game can accept structured config while the
  server stays game-agnostic. Boolean-only games leave it out and behave as before. A game can add a lobby section
  through `GAME_SETUP`.
- **Fixed tilt rather than true isometric:** the brief asks for a fixed-isometric view. The table reuses Bohnanza's
  camera tilt with no rotation, because a 45° view skews the card text players have to read. This is a documented
  difference from the brief, for the owner to confirm.
- **`stateVersion` stays 1:** the new `play-treasures` frame and action only add to the shape, and no deck game has ever
  been persisted outside a development machine.

### D22. General mechanics, and no Dominion card set
The owner asked to reassess implementing Dominion Second Edition's base game with the Bohnanza method. The comparison is
in DECKBUILDER_LICENSING.md. Claude won't write that card set, its setup or a card-by-card mapping, in any form, so
this is a limit on Claude's work and not a legal finding. The engine audit did find general gaps, so these were added
as composable effects: `until`, zone and variable counts, combined conditions, whole-hand references, the trash as a
choice source, `by` and `player` for acting across seats, `pick`, `select`, `pass-up`, `gain-card`, one-shot triggers,
variable filters and points by kind of card.

- **No new decision kinds:** several picks are repeated option prompts, so the table UI and the wire format don't change.
- **`stateVersion` stays 1:** every change only adds to the shape, and no deck game has ever been persisted outside
  development (as in D21).
- **Privacy follows the decision, not the card's owner:** `by` shows cards only through `pending.cards`, which is sent
  only to the deciding seat. Limbo stays private.

### D23. Clockwork Commons is the first card set, and deck state is now versioned from here on
The owner supplied an original card file and asked for it to be built, so the deck engine is now registered in the hub,
replacing D20's "not registered" and D21's dev-only restriction for this game. The bench stays dev-only.

- **Rules are data:** cards and Public Works are JSON effects on the generic engine, and the engine additions are all
  optional `Ruleset` fields, so `src/server` didn't need to know about the game.
- **`stateVersion` stays 1 for this release:** no deck game had been persisted outside development before it. From this
  deployment on, deck games live in production, so **any further change to the state's shape needs a version bump and a
  `migrate` step**.
- **Balance results didn't change any card:** the sample is too small to override the owner's designs (CLOCKWORK.md).

### D24. Staging is a separate Worker with its own Durable Objects
`env.staging` in `wrangler.jsonc` deploys `boredgames-staging`. It has its own Durable Object namespace, so no room or
session is shared with production. The Cloudflare Vite plugin picks the environment at build time, so `npm run
deploy:staging` sets it, and refuses to publish a build not named for staging.

### D25. Kingdom & Commerce names avoid Dominion's
The brief's rename offered examples such as Grand Market, Merchant Guild, Royal Steward and Noble Estate, and asked for a
medieval economic kingdom-builder. That sits close to Dominion in genre, and those are or closely echo its card names and
vocabulary. No Dominion card name was used, so a card that the brief illustrated with one has a different name. Mechanics
and balance weren't touched. The owner's brief took precedence everywhere it was specific: the terms in the old-to-new table
are exactly as requested.

**Updated by D29:** the owner later specified Noble Estate by name for a basic card.

### D26. Inside Kingdom & Commerce, a bright gold takes the signal role
Sprout green on burgundy and ivory fought with the palette. So inside `[data-game-theme='clockwork']`, `--sprout` is a brighter
gold (`#edcb80`) that still means only "legal / your move". Antique gold on frames is duller and thinner, so the two read
apart. The hub and Bohnanza keep sprout, and the role itself doesn't change.

### D27. A rename reworded at projection, not in state
Prompts and option labels are copied into saved state, so rooms saved before the rename hold the old words. Rewriting them
would mean a migration and a `stateVersion` bump for no change in meaning, and a rollback couldn't undo it. Instead the
ruleset's `present` rewords text as a view is built. State shape and `stateVersion` are unchanged, so a rollback to the
previous build can still read every room. The old words stay in `legacy.ts` for as long as such rooms can exist.

### D28. The game panel shows settings but doesn't edit them
The panel lists each game's settings read-only, and the lobby stays the only place they are chosen. A second editor would
need its own validation and a way to hand values to the room, and the server would still have to check them. Opening a table
takes one more step in exchange for one authority.

### D29. The v3.0 basics use the owner's names and numbers
Coin Purse, Silver Chest, Royal Treasury, Homestead, Noble Estate and Grand Duchy, with their costs and values, are exactly as the
v3.0 brief gives them, on the old ids. A permanent Currency-and-points supply is the genre's normal shape. The brief also asked not to
recreate a published catalogue, so what's new in Crown Decrees is built on Influence and Crown Projects, not on another game's cards.

### D30. Rules are versioned by edition, not rewritten in place
A game stores `rulesVersion` and runs on that edition's frozen definitions. The alternative, rewriting saved rooms to new cards,
would have changed games in progress and been destructive. The cost is keeping `RULES_V2` forever, or until no v2 room can remain.

### D31. Renown privacy is a projection rule
Rival totals are left out of the view on the server, not hidden by the UI. Crown Project completions stay public because the
table needs them to play, so totals can be partly inferred. That was accepted: the brief keeps public rewards visible.

### D32. Migrating a room migrates its undo
`RoomCore` migrates the outstanding undo row with the state, because it holds a whole older state. Found by reading the code while
writing KC3-VER-6. This is in the game-agnostic server, so it applies to any game's future migration.

### D33. The guides are data, checked against the engine
Each game's guide is a typed document in its `ui` folder, drawn by one shared `Guide.svelte`. GUIDE-* tests compare its numbers
with the rulesets and replay its worked examples on the real engine, so a rules change fails until the guide is corrected. They
check the scenarios, not every sentence: prose can still drift.

### D34. A bot fix applies only to new editions
The v3 bot stops trashing its own Renown only when the game's `rulesVersion` is 3 or higher. Bots are part of how a room plays, so
fixing them everywhere would have changed rooms already in progress and the golden games that prove v2 hasn't drifted. The cost is
that v2 rooms keep the weaker bot until they end.

### D35. The Crown Project end rule stays at 4 of 5, pending the owner's decision
`npm run experiment:crown-end` compared three rules on the same 1,200 seeded bot games: 80 per rule and player count, Standard game.
CROWN_END_EXPERIMENT.md has the tables.

| | A: 4 of 5 (current) | B: never | C: all 5 |
|---|---|---|---|
| Mean / median rounds | 18.2 / 15 | 33.2 / 32 | 24.7 / 23 |
| Games over 40 rounds | 15 | 78 | 36 |
| Ended by Projects / Grand Duchy % | 74.8 / 25.3 | 0 / 100 | 57.5 / 42.5 |
| Currency / Renown cards bought per player | 5.8 / 5.5 | 12.1 / 9.9 | 8.1 / 7.8 |
| Works style win % (fair 25) | 43.3 | 16.3 | 33 |

No rule deadlocked: every game finished, and the 3-empty-piles ending never fired under any of them, so Grand Duchy is the only
other ending in practice. **B is out:** it nearly doubles the length and turns the Crown Project strategy from one of the best to
one of the weakest. **C is the only real alternative:** it splits endings more evenly and brings the Works style closer to fair, at about 36% more
rounds. **A stays,** because nothing here shows a fault in it, and at 5 and 6 players C adds about 6 rounds to every game.
C is worth trying with real people, mainly at 2 to 4 players.

Limits: these are heuristic bots, not people. They didn't adapt to the rule: their "it's late" test includes "2 or fewer Projects
open", which was written for A and so makes them buy Renown early under B and C. That likely exaggerates how much B and C reward Renown cards,
and it may understate how short C could be. Each style's win rate has a margin of about ±8 points at these seat counts, so
small gaps between styles mean nothing. One market family only. Time per turn and fun aren't measured.

### D36. Copper, Silver and Gold replace D29's Currency names, at the owner's request
The owner asked for these display names, so D29's Coin Purse, Silver Chest and Royal Treasury are gone. Keys, costs, values and
quantities are unchanged, so rooms and replays are unaffected, and old prompts are reworded by `modernise`.

For the owner to weigh: these three names at costs 0, 3 and 6 and values 1, 2 and 3, beside three Estate-style cards, sit close to the basic
cards of a well-known published deck-builder. Numbers and common words aren't the concern alone; the combination is what makes the resemblance.
The v3 brief said not to recreate a commercial catalogue, so this needs the owner's decision before production.

### D36a. Bronze, Silver and Gold are the final names, and the owner has accepted them
This adds to D36 and doesn't replace it. The owner chose the final Currency names: **Bronze** (cost 0, 1 Coin), **Silver** (cost 3, 2 Coins) and **Gold**
(cost 6, 3 Coins). Copper became Bronze. Keys, costs, values and quantities are unchanged, and `modernise` rewords every earlier name in saved prompts.

Bronze, Silver and Gold are commonplace currency words, and the owner accepts them as such. That settles the wording of these three names only. The
wider question D36 raised, how close the game's overall structure and basic-card set sit to a well-known published deck-builder, is a separate one.
Accepting these names doesn't answer it, and nothing here is a statement about legal or licensing risk.

### D37. Lost connections: 60 seconds, then a bot stands in; an empty room closes
The owner's policy (DISC-*), and the authorisation that replaces the earlier rule that the game never decides for someone disconnected.
- The seat keeps its session hash, so coming back is an ordinary reconnect. `meta.away` and `meta.standIn` live in the JSON meta row, so the seats table and
  rooms saved earlier need no migration.
- `RoomCore.presence` is the one place that reconciles who is connected. A takeover and a reclaim each commit and bump the version; starting a grace period
  doesn't, so it can't make somebody's move stale. Durable Objects run one event at a time, so every event is an action boundary and a human and a bot can't
  both act: a bot recomputes its move from the seat's current controller, and a human move from before the change is stale.
- Rooms where nobody is connected and nothing wakes them keep their old behaviour until someone comes back, because an idle room has no alarm before its
  retention date. So a deploy can't close a room nobody is looking at; it can only close one that notices the absence.
- **Silent drops:** closed tabs are seen at once. A network that dies without a close event is only noticed by the ping timestamp, and checking costs a wake,
  so only a table with no change for 45 s checks, then every 30 s. A silent drop's grace starts up to about 100 s after the last ping. It can start later for a
  seat the table isn't waiting on, which does no harm because the game has no need of them until then.

### D38. Trial editions, not a flag on the live rules
Each construction candidate is a full edition with its own `rulesVersion`, the same mechanism that keeps old rooms on old rules. So a staged room keeps its rules for good, and whichever is chosen can
become the default by being copied into a new edition, with nothing to migrate. Stage tables are saved in the game rather than derived on load, which makes a later change to the division rule safe for rooms in progress.
The selector lives in the room config and is gated by the `EXPERIMENTS` server var, off in production. A live room can't reach them.

### D39. F2 becomes edition 4
The owner chose F2 as the final Crown Project rule. It's a new edition, not a change to edition 3, so rooms already in play keep their rules and guide. It copies the trial's construction into the live
rules: five Projects of 1, 2, 2, 3 and 3 stages at every player count, and 1 extra Coin for a multi-stage Project. The stage table is saved at setup (D38), so `stateVersion` 4 only adds an optional `finalRound`.

### D40. Finishing the round, and two interpretations
Any end condition now latches and the round finishes, so everyone has equal turns. The brief doesn't say what happens to extra turns or ties once this holds, so these are recorded as interpretations: extra
turns not yet taken are dropped once the end is triggered (CC-FINAL-5), and the "fewer turns ranks higher" tie-break can't apply, so equal Renown shares the place (CC-FINAL-6). The owner may want to review both.

### D41. Bots plan from their view, and only in edition 4
The bots got a shared estimate of the game's length and of public scores, rather than per-profile tuning, so that every strategy gains from it (CC-BOT). They read only `project(state, seat)`, and older editions keep the old decisions
exactly, because changing those would change replays. The benchmark's imbalances are reported and not corrected: the owner asked that card effects, costs and Renown not be changed automatically.

### D42. The whole catalogue is drawn from code
All 110 illustrations are SVG written by build scripts, using the approved kit, with no image service. That keeps them small, editable and free of third-party rights. The cost is that scenes share a family of poses and props, so each was
given its own subject and composition to avoid looking templated. Inline scenes stay as the fallback rather than being deleted, since they're the safety net for any future card.

### D43. Edition 4 is the final release ruleset
The owner confirmed edition 4 for release, including both D40 interpretations: unused turns and Buys don't carry into the final round, and equal Renown shares the place. Older rooms keep their editions. Internal names such as the game id `clockwork`, card keys and bot profile names stay, because saves, replays and benchmark seeds depend on them. Only what people read changed.

### D44. Dead Drop goes through the hub's room, with two small hooks
Simultaneous orders don't fit the room's "one version at a time" check, since two players submitting against the same version are not in conflict. `meta.simultaneous` skips that check for a game, and each Dead Drop action carries its round (acknowledgements a count, calls a phase), so what is stale is decided by the rules. `meta.readyCheck` adds lobby ready states. No other game changes behaviour, and `src/server` still knows nothing about Dead Drop.

### D45. Deliveries are private until the match ends
The brief asks for public scores and also that spending Cover not reveal a delivery's location. Public delivery counts would turn every signal into a yes-or-no on delivery and let the rival subtract, so the public score is interceptions, Cover, tokens and opened Challenge Points. Recorded as interpretation I-2 for the owner. Spending Cover is still public, as the brief requires, which shows a delivery was attempted (I-3).

### D46. Sealing a challenge depends only on the claim's kind
Opening a "delivered" or "did not deliver" challenge mid-match can confirm a delivery the rival can't otherwise see. Sealing only those that would reveal something would make the seal itself an answer. So those two kinds always stay sealed until the end and the other two always open at once (I-4, DD-CH5).

### D47. No bots, and a quit ends the match
The brief excludes AI players. The hub's quit normally gives the seat to a bot, so a game without a `bot` hook now closes for both instead, and the lobby and panel drop their bot controls (`noBots`, tested against the module).

### D48. Dead Drop's art is SVG from a script
`scripts/art/deaddrop.mjs` writes every scene, icon and paper in the approved palette, following D42. No image service was available or wanted, the files stay small and editable, and no third-party rights are involved. Amber takes `--sprout`'s role inside this game (D26).

### D49. Miners & Saboteurs is original in every visible part
The brief rules out any existing game's title, branding, illustrations and rulebook text. The name, card names, role
names, card wording, art, board views and guide are therefore all written for this project. Card counts and mechanics
follow the brief, and nothing was invented for its gaps. Each unclear case is decided in MINES.md's rules audit and has
a test.

### D50. Two small hooks in shared code
The room now refuses settings changes once a game has started, so no game can be reconfigured mid-play. Bots now learn
whether they are standing in for a person (`bot(view, standIn)`). Miners & Saboteurs needs that for its away policy:
under "pause" a stand-in waits, and under "autopass" it discards. Other games ignore the flag.

### D51. Miners & Saboteurs' art is SVG from a script, and lantern yellow is its signal
`scripts/art/mines.mjs` draws every card from the registry, as D48 did for Dead Drop: the files are small and
editable, and no third-party rights are involved. Inside this game, lantern yellow takes `--sprout`'s role (D26). The
deep mine view is an optional second rendering of the same board. Its flicker disappears under low effects, low
performance or reduced motion.

### D52. The mine's table animates from its log, not from diffing views
Diffing two views can't tell a laid tunnel from a cave-in followed by a lay, or say who drew. The log already says it
in public words, so each line got an id, a timestamp and, after every move, a public draw count. A client presents
lines above the last id it saw; a first view presents nothing. Sounds are synthesized, as for the other games, so
no audio files and no streaming are needed.

### D53. Dead Drop is offered in staging only
Production builds leave Dead Drop out of the hub and out of the games the server will host. The dev server, the tests
and staging builds keep it. The switch is a build flag, `__DEAD_DROP__` (vite.config.ts), because the hub's catalog is
built into the client. Its rules stay registered, so a Dead Drop room that already exists in production still opens.

### D54. Sealed Correspondence has original names, waits for people and never plays for them
The cast has its own names and art: Heir, Dowager, Ambassador, Archivist, Magistrate, Confessor, Duelist, Scribe,
Censor, Informant. The mechanics are kept, but no character is borrowed. The game has no bot. A dropped player gets
the 90 second grace period (`meta.graceMs`, a new optional field that other games leave unset). After that the table
simply waits, and quitting is how an abandoned game ends: with no winner. The optional turn timer only warns, so no
one ever loses a card to the clock.

### D55. Sealed Correspondence's portraits are generated on a free volunteer network
Portraits need painted faces, which SVG from a script can't give. The machine can't run a diffusion model locally, so
the images come from an openly licensed model (Deliberate, CreativeML OpenRAIL-M) on AI Horde's free anonymous tier,
which adds no watermark. Every prompt, seed and pick is in `scripts/art/sealed.mjs`. Inside this game brass takes
`--sprout`'s role (D26); wine red marks values and secrets but never signals a legal move.

### D56. Palazzo is an original game, and its windows close on the server's clock
A recreation of an existing hidden-role bluffing game was asked for and declined. Palazzo keeps the general
mechanics of the genre (hidden influence, claims, challenges, blocks) with its own title, five roles, rules text, art
and interface. Its response windows must close even when nobody sends anything, and can't trust a client's clock. So
`GameModule` gained `tick` and `wakeAt`, and the Durable Object's alarm wakes the room at the next deadline. Mandatory
choices have no clock, because nothing is ever chosen for a player. Inside this game, gilt gold takes `--sprout`'s
role (D26).

### D57. Apex '66 is an original racing game in a familiar genre
A card-driven motor race with gears, an engine that strains and cools, corner limits and drafting was asked for.
Those are genre mechanics, so Apex '66 keeps them, with its own title, rules text, numbers, card mix, eight circuits,
sponsors, events, drivers and art; nothing is taken from any published racing game. Computer cars are not seats (a
grid of up to 8 cars from 1–6 people), absent drivers pause the table rather than being replaced by the room, and two
optional room hooks came with it: a per-game retention period and a host-only delete. See APEX.md and
APEX_ARCHITECTURE.md.

### D58. A game may take settings and new seats mid-game
Hold'em is a continuous table, so stakes change and friends sit down while it runs. Two optional module hooks came
with it, and other games leave them unset. With `meta.liveConfig` and `reconfigure(state, config)`, the room accepts
`config` during play: it checks the change with `sanitizeConfig` and `validateConfig` as in the lobby, then hands it to
the game. With `meta.lateJoin` and `addSeat(state, now)`, someone may take a free seat during play. The seat is
appended, so every seat number already in the state keeps its meaning. Neither hook can change who the host is, and
a game without them refuses both requests exactly as before.

### D59. Hold'em uses play chips only, shows every live hand, and is offered in staging first
No real money, purchase or prize is involved: chips are a number in the room, and a rebuy is free. A table built for
friends, not a casino, so it skips missed-blind and dead-button rules and has no mucking at the showdown. Every live
hand is turned up, because the server can't trust a client to offer the choice fairly. An absent person is never bet
for: after 30 seconds the room sits them out and checks or folds. The look is original: a modernist table in Forest
Green with ivory and brass, or Graphite with ivory and silver. Geometric suits, typographic courts and CSS chips mean
the game has no raster art. Inside this game the felt's metal (brass or silver) takes `--sprout`'s role (D26). The
felt is a per-device preference, not a room setting. See POKER.md.

### D60. Apex '66 and Hold'em are offered in staging only, like Dead Drop
At the owner's request (2026-12-01), production builds leave Apex '66 and Hold'em out of the hub and out of the games
the server will host. D53's flag now covers a list, `STAGING_ONLY_GAMES` in `src/shared/protocol.ts`, behind
`__STAGING_GAMES__` (vite.config.ts). The dev server, the tests and staging builds keep all three. Their rules stay
registered, so a room that already exists in production still opens.
