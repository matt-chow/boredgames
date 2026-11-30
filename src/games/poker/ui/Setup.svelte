<script lang="ts">
  import { toasts } from '../../../client/lib/toast.svelte';
  import type { GameUiProps } from '../../ui';
  import { BLINDS, BUY_INS, TIMER_CHOICES, type PConfig, type PView } from '../rules/types';
  import { prefs } from './prefs.svelte';
  import { chips } from './text';
  import './theme.css';

  /** The stakes, in the lobby and (for the host) at the table, where changes wait for the next deal (PK-CFG1). */
  let { conn, room }: GameUiProps = $props();

  const live = $derived(room.status === 'playing');
  const pending = $derived(live ? ((room.game as PView | null)?.pending ?? null) : null);
  // What the host has chosen: the queued settings during play, else the room's.
  const c = $derived((pending ?? room.config) as unknown as PConfig);
  const can = $derived(room.canConfigure && !conn.busy);
  const fits = (b: number, buyIn: number) => buyIn >= 10 * b;

  async function send(config: Partial<PConfig>) {
    const r = await conn.send({ t: 'config', config });
    if (!r.ok) toasts.push(r.error ?? 'That can’t be chosen.', 'error');
  }
</script>

<section class="setup" aria-labelledby="pk-setup-h">
  <h2 id="pk-setup-h" class="label">Stakes</h2>
  {#if !room.canConfigure}<p class="muted">{room.seats.find((s) => s.host)?.name ?? 'The host'} sets the stakes.</p>{/if}
  {#if live}<p class="muted">{pending ? 'Your changes start with the next hand.' : 'Changes start with the next hand.'}</p>{/if}
  <div class="opts">
    <label>Blinds
      <select value="{c.small}/{c.big}" disabled={!can} onchange={(e) => { const [small, big] = e.currentTarget.value.split('/').map(Number); send({ small, big }); }}>
        {#each BLINDS as [s, b] (b)}<option value="{s}/{b}" disabled={!fits(b, c.buyIn)}>{chips(s)} / {chips(b)}</option>{/each}
      </select>
    </label>
    <label>Buy-in
      <select value={c.buyIn} disabled={!can} onchange={(e) => send({ buyIn: Number(e.currentTarget.value) })}>
        {#each BUY_INS as v (v)}<option value={v} disabled={!fits(c.big, v)}>{chips(v)} chips</option>{/each}
      </select>
    </label>
    <label>Turn timer
      <select value={c.timer} disabled={!can} onchange={(e) => send({ timer: Number(e.currentTarget.value) })}>
        {#each TIMER_CHOICES as v (v)}<option value={v}>{v ? `${v} seconds` : 'Off'}</option>{/each}
      </select>
    </label>
    {#if live}
      <label class="check"><input type="checkbox" checked={c.rebuy} disabled={!can} onchange={(e) => send({ rebuy: e.currentTarget.checked })} /> Rebuys between hands</label>
    {/if}
  </div>
  <p class="muted">Play chips only: nothing is bought or paid. A buy-in must be at least ten big blinds. With the timer on, a player who runs out of time checks or folds and sits out.</p>

  <div class="felt" role="radiogroup" aria-label="Table felt on this device">
    <span class="sub">Felt (this device)</span>
    {#each [['forest', 'Forest'], ['graphite', 'Graphite']] as [id, name] (id)}
      <button type="button" role="radio" class="sw {id}" class:on={prefs.felt === id} aria-checked={prefs.felt === id} onclick={() => (prefs.felt = id as typeof prefs.felt)}>{name}</button>
    {/each}
  </div>
</section>

<style>
  .setup h2 {
    margin: 0 0 6px;
    font-size: 22px;
  }
  .muted {
    margin: 4px 0 8px;
    color: var(--ink-3);
    font-size: 14px;
  }
  .opts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
    margin-top: 8px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 14px;
    font-weight: 600;
  }
  label.check {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    align-self: end;
  }
  select {
    font: inherit;
    font-weight: 400;
    min-height: 40px;
    padding: 4px 8px;
    color: var(--ink);
    background: var(--ground-0);
    border: 1px solid var(--rim);
    border-radius: var(--r-sm);
  }
  .felt {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
  }
  .sub {
    font-size: 13px;
    color: var(--ink-3);
  }
  .sw {
    min-height: 36px;
    padding: 4px 14px 4px 30px;
    font: inherit;
    font-size: 14px;
    color: var(--ink);
    background: var(--ground-2);
    border: 2px solid var(--rim);
    border-radius: 999px;
    position: relative;
  }
  .sw::before {
    content: '';
    position: absolute;
    left: 8px;
    top: 50%;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    transform: translateY(-50%);
    border: 2px solid #cfae66;
    background: #17402f;
  }
  .sw.graphite::before {
    border-color: #c9ced4;
    background: #2a2d31;
  }
  .sw.on {
    border-color: var(--sprout);
  }
</style>
