<script lang="ts">
  import CardFan from '../../../hub/CardFan.svelte';
  import Card from './Card.svelte';
  import Chips from './Chips.svelte';
  import './theme.css';

  const items = ['As', 'Kh', 'Qs', 'Jd', 'Ts'];
</script>

<!-- data-fan keeps the theme's tokens on these cards and off the page around them. -->
<div data-game-theme="poker" data-fan>
  <CardFan {items} cardWidth={96} motion="deal">
    {#snippet card(c)}<Card card={c} size="lg" />{/snippet}
    {#snippet extra()}<span class="stack"><Chips amount={1630} /></span>{/snippet}
  </CardFan>
</div>

<style>
  /* The fan sizes cards itself from cardWidth. */
  [data-fan] :global(.pk-card) {
    --w: 96px;
  }
  .stack {
    position: absolute;
    left: 50%;
    top: 82%;
    z-index: 20;
    opacity: var(--f, 1);
    transform: translate(-50%, calc((1 - var(--f, 1)) * 30px));
  }
  .stack :global(.amt) {
    display: none;
  }
</style>
