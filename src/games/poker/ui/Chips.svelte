<script lang="ts" module>
  export const DENOMS = [500, 100, 25, 5, 1] as const;
  /** Fewest chips that make `amount`, largest first. */
  export function breakdown(amount: number): number[] {
    const out: number[] = [];
    for (const d of DENOMS) for (let k = Math.floor(amount / d); k > 0; k--, amount -= d) out.push(d);
    return out;
  }
</script>

<script lang="ts">
  /** A stack of play chips for `amount`, with the number beside it. `id` lets the table fly it (data-card). */
  let { amount, id = undefined, label = true }: { amount: number; id?: string; label?: boolean } = $props();
  // shortcut: a tall stack draws its first 12 chips only, the number carries the rest; split into columns if stacks look thin.
  const chips = $derived(breakdown(amount).slice(0, 12).reverse());
</script>

<span class="pk-chips" data-card={id} role="img" aria-label="{amount.toLocaleString()} chips">
  <span class="stack" aria-hidden="true" style="--n:{chips.length}">
    {#each chips as d, i (i)}<span class="chip d{d}" style="--i:{i}"></span>{/each}
  </span>
  {#if label}<span class="amt">{amount.toLocaleString()}</span>{/if}
</span>

<style>
  .pk-chips {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .stack {
    position: relative;
    width: 20px;
    height: calc(14px + var(--n) * 2.5px);
  }
  /* A chip seen from a low angle: an ellipse with inlaid edge stripes. */
  .chip {
    --c: #e9e4d6;
    --e: #8f8a7e;
    position: absolute;
    left: 0;
    bottom: calc(var(--i) * 2.5px);
    width: 20px;
    height: 12px;
    border-radius: 50%;
    background:
      radial-gradient(ellipse at 50% 50%, var(--c) 0 38%, transparent 40%),
      repeating-conic-gradient(from 0deg, var(--c) 0 30deg, var(--e) 30deg 60deg);
    box-shadow: 0 1.5px 0 color-mix(in srgb, var(--e) 70%, black), 0 2px 3px rgb(0 0 0 / 0.35);
  }
  .d1 {
    --c: #ece7da;
    --e: #9b968a;
  }
  .d5 {
    --c: #b8483a;
    --e: #f1e9da;
  }
  .d25 {
    --c: #2f6b55;
    --e: #e8e1cf;
  }
  .d100 {
    --c: #24272a;
    --e: #cfc8b6;
  }
  .d500 {
    --c: #c4a35d;
    --e: #3a3328;
  }
  .amt {
    font: 600 13px/1 var(--pk-num, system-ui);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
    white-space: nowrap;
  }
</style>
