import type { AnyGameModule } from '../engine/types';
import { apex } from './apex';
import { bohnanza } from './bohnanza';
import { clockwork } from './clockwork';
import { deaddrop } from './deaddrop';
import { deckbench } from './deckbench';
import { mines } from './mines';
import { palazzo } from './palazzo';
import { poker } from './poker';
import { sealed } from './sealed';
import { tally } from './tally';

/** Server-side rules registry. Adding a game = one import + one entry. */
export const GAMES: Record<string, AnyGameModule> = {
  [apex.meta.id]: apex,
  [bohnanza.meta.id]: bohnanza,
  [clockwork.meta.id]: clockwork,
  [deaddrop.meta.id]: deaddrop,
  [mines.meta.id]: mines,
  [palazzo.meta.id]: palazzo,
  [poker.meta.id]: poker,
  [sealed.meta.id]: sealed,
  [tally.meta.id]: tally,
  ...(__DECK_BENCH__ ? { [deckbench.meta.id]: deckbench } : {}),
};

/** Games offered in the hub UI (the tally module is a test fixture). */
export const LISTED_GAMES = ['bohnanza', 'clockwork', ...(__DEAD_DROP__ ? ['deaddrop'] : []), 'mines', 'sealed', 'palazzo', 'apex', 'poker'];

/** Games a new room may be created for: the listed ones, plus the deck bench on a bench dev server. */
export const HOSTABLE_GAMES = __DECK_BENCH__ ? [...LISTED_GAMES, deckbench.meta.id] : LISTED_GAMES;
