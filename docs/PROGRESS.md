# Progress

Last updated 2026-11-30.

## Milestones

| Milestone | Status | Notes |
|---|---|---|
| M1 Tooling, architecture, rules extraction | Done | Svelte 5 + Vite + Workers. Rules extracted from the Rio Grande and AMIGO PDFs into RULES.md / VARIANTS.md with IDs |
| M2 Rules engine and tests | Done | Pure TypeScript engine, seeded RNG, 140 Vitest tests including 50 recorded simulations |
| M3 Multiplayer, persistence, reconnect | Done | One SQLite Durable Object per room, hibernating WebSockets, cookie sessions, versioned actions, dedupe, undo, retention alarms |
| M4 2.5D table and trading UI | Done | Isometric camera with zoom/pan/reset, spatial and compact layouts, fanned hand, fields, piles, trading dock with offers, counteroffers and donations |
| M5 Animation, sound, tutorial, settings | Done | FLIP card motion driven by confirmed state, synthesised sounds with mute, How to Play, reduced-motion and low-performance settings |
| M6 Variants | Done | Three New Bean Types, Field Bean, Bean Coin, Magpie. The Duel is listed as 2-player only and always refused |
| M7 Simulations, browser tests, security, performance | Done, with gaps | See TESTING.md: Bean Coin dialog not exercised in a browser; 60 FPS not fully met in headless measurement; no 12-user load test |
| M8 Deployment, smoke test, docs, handoff | Done | Live at https://boredgames.mchowcl.workers.dev, Workers Free plan; full browser suite passed against it |
| M9 Clockwork Commons | Live | Second game, with a separate staging Worker. See the section below |
| M10 Dead Drop | On staging | Third game: two people, secret orders, statements and challenges. See DEADDROP.md and DEADDROP_BALANCE.md |
| M11 Sealed Correspondence v1.0 | Done | Court deduction card game, Classic (16 cards, 2–4) and Expanded (21 cards, 2–6). See SEALED.md |
| M12 Palazzo v1.0 | Done | Original hidden-influence bluffing game for 2–6 people, five roles, server-timed response windows. See PALAZZO.md |
| M13 Apex '66 | Staging (feat/apex66) | Original card-driven racing game. See APEX.md, APEX_MILESTONES.md and the section below |
| M14 Home page v2.0 | Staging (main) | The banner list is now a vertical game wheel with per-game fan choreography, a gallery view, active-room chips and an All rooms dialog. Geometry and spring in `src/hub/wheel.ts` (unit tested), wheel in `GameWheel.svelte`, gallery in `GameGallery.svelte`; `tests/e2e/home.spec.ts` covers fit at six sizes, looping, keys, row clicks, drag-not-launching, persistence and the gallery; other specs open games through `openGame`. Not done: the "Gilded Whispers" choreography maps to Palazzo and there is no "Minimalist Poker" game, so it has none. Dialogs reopen reliably after Escape: a late native `close` event no longer shuts one opened since (`Dialog.svelte`). Navigation: up/down arrows on the rail, the keys also work with nothing focused (plus W/S, J/K), and a mouse wheel turns at most one game per notch-sized push, a beat apart; trackpads glide a third slower |
| M15 Hold'em v1.0 | Staging (main), version 3cd0254a | No-Limit Texas Hold'em for 2–8, continuous table with play chips, rebuys, sit-out, live stakes and late seats (D58, D59). Rules with IDs in POKER.md; 31 rule, room and simulation tests (`tests/poker`); browser tests in `tests/e2e/poker.spec.ts` (heads-up play through the UI, raise-to controls, frame leak checks, 8 seats on phone and desktop in both felts). Not done: sounds, flight timing and the Skip button were checked by eye only, not measured; no 60 FPS measurement for this table |

## Apex '66 and Hold'em pulled from production (2026-12-01)

- Production builds no longer list or host Apex '66 or Hold'em; staging, dev and tests keep them (D60). Dead Drop's
  build flag became `__STAGING_GAMES__` over a shared `STAGING_ONLY_GAMES` list.

## Miners & Saboteurs: roles dealt as printed (2026-12-01)

- **MS-C-ROLE2, MS-X-ROLE2 reverted to the printed deal.** The forced "at least one saboteur" swap is gone; roles come
  straight from the shuffled pool, so a round can seat none. Measured over 500 classic deals per count, before the
  change, 5+ players already seated 2–4 saboteurs; 3–4 players only ever had one because the pool holds one.
- **Hold to read a hand card.** On touch, holding a card in your hand for about half a second shows its picture, name and
  text above the hand until the finger lifts or starts a drag; the hold does not select the card. Mouse users keep the
  hover title. Covered in MS-E2E-3 on the phone seat.

## Apex '66 (2026-11-26, on `feat/apex66`)

