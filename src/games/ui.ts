import type { Component } from 'svelte';
import type { RoomConnection } from '../client/lib/connection.svelte';
import type { RoomView } from '../shared/protocol';

/** Props every game table receives from the hub. */
export interface GameUiProps {
  conn: RoomConnection;
  room: RoomView;
}

/**
 * UI registration for each game module, loaded on demand so the hub's
 * initial bundle stays small. Keys match `GAMES` in ./registry.ts.
 */
export const GAME_UI: Record<string, () => Promise<{ default: Component<GameUiProps> }>> = {
  apex: () => import('./apex/ui/Table.svelte'),
  bohnanza: () => import('./bohnanza/ui/Table.svelte'),
  clockwork: () => import('./clockwork/ui/ClockworkTable.svelte'),
  deaddrop: () => import('./deaddrop/ui/Table.svelte'),
  mines: () => import('./mines/ui/Table.svelte'),
  sealed: () => import('./sealed/ui/Table.svelte'),
  palazzo: () => import('./palazzo/ui/Table.svelte'),
  poker: () => import('./poker/ui/Table.svelte'),
  tally: () => import('./tally/TallyTable.svelte'),
  ...(__DECK_BENCH__ ? { fixture: () => import('./deck/ui/DeckTable.svelte') } : {}),
};

/** A game's look, loaded as soon as its room is known so the lobby is dressed too. Scoped to its rooms by data-game-theme. */
export const GAME_THEME: Record<string, () => Promise<unknown>> = {
  apex: () => import('./apex/ui/theme.css'),
  clockwork: () => import('./clockwork/ui/theme.css'),
  deaddrop: () => import('./deaddrop/ui/theme.css'),
  mines: () => import('./mines/ui/theme.css'),
  sealed: () => import('./sealed/ui/theme.css'),
  palazzo: () => import('./palazzo/ui/theme.css'),
  poker: () => import('./poker/ui/theme.css'),
};

/** Optional game-specific section of the lobby, for settings a list of switches can't express. */
export const GAME_SETUP: Record<string, () => Promise<{ default: Component<GameUiProps> }>> = {
  apex: () => import('./apex/ui/Setup.svelte'),
  clockwork: () => import('./clockwork/ui/ClockworkSetup.svelte'),
  deaddrop: () => import('./deaddrop/ui/Setup.svelte'),
  mines: () => import('./mines/ui/Setup.svelte'),
  sealed: () => import('./sealed/ui/Setup.svelte'),
  palazzo: () => import('./palazzo/ui/Setup.svelte'),
  poker: () => import('./poker/ui/Setup.svelte'),
  ...(__DECK_BENCH__ ? { fixture: () => import('./deck/ui/MarketSetup.svelte') } : {}),
};
