<script lang="ts" module>
  /** Geometric suits on a 24-unit grid: a lozenge, a heart of two arcs, and the same turned over with a stem. */
  export const SUIT_PATH: Record<string, string> = {
    d: 'M12 2 20 12 12 22 4 12Z',
    h: 'M12 21 3.2 11.6A5.2 5.2 0 0 1 12 5.6 5.2 5.2 0 0 1 20.8 11.6Z',
    s: 'M12 2.5 20.8 11.9A5.2 5.2 0 0 1 12 17.4 5.2 5.2 0 0 1 3.2 11.9ZM12 13 15.6 22H8.4Z',
    c: 'M12 2.2a4.4 4.4 0 1 1 0 8.8 4.4 4.4 0 1 1 0-8.8ZM6.8 9.4a4.4 4.4 0 1 1 0 8.8 4.4 4.4 0 1 1 0-8.8ZM17.2 9.4a4.4 4.4 0 1 1 0 8.8 4.4 4.4 0 1 1 0-8.8ZM12 11 15.6 22H8.4Z',
  };
  export const SUIT_NAME: Record<string, string> = { c: 'clubs', d: 'diamonds', h: 'hearts', s: 'spades' };
  export const RANK_NAME: Record<string, string> = { T: 'ten', J: 'jack', Q: 'queen', K: 'king', A: 'ace' };
  export const rankText = (r: string) => (r === 'T' ? '10' : r);
  export const cardName = (c: string) => `${RANK_NAME[c[0]] ?? c[0]} of ${SUIT_NAME[c[1]]}`;
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { ms } from './prefs.svelte';

  /**
   * One card, face up (`card`, like 'Qh') or face down. `reveal` turns it over once, `reveal` ms after it first
   * appears: the board and the showdown. `id` lets the table fly it (data-card). `hi` marks a card in a winning five.
   */
  let {
    card = null,
    size = 'sm',
    id = undefined,
    reveal = null,
    hi = false,
    dim = false,
  }: { card?: string | null; size?: 'xs' | 'sm' | 'md' | 'lg'; id?: string; reveal?: number | null; hi?: boolean; dim?: boolean } = $props();

  const rank = $derived(card ? card[0] : '');
  const suit = $derived(card ? card[1] : '');
  const red = $derived(suit === 'h' || suit === 'd');
  const court = $derived('JQK'.includes(rank));
  let inner: HTMLElement;

  onMount(() => {
    if (reveal === null || !card) return;
    const d = ms(520);
    if (!d) return;
    inner.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.001 }, { transform: 'rotateY(0deg)' }], {
      duration: d,
      delay: Math.max(0, reveal),
      easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)',
      fill: 'backwards',
    });
  });
</script>

<div class="pk-card {size}" class:hi class:dim data-card={id} role="img" aria-label={card ? cardName(card) : 'A face-down card'}>
  <div class="inner" bind:this={inner}>
    {#if card}
      <div class="face" class:red>
        <span class="corner" aria-hidden="true"><b>{rankText(rank)}</b><svg viewBox="0 0 24 24"><path d={SUIT_PATH[suit]} /></svg></span>
        {#if size !== 'xs'}
          <span class="mid" class:court aria-hidden="true">
            {#if court}<b>{rank}</b>{:else}<svg viewBox="0 0 24 24"><path d={SUIT_PATH[suit]} /></svg>{/if}
          </span>
        {/if}
      </div>
    {/if}
    <div class="back" class:only={!card}></div>
  </div>
</div>

<style>
  .pk-card {
    --w: 46px;
    position: relative;
    flex: none;
    width: var(--w);
    aspect-ratio: 5 / 7;
    perspective: calc(var(--w) * 8);
    user-select: none;
    transition: transform var(--dur-2) var(--ease-out), opacity var(--dur-3) var(--ease-out);
  }
  .xs {
    --w: 30px;
  }
  .md {
    --w: clamp(44px, 11vw, 62px);
  }
  .lg {
    --w: clamp(70px, 19vw, 96px);
  }
  .inner {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
  }
  .face,
  .back {
    position: absolute;
    inset: 0;
    border-radius: calc(var(--w) * 0.09);
    backface-visibility: hidden;
    box-shadow: 0 1px 1px rgb(0 0 0 / 0.35), 0 calc(var(--w) * 0.06) calc(var(--w) * 0.14) -2px rgb(0 0 0 / 0.45);
  }
  .face {
    background: var(--pk-ivory);
    color: var(--pk-ink);
    outline: 1px solid rgb(0 0 0 / 0.12);
    outline-offset: -1px;
  }
  .face.red {
    color: var(--pk-red);
  }
  .corner {
    position: absolute;
    top: 6%;
    left: 9%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    font: 700 calc(var(--w) * 0.27) / 0.9 var(--pk-num);
    letter-spacing: -0.04em;
  }
  .xs .corner {
    top: 8%;
    left: 50%;
    transform: translateX(-50%);
    font-size: calc(var(--w) * 0.36);
  }
  .corner svg {
    width: calc(var(--w) * 0.2);
    height: calc(var(--w) * 0.2);
  }
  .xs .corner svg {
    width: calc(var(--w) * 0.34);
    height: calc(var(--w) * 0.34);
  }
  svg {
    display: block;
    fill: currentColor;
  }
  .mid {
    position: absolute;
    right: 9%;
    bottom: 7%;
    width: 54%;
  }
  .mid svg {
    width: 100%;
    height: auto;
    opacity: 0.92;
  }
  /* Courts are typographic: a large letter on a thin rule, no portrait. */
  .mid.court {
    display: grid;
    place-items: end;
    padding-bottom: 2px;
    border-bottom: 2px solid currentColor;
    font: 300 calc(var(--w) * 0.58) / 0.8 var(--pk-sans);
    letter-spacing: -0.06em;
  }
  .back {
    transform: rotateY(180deg);
    background:
      repeating-linear-gradient(45deg, transparent 0 4px, rgb(255 255 255 / 0.07) 4px 5px),
      repeating-linear-gradient(-45deg, transparent 0 4px, rgb(255 255 255 / 0.07) 4px 5px),
      var(--pk-back);
    border: calc(var(--w) * 0.06) solid var(--pk-ivory);
  }
  .back::after {
    content: '';
    position: absolute;
    inset: 16%;
    border: 1px solid var(--pk-metal);
    border-radius: 50%;
    opacity: 0.7;
  }
  .back.only {
    transform: none;
  }
  .hi {
    transform: translateY(-14%);
  }
  .hi .face {
    outline: 2px solid var(--pk-metal);
    outline-offset: 1px;
  }
  .dim {
    opacity: 0.38;
  }
</style>