| Milestone | Status |
|---|---|
| A0 Design documents | Done: APEX.md, APEX_CONTENT.md, APEX_ARCHITECTURE.md, APEX_MILESTONES.md, D57 |
| A1 Content and circuit geometry | Done: 8 spline circuits validated (AX-TRK-1..8); 64 upgrades, 6 sponsors, 10 press, 16 events, 6 weather, 8 rivals (AX-CONT-1..4) |
| A2 | Done: race engine `rules/race.ts`, 38 tests (AX-CAR..AX-FIN, replay determinism) |
| A3 | Done: computer driver `rules/ai.ts` from its own view only; all-AI grids finish every circuit, modules off and on (AX-AI-1..2) |
| A4 | Done: module rules tested (AX-MOD-1..4); all 16 module combinations finish on all 8 circuits |
| A5 | Done: `rules/season.ts`: points, tiebreaks, reverse-standings drafts, 4-upgrade cap, sponsors and press with the 2-point cap (AX-CH-1..6, AX-GRID-2) |
| A6 | Done: room engine `rules/engine.ts` (phases, private views, retract, timer, pause and autopilot, retention per stage), host close, replays `rules/replay.ts`; registered server-side (AX-PRV-1, AX-NET-1..3, AX-REP-1/2, AX-RET-1) |
| A7 | Done: table UI in `src/games/apex/ui` (poster board from circuit geometry, analog dashboard, gear gate, fanned hand, coach, replay viewer with export/import, rules guide), hub listing and cover; `tests/e2e/apex.spec.ts` (solo race to replay on desktop; secret plans, retract and host autopilot handover on phones; school coach and rules) |
| A8 | Done: `npm run balance:apex` (alias `measure:apex`) writes APEX_BALANCE.md: seeded races per circuit, module setting, grid size, AI level and risk, rivals; storage for a full 5-race championship (state peak about 53 KB) |
| A9 | Done: check, 1280 unit tests and the browser suite pass; staging deploy (https://boredgames-staging.mchowcl.workers.dev, version 696a84b1) and the Apex browser tests pass against it. Production not deployed |
| A11 Playtest fixes (2026-11-27) | Done: the grid introduction is a full-screen sheet (it spilled out of the board over the gear lever); on a desk the table fits one screen (hand beside the instruments, side panel scrolls), and on a phone the table scrolls with the dashboard under the board; the board frames the circuit's own bounds instead of the whole poster page, and zooms to 6×; race settings lead the lobby with mode buttons and circuit picture tiles (custom calendars add by tile). Second pass: the fanned hand is sized to fit its row at any width, so no card hangs off-screen; the desk layout pins the board and side panel to their grid cells so the dashboard never falls below the fold, and short or narrow windows scroll the page (the narrow board is capped at 55% of the screen height) |
| A12 v1.3 rules and turns (2026-11-27, `feat/apex-v1.3`) | Done: rules audit (APEX_COMPLIANCE.md); turn-by-turn resolution with move, react (cool, boost, catch-up), slipstream offer, one corner check and Finish turn, each confirmed by the server (AX-TURN-1..7); spins give Stress; the race runs until every car finishes; Strain renamed Heat; state version 2 with migration, v1 replays play through the frozen `race-v1.ts`. UI: turn bar beside the hand, Cool by hand, speed/distance ranges and risk, min/max ghost, billboards, round history, sequential car motion with a speed setting and Skip car animations, finished cars stay on the board. Deferred: APEX_V1_4_BACKLOG.md |
| A10 Painted art | **Painted and audited (2026-12-28).** 147 Codex-painted pictures accepted (APEX_ART_BIBLE.md, ASSETS.md, `data/apex-art-manifest.json`), 154 WebPs, 3.4 MB in `public/art/apex`: all 8 driving cards, 8 posters, 18 scenery props, the car and 8 liveries, cover, trophy, school, 6 sponsors, 16 events, 8 rivals, all 10 press, all 6 weathers and all 63 upgrades. Every painted slot the game uses now has its picture; the card back, module emblems and table texture stay unpainted by design (APEX_ART_BIBLE.md). The manifest had 36 shipped upgrades and the 3 shipped rival repaints as pending, so a family `generate` repainted them and `build` dropped the rivals; they are now marked accepted on what shipped. Whole-catalogue contact sheet checked (`apex-paint.mjs sheet`, four sheets by family): all 147 picks accepted, consistent palette, light and paper texture; props and the car sit on the magenta key that `build` cuts out. Nothing to repaint |

## Kingdom & Commerce: five expansions (2026-11-20)

- **Cards:** 69 new cards in five opt-in sets (Merchant Republics 14, Houses of Influence 13, Masters & Apprentices 15,
  Ports & Provinces 14, Glory of the Realm 13), each with a CC-REP/HOU/MAS/POR/GLO test. No existing card changed.
- **Crown Projects switch:** on by default. Off removes Projects and the 8 Project-linked cards, keeps the Grand Duchy
  and pile endings and the finished round (KC5-PRJ-1 to 6). State version 5; older rooms load unchanged (KC5-VER-1).
- **Art:** 69 clear-line SVGs (KC5-ART-1); 179 illustrated cards in all.
- **Docs:** CLOCKWORK.md (KC5 section), expansions/FIVE_EXPANSION_GUIDE.md, in-game guide rulings, a Projects-off guide.
- **Balance:** `npm run balance:expansions` writes expansions/FIVE_EXPANSION_BALANCE.md. The committed report is a
  2-games-per-row smoke run: every game finished on equal turns, but the win rates mean nothing yet. The 40-game run
  was stopped for lack of memory; rerun it on a machine with room.
- **Gaps:** the 69 scenes were reviewed on contact sheets only, not at card size. No human playtest of the new sets.

## Palazzo v1.0 (2026-11-12)

- **Rules:** `src/games/palazzo/rules`, pure and seeded. Every rule has a PZ-* ID in PALAZZO.md and a test named with it. The interpretations are recorded there.
- **Multiplayer:** no bots. Response windows run on the server's clock through the new `tick`/`wakeAt` hooks and the room's alarm. Every game action carries its step id. A disconnect either pauses the table or lets it carry on, as the host chose. Mandatory choices have no clock and are never made for anyone. In a rematch the last winner opens (`RoomMeta.lastWinners`).
- **Screens:** lobby settings (timer, disconnect policy, two-player draft); the table with opponent tiles, the claim in play, an answer panel with a server-synced countdown, action buttons that explain why they are disabled, a bluff warning, a reveal picker, Parley and draft pickers, a private Inspect note that goes out of date, a reference card (pinned beside the chat on a desk, a sheet on a phone), a guide, chat and reactions with ghost chat for players who are out, a history log, and sound that is off by default.
- **Art:** five generated engraved portraits, a back and a cover (ASSETS.md).
- **Release:** commit eba0b8e on staging `99cfca77-de17-4046-b96c-7a5652d61fa7` (with Miners v1.3); `palazzo.spec.ts`, `mines.spec.ts` and `home.spec.ts` pass against it. Production not yet deployed.
- **Gaps:** no human playtest yet. A silent network drop is noticed only at the next presence check. As with Sealed, the shuffle is a seeded stream from a `crypto.getRandomValues` seed.

## Sealed Correspondence v1.0 (2026-11-11)

- **Rules:** `src/games/sealed/rules`, pure and seeded. Every rule has an SC-* ID in SEALED.md and a test named with it. Interpretations recorded there: automatic draw, a "Deal" step between rounds, a timer that only warns, quitting as the way to end an abandoned game.
- **Multiplayer:** no bots. A 90 s grace (`meta.graceMs`) and then the table waits. Turn numbers on every action, duplicates counted once, history redacted to action types.
- **Screens:** lobby setup with the Classic→Expanded prompt; table with opponents round the top (a strip on phones), deck, reserve and face-up cards, a bottom-anchored hand, target and guess pickers, the Archivist's keep-and-order step, private notes, round and game results, chat with reactions, history, interactive tutorial, ruleset-aware guide, sound and ambience settings.
- **Art:** ten generated portraits, a back, a seal and a cover (SEALED_ART.md, ASSETS.md). The original characters were renamed.
- **Gaps:** no human playtest yet. The shuffle is a seeded sfc32 stream from a `crypto.getRandomValues` seed, not a fresh CSPRNG draw per shuffle.
- **Release:** commit 0c644c1. Staging version 9b48eef1 and production version dcecb1c4 (rollback: 0c44c073); sealed e2e passed on both.

## Dead Drop (2026-11-06, on `feat/v3`, staging only)

- **Rules:** `src/games/deaddrop/rules`, pure and seeded. Every approved rule has a DD-* test; eleven interpretations are recorded in DEADDROP.md for the owner to review.
- **Hub:** listed, with a `noBots` catalog flag; two optional engine hooks (`meta.simultaneous` for actions that can't invalidate each other, `meta.readyCheck` for lobby ready states), the clock passed to `setup` and `apply`, `historyAction` to redact history rows.
- **Screens:** lobby overview and ready; board, private missions, briefing with chat, statements and challenges; secret orders with Cover; report; intelligence journal; results with rematch. Desktop and phone.
- **Art:** all original SVG from `scripts/art/deaddrop.mjs` (ASSETS.md).
- **Still to run:** browser tests against staging, and a match played by real people. Every local browser test has passed. See TESTING.md.
- **Open for the owner:** the interpretations in DEADDROP.md, and DEADDROP_BALANCE.md's finding that delivering outperforms everything in scripted play. No threshold was changed.

## Since the handoff

- **Home page** redesigned as a game picker: a shelf of crates, one per game, plus an empty crate for the next game.
  Each game offers Open a table and Practise with bots. Join by code and recent tables stay.
- **Computer players**: a `bot(view)` hook in the game interface, bot seats in the room (create time and the lobby's
  "Add a bot"), and server-paced moves through the Durable Object alarm. Bohnanza's bot is deliberately weak.
- Deployed and verified live on 2026-11-02 (TESTING.md).
- **Polish (2026-11-02):** smoother planting: cards keep their hand-fan rotation and the table's tilt while they fly,
  small layout shifts slide instead of hopping, and a dragged card waits where it was dropped instead of jumping back
  to the hand. Tapping a card to start an offer no longer picks the next player silently; the slip asks who it is
  for when there is more than one choice. Panning the table clears and blocks text selection, which in Firefox stopped
  the table from moving until you clicked away.
- **Quit game (2026-11-02):** Settings → "Quit game…" during a game, with a confirm dialog. With other people at the
  table a bot takes over the seat and they play on; when only bots would be left (practice games) the game ends and
  the room is deleted immediately, so nothing keeps running (D19).
- **Deck-building engine (2026-11-03, not listed in the hub):** a generic, data-driven engine in `src/engine/deckbuilder` with tests
  in `tests/deckbuilder` (DECKBUILDER.md, DECKBUILDER_LICENSING.md, D20).
- **Deck table on a dev-only bench (2026-11-03, not committed, not deployed, not in production builds):** a complete
  table UI in `src/games/deck/ui`: supply grid, fanned hand, step-by-step prompts, card inspection and pile listing,
  card motion and sounds, phone layout, end-of-game summary and rematch. The lobby has random and manual markets, bans
  and market codes, cleaned on the server through a new optional `sanitizeConfig`. The engine gained a play-all-treasures
  action. It runs only under `npm run dev:bench`, with fixture cards (D21). Three open-source repos were reviewed and
  none supplies authorised card content (DECKBUILDER_LICENSING.md). A leak of the bench into production bundles was
  found and fixed, and `npm run build` now checks for it. Unit tests and `deck.spec.ts` pass; the full browser suite
  hasn't completed with these changes (TESTING.md).
- **General deck mechanics (2026-11-03, not committed, not deployed):** the owner asked to reassess Dominion Second
  Edition using the Bohnanza method. The comparison and its limits are in DECKBUILDER_LICENSING.md and D22. No Dominion
  card set, setup or ruleset was written. The audit's general gaps were built and tested on fixture cards: condition
  loops, hand-size numbers, whole-hand references, choosing from the trash, one player deciding for another, cards
  moving between players, picking several options, one-shot triggers and points by kind of card. The rulebook PDF could
  not be fetched (HTTP 403) and has not been read.

## Known limitations

- Placeholder card art only. Licensed Bohnanza art can be dropped in via `ASSET_OVERRIDES` (ASSETS.md); Kingdom &
  Commerce has its own image workflow (CLOCKWORK.md).
- No accounts: identity is a per-room cookie. Clearing cookies or switching browsers loses the seat.
- A silently dead connection (no `offline` event) can take up to 28 s to notice.
- Not tested on physical phones or Safari.
- A player who disconnects while holding a decision blocks the table until they return. Nothing chooses for them (CLOCKWORK.md).
- See TESTING.md → Known gaps.

## Owner actions

1. **Review `PRODUCT.md`.** It was written from the brief, not from an interview with you. Correct anything that does
   not match your intent.
2. Play one real game with friends on phones, and listen to the sounds once.
3. Optional: obtain licensed Bohnanza artwork and add it (ASSETS.md).

## Next ideas (not started)

- Spectator mode.
- A dedicated multi-room load test.
- Stronger bots (trade proposals, planning for future draws).

## Clockwork Commons

Live in the hub since 2026-11-03: https://boredgames.mchowcl.workers.dev, with staging at
https://boredgames-staging.mchowcl.workers.dev. Rules, sets, interpretations, balance and art are in [CLOCKWORK.md](CLOCKWORK.md).

**Built and tested**

- 64 market cards, 7 basics and 13 Public Works, all 50 supplied designs included. Each of the 84 has a named test
  (`data/clockwork-commons/coverage-report.json`).
- 2–6 players, Workshop/Market/Cleanup, Spark, attacks, reactions, Devices, rematches, random or chosen markets, Play All
  Currency, set and Public Works selection, and bots.
- Complete games at every player count, with bots and with random legal answers, through the server's room code.
- In a browser: a full person-and-bot game with rematch, two people in sync with a reload and a check of what each browser
  received, a 6-seat game, and the phone layout.

**Not done or not proven**

- Art is original SVG placeholders. The manifest and image workflow are ready, but no final images exist.
- Balance is a screen at 20 games per comparison with heuristic bots. No card numbers were changed because of it.
- Random markets mean browser runs reach only some attack, reaction and Device prompts. Their rules are covered by unit tests
  and server-side games.
- 3–6 people in separate browsers, real phones and Safari haven't been tested.
- A disconnected player holding a decision still blocks the table, as in Bohnanza.

## v2.0: bookshelf and Kingdom & Commerce

Live in production since 2026-11-04 on the owner's instruction, as version `dc6aade2`, deployed from `feat/hub-v2`
(not yet merged to `main`). The previous version is `788bce29`. **Validation is incomplete:** the browser specs below hadn't
finished when it shipped. Test state is in TESTING.md.

| Checkpoint | State |
|---|---|
| 1 Baseline | Done: mechanics baseline and saved rooms recorded before any change |
| 2 Bookshelf, 3 Game details | Done, browser-tested (`shelf.spec.ts`) |
| 4 Theme architecture | Done, browser-tested (`theme.spec.ts`) |
| 5 Kingdom rebrand | Done, unit-tested. `clockwork.spec.ts` hasn't completed since |
| 6 Art and polish | Scenes done. Motion and sound have no per-game variation |
| 7 Validation | **Partial:** the browser run was stopped for low memory |
| 8 Staging | **Deployed, HTTP smoke test only:** no browser run against it yet |
| Production | **Deployed, HTTP smoke test only:** no browser run against it yet |

Not done:

- Kingdom & Commerce has the shared sound and motion, not its own.
- The inspect dialog's title stays in capitals, unlike the rest of the theme.
- Art is original flat SVG, not painted illustration.
- `docs/CLOCKWORK_BALANCE.md` still uses the old card names.
- Bohnanza hasn't been compared by screenshot. Its rules are untouched, its browser tests changed only in how they reach the shelf, and shared components fall back to its old values.

## v3.0: homepage, Kingdom & Commerce expansion, guides

Work on branch `feat/v3`, reversible point: tag `pre-v3` at `6482560`. Production stays on v2.0 until the owner approves.

**Checkpoint 1, audit.** `npm run check` 0 errors; `npx vitest run` 478/478 in 16 files. Baseline taken before any change.

**Checkpoint 2, homepage.** The bookshelf is gone (`GameBox`, `shelf.spec.ts`). Feature cards and game-owned fans replace
it; **Open Table** opens the existing `GamePanel`. `tests/e2e/home.spec.ts`: 14/14 on one worker in Edge against the dev
server, covering six viewports with 24 extra games.

**Checkpoint 3, Kingdom visuals.** Medieval palette, table materials, 110 SVG art entries and a Kingdom cover, scoped to
`[data-game-theme='clockwork']`. `theme.spec.ts` (KC-THEME-1) passes: nothing reaches the hub or Bohnanza. The art is SVG, not
generated paintings (ASSETS.md).

**Checkpoints 4 and 5, economy and content.** The v3 edition (`rulesVersion` 3): 7 basics in a permanent supply, private Renown,
trashing, Royal Debt, attacks and reactions, and the new Crown Decrees set of 24 cards. The catalogue is 88 market cards in 5 sets,
60 of them in the default Core + Crown Decrees game, and 15 Crown Projects. CLOCKWORK.md has the rules, tests are `KC3-*`.

**Checkpoint 6, guides.** One shared `Guide.svelte`, one data document per game, opened from ? and the pre-game panel, with
three levels, search, contents and contextual links. `guide.spec.ts` 4/4. GUIDE-* unit tests check the numbers and worked examples
against the engine, not every sentence.

**Checkpoint 7, gameplay testing.** On the code as of `a86a47a`: `npm run check` 0 errors, `npx vitest run` 538/538 in 19 files
(run before the phone CSS fix, which touched no rules), `npm run build` passes. Browser, local, one worker, one spec at a time:
`deck` 7/7, `play` 5/5, `complete` 4/4, `resilience` 3/3, `theme` 1/1, `home` 14/14 and `guide` 4/4 after the step-line change.
`bots` 2/2 and `lobby` 2/2 just before it. `clockwork` 6/6, with CC-E2E-1, 4 and 5 last run before it and CC-E2E-2, 3 and 6 after.
Balance: CLOCKWORK_BALANCE.md at 40 games per comparison, no card numbers changed.

Found and fixed by these runs: bots trashed their own Renown (`KC3-BOT-1`, v3 only). The step line's ? was inside the live region,
so screen readers announced it, in both games.

**Checkpoint 8, compatibility.** `compat.test.ts` replays golden v2 games against a baseline. Also tested on real deployments, see
checkpoint 10.

**Checkpoint 9, visual QA.** Screenshots read by eye at 1366×768, 1366×860, 1024×600 and 390×844: table, Market phase, Play All,
inspection, Deck Overview, lobby, end summary, and Bohnanza for comparison. One fault fixed: on a phone, the dashboard collapsed
into a column beside the action buttons and covered the market. CC-E2E-6 now checks its height. Not checked: a physical phone, Safari.

**Checkpoint 10, staging: partly verified.** `npm run deploy:staging` succeeded, version `4c4a3a73-ac34-496b-a720-51d86f723dd3` on
https://boredgames-staging.mchowcl.workers.dev, with its own Worker and Durable Object namespace. Production stayed on
`dc6aade2-31b8-4ee7-a3f1-8aa79f579a60`.

- **Rules update, on real rooms:** a Kingdom & Commerce room and a Bohnanza room were started on the build staging had before. After
  the deploy both reopened from the same cookies. The Kingdom room reported edition 2 and the same 16 piles, and was played to the end
  with no page errors. This was one person and one bot. It used a temporary spec that isn't in the repo.
- **Specs against staging:** `theme` 1/1, `lobby` 2/2, `home` 7 passed. The other 7 need the dev-only `?games` fixture, and now skip
  on a deployed build; that skip hasn't been re-run.
- **Not run on staging:** `guide`, `play`, `resilience`, `bots`, `clockwork`, `complete`. The system stopped the run for low memory. So no
  complete v3 game and no two-person sync have been verified on staging yet.

**Checkpoint 11, undo, Crown Project experiment, Treasury and symbols.** Commits `46aab94`, `8b2617d`, `a7e91da`.

- **Undo:** deck games now take back up to 8 steps one at a time (KC3-UNDO). Revealing hidden information still ends the chain.
- **Crown Project end rule:** compared on 1,200 bot games, rule unchanged. CROWN_END_EXPERIMENT.md, D35.
- **Treasury and Kingdom Market:** Coins and Renown columns, with Copper, Silver and Gold as display names (KC3-TREASURY, D36).
- **Symbols:** Actions, Buys, Coins, Influence and Renown, always beside the word and outside live regions (KC3-SYM).

**Checkpoint 10 update, staging.** This replaces the "Not run on staging" line above. `a7e91da` is deployed as version
`1d662575-818f-4f73-abaf-ce6a4ac8064a`. Against that build, one worker, one spec at a time: `guide` 4/4, `play` 5/5, `resilience` 3/3,
`bots` 2/2, `clockwork` 9/9, `complete` 4/4, `theme` 1/1, `lobby` 2/2, `home` 7 passed and 7 skipped (dev-only fixture). So a complete v3 game,
a 6-seat game and two-person sync with a reconnect have now run on staging. `deck` can't run there, because the bench isn't in deployed builds.
Not repeated on this deploy: the test that reopens rooms started on an earlier build. Not run at all: `perf`, a physical phone, Safari.

**Crown Project rework, checkpoints 1 and 2.** Baseline at `0cfeabf`: check 0 errors, vitest 554/554, build passes. Copper is now Bronze (display only, D36a). Lost connections follow DISC-* (D37): 60 s grace, a bot stands in, the person reclaims, an empty room closes. Tests: `tests/server/disconnect.test.ts` and DISC-E2E-1, 2 in `resilience`.

**Crown rework checkpoint 3, trial staged engine.** Six trial editions (C0, C1, F1, F2, S1, S2) run on the live engine under rule IDs CC-STAGE-*; state version 3 only adds optional fields. Off in production, on through `EXPERIMENTS` in staging. `tests/clockwork/staged.test.ts` and DISC-14 cover it. Live rules unchanged.

## Crown rework CP5: Project UI (staged trial)

Five visible tiles remain. A staged tile shows pips and n/N, the next stage's name, its cost, and the reward only on the final stage. An eye button opens a details dialog: every stage, cost, Renown, funder and next contribution. The lobby's trial-rules selector only appears on servers that allow editions. Zero-cost tokens are hidden and 1 Coin is singular. CC-STAGE-UI (phone) passes.

## CP4: Crown Project experiment finished (2026-11-04)

4,200 paired games across Live, C0, C1, F1, F2, S1 and S2, at 2 to 6 players and on 4 market families, in 19.3 minutes. All finished, none stuck. Report and recommendation: docs/CROWN_CONSTRUCTION_EXPERIMENT.md. **Nothing adopted; owner decision pending.** Recommended: F2. Scaled S shortens 5 and 6 player games compared with live.

## CP6 and CP7: art bible and five pilots

docs/ART_BIBLE.md and five clear-line SVGs in public/cards/, built by scripts/art/. ART-1 to ART-5 pass. Remaining art not generated; owner approval pending.

### CP8: catalog (2026-11-04)

The Kingdom & Commerce setup panel now has visual and compact catalog modes, a remembered "Show card artwork" toggle, search by name, filters for type, cost and set, a Treasury list separate from the market, and an inspection dialog that never changes the selection. Art loads only near the viewport. Selections, bans, market codes and the supply are unchanged. Tests: CATALOG-1 to 3, CATALOG-E2E-1 and 2. The whole clockwork spec ran with 3 failures, all KC3-TREASURY-4 counting Treasury art as inline `svg` while Gold and Grand Duchy are now pilot images. The locator now accepts both and that test passes 3/3 on all three screen sizes. The full spec is rerun in CP10.

### CP9: rulebooks (2026-11-04)

Both guides now open from the room as well as the pre-game panel, the ? menu and the table's contextual links, plus a new "How Crown Projects work" link under the Projects. The Kingdom & Commerce guide follows the room: `guideFor(edition)` returns the live guide, or for a trial room the same guide with that room's rule in the Quick reference, Crown Projects, Ending, Scoring and Common mistakes sections and a note naming the trial. A new "Staged Crown Projects" section in Detailed rules is marked as trial, not live. It covers contributions, per-stage Renown, shared construction, the six trials, player-count scaling, cost division, the all-five ending and how card wording reads. Also added: deck optimization and a disconnect example. Worked examples A to H are replayed on the engine or the room core by GUIDE-K2, K4, K11 to K16. Bohnanza: guide checked against docs/RULES.md and docs/VARIANTS.md, no rule changes; the variant beans' beanometers were missing and are added, and GUIDE-B3 parses every count and beanometer against the engine. Test: GUIDE-E5 in the browser.

### CP10: edition 4, bots and art verified locally

Edition 4 (F2 and finishing the round), planning bots and all 110 illustrations are committed. 690 unit tests pass across 27 files, run one file at a time, and svelte-check and the worker type check are clean. Each e2e spec passes when run alone. Two tests in `clockwork.spec.ts` needed changes first: the phone catalog test now taps the label, and the final-round check moved to its own game (CC-E2E-7), which saw the label within at most four games. Benchmark results with the fixed bots are in BOT_BENCHMARK.md. Nothing is pushed, and production is untouched.

### CP11: final terminology cleanup for release

Bot reports now print Influence Engine, Crown Project Development and Establishment Engine; the internal profile names stay because they seed the benchmark. Active docs use current names, and dated experiments are labelled historical. Removed code with no consumers: `beanOf`, `BActionType`, `isLive`, `typesOf`, `PROTOCOL_VERSION`, and unused locals and parameters in five places. No files were deleted, because the audit found no unreferenced modules, assets, docs or tracked outputs. The owner confirmed CC-FINAL-5 and CC-FINAL-6 (D43), and the CC-FINAL-5 test now covers unused Buys and Actions. Added HUMAN_PLAYTEST.md.

### CP12: edition 4 in production (2026-11-05)

Version `9ed87712` from `7e5956d` (tag `release-e4`) is live, and `main` and `feat/v3` were fast-forwarded. Human playtesting is next: see HUMAN_PLAYTEST.md. No saved room that predates the release has been opened on production; compatibility rests on unit tests.

### Miners & Saboteurs (2026-11-09)

**What was added**

- A new original game for 2 to 10 players, in `src/games/mines`, with three modes:
  - Classic Mining (3–10)
  - Expanded Mining (2–10, 118 cards, 15 roles)
  - Prospector Duel (2)
- Lobby settings: rounds, gold target, turn timer and away policy. They lock at start.
- Two board views, tabletop and deep mine. Both have zoom, pan, legal-square highlights and a turned-card preview.
- Chat and reactions, a card encyclopedia, a three-level guide, and a ten-step local tutorial that sends nothing.
- A results screen with rematch.
- Bots, which also act as stand-ins for absent players.
- 118 original SVGs from `scripts/art/mines.mjs`.
- Rules and the rules audit are in MINES.md, and balance is in MINES_BALANCE.md.

**Shared code**

- The room refuses `config` after the game starts.
- `bot(view, standIn)` (D50).

**Verified**

- `npm run check` reports 0 errors. `npm test` passes: 36 files, 876 tests, 1 skipped.
- The full `npx playwright test` suite passes: 64 tests, 1 skipped, including both `mines.spec.ts` tests.
- Released 2026-11-09:
  - Staging version `0a1d0215-634c-4302-8958-7bc1715c91ff`: `mines.spec.ts` and `home.spec.ts` pass against it (9 passed; 7 run only on the local test server).
  - Production version `bf14b187-01ea-4550-9021-c8bc90c792c8`: both `mines.spec.ts` tests pass against it.
  - To roll back, return to the previous production version, `9ed87712-d994-4497-820d-a409d0c2a1a5`.

### Miners & Saboteurs v1.1: the immersive tabletop (2026-11-09)

**What was added**

- **Mine Activity.** One feed for the public log and chat, in the server's order, with All, Chat and Log filters, icons,
  names and times. It follows new lines only when you are at the bottom, and offers "Latest" when you are not. It has an
  unread badge (on the Role & activity tab on phones) and can be collapsed.
- **On-board notes.** A short bubble by the place or avatar for each confirmed move. At most three; they stack and fade.
- **Your hand is a fan.** Cards rise and grow on hover or focus, and a chosen card comes forward with its actions. Legal
  cards get a lantern edge. Cards can be dragged to a board square, a player or the discard pile, or used by tap or
  click and keyboard as before. Arrow keys move between cards.
- **Players strip.** Every seat in table order from you, with avatar, online dot, "Playing · Ns", "Next" or "You're
  next", "Away", marks, and each opponent's face-down fan with its exact count.
- **Turn awareness.** A "Your turn!" banner and chime when the turn becomes yours (also after a reload), the hand lifts,
  and the status line adds "You're next".
- **Deck and discards.** A deck stack that thins as it empties, "N cards remaining" or "Deck empty", and a discard pile.
- **Effects** for laying, actions, cave-ins, surveys, discards, draws and reveals. Opponents' plays fly face-down and
  turn over as they land. See MINES.md, Presentation.
- **Sound.** Synthesized cues for each event, an optional cave ambience (off by default), and mine settings in the
  shared menu: master, effects and ambience volume, and toggles for sounds, ambience, the turn alert, chat sound and
  fast animations. Stored in the browser.

**How**

- The log gained ids, server times and a public draw line per move (MS-LOG1). `stateVersion` 2 migrates saved games
  (MS-LOG2). The client presents only lines it has not seen (MS-FX1); a join or reload replays nothing.
- Reused from Bohnanza: `motion.ts` snapshots with `data-card` and `data-anchor` for the hand and pile flights,
  `drag.ts` with `data-drop` targets, `conn.onRoom` to measure before each view renders, and `sound.ts`'s synth.
- Shared changes: `SettingsMenu` takes optional extra content; `sound.ts` exports its synth helpers; the global settings
  gained a volume setter. Other games are unchanged.

**Verified**

- `npm run check` reports 0 errors. `npm test` passes: 37 files, 881 tests, 1 skipped.
- The full `npx playwright test` suite passes: 65 tests, 1 skipped. Two Kingdom & Commerce tests first failed on missing Playwright trace files and passed on rerun. `mines.spec.ts` covers Classic with bots, the Duel for two, and MS-E2E-3 (Expanded on desktop and phone together).

- Released 2026-11-09 from `3da7bd0`:
  - Staging version `81796397-ffee-4c61-8d20-baee7274e79f`: `mines.spec.ts` and `home.spec.ts` pass against it (10 passed; 7 run only on the local test server).
  - Production version `5998ffbe-c34e-41dc-8803-8684a3e9a6ae`: all three `mines.spec.ts` tests pass against it.
  - To roll back, return to `bf14b187-01ea-4550-9021-c8bc90c792c8`.

**Known limits**

- Effects were checked in headless Chromium screenshots, not on a phone or in Safari. The particle cap is a fixed count.
- A note can sit over the "Your turn!" banner for a moment.

### Dead Drop withdrawn from production (2026-11-09)

Production no longer offers Dead Drop: it is missing from the hub and `/api/games`, and creating a room for it is
refused. Staging, the dev server and the tests still have it (D53). Checked on a local preview of the production build.

### Miners & Saboteurs v1.2: roles, card makers and the starting area (2026-11-09)

- **A saboteur every round (MS-C-ROLE2, MS-X-ROLE2).** If the shuffle seats no saboteur, one dealt role trades places
  with a set-aside saboteur. The pool's make-up is unchanged and the leftovers stay hidden. The Duel still has no
  roles, and Expanded role swaps are untouched.
- **Who laid it (MS-ATTR1/2).** Tap or click any card on the board for its picture, text and "Laid by …", or "Setup
  card" for the entrance and turned destinations. The view now carries each cell's `by` seat, which the state already
  stored, so there is no state change.
- **The starting area (MS-GEO7).** Tunnels go inside x 0..8, y −2..2 while any tunnel card in hand fits there; once
  none does, they may go beyond. The server applies it to both the legal squares it sends and the move it accepts
  (refusal code `outside`), so bots follow it too. No direction rule. The board draws the area's outline; the hand
  bar says when a card only fits outside it, or when you may build beyond.
- Verified: `npm run check` 0 errors; `npm test` 37 files, 890 passed, 1 skipped; full `npx playwright test` 66 passed.
- Released 2026-11-09 from `8452f04`:
  - Staging `cc3d3a64-08fe-4ae2-8142-19137c542ef3`: `mines.spec.ts` and `home.spec.ts` pass against it (10 passed).
  - Production `0c44c073-41a6-46e6-83ac-24fb49cf796e`: all three `mines.spec.ts` tests pass; Dead Drop is still absent.
  - To roll back, return to `0564a063-b84d-4bd1-916a-281f3be87179`.

### Miners & Saboteurs v1.4.4: new art shows at once after a deploy (2026-11-29)

- **Released to production (2026-11-29)** from `release/mines-prod`: the production commit (0c644c1) plus only the
  Miners commits since (v1.3 faces through these versioned URLs). Apex, Kingdom Cards and the home wheel stay staging-only.
- **Versioned art URLs.** /art/* is cached for a day (public/_headers), so players kept old card faces after the badge
  changes. A build now tags every Miners art URL with a hash of public/art/mines (`?v=…`, vite.config.ts); changed art
  gets new URLs, unchanged art stays cached. Dev server, tests and art scripts keep bare paths.

### Miners & Saboteurs v1.4.3: action badges at half that size (2026-11-29)

- The v1.4.2 badges covered too much of the painting; they are now 62px (54px each on the two-tool fixes), same
  design. Art only.

### Miners & Saboteurs v1.4.2: bigger action badges (2026-11-28)

- **Badges you can read at a glance.** The action badges are now cream discs half the card wide (124px; 108px each on
  the two-tool fixes), ringed in the action's band colour, with bold redrawn tools and glyphs and a larger cross or
  tick. They overlap the top band. Art only.

### Miners & Saboteurs v1.4.1: action badges, practice table (2026-11-28)

- **Action badges.** Every action card now carries an 84px badge top right (72px each for the two-tool fixes) that
  says what it does: the tool with a red cross or teal tick, or a glyph of its own for the nine other actions
  (`actionBadges` in `mines-paint.mjs`). Art only.
- **Practice table could not start (MS-CFG2).** Practise with bots seats one bot, but the room always opened on
  Classic Mining (3–10 players), so the host saw every mode but the chosen one dimmed and a Start that would not go.
  The room now builds its default config from the seats it is created with, and Miners opens a two-seat table on the
  Prospector Duel.

### Miners & Saboteurs v1.4: one card back, Codex card faces (2026-11-28)

- **One back.** Face-down gold and coal destinations now show the deck's card back, in both the tabletop and the deep
  mine view. The separate destination back (`goalBack`) and its deep SVG are gone.
- **Repainted faces.** The 7 roles, 18 actions, deck and role backs and 3 rewards were repainted with Codex's image
  tool from one shared ligne claire prompt, with the Miner as the style reference (`scripts/art/codex.mjs`,
  `mines-paint.mjs paint`). The tunnels and destinations are unchanged. No rule, card or state changed.

### Miners & Saboteurs v1.3: painted card faces (2026-11-13)

- **Art only.** No card, count, link, rule, score or state shape changed. The 70 tabletop faces are now painted WebP
  at 240×360: 35 tunnels, the entrance, gold and both coal destinations, 7 full-body roles, 18 action scenes, the deck,
  role and destination backs, and the three rewards. The 8 round badges, the deep mine view and the cover stay SVG.
  The style and method are in MINES_ART.md, the licensing in ASSETS.md.
- **Geometry from the metadata.** `scripts/art/mines-paint.mjs` draws each tunnel's layout from its `links` and has it
  repainted by img2img at moderate strength (Deliberate on AI Horde's free tier). The build and MS-ART2 measure every
  edge of the shipped file and fail if the openings differ from the links. MS-ART3 checks that every face is painted,
  in `data/mines-art-manifest.json` and between 2 and 60 KB. The set is 0.8 MB.
- **Loading.** The table warms the cache with its mode's faces 2 s after it settles; `/art/*` is cached for a day.
  Every `<img>` already had fixed dimensions, so nothing shifts while a face loads.
- **Gaps.** The pictures are generated: some action scenes (Broken Pick, Cave-in) are loose readings, and the tool
  badges carry the exact meaning. No human playtest of legibility on a real phone yet.
- **Released to staging, 2026-11-13.** Commit `858e0e0`, staging `199284b2-4472-4ab4-a307-5578c30cc92a`. The faces serve
  as `image/webp` with a one-day cache, and all three `mines.spec.ts` tests pass against it. Production is not yet
  deployed; deploy it from a clean checkout of `main` so no uncommitted work goes with it.

### Kingdom & Commerce: opening deal, Project Buys audit, tidier Crown Projects (2026-11-19)

- **Opening deal (CC-DEAL-UI).** A new table (still on its first turn) deals its 10 Kingdom Market cards and then its 5 Crown Projects
  from the top of the supply, one every 70 ms, each a 420 ms transform-and-opacity flight (about 1.4 s in all). The
  cards stay clickable while they move. A **Skip** button lands them at once. Skipped in reduced motion, on a table
  past its first turn (someone opening a running game), and on a device that already saw that room and setup
  (`deal:<code>:<market code>` in localStorage), so a refresh or reconnect doesn't replay it. Client only: no server,
  state or randomness change. `src/games/deck/ui/deal.ts`; Kingdom & Commerce opts in through the `deck-deal` context.
- **Project contributions use Buys (CC-STAGE-5).** Audit: the engine already took one Buy per stage, refused a stage
  at 0 Buys, and shared the turn's Buys with card purchases; bots read the same legal moves. No rule change. Added a
  test on the live rules (a card plus a stage on 2 Buys, then both refused, and every bot profile ends its turn). The
  step line now says "Buy a card or fund a Crown Project (each uses a Buy)" and "No Buys left. End your turn.", and
  End turn is only the main button once nothing is left to buy or fund. The detailed rules say so too.
- **Crown Projects section.** Removed the "n/5 complete to end the game" line. A trial room still shows its edition's
  name. Stage pips, costs, rewards, the ending rules in the guide and the final-round banner are unchanged.
- **Balance comparison.** `scripts/project-buys-experiment.test.ts` plays 100 paired games per player count with
  Buy-consuming stages against stages that need a Buy but keep it. Results in docs/PROJECT_BUYS_RESULTS.md: every
  measure differs by no more than sampling noise, because bots seldom hold a second Buy. No costs, Renown or stages
  were changed.
- Verified: `npm run check` 0 errors; `npm test` 44 files, 1015 passed, 1 skipped; `clockwork.spec.ts` 16 passed on a
  local dev server (CC-E2E-7 failed once on a missing Playwright trace file and passed on rerun).
- **Released to staging, 2026-11-19.** Commit `7cc048e`, staging `cc9efb97-bc9a-435e-9550-a7a590c6bdd3`. CC-DEAL-UI,
  CC-STAGE-UI, CC-F2-UI, CC-E2E-2, CC-E2E-4 and CC-E2E-6 pass against it. Production is not deployed.

### Kingdom & Commerce: five-expansion catalog design (2026-11-19, design only)

- **Documents only. No card, rule, art or deploy changed.** They are in `docs/expansions/`:
  - EXISTING_CATALOG_AUDIT.md: 88 market cards, 15 Projects, a mechanics inventory and naming findings.
  - DOMINION_COMPARISON.md: a per-card similarity matrix, from memory, not source-checked.
  - FIVE_EXPANSION_MANIFEST.md: the authoritative specification for 69 cards in five sets.
  - EXPANSION_BALANCE_REVIEW.md
  - EXPANSION_IMPLEMENTATION_PLAN.md
- **The five sets:**

  | Set | Key | Cards |
  |---|---|---|
  | The Merchant Republics | `republics` | 14 |
  | Houses of Influence | `houses` | 13 |
  | Masters & Apprentices | `masters` | 15 |
  | Ports & Provinces | `ports` | 14 |
  | Glory of the Realm | `glory` | 13 |

- **Design properties:**
  - No card references Crown Projects.
  - No card gives Royal Debt.
  - The design is net Influence-negative.
  - One new engine value is proposed, `pileLeft`, for Royal Jubilee. It is optional and has a fallback.
- **Next steps:** the owner answers the questions in the plan's section 9, then phase 0 runs the engine VERIFY tests.
- **Found along the way:** CLOCKWORK.md gives Artisans' Row 10 cards and Rival Houses 10. The code has 11 and 9.
  This is not fixed yet.

### Kingdom & Commerce: final expansion design review (2026-11-19, design only)

- **Documents only. No card, rule, art or deploy changed.** All four expansion documents are revised.
  EXISTING_CATALOG_AUDIT.md is unchanged.
- **Owner decisions recorded:**
  - The set sizes stay 14/13/15/14/13, 69 cards in total.
  - Core and Crown stay the defaults. The five new sets are opt-in.
  - Market Square keeps its name.
  - A future "Enable Crown Projects" setting is approved, on by default.
- **Eight cards revised:**
  - Royal Jubilee: its threshold is now half of the starting pile.
  - Hollow Title: targets one chosen opponent.
  - Ledger Hall: per 3 Currency cards, not counting Bronze.
  - Master's Hand: at most +1 Influence from its two plays.
  - Trade Agreement: your discard is mandatory, and its complexity drops from high to medium.
  - Votive Offering: +1 Renown on trash.
  - Memorial Statue: counts piles with 2 or fewer cards left, capped at +3.
  - Victory Parade: discounts Homesteads and Noble Estates only.
- **Underwriter and Purchased Office** are kept unchanged, with reasons.
- **The manifest** gains edge-case rulings for all 69 cards and a Projects-off section.
- **The balance review** gains hand-calculated checks and a 69-card audit. No simulations were run.
- **The Dominion comparison** gains a 69-card matrix checked against secondary sources:
  - 6 close, 33 partial, 17 shared and 13 none;
  - 50 analogues verified, 6 from memory;
  - Patrol is unverified.
- **Engine needs:** four small public-information items (`pile` Num, `emptyPiles atMost`, `CardMatch.notKey`,
  `attack.player`) and several VERIFY tests. The Projects setting needs `STATE_VERSION` 5 with a migrate step
  (plan section 3b).
- **Bonded Store:** the projection already hides other seats' mat contents.
- **Open questions:**
  - the six close analogues;
  - finish-the-round with Projects off;
  - when to ship the Projects setting.
