<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { finishAll, play as flip, snapshot, type Snapshot } from '../../../client/lib/motion';
  import { router } from '../../../client/lib/router.svelte';
  import { settings } from '../../../client/lib/settings.svelte';
  import { toasts } from '../../../client/lib/toast.svelte';
  import Dialog from '../../../hub/Dialog.svelte';
  import Guide from '../../../hub/Guide.svelte';
  import type { GuideDoc } from '../../../hub/guide';
  import QuitGame from '../../../hub/QuitGame.svelte';
  import SettingsMenu from '../../../hub/SettingsMenu.svelte';
  import type { GameUiProps } from '../../ui';
  import { best } from '../rules/cards';
  import { CHAT_MAX } from '../rules/engine';
  import { REACTIONS, type PAction, type PView, type PlayerView } from '../rules/types';
  import Card from './Card.svelte';
  import Chips from './Chips.svelte';
  import { ms, prefs, sounds } from './prefs.svelte';
  import Setup from './Setup.svelte';
  import { LAST_TEXT, REACTION_TEXT, cap, chips, logText } from './text';
  import './theme.css';

  let { conn, room }: GameUiProps = $props();

  const view = $derived(room.game as PView);
  const me = $derived(view.me);
  const seat = $derived(me?.seat ?? -1);
  const who = (s: number) => (s === seat ? 'you' : (room.seats[s]?.name ?? `Seat ${s + 1}`));
  const mine = $derived(seat >= 0 ? view.players[seat] : null);
  const opts = $derived(me?.options ?? null);
  const myTurn = $derived(!!opts);

  /** Refusals become a toast; the table only changes when the server's view does. */
  async function act(a: PAction) {
    const r = await conn.act(a);
    if (!r.ok) toasts.push(r.error ?? 'Not allowed.', 'error');
    return r;
  }

  // ---- Seats round the oval: you at the bottom, the rest clockwise. ----------------------------------------------------
  const base = $derived(Math.max(0, seat));
  function at(s: number, rx: number, ry: number, turn = 0) {
    const a = ((90 + (((s - base + view.n) % view.n) * 360) / view.n + turn) * Math.PI) / 180;
    return `--x:${(50 + rx * Math.cos(a)).toFixed(2)}%;--y:${(50 + ry * Math.sin(a)).toFixed(2)}%`;
  }

  // ---- The result is paced: the board runs out and hands turn over before chips move (presentation only). -------------
  let revealAt = $state<Record<string, number>>({});
  let settled = $state(true);
  let settleTimer = 0;
  const result = $derived(view.phase === 'between' ? view.result : null);
  const shownAt = (s: number) => revealAt[`show-${s}`] ?? null;
  const won = (s: number) => (result && !settled ? result.pots.reduce((n, p) => n + p.shares.reduce((m, x, k) => m + (p.winners[k] === s ? x : 0), 0), 0) : 0);
  /** A stack as it stood before the payout, until the payout is shown. */
  const stackOf = (p: PlayerView) => p.stack - won(p.seat);
  const winners = $derived(new Set(result?.pots.flatMap((p) => p.winners) ?? []));
  const winCards = $derived(new Set(settled && result ? result.shown.filter((x) => winners.has(x.seat)).flatMap((x) => x.best) : []));
  const lit = (c: string) => winCards.size > 0 && winCards.has(c);
  const unlit = (c: string) => winCards.size > 0 && !winCards.has(c);
  const streetBets = $derived(view.players.reduce((n, p) => n + p.street, 0));
  const potShown = $derived(result && !settled ? result.pots.reduce((n, p) => n + p.amount, 0) : view.pot);

  function skip() {
    clearTimeout(settleTimer);
    revealAt = {};
    settled = true;
    finishAll();
    document.querySelectorAll('.pk-table').forEach((el) => el.getAnimations({ subtree: true }).forEach((a) => a.finish()));
  }

  // ---- Confirmed-state presentation: cards and chips fly between where they were and where the new view puts them. -----
  let before: Snapshot | null = null;
  let streetClosed = false;
  onMount(() =>
    conn.onRoom((next, prev) => {
      finishAll();
      const nv = next.game as PView | null;
      const pv = prev?.game as PView | null;
      if (!nv || !pv || prev!.version === next.version) return;
      const s = nv.me?.seat ?? -1;
      const fresh = nv.log.filter((e) => e.id > (pv.log.at(-1)?.id ?? 0));
      const sameHand = nv.hand === pv.hand;
      streetClosed = sameHand ? nv.board.length > pv.board.length || nv.phase !== pv.phase : true;

      // Board cards turn one by one: the flop in a quick sequence, the turn and river each after a pause.
      const rv: Record<string, number> = {};
      let t = 0;
      const from = sameHand ? pv.board.length : 0;
      for (let b = from; b < nv.board.length; b++) {
        t = b === from ? ms(260) : t + ms(b < 3 ? 170 : 900);
        rv[nv.board[b]] = t;
        sounds.flip(t / 1000);
      }
      if (nv.phase === 'between' && pv.phase === 'hand' && nv.result) {
        nv.result.shown.forEach((x, k) => (rv[`show-${x.seat}`] = t + ms(500 + k * 260)));
        t += nv.result.shown.length ? ms(800 + nv.result.shown.length * 260) : ms(300);
        clearTimeout(settleTimer);
        settled = t === 0;
        if (t) settleTimer = window.setTimeout(settle, t);
        else if (winnersOf(nv).has(s)) sounds.win();
      } else if (nv.phase !== 'between') {
        clearTimeout(settleTimer);
        settled = true;
      }
      revealAt = rv;

      if (nv.hand > pv.hand) nv.players.filter((p) => p.dealt).forEach((_, i) => sounds.deal(i * 0.09));
      for (const e of fresh) {
        if (e.t !== 'act') continue;
        if (e.move === 'fold') sounds.fold();
        else if (e.move === 'check') sounds.check();
        else sounds.chips();
      }
      if (nv.phase === 'hand' && nv.current === s && (pv.current !== s || pv.turn !== nv.turn)) sounds.turn();
      if (nv.chat.some((c) => c.id > (pv.chat.at(-1)?.id ?? 0) && c.seat !== s)) sounds.chat();
      before = snapshot(document);
    }),
  );
  const winnersOf = (v: PView) => new Set(v.result?.pots.flatMap((p) => p.winners) ?? []);
  function settle() {
    const b = snapshot(document);
    settled = true;
    if (winners.has(seat)) sounds.win();
    sounds.chips(0.1);
    tick().then(() => flip(b, hints));
  }
  // shortcut: flights use motion.ts's own pace; prefs.speed paces reveals and the result only. Thread a factor through motion.ts if wanted.
  const hints = {
    originOf: (id: string) => {
      if (id.startsWith('h') || id.startsWith('b')) return 'deck';
      if (id.startsWith('bet-')) return `seat-${id.split('-')[1]}`;
      if (id.startsWith('won-')) return 'pot';
      return null;
    },
    exitOf: (id: string) => {
      if (id.startsWith('bet-')) return streetClosed ? 'pot' : null;
      if (id.startsWith('won-')) return `seat-${id.split('-').at(-1)}`;
      if (id.startsWith('b') || id.startsWith('h')) return 'deck';
      return null;
    },
  };
  $effect(() => {
    void room.version;
    const b = before;
    if (!b) return;
    before = null;
    tick().then(() => flip(b, hints));
  });
  onDestroy(() => {
    finishAll();
    clearTimeout(settleTimer);
  });

  // ---- Clocks: count down from when this device saw the change, so clocks never need to agree. -----------------------
  let now = $state(Date.now());
  let seenAt = $state(Date.now());
  $effect(() => {
    void view.at;
    seenAt = Date.now();
  });
  $effect(() => {
    const t = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(t);
  });
  const deadline = $derived(view.phase === 'hand' && view.config.timer ? seenAt + view.since + view.config.timer * 1000 - view.at : null);
  const left = $derived(deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000)));
  const nextIn = $derived(view.phase === 'between' ? Math.max(0, Math.ceil((seenAt + view.nextAt - view.at - now) / 1000)) : null);
  let warned = -1;
  $effect(() => {
    if (left === 5 && myTurn && warned !== view.turn) {
      warned = view.turn;
      sounds.warn();
    }
  });

  // ---- Betting: the amount is always the total "raise to"; the chips it adds are shown beside it. ---------------------
  let to = $state(0);
  let draftTurn = -1;
  $effect(() => {
    if (view.turn === draftTurn) return;
    draftTurn = view.turn;
    to = opts?.minTo ?? 0;
  });
  const put = $derived(mine?.street ?? 0);
  const callAmt = $derived(opts ? Math.min(opts.toCall, opts.maxTo - put) : 0);
  const clampTo = (x: number) => (opts ? Math.min(opts.maxTo, Math.max(opts.minTo, Math.round(x))) : 0);
  /** A pot-sized raise: call, then raise by the whole pot including the call. */
  const potTo = (f: number) => view.bet + f * (view.pot + streetBets + (opts?.toCall ?? 0));
  const presets = $derived(
    opts?.canRaise
      ? [
          { k: 'Min', v: opts.minTo },
          { k: '½ pot', v: clampTo(potTo(0.5)) },
          { k: 'Pot', v: clampTo(potTo(1)) },
          { k: 'All in', v: opts.maxTo },
        ]
      : [],
  );
  const verb = $derived(view.bet > 0 ? 'Raise to' : 'Bet');
  const allIn = $derived(!!opts && to >= opts.maxTo);
  const fill = $derived(opts && opts.maxTo > opts.minTo ? (to - opts.minTo) / (opts.maxTo - opts.minTo) : 1);
  function raise() {
    if (!opts) return;
    act({ type: 'raise', turn: view.turn, to: clampTo(to) });
  }
  const fold = () => act({ type: 'fold', turn: view.turn });
  const checkOrCall = () => act({ type: opts!.canCheck ? 'check' : 'call', turn: view.turn });

  // ---- What you hold, in words. ---------------------------------------------------------------------------------------
  const RANK_WORD: Record<string, string> = { A: 'Aces', K: 'Kings', Q: 'Queens', J: 'Jacks', T: 'Tens', '9': 'Nines', '8': 'Eights', '7': 'Sevens', '6': 'Sixes', '5': 'Fives', '4': 'Fours', '3': 'Threes', '2': 'Twos' };
  const holding = $derived.by(() => {
    const h = me?.hole ?? [];
    if (h.length !== 2) return '';
    if (view.board.length >= 3) return best([...h, ...view.board]).name;
    return h[0][0] === h[1][0] ? `A pair of ${RANK_WORD[h[0][0]].toLowerCase()}` : '';
  });

  const status = $derived.by(() => {
    if (view.phase === 'over') return 'The table is closed: one player holds every chip.';
    if (view.phase === 'waiting') return 'Waiting for at least two players with chips who aren’t sitting out.';
    if (view.phase === 'between' && result) {
      if (!settled) return 'Showdown.';
      if (!result.shown.length) return `${cap(who(result.pots[0].winners[0]))} ${result.pots[0].winners[0] === seat ? 'win' : 'wins'} ${chips(result.pots.reduce((n, p) => n + p.amount, 0))}. Nobody called.`;
      return result.pots
        .map((p, k) => {
          const names = p.winners.map(who);
          const hand = result.shown.find((x) => x.seat === p.winners[0])?.hand ?? '';
          return `${k ? `Side pot ${k}` : result.pots.length > 1 ? 'Main pot' : 'Pot'} ${chips(p.amount)}: ${cap(names.join(' and '))}${p.winners.length > 1 ? ' split' : ''}, ${hand.toLowerCase()}.`;
        })
        .join(' ');
    }
    if (myTurn) return opts!.toCall ? `Your move: ${chips(callAmt)} to call.` : 'Your move.';
    if (view.current >= 0) return `${cap(who(view.current))} to act.`;
    return '';
  });

  // ---- Seat controls --------------------------------------------------------------------------------------------------
  const canRebuy = $derived(!!mine && view.config.rebuy && mine.stack + mine.total < view.config.buyIn && view.phase !== 'over');
  const sitToggle = () => mine && act({ type: 'sitout', on: !mine.sitOut });
  const rebuyToggle = () => mine && act({ type: 'rebuy', on: !mine.rebuy });

  // ---- Layout and side panel --------------------------------------------------------------------------------------------
  const wide = new MediaQuery('(min-width: 900px)');
  let tab = $state<'table' | 'chat' | 'log'>('table');
  let sideTab = $state<'chat' | 'log'>('chat');
  let sideOpen = $state(true);
  const chatShown = $derived(wide.current ? sideOpen && sideTab === 'chat' : tab === 'chat');
  const logShown = $derived(wide.current ? sideOpen && sideTab === 'log' : tab === 'log');
  let seenChat = $state(0);
  const lastChat = $derived(Math.max(0, ...view.chat.filter((c) => c.seat !== seat).map((c) => c.id)));
  $effect(() => {
    if (chatShown) seenChat = lastChat;
  });
  const unread = $derived(!chatShown && lastChat > seenChat);
  let text = $state('');
  async function say(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    if ((await act({ type: 'chat', text })).ok) text = '';
  }
  const react = (key: string) => act({ type: 'react', key });
  let chatLog = $state<HTMLElement>();
  $effect(() => {
    void [view.chat.length, chatShown];
    if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;
  });
  /** The newest hands first; this hand's lines are the ones being played. */
  const history = $derived([...view.log].reverse());

  let guideOpen = $state(false);
  let guideDoc = $state<GuideDoc | null>(null);
  function help() {
    guideOpen = true;
    import('./guide').then((m) => (guideDoc = m.guide));
  }
  let quitOpen = $state(false);
  let stakesOpen = $state(false);
  const away = $derived(room.seats.filter((s) => !s.connected && !s.bot && s.seat !== seat));
</script>

<div class="pk-table" class:still={settings.instant} class:wide={wide.current} data-felt={prefs.felt}>
  <header class="top">
    <p class="title">
      <span class="label">Hold’em</span>
      <span class="sub">Blinds {chips(view.config.small)}/{chips(view.config.big)}{view.hand ? ` · hand ${view.hand}` : ''}{view.pending ? ' · new stakes next hand' : ''}</span>
    </p>
    {#if room.canConfigure}<button class="btn small ghost" onclick={() => (stakesOpen = true)}>Stakes</button>{/if}
    <SettingsMenu onhelp={help} onquit={() => (quitOpen = true)}>
      <div class="pkset" role="group" aria-label="Table">
        <p class="subhead">Felt</p>
        <div class="seg" role="radiogroup" aria-label="Felt">
          {#each [['forest', 'Forest'], ['graphite', 'Graphite']] as [id, name] (id)}
            <button role="radio" class:on={prefs.felt === id} aria-checked={prefs.felt === id} onclick={() => (prefs.felt = id as typeof prefs.felt)}>{name}</button>
          {/each}
        </div>
        <p class="subhead">Animation speed</p>
        <div class="seg" role="radiogroup" aria-label="Animation speed">
          {#each [[0.6, 'Brisk'], [1, 'Normal'], [1.5, 'Slow']] as [v, name] (v)}
            <button role="radio" class:on={prefs.speed === v} aria-checked={prefs.speed === v} onclick={() => (prefs.speed = v as number)}>{name}</button>
          {/each}
        </div>
        <label><input type="checkbox" bind:checked={prefs.sfx} /> Card and chip sounds</label>
        <label class="range">Effects volume <input type="range" min="0" max="1" step="0.05" bind:value={prefs.sfxVol} disabled={!prefs.sfx} /></label>
      </div>
    </SettingsMenu>
  </header>

  <p class="status" class:mine={myTurn} role="status">
    <span>{status}</span>
    {#if left !== null && view.current >= 0}<span class="timer" class:late={left <= 5}>{left}s</span>{/if}
    {#if nextIn !== null && settled}<span class="next">Next hand in {nextIn}s</span>{/if}
    {#if !settled}<button class="btn small ghost" onclick={skip}>Skip</button>{/if}
  </p>
  {#if away.length}
    <p class="away" role="status">{away.map((s) => s.name).join(', ')} {away.length === 1 ? 'is' : 'are'} offline. After 30 seconds an absent player is sat out and checked or folded for, never bet for.</p>
  {/if}

  <div class="main">
    <section class="pane play" class:hide={!wide.current && tab !== 'table'} aria-label="The table">
      <div class="felt-wrap">
        <div class="rail" aria-hidden="true"><span class="layer forest"></span><span class="layer graphite"></span></div>
        <div class="felt">
          <div class="centre">
            <div class="potline" data-anchor="pot">
              {#if potShown > 0}<Chips amount={potShown} id="pot-{view.hand}" />{/if}
              {#if streetBets > 0}<span class="total">Total {chips(view.pot + streetBets)}</span>{/if}
            </div>
            <div class="board" aria-label="The board">
              <span class="deck" data-anchor="deck" aria-hidden="true"><Card size="xs" /></span>
              {#each { length: 5 } as _, i (i)}
                {@const c = view.board[i]}
                {#if c}
                  {#key `${view.hand}-${c}`}<Card card={c} size="md" reveal={revealAt[c] ?? null} hi={lit(c)} dim={unlit(c)} />{/key}
                {:else}
                  <span class="slot" aria-hidden="true"></span>
                {/if}
              {/each}
            </div>
            {#if view.phase === 'waiting'}<p class="hint">Waiting for players</p>{/if}
          </div>

          {#if view.button >= 0 && view.hand}
            <span class="dealer" data-card="dealer" style={at(view.button, 30, 27, 16)} aria-label="Dealer button: {who(view.button)}">D</span>
          {/if}

          {#each view.players as p (p.seat)}
            {@const s = room.seats[p.seat]}
            {@const turn = view.phase === 'hand' && view.current === p.seat}
            <div class="seat" class:me={p.seat === seat} class:turn class:folded={p.dealt && !p.live && view.phase === 'hand'} class:out={p.sitOut || (!p.dealt && view.phase === 'hand')} class:win={settled && winners.has(p.seat)} style={at(p.seat, 42, 41)} data-anchor="seat-{p.seat}">
              <span class="cards">
                {#if p.shown}
                  {#each p.shown as c, i (c)}<Card card={c} size="sm" reveal={shownAt(p.seat)} hi={lit(c)} dim={unlit(c)} />{/each}
                {:else if p.dealt && p.live && p.seat !== seat && view.phase !== 'waiting'}
                  {#each [0, 1] as i (i)}<Card size="xs" id="b{view.hand}-{p.seat}-{i}" />{/each}
                {/if}
              </span>
              <span class="badge">
                <span class="avatar" aria-hidden="true">{(s?.name ?? '?').charAt(0).toUpperCase()}</span>
                <span class="nm"><span class="dot" class:on={s?.connected || s?.bot} title={s?.connected || s?.bot ? 'Online' : 'Offline'}></span>{p.seat === seat ? 'You' : (s?.name ?? `Seat ${p.seat + 1}`)}</span>
                <span class="stack">{chips(stackOf(p))}</span>
                {#if turn && deadline !== null}
                  {#key view.turn}<span class="clock" style="--left:{Math.max(0, deadline - Date.now())}ms;--frac:{Math.max(0, Math.min(1, (deadline - Date.now()) / (view.config.timer * 1000)))}"></span>{/key}
                {/if}
              </span>
              <span class="tag">
                {#if p.shown && settled}{result?.shown.find((x) => x.seat === p.seat)?.hand}
                {:else if p.sitOut}Sitting out
                {:else if p.stack === 0 && !p.dealt}{p.rebuy ? 'Rebuying' : 'Out of chips'}
                {:else if p.allIn}All in
                {:else if p.last && view.phase === 'hand'}{LAST_TEXT[p.last]}
                {:else if p.seat === view.sb && view.phase === 'hand'}SB{:else if p.seat === view.bb && view.phase === 'hand'}BB{/if}
              </span>
            </div>
            {#if p.street > 0}
              <span class="bet" style={at(p.seat, 26, 22)}><Chips amount={p.street} id="bet-{p.seat}-{view.hand}-{view.street}-{p.street}" /></span>
            {/if}
            {#if settled && result}
              {#each result.pots as pot, k (k)}
                {#each pot.winners as w, j (w)}
                  {#if w === p.seat}<span class="bet won" style={at(p.seat, 26, 22, k * 9)}><Chips amount={pot.shares[j]} id="won-{result.hand}-{k}-{w}" /></span>{/if}
                {/each}
              {/each}
            {/if}
          {/each}
        </div>
      </div>

      <section class="hand-area" aria-label={me ? 'Your seat' : 'Watching'}>
        {#if me && mine}
          <div class="mycards">
            <div class="hole">
              {#each me.hole as c, i (`${view.hand}-${c}`)}<Card card={c} size="lg" id="h{view.hand}-{i}" hi={lit(c)} dim={(mine.dealt && !mine.live && view.phase === 'hand') || unlit(c)} />{/each}
              {#if !me.hole.length}<span class="nohand">{mine.sitOut ? 'Sitting out' : view.phase === 'hand' ? 'Dealt in next hand' : ''}</span>{/if}
            </div>
            <div class="meta">
              {#if holding}<span class="holding">{holding}</span>{/if}
              <span class="mystack">{chips(stackOf(mine))} chips</span>
              <span class="net" class:up={mine.stack - mine.bought > 0}>{mine.stack - mine.bought >= 0 ? '+' : '−'}{chips(Math.abs(mine.stack - mine.bought))} net</span>
            </div>
          </div>

          {#if myTurn && opts}
            <div class="controls" role="group" aria-label="Your move">
              {#if opts.canRaise}
                <div class="sizer">
                  <div class="presets">
                    {#each presets as p (p.k)}<button class="chip" class:on={to === p.v} onclick={() => (to = p.v)}>{p.k}</button>{/each}
                  </div>
                  <div class="slide">
                    <span class="track" aria-hidden="true"><span class="fill" style="transform:scaleX({fill})"></span></span>
                    <input type="range" aria-label="{verb} amount" min={opts.minTo} max={opts.maxTo} step="1" bind:value={to} />
                    <label class="visually-hidden" for="pk-to">{verb}</label>
                    <input id="pk-to" class="field-input num" type="number" inputmode="numeric" min={opts.minTo} max={opts.maxTo} bind:value={to} onblur={() => (to = clampTo(to))} />
                  </div>
                </div>
              {/if}
              <div class="moves">
                <button class="btn" disabled={conn.busy} onclick={fold}>Fold</button>
                <button class="btn" disabled={conn.busy} onclick={checkOrCall}>{opts.canCheck ? 'Check' : `Call ${chips(callAmt)}${callAmt + put >= opts.maxTo ? ' · all in' : ''}`}</button>
                {#if opts.canRaise}
                  <button class="btn primary raise" disabled={conn.busy || !to} onclick={raise}>
                    <span>{allIn ? 'All in' : verb} {chips(clampTo(to))}</span>
                    <small>adds {chips(clampTo(to) - put)}</small>
                  </button>
                {/if}
              </div>
            </div>
          {:else}
            <div class="seatctl">
              {#if view.phase === 'over'}
                <button class="btn primary" disabled={conn.busy} onclick={() => conn.send({ t: 'rematch' }).then((r) => r.ok || toasts.push(r.error ?? 'Could not start a new table.', 'error'))}>New table</button>
                <button class="btn" onclick={() => router.go('/')}>Back to the hub</button>
              {:else}
                <button class="btn small" disabled={conn.busy} onclick={sitToggle} aria-pressed={mine.sitOut}>{mine.sitOut ? 'Deal me in' : 'Sit out'}</button>
                {#if canRebuy}
                  <button class="btn small" class:primary={mine.stack === 0 && !mine.rebuy} disabled={conn.busy} onclick={rebuyToggle} aria-pressed={mine.rebuy}>
                    {mine.rebuy ? 'Cancel top-up' : `Top up to ${chips(view.config.buyIn)}`}
                  </button>
                  {#if mine.rebuy}<span class="note">Before the next hand.</span>{/if}
                {:else if mine.stack === 0 && !view.config.rebuy}
                  <span class="note">Out of chips. Rebuys are off at this table.</span>
                {/if}
              {/if}
            </div>
          {/if}
        {:else}
          <p class="note">You are watching this table.</p>
        {/if}
      </section>
    </section>

    {#if wide.current && sideOpen}
      <nav class="sidetabs" aria-label="Side panel">
        <button class:on={sideTab === 'chat'} onclick={() => (sideTab = 'chat')}>Chat{#if unread}<span class="new"></span><span class="visually-hidden"> (new)</span>{/if}</button>
        <button class:on={sideTab === 'log'} onclick={() => (sideTab = 'log')}>History</button>
        <button class="close" aria-label="Hide the side panel" onclick={() => (sideOpen = false)}>×</button>
      </nav>
    {/if}
    <section class="pane side chat" class:hide={!chatShown} aria-label="Chat">
      <div class="log" bind:this={chatLog} role="log" aria-live="polite">
        {#if !view.chat.length}<p class="muted">Say hello. Chat is only seen at this table.</p>{/if}
        {#each view.chat as c (c.id)}
          <p class="line" class:mine={c.seat === seat}><span class="by">{cap(who(c.seat))}</span> {c.text ?? REACTION_TEXT[c.react!] ?? c.react}</p>
        {/each}
      </div>
      <div class="reacts" role="group" aria-label="Reactions">
        {#each REACTIONS as r (r)}<button class="chip" disabled={conn.busy} onclick={() => react(r)}>{REACTION_TEXT[r]}</button>{/each}
      </div>
      <form onsubmit={say}>
        <label class="visually-hidden" for="pk-chat">Message the table</label>
        <input id="pk-chat" class="field-input" bind:value={text} maxlength={CHAT_MAX} autocomplete="off" placeholder="Say something…" />
        <button class="btn" disabled={conn.busy || !text.trim()}>Send</button>
      </form>
    </section>
    <section class="pane side history" class:hide={!logShown} aria-label="History">
      <ol class="log">
        {#each history as e (e.id)}<li class:rnd={e.t === 'hand'} class:win={e.t === 'win'}>{logText(e, who)}</li>{/each}
      </ol>
    </section>
  </div>

  <nav class="tabs" aria-label="Views">
    {#if !wide.current}<button class:on={tab === 'table'} aria-current={tab === 'table' ? 'page' : undefined} onclick={() => (tab = 'table')}>Table</button>{/if}
    <button class:on={chatShown} aria-current={chatShown ? 'page' : undefined} onclick={() => (wide.current ? ((sideOpen = !chatShown), (sideTab = 'chat')) : (tab = 'chat'))}>Chat{#if unread}<span class="new" title="New messages"></span><span class="visually-hidden"> (new)</span>{/if}</button>
    <button class:on={logShown} onclick={() => (wide.current ? ((sideOpen = !logShown), (sideTab = 'log')) : (tab = 'log'))}>History</button>
  </nav>
</div>

<Guide bind:open={guideOpen} doc={guideDoc} />
<QuitGame {conn} {room} bind:open={quitOpen} />
<Dialog bind:open={stakesOpen} title="Table stakes">
  <Setup {conn} {room} />
</Dialog>

<style>
  .pk-table {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-wrap: anywhere;
    font-family: var(--pk-sans);
    background: var(--ground-1);
  }
  .top {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 10px 4px 14px;
    padding-top: max(4px, env(safe-area-inset-top));
    border-bottom: 1px solid var(--rim);
  }
  .title {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 10px;
    margin: 0;
    min-width: 0;
  }
  .title .label {
    font: 300 22px/1.2 var(--pk-sans);
    letter-spacing: -0.01em;
  }
  .sub,
  .muted,
  .note {
    color: var(--ink-3);
    font-size: 14px;
  }
  .pkset {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 6px;
    border-top: 1px solid var(--rim);
  }
  .subhead {
    margin: 0;
    font-size: 12px;
    color: var(--ink-3);
  }
  .seg {
    display: flex;
    gap: 4px;
  }
  .seg button {
    flex: 1;
    min-height: 34px;
    font: inherit;
    font-size: 13px;
    color: var(--ink);
    background: var(--ground-2);
    border: 1px solid var(--rim);
    border-radius: var(--r-sm);
  }
  .seg button.on {
    border-color: var(--sprout);
    background: var(--sprout-dim);
  }
  .range {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    min-height: 38px;
    padding: 6px 14px;
    font-size: 15px;
    border-bottom: 1px solid var(--rim);
  }
  .status > span:first-child {
    flex: 1;
  }
  .status.mine {
    color: var(--sprout-ink);
    background: var(--sprout);
    font-weight: 600;
  }
  .timer,
  .next {
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    white-space: nowrap;
  }
  .next {
    font-weight: 400;
    color: var(--ink-3);
  }
  .timer.late {
    color: var(--warn);
  }
  .status.mine .timer.late {
    color: var(--pk-red);
  }
  .away {
    margin: 0;
    padding: 6px 14px;
    font-size: 14px;
    background: var(--ground-3);
  }
  .main {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }
  .wide .main {
    grid-template-columns: minmax(0, 1fr) 320px;
    grid-template-rows: auto minmax(0, 1fr);
  }
  .wide .play {
    grid-row: 1 / span 2;
  }
  .hide {
    display: none !important;
  }
  .pane {
    min-height: 0;
  }
  .play {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px 10px;
    overflow: hidden auto;
  }

  /* ---- The table: a rail, an oval of felt, seats round its edge. ---- */
  .felt-wrap {
    position: relative;
    flex: 1 0 auto;
    min-height: 300px;
    height: clamp(300px, 58vh, 560px);
    margin: 4px 6px 34px;
  }
  .rail,
  .felt {
    position: absolute;
    border-radius: 50%;
  }
  .rail {
    inset: 22px 8px;
    overflow: hidden;
    background: var(--pk-rail);
    box-shadow: 0 18px 40px -16px rgb(0 0 0 / 0.8), inset 0 0 0 1px rgb(255 255 255 / 0.06);
  }
  /* The felts crossfade when the theme changes: only opacity moves. */
  .layer {
    position: absolute;
    inset: 12px;
    border-radius: 50%;
    transition: opacity var(--dur-3) var(--ease-in-out);
  }
  .layer.forest {
    background: radial-gradient(ellipse at 50% 42%, #22593f, #17402f 55%, #0e2a1f);
    box-shadow: inset 0 0 0 1px rgb(207 174 102 / 0.5), inset 0 0 60px rgb(0 0 0 / 0.45);
  }
  .layer.graphite {
    opacity: 0;
    background: radial-gradient(ellipse at 50% 42%, #3a3e44, #2a2d31 55%, #1c1e21);
    box-shadow: inset 0 0 0 1px rgb(201 206 212 / 0.45), inset 0 0 60px rgb(0 0 0 / 0.5);
  }
  [data-felt='graphite'] .layer.graphite {
    opacity: 1;
  }
  [data-felt='graphite'] .layer.forest {
    opacity: 0;
  }
  .felt {
    inset: 22px 8px;
  }
  .centre {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: min(92%, 420px);
  }
  .potline {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 30px;
  }
  .total {
    font-size: 12px;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }
  .board {
    position: relative;
    display: flex;
    gap: 5px;
    justify-content: center;
  }
  .deck {
    position: absolute;
    right: calc(100% + 8px);
    top: 50%;
    transform: translateY(-50%) rotate(-8deg);
    opacity: 0.85;
  }
  .slot {
    width: clamp(44px, 11vw, 62px);
    aspect-ratio: 5 / 7;
    border-radius: 6px;
    border: 1px dashed rgb(255 255 255 / 0.14);
  }
  .hint {
    margin: 0;
    font-size: 13px;
    color: var(--ink-2);
  }
  .seat,
  .bet,
  .dealer {
    position: absolute;
    left: var(--x);
    top: var(--y);
    transform: translate(-50%, -50%);
  }
  .seat {
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    width: 124px;
    transition: opacity var(--dur-3) var(--ease-out);
  }
  .cards {
    display: flex;
    gap: 2px;
    min-height: 0;
    margin-bottom: -10px;
  }
  .me .cards {
    display: none;
  }
  .badge {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: 'av nm' 'av st';
    align-items: center;
    gap: 0 6px;
    width: 100%;
    padding: 4px 8px 4px 4px;
    background: rgb(10 14 12 / 0.82);
    border: 1px solid rgb(255 255 255 / 0.1);
    border-radius: 999px;
    box-shadow: var(--shadow-1);
  }
  .avatar {
    grid-area: av;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    font-weight: 600;
    color: var(--pk-ink);
    background: var(--pk-ivory);
  }
  .nm {
    grid-area: nm;
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .stack {
    grid-area: st;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--pk-metal-hi);
  }
  .dot {
    width: 6px;
    height: 6px;
    flex: none;
    border-radius: 50%;
    background: var(--rim-hi);
  }
  .dot.on {
    background: var(--pk-metal);
  }
  .tag {
    min-height: 15px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-2);
    text-align: center;
  }
  /* Whose turn: a metal ring that breathes (opacity only). */
  .badge::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 999px;
    border: 2px solid var(--sprout);
    opacity: 0;
    transition: opacity var(--dur-2) var(--ease-out);
  }
  .turn .badge::after {
    opacity: 1;
    animation: pk-breathe 1.6s var(--ease-in-out) infinite alternate;
  }
  .still .turn .badge::after {
    animation: none;
  }
  @keyframes pk-breathe {
    to {
      opacity: 0.35;
    }
  }
  .clock {
    position: absolute;
    left: 18px;
    right: 18px;
    bottom: -4px;
    height: 3px;
    border-radius: 2px;
    background: var(--sprout);
    transform-origin: left;
    transform: scaleX(var(--frac));
    animation: pk-clock var(--left) linear forwards;
  }
  @keyframes pk-clock {
    to {
      transform: scaleX(0);
    }
  }
  .folded,
  .out {
    opacity: 0.5;
  }
  .win .badge {
    border-color: var(--pk-metal);
  }
  .bet {
    z-index: 1;
    padding: 2px 8px 2px 4px;
    border-radius: 999px;
    background: rgb(0 0 0 / 0.25);
  }
  .bet.won {
    background: none;
  }
  .dealer {
    z-index: 1;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    font: 700 11px/1 var(--pk-sans);
    color: var(--pk-ink);
    background: var(--pk-ivory);
    box-shadow: 0 2px 4px rgb(0 0 0 / 0.5), inset 0 0 0 2px var(--pk-metal);
  }

  /* ---- Your seat ---- */
  .hand-area {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 0 4px;
  }
  .mycards {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 14px;
  }
  .hole {
    display: flex;
    gap: 6px;
    min-height: 60px;
    align-items: flex-end;
  }
  .hole :global(.pk-card:nth-child(1)) {
    transform: rotate(-4deg);
  }
  .hole :global(.pk-card:nth-child(2)) {
    transform: rotate(4deg) translateY(2px);
  }
  .hole :global(.pk-card.hi) {
    transform: translateY(-10px);
  }
  .nohand {
    align-self: center;
    font-size: 14px;
    color: var(--ink-3);
  }
  .meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-bottom: 4px;
  }
  .holding {
    font-weight: 600;
    color: var(--pk-metal-hi);
  }
  .mystack {
    font-size: 18px;
    font-variant-numeric: tabular-nums;
  }
  .net {
    font-size: 13px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(100%, 560px);
    margin: 0 auto;
  }
  .sizer {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .presets {
    display: flex;
    gap: 6px;
  }
  .presets .chip {
    flex: 1;
  }
  .chip {
    min-height: 34px;
    padding: 4px 10px;
    font: inherit;
    font-size: 13px;
    color: var(--ink);
    background: var(--ground-2);
    border: 1px solid var(--rim);
    border-radius: 999px;
  }
  .chip.on {
    border-color: var(--sprout);
    background: var(--sprout-dim);
  }
  .slide {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .track {
    position: absolute;
    left: 0;
    right: 106px;
    top: 50%;
    height: 4px;
    margin-top: -2px;
    border-radius: 2px;
    background: var(--rim);
    overflow: hidden;
    pointer-events: none;
  }
  .fill {
    position: absolute;
    inset: 0;
    background: var(--sprout);
    transform-origin: left;
    transition: transform var(--dur-2) var(--ease-out);
  }
  .still .fill {
    transition: none;
  }
  .slide input[type='range'] {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 32px;
    margin: 0;
    background: transparent;
    accent-color: var(--sprout);
    -webkit-appearance: none;
    appearance: none;
  }
  .slide input[type='range']::-webkit-slider-runnable-track {
    height: 4px;
    background: transparent;
  }
  .slide input[type='range']::-moz-range-track {
    height: 4px;
    background: transparent;
  }
  .slide input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 22px;
    height: 22px;
    margin-top: -9px;
    border-radius: 50%;
    background: var(--pk-ivory);
    border: 3px solid var(--sprout);
    box-shadow: var(--shadow-1);
  }
  .slide input[type='range']::-moz-range-thumb {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--pk-ivory);
    border: 3px solid var(--sprout);
  }
  .num {
    width: 96px;
    flex: none;
    font-variant-numeric: tabular-nums;
  }
  .moves {
    display: grid;
    grid-template-columns: 1fr 1fr 1.4fr;
    gap: 8px;
  }
  .moves .btn {
    min-height: 48px;
  }
  .raise {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    line-height: 1.15;
  }
  .raise small {
    font-size: 12px;
    font-weight: 500;
    opacity: 0.8;
  }
  .seatctl {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  /* ---- Side panel ---- */
  .sidetabs {
    display: flex;
    gap: 4px;
    padding: 6px 8px 0;
    border-left: 1px solid var(--rim);
  }
  .sidetabs button {
    min-height: 34px;
    padding: 4px 12px;
    font: inherit;
    font-size: 14px;
    color: var(--ink-2);
    background: none;
    border: 0;
    border-bottom: 2px solid transparent;
  }
  .sidetabs button.on {
    color: var(--ink);
    border-color: var(--sprout);
  }
  .sidetabs .close {
    margin-left: auto;
    font-size: 20px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 12px;
    border-left: 1px solid var(--rim);
    background: var(--ground-1);
  }
  .wide .side {
    grid-column: 2;
    grid-row: 2;
  }
  .log {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    font-size: 14px;
  }
  .log li {
    padding: 3px 0;
    color: var(--ink-2);
  }
  .log li.rnd {
    margin-top: 8px;
    padding-top: 8px;
    color: var(--ink);
    font-weight: 600;
    border-top: 1px solid var(--rim);
  }
  .log li.win {
    color: var(--pk-metal-hi);
  }
  .line {
    margin: 0 0 6px;
  }
  .line.mine .by {
    color: var(--pk-metal-hi);
  }
  .by {
    font-weight: 600;
  }
  .reacts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .side form {
    display: flex;
    gap: 6px;
  }
  .side form input {
    flex: 1;
    min-width: 0;
  }
  .tabs {
    display: flex;
    border-top: 1px solid var(--rim);
    padding-bottom: env(safe-area-inset-bottom);
  }
  .wide .tabs {
    display: none;
  }
  .wide:has(.sidetabs) .tabs {
    display: none;
  }
  .tabs button {
    flex: 1;
    min-height: 44px;
    font: inherit;
    color: var(--ink-2);
    background: none;
    border: 0;
    border-top: 2px solid transparent;
    position: relative;
  }
  .tabs button.on {
    color: var(--ink);
    border-color: var(--sprout);
  }
  .new {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-left: 5px;
    vertical-align: middle;
    border-radius: 50%;
    background: var(--sprout);
  }

  /* ---- Phones: a taller oval, smaller seats. ---- */
  @media (max-width: 600px) {
    .felt-wrap {
      height: clamp(330px, 56vh, 520px);
      margin: 2px 0 28px;
    }
    .rail,
    .felt {
      inset: 26px 18px;
    }
    .seat {
      width: 78px;
    }
    /* A narrower board keeps clear of the side seats; the deck moves above the pot. */
    .board :global(.pk-card),
    .slot {
      --w: 38px;
      width: 38px;
    }
    .deck {
      right: auto;
      left: 50%;
      top: -58px;
      transform: translate(-50%, -50%) rotate(90deg);
    }
    .badge {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'nm' 'st';
      padding: 3px 8px;
      border-radius: 12px;
      text-align: center;
    }
    .avatar {
      display: none;
    }
    .nm {
      justify-content: center;
    }
    .badge::after {
      border-radius: 14px;
    }
    .num {
      width: 80px;
    }
    .track {
      right: 90px;
    }
  }
</style>
